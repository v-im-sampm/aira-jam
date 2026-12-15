import { Prm } from './prm.ts';
import { PATTERNS, UNITS, slotName, type Unit, type UnitId } from './units.ts';

export type Files = Map<string, Uint8Array>;
export const same = (a: Uint8Array, b: Uint8Array): boolean => { if (a === b) return true; if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

/** Every pattern file name any unit uses, so a large folder can be searched in one pass. */
const KNOWN = new Map<string, { unit: Unit; path: string }>();
for (const unit of Object.values(UNITS)) for (let i = 0; i < PATTERNS; i++) for (const f of unit.files(i)) KNOWN.set(f.path.slice(f.path.lastIndexOf('/') + 1), { unit, path: f.path });
export const isPatternFile = (name: string): boolean => KNOWN.has(name.toUpperCase());

export interface Found { unit: Unit; /** The folder it was found in, ending in a slash, or empty. */ root: string; files: Files }
/** Finds every backup in a folder or zip, whichever unit it came from. A unit's RESTORE folder is ignored if its BACKUP folder is there too. */
export function findBackups(files: Files): Found[] {
  const found = new Map<string, Found>();
  for (const [name, bytes] of files) {
    const path = name.replaceAll('\\', '/'), upper = path.toUpperCase(), known = KNOWN.get(upper.slice(upper.lastIndexOf('/') + 1));
    if (!known || (upper !== known.path && !upper.endsWith('/' + known.path)) || /(^|\/)__MACOSX\//.test(path)) continue;
    const root = path.slice(0, path.length - known.path.length), key = `${known.unit.id} ${root}`;
    let f = found.get(key); if (!f) found.set(key, f = { unit: known.unit, root, files: new Map() });
    f.files.set(known.path, bytes);
  }
  const all = [...found.values()];
  return all.filter((f) => !/(^|\/)RESTORE\/$/i.test(f.root) || !all.some((o) => o.unit === f.unit && o.root.toUpperCase() === f.root.toUpperCase().replace(/RESTORE\/$/, 'BACKUP/')));
}

/** The one backup in a folder or zip. The fullest one wins if there are several. */
export function recognise(files: Files): Found {
  const best = findBackups(files).sort((a, b) => b.files.size - a.files.size || b.root.localeCompare(a.root))[0];
  if (!best) throw new Error('No T-8, J-6, S-1 or P-6 patterns were found there.');
  return best;
}

/** One unit's patterns as read, plus the edits made since. The original bytes are never changed. */
export class Backup {
  readonly unit: Unit;
  readonly original: ReadonlyMap<string, Uint8Array>;
  #edited = new Map<string, Prm>();

  /** `some` allows a set that deliberately holds only a few patterns. */
  constructor(unitId: UnitId, files: Files, some = false) {
    this.unit = UNITS[unitId]; this.original = files;
    const missing: string[] = [];
    for (let i = 0; i < PATTERNS; i++) for (const f of this.unit.files(i)) {
      const bytes = files.get(f.path);
      if (!bytes) { missing.push(slotName(this.unit, i)); continue; }
      const prm = Prm.parse(bytes), want = this.unit.lines[f.part];
      if (!same(prm.toBytes(), bytes)) throw new Error(`${f.path} can't be reproduced exactly, so the app won't touch it.`);
      if (prm.keys.length !== want) throw new Error(`${f.path} has ${prm.keys.length} lines instead of ${want}. It may be damaged or from newer firmware.`);
    }
    if (missing.length && !this.unit.partialBackup && !some) throw new Error(`This ${this.unit.name} backup is incomplete. Missing: ${[...new Set(missing)].slice(0, 6).join(', ')}.`);
    if (missing.length === PATTERNS) throw new Error('This backup is empty.');
  }

  static from(files: Files): Backup { const r = recognise(files); return new Backup(r.unit.id, r.files); }

  hasPattern(index: number): boolean { return this.unit.files(index).every((f) => this.original.has(f.path) || this.#edited.has(f.path)); }

  read(index: number, part: 'all' | 'bass' | 'rhythm' = 'all'): Prm {
    const path = this.#path(index, part), e = this.#edited.get(path);
    if (e) return e.clone();
    const bytes = this.original.get(path);
    if (!bytes) throw new Error(`Pattern ${slotName(this.unit, index)} isn't in this backup.`);
    return Prm.parse(bytes);
  }

  write(index: number, prm: Prm, part: 'all' | 'bass' | 'rhythm' = 'all'): void {
    const path = this.#path(index, part), before = this.original.get(path);
    const reference = before ?? this.original.get([...this.original.keys()].find((p) => this.unit.files(index).length === 1 || p.startsWith(part.toUpperCase()))!)!;
    const want = Prm.parse(reference).keys, got = prm.keys;
    if (want.length !== got.length || want.some((k, i) => k !== got[i])) throw new Error('That pattern is missing settings the unit expects.');
    if (before && same(before, prm.toBytes())) this.#edited.delete(path); else this.#edited.set(path, prm.clone());
  }

  /** Puts a stored pattern in a slot exactly as it was saved. */
  writeBytes(index: number, bytes: Uint8Array, part: 'all' | 'bass' | 'rhythm' = 'all'): void {
    const prm = Prm.parse(bytes);
    if (!same(prm.toBytes(), bytes)) throw new Error('That pattern can\u2019t be reproduced exactly, so the app won\u2019t write it.');
    this.write(index, prm, part);
  }

  /** Copies a whole pattern from another backup of the same kind of unit. */
  copyFrom(other: Backup, from: number, to: number): void {
    if (other.unit.id !== this.unit.id) throw new Error(`A ${other.unit.name} pattern can't go on a ${this.unit.name}.`);
    for (const f of this.unit.files(to)) this.write(to, other.read(from, f.part), f.part);
  }

  get changed(): number[] { return Array.from({ length: PATTERNS }, (_, i) => i).filter((i) => this.unit.files(i).some((f) => this.#edited.has(f.path))); }

  /** The full contents for the unit's RESTORE folder: every pattern in the backup, with the edits applied. */
  restoreFiles(): Files {
    const out: Files = new Map(this.original);
    for (const [path, prm] of this.#edited) out.set(path, prm.toBytes());
    return out;
  }

  #path(index: number, part: string): string {
    const f = this.unit.files(index).find((x) => x.part === part);
    if (!f || index < 0 || index >= PATTERNS) throw new Error(`The ${this.unit.name} has no such pattern.`);
    return f.path;
  }
}

/** Compares what was meant to be written with what is really on the drive. An empty list means it is safe to restore. */
export function checkWritten(intended: ReadonlyMap<string, Uint8Array>, onDrive: ReadonlyMap<string, Uint8Array>): string[] {
  const bad: string[] = [];
  for (const [path, bytes] of intended) { const got = onDrive.get(path); if (!got) bad.push(`${path} is missing`); else if (!same(bytes, got)) bad.push(`${path} is different`); }
  for (const path of onDrive.keys()) if (!intended.has(path) && isPatternFile(path.slice(path.lastIndexOf('/') + 1))) bad.push(`${path} shouldn't be there`);
  return bad;
}

/** Pattern slots that differ between two backups of the same unit. */
export function differences(a: Backup, b: Backup): number[] {
  if (a.unit.id !== b.unit.id) throw new Error('Those backups are from different units.');
  const fa = a.restoreFiles(), fb = b.restoreFiles();
  return Array.from({ length: PATTERNS }, (_, i) => i).filter((i) => a.unit.files(i).some((f) => { const x = fa.get(f.path), y = fb.get(f.path); return x && y ? !same(x, y) : x !== y; }));
}
