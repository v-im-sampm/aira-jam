import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Backup } from '../src/core/backup.ts'; import { T8_DRUMS, t8Hit, type T8Drum } from '../src/core/meaning.ts'; import { bookTempo, standIns, useBars, type Bar, type Chapter } from '../src/core/t8-book.ts'; import { sampleBackup } from './fixtures.ts';
const book = JSON.parse(readFileSync(new URL('../data/pocket-operations.json', import.meta.url), 'utf8')) as Chapter[], all = book.flatMap((c) => c.songs.flatMap((s) => s.bars.map((bar) => ({ c, s, bar }))));
const base = Backup.from(sampleBackup('t8')), drums = () => base.read(0, 'rhythm'), steps = (p: ReturnType<typeof drums>, d: T8Drum): number[] => Array.from({ length: 32 }, (_, i) => i + 1).filter((s) => t8Hit(p, s, d).on);

test('the whole book is there: 20 chapters, 170 patterns, 247 bars', () => { assert.deepEqual([book.length, book.flatMap((c) => c.songs).length, all.length], [20, 170, 247]); });
test('every bar loads, and kick, snare, hats and accents land exactly where the book has them', () => {
  for (const { c, s, bar } of all) {
    const p = drums(), was = p.clone(); useBars(p, [bar]); const name = `${c.title}: ${s.title}`; assert.equal(p.int('LENGTH'), 16); assert.equal(p.raw('SHUFFLE'), was.raw('SHUFFLE')); assert.equal(p.keys.length, was.keys.length);
    const want = (d: keyof Bar['rows']): number[] => [...new Set((bar.rows[d] ?? []).filter((h) => typeof h === 'number' || h.endsWith('.1')).map((h) => Math.floor(Number(h))))].sort((a, b) => a - b);
    for (const [to, from] of [['BD', ['BD']], ['AC', ['AC']], ['OH', ['OH']], ['SD', ['SN', 'RS']], ['CH', ['CH', 'CY', 'SH']], ['HT', ['CL', 'HC']], ['LT', ['LT', 'MT', 'HT', 'CB']]] as const) assert.deepEqual(steps(p, to), [...new Set(from.flatMap((d) => want(d)))].sort((a, b) => a - b), `${name} ${to}`);
    assert.ok(T8_DRUMS.some((d) => steps(p, d).length), name);
  }
});
test('two bars make 32 steps, with the second after the first', () => { const amen = book.flatMap((c) => c.songs).find((s) => s.title === 'Amen Break')!; assert.equal(amen.bars.length, 4); const a = drums(), b = drums(), ab = drums(); useBars(a, [amen.bars[0]!]); useBars(b, [amen.bars[2]!]); useBars(ab, [amen.bars[0]!, amen.bars[2]!]); assert.equal(ab.int('LENGTH'), 32); for (const d of T8_DRUMS) assert.deepEqual(steps(ab, d), [...steps(a, d), ...steps(b, d).map((s) => s + 16)]); assert.throws(() => useBars(a, amen.bars)); });
test('half steps become repeats, and what is left out or swapped is said', () => {
  const find = (t: string, k = 0): Bar => book.flatMap((c) => c.songs).find((s) => s.title === t)!.bars[k]!, p = drums(); useBars(p, [find('Trap', 1)]); assert.equal(t8Hit(p, 1, 'CH').subStep, '1/2'); assert.equal(t8Hit(p, 2, 'CH').subStep, 'off'); assert.equal(t8Hit(p, 13, 'CH').subStep, '1/2'); assert.deepEqual(standIns([find('Trap', 1)]), []);
  const r = find('Dubstep — Ratcheted'); useBars(p, [r]); assert.equal(t8Hit(p, 2, 'SD').on, false); assert.equal(t8Hit(p, 3, 'SD').subStep, '1/2'); assert.deepEqual(standIns([r]), ['A hit that falls between two steps is left out.']);
  for (const { bar } of all) for (const [d, word] of [['CB', 'cowbell'], ['CY', 'ride'], ['RS', 'rim'], ['SH', 'shaker']] as const) assert.equal(standIns([bar]).some((x) => x.includes(word)), d in bar.rows);
});
test('tempos are playable, and chapters without a clear one have none', () => { for (const { c, s } of all) { const t = bookTempo(c.title, s.title); assert.ok(t === undefined || (t >= 60 && t <= 180)); } assert.equal(bookTempo('Drum And Bass', 'Jungle'), 174); assert.equal(bookTempo('Hip Hop', 'Trap'), 140); assert.equal(bookTempo('Drum Rolls', 'Drum Roll 1'), undefined); });
