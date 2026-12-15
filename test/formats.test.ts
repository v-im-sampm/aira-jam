/** What the files mean, checked on every pattern of a backup from each unit. */
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Backup, checkWritten, differences } from '../src/core/backup.ts'; import { Prm } from '../src/core/prm.ts';
import { j6Chord, j6Length, j6Step, p6Chance, p6ChanceValue, p6Pad, setT8Hit, t8Bass, t8Hit, T8_DRUMS, type ChordSet } from '../src/core/meaning.ts';
import { DIRS as dirs, load } from './backups.ts';
/** The P-6 only backs up patterns it has stored, so its count varies. */
const count = { t8: 128, j6: 64, s1: 64, p6: load('p6').size } as const;
const lf = (b: Uint8Array) => Buffer.from(b).toString('latin1').split('\n');

for (const id of ['t8', 'j6', 's1', 'p6'] as const) {
  test(`${dirs[id]}: recognised, and every file is written back byte for byte`, () => {
    const b = Backup.from(load(id));
    assert.equal(b.unit.id, id); assert.equal(b.original.size, count[id]);
    for (const [path, bytes] of b.original) assert.deepEqual(Buffer.from(Prm.parse(bytes).toBytes()), Buffer.from(bytes), path);
    assert.deepEqual(checkWritten(b.original, b.restoreFiles()), []);
  });

  test(`${dirs[id]}: changing any one value changes only that value's line`, () => {
    const b = Backup.from(load(id)); let tried = 0;
    for (const [path, bytes] of b.original) {
      const before = lf(bytes), keys = Prm.parse(bytes).keys;
      for (let k = 0; k < keys.length; k += 7) {
        const p = Prm.parse(bytes), key = keys[k]!, raw = p.raw(key), name = /^(\w+)=-?\d+(?=\s|$)/.exec(raw)?.[1];
        if (name) p.setField(key, name, p.field(key, name) + 1); else if (/^-?\d+$/.test(raw)) p.set(key, Number(raw) + 1); else if (id === 't8') { const h = t8Hit(p, Number(key.slice(5)), 'BD'); setT8Hit(p, Number(key.slice(5)), 'BD', { ...h, velocity: h.velocity === 100 ? 0 : h.velocity + 10 }); } else continue;
        const after = lf(p.toBytes()), changed = after.flatMap((l, i) => l === before[i] ? [] : [i]);
        assert.equal(after.length, before.length); assert.equal(changed.length, 1, `${path} ${key}`); assert.ok(after[changed[0]!]!.startsWith(key + '\t= ')); tried++;
      }
    }
    assert.ok(tried > 100, String(tried));
  });
}

test('T-8: all 16,384 drum steps and 2,048 bass steps are understood', () => {
  const b = Backup.from(load('t8')); let hits = 0;
  for (let i = 0; i < 64; i++) {
    const r = b.read(i, 'rhythm'), s = b.read(i, 'bass'), was = r.toString();
    for (let n = 1; n <= 32; n++) { t8Bass(s, n); for (const d of T8_DRUMS) { const h = t8Hit(r, n, d); setT8Hit(r, n, d, h); hits++; } }
    assert.equal(r.toString(), was);
  }
  assert.equal(hits, 16384);
});

test('P-6: every chance value has a meaning and converts back; every pad exists', () => {
  const b = Backup.from(load('p6')); let n = 0;
  for (const [path, bytes] of b.original) for (const line of lf(bytes)) {
    for (const m of line.matchAll(/PROB\d?=(\d+)/g)) { assert.equal(p6ChanceValue(p6Chance(+m[1]!)), +m[1]!, path); n++; }
    for (const m of line.matchAll(/PART\d=(\d+)/g)) p6Pad(+m[1]!);
  }
  assert.ok(n > 1000);
});

test('J-6: the stored notes are the chord the manual gives for that set and key', () => {
  const sets = JSON.parse(readFileSync(new URL('../data/j6-chord-sets.json', import.meta.url), 'utf8')) as ChordSet[];
  const b = Backup.from(load('j6')); const miss = new Set<string>(); let same = 0, total = 0;
  for (let i = 0; i < 64; i++) { const p = b.read(i); for (let s = 1; s <= j6Length(p); s++) { const st = j6Step(p, s); if (!st.from || st.tie || !st.notes.length) continue; total++;
    const want = j6Chord(sets, st.from.set, st.from.key, st.from.octave).sort((a, c) => a - c).join(), got = [...st.notes].sort((a, c) => a - c).join();
    if (want === got) same++; else miss.add(`set ${st.from.set} key ${st.from.key} oct ${st.from.octave}: manual ${want} / file ${got}`); } }
  assert.deepEqual([...miss], [], `${same} of ${total} match`);
  assert.ok(total > 100);
});

test('copying a pattern to another slot touches only that slot', () => {
  for (const id of ['t8', 'j6', 's1'] as const) { const a = Backup.from(load(id)), b = Backup.from(load(id)); b.copyFrom(a, 0, 40); assert.deepEqual(b.changed, [40]); assert.deepEqual(differences(a, b), [40]); assert.equal(b.restoreFiles().size, count[id]); }
});
test('mixed-up units are refused', () => { assert.throws(() => Backup.from(load('j6')).copyFrom(Backup.from(load('s1')), 0, 0), /can't go on/); });
