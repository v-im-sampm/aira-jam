/** Puts patterns from "Pocket Operations" by Paul Wenzel (CC BY) on the T-8. Credits: data/LICENSE-pocket-operations.txt. */
import { setT8Hit, T8_DRUMS, t8Hit, type T8Drum, type T8Hit } from './meaning.ts';
import type { Prm } from './prm.ts';

export type BookDrum = 'BD' | 'SN' | 'RS' | 'CL' | 'HC' | 'LT' | 'MT' | 'HT' | 'CH' | 'OH' | 'CY' | 'CB' | 'SH' | 'AC';
/** Steps are 1 to 16. "4.1" and "4.2" are the first and second half of step 4. */
export interface Bar { part?: string; rows: Partial<Record<BookDrum, (number | string)[]>> }
export interface Song { title: string; bars: Bar[] }
export interface Chapter { title: string; songs: Song[] }

/** The closest drum on the T-8, and how loud. Where two land on one step, the one listed first wins. */
const PLAYS: [BookDrum, T8Drum, number][] = [['AC', 'AC', 80], ['BD', 'BD', 80], ['SN', 'SD', 80], ['RS', 'SD', 50], ['CL', 'HT', 80], ['HC', 'HT', 80], ['LT', 'LT', 80], ['MT', 'LT', 70], ['HT', 'LT', 70], ['CB', 'LT', 50], ['OH', 'OH', 80], ['CH', 'CH', 80], ['CY', 'CH', 70], ['SH', 'CH', 40]];
const STAND_INS: Partial<Record<BookDrum, string>> = { RS: 'The rim is played by a quiet snare.', CB: 'The cowbell is played by the tom.', CY: 'The ride is played by the closed hat.', SH: 'The shaker is played by a quiet closed hat.' };
const OFF: T8Hit = { on: false, velocity: 0, subStep: 'off', chance: 100, subChance: 100 };

/** What's different from the book, in plain words. */
export function standIns(bars: Bar[]): string[] {
  const used = new Set(bars.flatMap((b) => Object.keys(b.rows) as BookDrum[])), out = [...used].flatMap((d) => STAND_INS[d] ?? []);
  if (['LT', 'MT', 'HT'].filter((d) => used.has(d as BookDrum)).length > 1) out.push('All the toms share the T-8’s one tom.');
  if (bars.some((b) => Object.values(b.rows).some((hits) => hits.some((h) => late(h, hits))))) out.push('A hit that falls between two steps is left out.');
  return out;
}
const late = (h: number | string, hits: (number | string)[]): boolean => typeof h === 'string' && h.endsWith('.2') && !hits.includes(h.replace('.2', '.1'));

/** Replaces the drums with up to two bars from the book. Swing, flam and the bass are left alone. */
export function useBars(p: Prm, bars: Bar[]): void {
  if (!bars.length || bars.length > 2) throw new Error('The T-8 holds one or two bars.');
  const grid = Object.fromEntries(T8_DRUMS.map((d) => [d, Array.from({ length: 32 }, () => OFF)])) as Record<T8Drum, T8Hit[]>;
  bars.forEach((bar, b) => {
    for (const [from, to, velocity] of PLAYS) { const hits = bar.rows[from] ?? []; for (const h of hits) {
      if (late(h, hits)) continue; const step = b * 16 + Math.floor(Number(h)) - 1; if (grid[to][step]!.on) continue;
      grid[to][step] = { ...OFF, on: true, velocity, subStep: typeof h === 'string' && hits.includes(h.replace('.1', '.2')) && h.endsWith('.1') ? '1/2' : 'off' };
    } }
  });
  for (const d of T8_DRUMS) for (let s = 1; s <= 32; s++) { t8Hit(p, s, d); setT8Hit(p, s, d, grid[d][s - 1]!); }
  p.set('LENGTH', bars.length * 16);
}

/** Usual tempos. The book gives none ("bring your own BPM"), so these are Jam's, and chapters without a clear one have none. */
const TEMPOS: Record<string, number> = { House: 124, Electro: 128, 'Hip Hop': 90, 'Miami Bass': 130, 'Funk And Soul': 100, 'Drum And Bass': 174, 'Afro-Cuban': 100, Dub: 75, Rock: 120,
  Footwork: 160, Trap: 140, Techno: 132, Dubstep: 140, 'Dubstep — Ratcheted': 140, 'UK Garage': 132, 'Synth Wave': 100, 'Slow Deep House': 112, Reggaeton: 95, Steppers: 130 };
export const bookTempo = (chapter: string, song: string): number | undefined => TEMPOS[song] ?? TEMPOS[chapter];
