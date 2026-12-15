import { Backup, findBackups, type Files } from '../core/backup.ts';
import { openDrive, readDrive, writeDrive, type Dir } from '../core/drive.ts';
import { dateIn, isZip, Library, open, pack, unpack, type Saved, type Written } from '../core/library.ts';
import { notAsWritten, plan, takeChange, type Change, type Plan } from '../core/transfer.ts';
import { PATTERNS, UNIT_IDS, UNITS, type Unit, type UnitId } from '../core/units.ts';

type Picker = (o: { id: string; mode: 'read' | 'readwrite' }) => Promise<Dir>;
const picker = (): Picker | undefined => (window as unknown as { showDirectoryPicker?: Picker }).showDirectoryPicker?.bind(window);
export const words = (e: unknown): string => { const m = e instanceof Error ? e.message : String(e); return /[.!?]$/.test(m) ? m : `${m}.`; };

class WrongUnit extends Error {}
export type Stage = 'start' | 'review' | 'restart' | 'press' | 'wait' | 'done' | 'checked';
export interface Flow { unit: UnitId; mode: 'back up' | 'write' | 'check'; stage: Stage; saved?: Saved; plan?: Plan; wrong?: number[]; handed?: boolean }
export type Screen = 'library' | 'edit' | 'transfer';

class State {
  ready = $state(false);
  broken = $state('');
  saved = $state.raw<Saved[]>([]);
  waiting = $state.raw<Partial<Record<UnitId, Change[]>>>({});
  written = $state.raw<Partial<Record<UnitId, Written>>>({});
  screen = $state<Screen>('library');
  unit = $state<UnitId>('t8');
  /** The pattern open in the editor. */
  slot = $state(0);
  /** Which backup the library shows for each unit. Undefined means the newest. */
  showing = $state<Partial<Record<UnitId, string>>>({});
  flow = $state.raw<Flow | undefined>();
  busy = $state.raw<{ what: string; done: number; total: number } | undefined>();
  error = $state('');
  notice = $state('');
  /** False in browsers that can't open a drive, such as Safari and Firefox. Files then go through the person's own hands. */
  direct = $state(!!picker());
  #lib!: Library;
  #drive?: Dir;
  #open = new Map<string, Backup>();

