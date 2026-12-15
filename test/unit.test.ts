import test from 'node:test'; import assert from 'node:assert/strict';
import { Prm } from '../src/core/prm.ts'; import { Backup, checkWritten, recognise } from '../src/core/backup.ts'; import { readFileSync } from 'node:fs'; import { j6Chord, noteName, noteNumber, p6Chance, p6ChanceValue, p6Pad, type ChordSet } from '../src/core/meaning.ts';
const enc = (s: string) => new TextEncoder().encode(s);
test('keeps CRLF, spacing, unknown lines and a missing last newline', () => {
  for (const t of ['A\t= 1\r\nB = x y\r\n', 'A=1', 'A\t= 1\n\n# note\nZZ\t= NEW=5 OLD=-1\n']) assert.equal(Prm.parse(enc(t)).toString(), t);
  const p = Prm.parse('A\t= 1\r\nB\t= NOTE1=1 NOTE11=2\r\n'); p.set('A', 12); p.setField('B', 'NOTE1', -1); assert.equal(p.toString(), 'A\t= 12\r\nB\t= NOTE1=-1 NOTE11=2\r\n');
});
test('refuses damaged input and values that would corrupt a file', () => {
  assert.throws(() => Prm.parse('')); assert.throws(() => Prm.parse('A=1\0')); assert.throws(() => Prm.parse('A=1\nA=2'), /twice/);
  const p = Prm.parse('A\t= 1\nB\t= X=1\n');
  for (const v of [NaN, 1.5, Infinity, 'a\nb', '', 'é']) assert.throws(() => p.set('A', v)); assert.throws(() => p.set('C', 1)); assert.throws(() => p.setField('B', 'Y', 1)); assert.throws(() => p.setField('B', 'X', NaN));
  assert.equal(p.toString(), 'A\t= 1\nB\t= X=1\n');
});
test('P-6 chance values follow the order the manual lists them in', () => {
  assert.deepEqual(p6Chance(10), { kind: 'percent', percent: 100 }); assert.deepEqual(p6Chance(11), { kind: 'first' }); assert.deepEqual(p6Chance(13), { kind: 'cycle', turn: 1, of: 2 }); assert.deepEqual(p6Chance(47), { kind: 'cycle', turn: 8, of: 8 });
  for (let v = 0; v <= 47; v++) assert.equal(p6ChanceValue(p6Chance(v)), v); assert.throws(() => p6Chance(48)); assert.throws(() => p6Chance(-1));
});
test('names', () => { assert.equal(noteName(60), 'C4'); assert.equal(noteNumber('A4'), 69); assert.equal(noteNumber('Db5'), 73); assert.equal(noteNumber('Cb4'), 59); assert.equal(p6Pad(0), 'A1'); assert.equal(p6Pad(47), 'H6'); });
test('an incomplete backup is refused, and a written drive is compared', () => {
  const f = new Map([['J6_PTN01.PRM', enc('A\t= 1\n')]]); assert.equal(recognise(f).unit.id, 'j6'); assert.throws(() => Backup.from(f), /lines instead|incomplete/); assert.throws(() => recognise(new Map([['x.txt', enc('')]])), /No T-8/);
  const g = new Map([['a', enc('1')], ['b', enc('2')]]); assert.deepEqual(checkWritten(g, new Map([['a', enc('1')], ['b', enc('3')], ['c', enc('')], ['P6_PTN2-01.PRM', enc('')]])), ['b is different', "P6_PTN2-01.PRM shouldn't be there"]);
});
test('every chord in the J-6 tables can be read: 100 sets of 12, up to four notes each', () => {
  const sets = JSON.parse(readFileSync(new URL('../data/j6-chord-sets.json', import.meta.url), 'utf8')) as ChordSet[];
  assert.equal(sets.length, 100);
  for (const s of sets) { assert.equal(s.chords.length, 12); for (let k = 0; k < 12; k++) { const n = j6Chord(sets, s.set, k); assert.ok(n.length >= 1 && n.length <= 4 && n.every((x) => x >= 0 && x <= 127), `set ${s.set} key ${k}`); } }
});
