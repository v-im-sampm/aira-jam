import test from 'node:test'; import assert from 'node:assert/strict';
import { Backup } from '../src/core/backup.ts'; import { setT8Bass, setT8Hit, t8Bass, t8Hit, T8_DRUMS } from '../src/core/meaning.ts';
import { generateBass, generateDrums, inKey, STYLE_NAMES } from '../src/core/t8-generate.ts'; import { t8Step } from '../src/core/t8-play.ts';
import { sampleBackup } from './fixtures.ts'; import { load } from './backups.ts';
const pattern = (i = 0) => { const b = Backup.from(sampleBackup('t8')); return { drums: b.read(i, 'rhythm'), bass: b.read(i, 'bass') }; };
const blank = () => { const p = pattern(); for (let s = 1; s <= 32; s++) { setT8Bass(p.bass, s, { kind: 'rest' }); for (const d of T8_DRUMS) setT8Hit(p.drums, s, d, { on: false, velocity: 0, subStep: 'off', chance: 100, subChance: 100 }); } p.drums.set('SHUFFLE', 0); p.drums.set('LENGTH', 16); p.bass.set('LENGTH', 16); return p; };
const hit = { on: true, velocity: 70, subStep: 'off', chance: 100, subChance: 100 } as const;

test('changing a bass step changes one line, and bad notes are refused', () => {
  const p = blank(), before = p.bass.toString().split('\n'); setT8Bass(p.bass, 5, { kind: 'note', note: 33, accent: true, slide: false });
  assert.equal(p.bass.toString().split('\n').filter((l, i) => l !== before[i]).length, 1); assert.deepEqual(t8Bass(p.bass, 5), { kind: 'note', note: 33, accent: true, slide: false });
  assert.throws(() => setT8Bass(p.bass, 5, { kind: 'note', note: 11, accent: false, slide: false })); assert.throws(() => setT8Bass(p.bass, 33, { kind: 'rest' }));
});
test('drums: loudness, accent, repeats, flam, shuffle and chance', () => {
  const p = blank(); setT8Hit(p.drums, 1, 'BD', hit); setT8Hit(p.drums, 2, 'CH', { ...hit, subStep: '1/3' }); setT8Hit(p.drums, 3, 'SD', { ...hit, subStep: 'flam' }); setT8Hit(p.drums, 4, 'OH', { ...hit, chance: 50 }); setT8Hit(p.drums, 5, 'BD', hit); setT8Hit(p.drums, 5, 'AC', hit);
  assert.deepEqual(t8Step(p, 0), [{ kind: 'drum', drum: 'BD', velocity: 73, at: 0 }]); assert.deepEqual(t8Step(p, 16), t8Step(p, 0)); assert.equal((t8Step(p, 4)[0] as { velocity: number }).velocity, 100);
  assert.deepEqual(t8Step(p, 1).map((e) => e.at), [0, 1 / 3, 2 / 3]); p.drums.set('SHUFFLE', 200); assert.equal(t8Step(p, 1)[0]!.at, 1 / 3);
  const f = t8Step(p, 2); assert.equal(f.length, 2); assert.ok(f[1]!.at > 0); assert.equal(t8Step(p, 3, () => 0.6).length, 0); assert.equal(t8Step(p, 3, () => 0.4).length, 1);
});
test('bass: holds lengthen a note, slides reach the next one, and it loops on its own length', () => {
  const p = blank(), note = { kind: 'note', note: 33, accent: false, slide: false } as const; p.bass.set('LENGTH', 3); setT8Bass(p.bass, 1, note); setT8Bass(p.bass, 2, { kind: 'hold' }); setT8Bass(p.bass, 3, { ...note, slide: true });
  assert.deepEqual(t8Step(p, 0), [{ kind: 'bass', note: 33, velocity: 90, at: 0, length: 1.5, slide: false }]); assert.deepEqual(t8Step(p, 1), []); const s = t8Step(p, 2)[0]!; assert.ok(s.kind === 'bass' && s.slide && s.length > 1); assert.equal(t8Step(p, 3).length, 1);
  p.bass.set('LENGTH', 32); for (let k = 2; k <= 32; k++) setT8Bass(p.bass, k, { kind: 'hold' }); const all = t8Step(p, 0)[0]!; assert.ok(all.kind === 'bass' && all.length === 31.5);
});
test('generated patterns are valid, in key, inside the length, and differ each time', () => {
  const key = { root: 9, scale: 'minor' } as const;
  for (const style of STYLE_NAMES) for (let k = 0; k < 20; k++) { const p = pattern(k % 4), n = p.drums.int('LENGTH'); generateDrums(p.drums, style); generateBass(p.bass, key, k / 20); let on = 0; for (let s = 1; s <= 32; s++) { for (const d of T8_DRUMS) if (t8Hit(p.drums, s, d).on) { on++; assert.ok(s <= n); } const b = t8Bass(p.bass, s); if (b.kind === 'note') assert.ok(inKey(b.note, key)); } assert.ok(on > 2, style); assert.notEqual(t8Bass(p.bass, 1).kind, 'rest'); }
  const a = pattern(), b = pattern(); generateBass(a.bass, key); generateBass(b.bass, key); assert.notEqual(a.bass.toString(), b.bass.toString());
});
test('every T-8 pattern can be played through', () => { const b = Backup.from(load('t8')); let n = 0; for (let i = 0; i < 64; i++) { const p = { drums: b.read(i, 'rhythm'), bass: b.read(i, 'bass') }; for (let s = 0; s < 64; s++) for (const e of t8Step(p, s)) { n++; assert.ok(e.velocity >= 1 && e.velocity <= 127 && e.at >= 0 && e.at < 2); } } assert.ok(n > 1000); });