  async start(): Promise<void> {
    const route = (): void => { const [, s, u] = location.hash.split('/'); this.screen = s === 'transfer' || s === 'edit' ? s : 'library'; if (UNIT_IDS.includes(u as UnitId)) this.unit = u as UnitId; };
    route(); addEventListener('hashchange', route);
    try { this.#lib = await Library.open(); await this.reload(); this.ready = true; } catch (e) { this.broken = `This browser isn’t letting Jam keep backups. ${words(e)}`; return; }
    addEventListener('focus', () => { if (!this.busy) void this.reload(); });
    addEventListener('beforeunload', (e) => { if (this.busy) e.preventDefault(); });
  }
  async reload(): Promise<void> {
    const [saved, waiting, written] = await Promise.all([this.#lib.list(), this.#lib.waiting(), this.#lib.written()]);
    this.saved = saved; this.waiting = Object.fromEntries(waiting.map((w) => [w.unit, w.changes])); this.written = Object.fromEntries(written.map((w) => [w.unit, w]));
    for (const id of this.#open.keys()) if (!saved.some((s) => s.id === id)) this.#open.delete(id);
  }
  go(screen: Screen, unit: UnitId = this.unit): void { location.hash = `/${screen}/${unit}`; this.screen = screen; this.unit = unit; this.error = ''; }
  of(unit: UnitId): Saved[] { return this.saved.filter((s) => s.unit === unit); }
  backup(s: Saved): Backup { let b = this.#open.get(s.id); if (!b) this.#open.set(s.id, b = open(s)); return b; }

  // ---- Library ----
  async addFiles(list: File[]): Promise<void> {
    if (!list.length) return; this.error = ''; this.notice = '';
    const added: string[] = [], had: string[] = [], bad: string[] = [], loose: Files = new Map(); let looseDate = 0;
    const take = async (files: Files, date: number, name: string): Promise<void> => {
      const found = findBackups(files); if (!found.length) bad.push(`${name} has no patterns from these units in it.`);
      for (const f of found) try {
        const r = await this.#lib.add(new Backup(f.unit.id, f.files), { takenAt: dateIn(f.root) ?? date, from: 'file' }); (r.isNew ? added : had).push(f.unit.name); this.showing = { ...this.showing, [f.unit.id]: r.saved.id };
        if (added.length + had.length === 1) this.unit = f.unit.id;
      } catch (e) { bad.push(`${name}: ${words(e)}`); }
    };
    this.busy = { what: 'Adding backups', done: 0, total: list.length };
    for (const [i, f] of list.entries()) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      if (isZip(bytes)) { let files: Files | undefined; try { files = unpack(bytes); } catch { bad.push(`${f.name} couldn’t be opened as a zip file.`); } if (files) await take(files, dateIn(f.name) ?? f.lastModified, f.name); }
      else { loose.set(f.webkitRelativePath || f.name, bytes); looseDate = Math.max(looseDate, dateIn(f.webkitRelativePath) ?? 0); }
      this.busy = { what: 'Adding backups', done: i + 1, total: list.length };
    }
    if (loose.size) await take(loose, looseDate || Date.now(), 'That folder');
    this.busy = undefined; void navigator.storage?.persist?.().catch(() => {}); await this.reload();
    const names = (l: string[]): string => `${count(l.length, 'backup')} (${[...new Set(l)].join(', ')})`;
    const said = [added.length ? `Added ${names(added)}.` : '', had.length ? `Already in your library: ${names(had)}.` : ''].filter(Boolean).join(' ');
    this.notice = said; this.error = bad.join(' ');
    if (said) this.go('library');
    if (bad.length) this.error = bad.join(' ');
  }
  async note(s: Saved, text: string): Promise<void> { await this.#lib.setNote(s.id, text); await this.reload(); }
  async remove(s: Saved): Promise<void> { await this.#lib.remove(s.id); await this.reload(); }
  async queue(unit: UnitId, changes: Change[]): Promise<void> {
    const to = new Set(changes.map((c) => c.to)), all = [...(this.waiting[unit] ?? []).filter((c) => !to.has(c.to)), ...changes].sort((a, b) => a.to - b.to);
    await this.#lib.setWaiting(unit, all); await this.reload();
  }
  async unqueue(unit: UnitId, to?: number): Promise<void> { await this.#lib.setWaiting(unit, to === undefined ? [] : (this.waiting[unit] ?? []).filter((c) => c.to !== to)); await this.reload(); }
  async queueAll(s: Saved): Promise<void> {
    const b = this.backup(s);
    const list = Array.from({ length: PATTERNS }, (_, i) => i).filter((i) => b.hasPattern(i)).map((i) => takeChange(b, i, i, s.takenAt));
    await this.queue(s.unit, list);
  }

  // ---- Transfer ----
  begin(unit: UnitId, mode: Flow['mode']): void { this.notice = ''; this.#drive = undefined; this.flow = { unit, mode, stage: 'start' }; this.go('transfer', unit); }
  quit(): void { this.flow = undefined; this.#drive = undefined; this.error = ''; }
  set(f: Partial<Flow>): void { if (this.flow) this.flow = { ...this.flow, ...f }; this.error = ''; }

  async #pick(unit: Unit, mode: 'read' | 'readwrite'): Promise<Dir | undefined> {
    const p = picker(); if (!p) { this.direct = false; return undefined; }
    try { return await p({ id: `jam-${unit.id}`, mode }); }
    catch (e) { const name = e instanceof DOMException ? e.name : ''; if (name === 'SecurityError') { this.direct = false; this.error = 'This page isn’t allowed to open drives here, so you’ll copy the files yourself.'; } else if (name !== 'AbortError') this.error = words(e); return undefined; }
  }
  /** Runs one step, showing progress, and turns any failure into a message. */
  async #run(what: string, job: (p: (done: number, total: number) => void) => Promise<void>, hint = ''): Promise<void> {
    if (this.busy) return; this.error = ''; this.busy = { what, done: 0, total: 0 };
    try { await job((done, total) => { this.busy = { what, done, total }; }); } catch (e) { this.error = words(e) + (e instanceof WrongUnit ? '' : hint); } finally { this.busy = undefined; }
  }

  /** Step 1: read what is on the unit now, and save it before anything else happens. */
  async readUnit(again = false): Promise<void> {
    const f = this.flow; if (!f) return; const unit = UNITS[f.unit];
    // The P-6 uses a different mode for writing, so there is no need to ask for write access yet.
    const d = again && this.#drive ? this.#drive : await this.#pick(unit, f.mode === 'write' && unit.backupHold === unit.restoreHold ? 'readwrite' : 'read'); if (!d) return;
    this.#drive = d;
    await this.#run(`Reading the ${unit.name}`, async (p) => { const r = await readDrive(d, p); await this.#took(r.unit, r.files); }, ` If the lights on the ${unit.name} are still filling, wait and try again.`);
  }
  async readByHand(list: File[]): Promise<void> {
    const f = this.flow; if (!f || !list.length) return; const unit = UNITS[f.unit];
    await this.#run(`Reading the ${unit.name}`, async () => {
      let files: Files = new Map(); for (const x of list) { const b = new Uint8Array(await x.arrayBuffer()); if (isZip(b)) files = new Map([...files, ...unpack(b)]); else files.set(x.webkitRelativePath || x.name, b); }
      const found = findBackups(files).sort((a, b) => b.files.size - a.files.size)[0]; if (!found) throw new Error('No patterns were found there. Choose the BACKUP folder on the drive.');
      await this.#took(found.unit, found.files);
    });
  }
  async #took(got: Unit, files: Files): Promise<void> {
    const f = this.flow!; const unit = UNITS[f.unit];
    if (got !== unit) throw new WrongUnit(`That’s the ${got.name}, not the ${unit.name}. Nothing was changed.`);
    const before = this.of(f.unit)[0], fresh = new Backup(f.unit, files), changes = this.waiting[f.unit] ?? [], expected = this.written[f.unit];
    const known = before && this.backup(before);
    const { saved } = await this.#lib.add(fresh, { takenAt: Date.now(), from: f.mode === 'write' ? 'before write' : 'drive' });
    void navigator.storage?.persist?.().catch(() => {});
    const wrong = f.mode === 'check' && expected ? notAsWritten(open({ unit: f.unit, zip: expected.expected }), fresh) : undefined;
    if (wrong && !wrong.length) await this.#lib.clearWritten(f.unit);
    await this.reload(); this.showing = { ...this.showing, [f.unit]: undefined };
    if (f.mode === 'write') this.flow = { ...f, stage: 'review', saved, plan: plan(fresh, changes, known) };
    else this.flow = { ...f, stage: f.mode === 'check' ? 'checked' : 'done', saved, ...wrong && { wrong } };
  }

  /** Step 2: write the RESTORE folder and prove it. The unit itself changes only when its button is pressed. */
  async writeUnit(): Promise<void> {
    const f = this.flow; if (!f?.plan) return; const unit = UNITS[f.unit], p = f.plan;
    const d = f.stage === 'restart' ? await this.#pick(unit, 'readwrite') : this.#drive; if (!d) return;
    await this.#run(`Writing to the ${unit.name}`, async (progress) => {
      await openDrive(d); await writeDrive(d, unit, p.files, progress); await this.#remember(f, p); this.set({ stage: 'press' });
    }, ` Don’t press ${unit.restorePress}. Nothing on the ${unit.name} has changed yet.`);
  }
  async #remember(f: Flow, p: Plan): Promise<void> { await this.#lib.setWritten({ unit: f.unit, at: Date.now(), expected: pack(p.files), changed: p.changed, safety: f.saved!.id }); await this.reload(); }
  /** For browsers that can't open drives: hand over a zip to copy across. */
  async writeByHand(): Promise<void> {
    const f = this.flow; if (!f?.plan) return; const p = f.plan;
    await this.#run('Preparing the files', async () => { await this.#remember(f, p); download(`${UNITS[f.unit].name} RESTORE.zip`, pack(p.files, '')); this.set({ handed: true }); });
  }
  async finished(): Promise<void> { const f = this.flow; if (!f?.plan) return;
    // The newest backup in the library should always be what is on the unit, so the written set is saved as one.
    await this.#lib.add(f.plan.after, { takenAt: Date.now(), from: 'after write' });
    await this.unqueue(f.unit); this.set({ stage: 'done' });
  }
}
export const app = new State();

export function download(name: string, bytes: Uint8Array): void {
  const url = URL.createObjectURL(new Blob([Uint8Array.from(bytes)], { type: 'application/zip' })), a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
const day = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }), dayYear = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }), time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
export function when(t: number): string {
  const d = new Date(t), now = new Date(), start = (x: Date): number => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), ago = Math.round((start(now) - start(d)) / 864e5);
  return `${ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : (d.getFullYear() === now.getFullYear() ? day : dayYear).format(d)}, ${time.format(d)}`;
}
export const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
