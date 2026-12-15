/** Starting points for drums and bass. Each run varies, so pressing the button again gives something new. */
import { setT8Bass, setT8Hit, T8_DRUMS, type T8Drum } from './meaning.ts';
import type { Prm } from './prm.ts';

type Rows = Partial<Record<T8Drum, string>>;
/** One character a sixteenth: 1 to 9 is loudness, a dot is silence, a letter is a hit that only sometimes appears (a to i for 10 to 90 percent). */
const STYLES = {
  House: { shuffle: 0, rows: { BD: '9...9...9...9...', HT: '....8.......8...', CH: '4.5.4.5.4.5.4.5d', OH: '..7...7...7...7.', LT: '..........b....c' } },
  Techno: { shuffle: 0, rows: { BD: '9...9...9...9...', SD: '.......b......c.', HT: '....6.......6...', CH: '5353535353535353', OH: '..6...6...6...6.', LT: '..d..d..d.d..d..' } },
  'Hip-hop': { shuffle: 120, rows: { BD: '9......d..9..c..', SD: '....9.......9...', CH: '7.5.7.5c7.5.7.5c', OH: '..............e.' } },
  Electro: { shuffle: 0, rows: { BD: '9.....9...9..d..', SD: '....9.......9...', HT: '....6.......6..b', CH: '7.7.7.7.7.7.7c7c', OH: '..........7.....', LT: '.......c.....d.d' } },
  Breaks: { shuffle: 60, rows: { BD: '9.9.......99....', SD: '....9..4.4..9..d', CH: '7.7.7.7.7.7.7.7.', OH: '..........f.....' } },
  Reggae: { shuffle: 100, rows: { BD: '........9.......', SD: '........9.....b.', CH: '7.7.7.7.7.7.7.7.', OH: '..c.......7.....', HT: '........5.......' } },
} satisfies Record<string, { shuffle: number; rows: Rows }>;
export type Style = keyof typeof STYLES;
export const STYLE_NAMES = Object.keys(STYLES) as Style[];

const pick = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)]!;
export function generateDrums(p: Prm, style: Style, random: () => number = Math.random): void {
  const long = p.int('LENGTH'), { rows, shuffle } = STYLES[style] as { shuffle: number; rows: Rows };
  for (const drum of T8_DRUMS) for (let s = 1; s <= 32; s++) {
    const c = rows[drum]?.[(s - 1) % 16] ?? '.', maybe = c >= 'a' && c <= 'i', on = s <= long && (maybe ? random() * 10 < c.charCodeAt(0) - 96 : c !== '.');
    const base = maybe ? 4 + Math.floor(random() * 3) : Number(c) || 7, loud = base < 9 ? base + Math.floor(random() * 3) - 1 : base;
    // The last few hats sometimes roll, which keeps a loop from feeling copied.
    const roll = on && drum === 'CH' && s % 16 >= 13 && random() < 0.15;
    setT8Hit(p, s, drum, { on, velocity: on ? Math.min(10, Math.max(2, loud)) * 10 : 0, subStep: roll ? '1/2' : 'off', chance: 100, subChance: 100 });
  }
  p.set('SHUFFLE', shuffle);
}

export const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11] } as const;
export interface Key { root: number; scale: keyof typeof SCALES }
export const inKey = (note: number, k: Key): boolean => (SCALES[k.scale] as readonly number[]).includes(((note - k.root) % 12 + 12) % 12);

/** A bass line that leans on the root, moves by scale notes and leaves gaps. `busy` is 0 to 1. */
export function generateBass(p: Prm, key: Key, busy = 0.6, random: () => number = Math.random): void {
  const long = p.int('LENGTH'), scale = SCALES[key.scale], low = 33 + ((key.root - 9) % 12 + 12) % 12, degrees = [0, 0, 0, 0, 2, 4, 4, 6, 7];
  let playing = false;
  for (let s = 1; s <= 32; s++) {
    const strong = (s - 1) % 4 === 0, first = s === 1, r = random();
    if (s > long || !(first || r < (strong ? 0.35 + busy * 0.6 : busy * 0.6))) {
      const hold: boolean = s <= long && playing && random() < 0.2; setT8Bass(p, s, { kind: hold ? 'hold' : 'rest' }); playing = hold; continue;
    }
    const d = first ? 0 : pick(degrees, random), note = low + scale[d % 7]! + (d >= 7 ? 12 : 0) + (random() < 0.12 ? 12 : 0);
    setT8Bass(p, s, { kind: 'note', note, accent: strong && random() < 0.4, slide: random() < 0.18 }); playing = true;
  }
}
