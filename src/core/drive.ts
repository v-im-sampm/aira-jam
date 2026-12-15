/** Reads and writes a unit in drive mode through the browser's folder access. Everything written is read back and compared. */
import { checkWritten, isPatternFile, recognise, type Files } from './backup.ts';
import { UNITS, type Unit } from './units.ts';

/** The parts of the browser's directory handle this file uses, so tests can stand in for it. */
export interface Dir {
  readonly kind: 'directory'; readonly name: string;
  entries(): AsyncIterableIterator<[string, Dir | FileEntry]>;
  getDirectoryHandle(name: string, o?: { create?: boolean }): Promise<Dir>;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<FileEntry>;
  removeEntry(name: string, o?: { recursive?: boolean }): Promise<void>;
}
export interface FileEntry {
  readonly kind: 'file'; readonly name: string;
  getFile(): Promise<{ size: number; arrayBuffer(): Promise<ArrayBuffer> }>;
  createWritable(): Promise<{ write(b: Uint8Array<ArrayBuffer>): Promise<void>; close(): Promise<void>; abort(): Promise<void> }>;
}
export type Progress = (done: number, total: number) => void;

async function children(d: Dir): Promise<Map<string, Dir | FileEntry>> {
  const out = new Map<string, Dir | FileEntry>(); for await (const [name, e] of d.entries()) out.set(name.toUpperCase(), e); return out;
}
const dirIn = (m: Map<string, Dir | FileEntry>, name: string): Dir | undefined => { const e = m.get(name); return e?.kind === 'directory' ? e : undefined; };

export interface Drive { backup?: Dir; restore?: Dir }
/** Accepts the drive itself or a folder that holds it one level down. */
export async function openDrive(picked: Dir): Promise<Drive> {
  const top = await children(picked);
  for (const m of [top, ...await Promise.all([...top.values()].filter((e): e is Dir => e.kind === 'directory' && !/^(BACKUP|RESTORE)$/i.test(e.name)).slice(0, 12).map((d) => children(d).catch(() => new Map<string, Dir | FileEntry>())))]) {
    const backup = dirIn(m, 'BACKUP'), restore = dirIn(m, 'RESTORE');
    if (backup || restore) return { ...backup && { backup }, ...restore && { restore } };
  }
  throw new Error('That isn’t a unit’s drive: it has no BACKUP or RESTORE folder. Choose the drive itself, not a folder inside it.');
}

async function patternFiles(dir: Dir, depth = 3): Promise<{ path: string; file: FileEntry }[]> {
  const out: { path: string; file: FileEntry }[] = [];
  for await (const [name, e] of dir.entries()) {
    if (e.kind === 'file') { if (isPatternFile(name)) out.push({ path: name, file: e }); }
    else if (depth) for (const f of await patternFiles(e, depth - 1)) out.push({ path: `${name}/${f.path}`, file: f.file });
  }
  return out;
}
async function readFiles(dir: Dir, progress?: Progress): Promise<Files> {
  const list = await patternFiles(dir), out: Files = new Map();
  for (const [i, f] of list.entries()) { out.set(f.path, new Uint8Array(await (await f.file.getFile()).arrayBuffer())); progress?.(i + 1, list.length); }
  return out;
}

/** Reads the unit's BACKUP folder. */
export async function readDrive(picked: Dir, progress?: Progress): Promise<{ unit: Unit; files: Files }> {
  const { backup } = await openDrive(picked);
  if (!backup) throw new Error('This drive has no BACKUP folder. Restart the unit holding PLAY, then choose its drive again.');
  const files = await readFiles(backup, progress);
  if (!files.size) throw new Error('The BACKUP folder is still empty. Wait until the lights on the unit stop filling, then try again.');
  return recognise(files);
}

/** A drive that can be written to, checked to be the right unit as far as the drive can tell us. */
async function restoreFolder(picked: Dir, unit: Unit): Promise<Dir> {
  const { backup, restore } = await openDrive(picked);
  if (!restore) throw new Error(`This drive has no RESTORE folder. Restart the ${unit.name} holding ${unit.restoreHold}, then choose its drive again.`);
  for (const d of [backup, restore]) if (d) for (const f of await patternFiles(d)) {
    const owner = Object.values(UNITS).find((u) => recogniseName(u, f.path));
    if (owner && owner !== unit) throw new Error(`That’s the ${owner.name}, not the ${unit.name}. Nothing was written.`);
  }
  return restore;
}
const PREFIX: Record<Unit['id'], string> = { t8: 'T8_', j6: 'J6_', s1: 'S1_', p6: 'P6_' };
const recogniseName = (u: Unit, path: string): boolean => path.slice(path.lastIndexOf('/') + 1).toUpperCase().startsWith(PREFIX[u.id]);

/**
 * Fills the RESTORE folder and proves it by reading every file back. The unit changes nothing until its restore button
 * is pressed, so if this throws, the patterns on the unit are still as they were.
 */
export async function writeDrive(picked: Dir, unit: Unit, files: ReadonlyMap<string, Uint8Array>, progress?: Progress): Promise<void> {
  const restore = await restoreFolder(picked, unit), total = files.size * 2; let done = 0;
  for (const [path, bytes] of files) {
    const parts = path.split('/'), name = parts.pop()!; let dir = restore;
    for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
    const out = await (await dir.getFileHandle(name, { create: true })).createWritable();
    try { await out.write(Uint8Array.from(bytes)); await out.close(); } catch (e) { await out.abort().catch(() => {}); throw e; }
    progress?.(++done, total);
  }
  await tidy(restore, files);
  const back: Files = new Map();
  for (const f of await patternFiles(restore)) { back.set(f.path.toUpperCase(), new Uint8Array(await (await f.file.getFile()).arrayBuffer())); progress?.(Math.min(total, ++done), total); }
  const bad = checkWritten(files, back);
  if (bad.length) throw new Error(`The files on the drive don’t match what was sent (${bad[0]}${bad.length > 1 ? `, and ${bad.length - 1} more` : ''}).`);
}

/** Removes leftovers from an earlier restore and the hidden "._" copies macOS adds. Nothing else is touched. */
async function tidy(dir: Dir, keep: ReadonlyMap<string, Uint8Array>, at = ''): Promise<void> {
  for (const [name, e] of [...await children(dir)]) {
    if (e.kind === 'directory') await tidy(e, keep, `${at}${name}/`);
    else if (isPatternFile(name.replace(/^\._/, '').replace(/\.CRSWAP$/, '')) && !keep.has(at + name)) await dir.removeEntry(e.name);
  }
}


