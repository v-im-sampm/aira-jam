/** Dated backups, kept in the browser as ordinary zip files so each one can also be saved to disk as is. */
import { unzipSync, zipSync } from 'fflate';
import { Backup, findBackups, isPatternFile, same, type Files } from './backup.ts';
import type { Change } from './transfer.ts';
import { UNITS, type UnitId } from './units.ts';

export interface Saved { id: string; unit: UnitId; takenAt: number; note: string; from: 'drive' | 'file' | 'before write' | 'after write'; zip: Uint8Array }
export interface Waiting { unit: UnitId; changes: Change[] }
/** The last write to a unit, kept until a new backup confirms it. */
export interface Written { unit: UnitId; at: number; expected: Uint8Array; changed: number[]; safety: string }

const MAX_UNZIPPED = 200_000_000;
/** Goes by the contents, because downloads and some phones lose the .zip ending. */
export const isZip = (b: Uint8Array): boolean => b[0] === 0x50 && b[1] === 0x4b && (b[2] === 3 || b[2] === 5);
export function unpack(zip: Uint8Array): Files {
  let total = 0;
  const out = unzipSync(zip, { filter: (f) => { if (!isPatternFile(f.name.slice(Math.max(f.name.lastIndexOf('/'), f.name.lastIndexOf('\\')) + 1))) return false; if ((total += f.originalSize) > MAX_UNZIPPED) throw new Error('That zip is too large to be a backup.'); return true; } });
  return new Map(Object.entries(out));
}
/** Files go under BACKUP/, the same layout as the unit's own drive. */
export const pack = (files: ReadonlyMap<string, Uint8Array>, folder = 'BACKUP/'): Uint8Array => zipSync(Object.fromEntries([...files].map(([p, b]) => [folder + p, b])), { level: 6 });
export const open = (s: { unit: UnitId; zip: Uint8Array }): Backup => new Backup(s.unit, findBackups(unpack(s.zip))[0]!.files);

const stamp = (t: number): string => { const d = new Date(t), p = (n: number): string => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`; };
export const fileName = (s: Saved): string => `${UNITS[s.unit].name} ${stamp(s.takenAt)}.zip`;
/** The date in a folder or file name this app made, if it has one. */
export function dateIn(name: string): number | undefined {
  const m = /(\d{4})-(\d\d)-(\d\d) (\d\d)-(\d\d)-(\d\d)/.exec(name); if (!m) return undefined;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number) as [number, number, number, number, number, number], t = new Date(y, mo - 1, d, h, mi, s).getTime();
  return Number.isNaN(t) ? undefined : t;
}
/** Everything in the library as one zip that can be added back later, dates included. */
export function packAll(list: Saved[]): Uint8Array {
  const out: Record<string, Uint8Array> = {};
  for (const s of list) for (const [p, b] of open(s).original) out[`${fileName(s).replace(/\.zip$/, '')}/BACKUP/${p}`] = b;
  return zipSync(out, { level: 6 });
}

const done = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const finished = (t: IDBTransaction): Promise<void> => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error ?? new Error('Saving was interrupted.')); });
const STORES = ['backups', 'waiting', 'written'] as const;

export class Library {
  #db: IDBDatabase;
  private constructor(db: IDBDatabase) { this.#db = db; db.onversionchange = () => db.close(); }

  static async open(name = 'jam'): Promise<Library> {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('backups', { keyPath: 'id' }); r.result.createObjectStore('waiting', { keyPath: 'unit' }); r.result.createObjectStore('written', { keyPath: 'unit' }); };
    return new Library(await done(r));
  }

  #all<T>(store: typeof STORES[number]): Promise<T[]> { return done(this.#db.transaction(store).objectStore(store).getAll() as IDBRequest<T[]>); }
  async #change(store: typeof STORES[number], f: (s: IDBObjectStore) => void): Promise<void> { const t = this.#db.transaction(store, 'readwrite', { durability: 'strict' }); f(t.objectStore(store)); await finished(t); }

  async list(): Promise<Saved[]> { return (await this.#all<Saved>('backups')).sort((a, b) => b.takenAt - a.takenAt || b.id.localeCompare(a.id)); }

  /**
   * Saves a backup, then reads it back from storage and compares it. If the newest backup of that unit is identical, that
   * one is returned instead of keeping two copies.
   */
  async add(backup: Backup, info: { takenAt: number; from: Saved['from']; note?: string }): Promise<{ saved: Saved; isNew: boolean }> {
    const unit = backup.unit.id, files = backup.restoreFiles(), match = (s: Saved): boolean => { const f = open(s).original; return f.size === files.size && [...files].every(([p, b]) => { const x = f.get(p); return !!x && same(x, b); }); };
    const list = (await this.list()).filter((s) => s.unit === unit);
    // A drive always shows the unit as it is now, so only its newest backup counts as "the same". A file can match any date.
    const twin = (info.from === 'file' ? list : list.slice(0, 1)).find(match);
    if (twin) return { saved: twin, isNew: false };
    const saved: Saved = { id: `${unit}-${info.takenAt}-${Math.random().toString(36).slice(2, 8)}`, unit, takenAt: info.takenAt, note: info.note ?? '', from: info.from, zip: pack(files) };
    await this.#change('backups', (s) => s.add(saved));
    const back = await done(this.#db.transaction('backups').objectStore('backups').get(saved.id) as IDBRequest<Saved | undefined>);
    if (!back || !match(back)) throw new Error('The backup couldn’t be saved in this browser.');
    return { saved, isNew: true };
  }
  async setNote(id: string, note: string): Promise<void> {
    await this.#change('backups', (s) => { const r = s.get(id) as IDBRequest<Saved | undefined>; r.onsuccess = () => { if (r.result) s.put({ ...r.result, note: note.trim().slice(0, 200) }); }; });
  }
  remove(id: string): Promise<void> { return this.#change('backups', (s) => s.delete(id)); }

  waiting(): Promise<Waiting[]> { return this.#all('waiting'); }
  setWaiting(unit: UnitId, changes: Change[]): Promise<void> { return this.#change('waiting', (s) => changes.length ? s.put({ unit, changes } satisfies Waiting) : s.delete(unit)); }

  written(): Promise<Written[]> { return this.#all('written'); }
  setWritten(w: Written): Promise<void> { return this.#change('written', (s) => s.put(w)); }
  clearWritten(unit: UnitId): Promise<void> { return this.#change('written', (s) => s.delete(unit)); }
}
