/** Whole journeys with a pretend drive: back up, change, write, check. */
import 'fake-indexeddb/auto';
import test from 'node:test'; import assert from 'node:assert/strict';
import { Backup, differences, findBackups } from '../src/core/backup.ts'; import { readDrive, writeDrive } from '../src/core/drive.ts';
import { dateIn, fileName, Library, open, pack, packAll, unpack } from '../src/core/library.ts'; import { describe, ranges, settingName, summarise } from '../src/core/summary.ts';
import { notAsWritten, plan, takeChange } from '../src/core/transfer.ts'; import { UNITS, UNIT_IDS } from '../src/core/units.ts';
import { DIRS as dirs, load } from './backups.ts'; import { FakeDir } from './fake-drive.ts';
const b = (id: keyof typeof dirs): Backup => Backup.from(load(id));
/** The unit in drive mode. The P-6 shows BACKUP and RESTORE in different modes. */
const drive = (x: Backup, mode: 'both' | 'restore' = 'both'): FakeDir => { const d = new FakeDir(x.unit.name); if (mode === 'both') for (const [p, v] of x.restoreFiles()) d.put(`BACKUP/${p}`, v); d.items.set('RESTORE', new FakeDir('RESTORE', d.fault)); return d; };
const restored = (d: FakeDir): Map<string, Uint8Array> => (d.items.get('RESTORE') as FakeDir).all();

for (const id of UNIT_IDS) test(`${dirs[id]}: back up, copy 1-2 over 1-1, write, and only 1-1 differs`, async () => {
  const unit = b(id), d = drive(unit), read = await readDrive(d); assert.equal(read.unit.id, id);
  const fresh = new Backup(id, read.files), p = plan(fresh, [takeChange(fresh, 1, 0, 0)]);
  assert.deepEqual(p.changed, [0]); assert.equal(p.files.size, unit.original.size);
  const target = id === 'p6' ? drive(unit, 'restore') : d; let last = [0, 0]; await writeDrive(target, UNITS[id], p.files, (a, t) => { last = [a, t]; }); assert.equal(last[0], last[1]);
  const now = new Backup(id, new Map(restored(target)));
  assert.deepEqual(differences(unit, now), [0]); assert.deepEqual(notAsWritten(p.after, now), []); assert.deepEqual(notAsWritten(p.after, unit), [0]);
  if (target === d) assert.deepEqual(differences(unit, new Backup(id, (await readDrive(d)).files)), [], 'BACKUP is never touched');
});

test('edits made on the unit since the last backup are kept, and pointed out when a write replaces them', () => {
  const old = b('j6'), unit = b('j6'); unit.copyFrom(old, 4, 2); unit.copyFrom(old, 5, 3);
  const p = plan(new Backup('j6', unit.restoreFiles()), [takeChange(old, 0, 3, 0)], old);
  assert.deepEqual(differences(old, p.after), [2, 3]); assert.deepEqual(p.changed, [3]); assert.deepEqual(p.movedOn, [3]);
});
test('a change that matches what is there already changes nothing', () => { const x = b('s1'), p = plan(x, [takeChange(x, 3, 3, 0)]); assert.deepEqual([p.changed, p.alreadyThere], [[], [3]]); });
test('P-6: a pattern can go in an empty slot', async () => {
  const x = b('p6'), p = plan(x, [takeChange(x, 0, 20, 0)]); assert.deepEqual(p.changed, [20]); assert.equal(p.files.size, 17);
  const d = drive(x, 'restore'); await writeDrive(d, UNITS.p6, p.files); assert.ok(restored(d).has('P6_PTN2-05.PRM')); assert.ok(summarise(p.after, 20).picture.cells.length);
});
test('a pattern from one unit is refused by another', () => { assert.throws(() => plan(b('s1'), [takeChange(b('j6'), 0, 0, 0)])); });

test('faults during a write are always reported', async () => {
  const x = b('j6');
  let d = drive(x); d.fault.failAfter = 10; await assert.rejects(writeDrive(d, UNITS.j6, x.original), /unplugged/);
  d = drive(x); d.fault.corrupt = 'J6_PTN40.PRM'; await assert.rejects(writeDrive(d, UNITS.j6, x.original), /J6_PTN40\.PRM is different/);
  d = drive(x); await assert.rejects(writeDrive(d, UNITS.s1, b('s1').original), /That’s the J-6, not the S-1/); assert.equal(restored(d).size, 0);
  d = drive(x); d.items.delete('RESTORE'); await assert.rejects(writeDrive(d, UNITS.j6, x.original), /no RESTORE/);
  await assert.rejects(readDrive(new FakeDir('Documents')), /isn’t a unit/); d = new FakeDir('P-6'); d.items.set('BACKUP', new FakeDir('BACKUP')); await assert.rejects(readDrive(d), /still empty/);
});
test('leftovers from an earlier restore and macOS copies are cleared; other files are left alone', async () => {
  const x = b('p6'), d = drive(x, 'restore'), v = x.original.get('P6_PTN1-01.PRM')!; d.put('RESTORE/P6_PTN3-01.PRM', v); d.put('RESTORE/._P6_PTN1-01.PRM', v); d.put('RESTORE/.DS_Store', v); d.put('RESTORE/mine.txt', v);
  await writeDrive(d, UNITS.p6, x.original); const left = [...restored(d).keys()].filter((k) => !x.original.has(k)).sort(); assert.deepEqual(left, ['.DS_Store', 'mine.txt']);
});

test('the library keeps a backup exactly, spots a repeat, and survives a round trip through one zip', async () => {
  const lib = await Library.open('t1'); const all = UNIT_IDS.map(b);
  for (const [i, x] of all.entries()) assert.equal((await lib.add(x, { takenAt: 1.7e12 + i * 1000, from: 'drive', note: 'first' })).isNew, true);
  assert.equal((await lib.add(b('t8'), { takenAt: 1.8e12, from: 'drive' })).isNew, false);
  const edited = b('t8'); edited.copyFrom(b('t8'), 0, 9); assert.equal((await lib.add(edited, { takenAt: 1.75e12, from: 'before write' })).isNew, true);
  // Back to the first state on the unit itself: a new dated backup, because the newest one differs.
  assert.equal((await lib.add(b('t8'), { takenAt: 1.76e12, from: 'drive' })).isNew, true);
  const list = await lib.list(); assert.equal(list.length, 6); assert.equal(list[0]!.takenAt, 1.76e12);
  for (const [i, id] of UNIT_IDS.entries()) { const s = list.findLast((x) => x.unit === id)!; assert.deepEqual(differences(open(s), all[i]!), []); }
  const found = findBackups(unpack(packAll(list))); assert.equal(found.length, 6);
  assert.deepEqual(found.map((f) => dateIn(f.root)).sort(), list.map((s) => Math.floor(s.takenAt / 1000) * 1000).sort());
  assert.equal(dateIn(fileName(list[0]!)), 1.76e12);
  await lib.setNote(list[0]!.id, ' before gig '); await lib.remove(list[1]!.id); const after = await lib.list(); assert.equal(after.length, 5); assert.equal(after[0]!.note, 'before gig');
  const c = [takeChange(all[0]!, 2, 3, 0)]; await lib.setWaiting('t8', c); assert.deepEqual((await lib.waiting())[0]!.changes[0]!.files.bass, c[0]!.files.bass); await lib.setWaiting('t8', []); assert.equal((await lib.waiting()).length, 0);
});
test('zips: BACKUP is preferred over RESTORE, several units are split, junk is ignored', () => {
  const j = new Map([...load('j6')].flatMap(([p, v]) => p.startsWith('BACKUP') ? [[`x/J-6/${p}`, v], [`x/J-6/${p.replace('BACKUP', 'RESTORE')}`, v], [`__MACOSX/x/J-6/${p}`, v]] as [string, Uint8Array][] : []));
  for (const [p, v] of load('s1')) j.set(`x/S-1/${p}`, v); j.set('notes.txt', new Uint8Array());
  assert.deepEqual(findBackups(j).map((f) => [f.unit.id, f.root, f.files.size]), [['j6', 'x/J-6/BACKUP/', 64], ['s1', 'x/S-1/BACKUP/', 64]]);
  assert.equal(unpack(pack(b('j6').original)).size, 64); assert.throws(() => unpack(new Uint8Array([1, 2, 3])));
});
test('every pattern can be drawn and described', () => {
  for (const id of UNIT_IDS) { const x = b(id); let full = 0; for (let i = 0; i < 64; i++) if (x.hasPattern(i)) { const s = summarise(x, i); if (!s.empty) full++; for (const [c, r] of s.picture.cells) assert.ok(c >= 0 && c < s.picture.cols && r >= 0 && r < s.picture.rows, `${id} ${i}`); for (const d of describe(x, 0, x, i)) assert.ok(d.name && (d.detail || d.to)); } assert.ok(full >= 1, dirs[id]); }
  assert.deepEqual(describe(b('s1'), 0, b('s1'), 0), []); assert.ok(describe(b('s1'), 1, b('s1'), 2).some((d) => d.name === 'Tempo' && d.to?.endsWith(' BPM'))); assert.ok(describe(b('t8'), 0, b('t8'), 1).some((d) => d.name === 'Drums'));
  assert.equal(ranges([1, 2, 3, 5, 6, 9]), '1 to 3, 5, 6, 9'); assert.equal(settingName('VCF_CUTOFF'), 'Filter cutoff'); assert.equal(settingName('PRM3'), 'Unidentified setting (PRM3)');
});
