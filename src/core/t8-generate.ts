/** Starting points for drums and bass. Each run varies, so pressing the button again gives something new. */
import { setT8Bass, setT8Hit, t8Hit, type T8Hit } from './meaning.ts';
import type { Prm } from './prm.ts';

type Part = 'BD' | 'SD' | 'HT' | 'CH' | 'OH' | 'LT';
/**
 * Each style has several parts for every drum. A new pattern combines one of each, then adds its own changes, so there
 * are thousands of results per style. One character is a sixteenth: 1 to 9 is loudness and a dot is silence.
 */
interface Recipe { /** A usual tempo for the style, in beats a minute. */ bpm: number; swing: number[]; parts: Record<Part, string[]> }
const NONE = '................';
const STYLES = {
  House: { bpm: 124, swing: [0, 0, 20, 40], parts: {
    BD: ['9...9...9...9...', '9...9...9...9..5', '9...9...9..59...', '9...9..59...9...', '9..59...9...9.5.'],
    SD: [NONE, NONE, '..............3.', '.......3.....3..', '...3..3....3..3.'], HT: ['....8.......8...', '....8.......8..4', '....8..3....8...', '............8...', '....8.......8.4.'],
    CH: ['4.5.4.5.4.5.4.5.', '5455545554555455', '4..54..54..54..5', '5.655.655.655.65', NONE], OH: ['..7...7...7...7.', '..7...7...7...77', '..........7.....', '......7.......7.', '..7.......7.....'],
    LT: [NONE, '..........5..5..', '...5..5.........', '......5..5....5.', '.5....5....5....'] } },
  Techno: { bpm: 132, swing: [0, 0, 0, 20], parts: {
    BD: ['9...9...9...9...', '9...9...9...9.6.', '9...9...9.5.9...', '9..69...9..69...', '9...9..69...9.67'],
    SD: [NONE, '...3..3....3..3.', '......4.......4.', '..........4..4.4'], HT: ['....6.......6...', '............7...', '....6..3....6.3.', NONE],
    CH: ['5353535353535353', '..6...6...6...6.', '5.535.535.535.53', '.5.5.5.5.5.5.5.5', '6.36.36.36.36.36'], OH: ['..6...6...6...6.', '......6.......6.', '..............6.', NONE],
    LT: ['..4..4..4.4..4..', '4..4..4..4..4.4.', '...5...5...5...5', '5.5..5.5..5.5...', NONE] } },
  'Hip-hop': { bpm: 90, swing: [80, 100, 120, 140], parts: {
    BD: ['9......6..9.....', '9.9.......9..6..', '9..6......99....', '9.....9...9.....', '9.......9.9....6', '9..9..9...9.....'],
    SD: ['....9.......9...', '....9..3....9..3', '....9.......9.4.', '....9....3..9...'], HT: [NONE, NONE, '....5.......5...', '............6...'],
    CH: ['7.5.7.5.7.5.7.5.', '7.577.5.7.577.5.', '7575757575757575', '7..57..57..57.5.', '7.5.7.557.5.7.55'], OH: ['..............6.', '......6.........', '..........6.....', NONE],
    LT: [NONE, NONE, '.............5.5', '..........4.....'] } },
  Electro: { bpm: 128, swing: [0, 0, 0, 20], parts: {
    BD: ['9.....9...9.....', '9..9......9..9..', '9.....9.9.....9.', '9..9..9....9....', '9.......9..9..9.', '9.9....9..9.....'],
    SD: ['....9.......9...', '....9.......9..5', '....9..5....9...'], HT: [NONE, '....6.......6...', '....6......66...', '..............66'],
    CH: ['7.7.7.7.7.7.7.7.', '7757775777577757', '7.77.77.7.77.77.', '7575757575757575', '..7...7...7...7.'], OH: ['..........7.....', '......7.......7.', '..7.......7.....', NONE],
    LT: ['...5..5.......5.', '..........5.5.55', '.....5.5.....5.5', '5..5..5.5..5..5.', NONE] } },
  Breaks: { bpm: 130, swing: [0, 40, 60, 80], parts: {
    BD: ['9.9.......99....', '9.9....9..9.....', '9......9..9..9..', '9.9...9...9.9...', '9..9......9.9..9', '9.....9..9.9....'],
    SD: ['....9..4.4..9..4', '....9..3.3..9...', '....9....4..9.4.', '....9.4..4....9.', '....9..4....9.44'], HT: [NONE, NONE, '....4.......4...'],
    CH: ['7.7.7.7.7.7.7.7.', '7.777.7.7.777.7.', '7.7.7.7.7.7.7.77', '7575757575757575', '7..77..77.7.7.7.'], OH: [NONE, '..........6.....', '......6.........', '..............6.'],
    LT: [NONE, NONE, '.............5.5', '...........5.5.5'] } },
  Reggae: { bpm: 75, swing: [60, 80, 100, 120], parts: {
    BD: ['........9.......', '9...9...9...9...', '9.......9.......', '......6.9.......', '........9.....5.', '9.....5.9.....5.'],
    SD: ['........9.......', '........9..4....', '........9.....4.', '........9..3..3.'], HT: [NONE, '........5.......', '....4...........', '...4..4.........'],
    CH: ['7.7.7.7.7.7.7.7.', '7..77..77..77..7', '..7...7...7...7.', '7.5.7.577.5.7.5.', '7.757.757.757.75'], OH: ['..........7.....', '..............7.', '..7.......7.....', '......7.........', NONE],
    LT: [NONE, '............5.5.', '..........5.55.5', '......5...5.....'] } },
} satisfies Record<string, Recipe>;
export type Style = keyof typeof STYLES;
export const STYLE_NAMES = Object.keys(STYLES) as Style[];
export const styleTempo = (s: Style): number => STYLES[s].bpm;

const PARTS: Part[] = ['BD', 'SD', 'HT', 'CH', 'OH', 'LT'];
const OFF: T8Hit = { on: false, velocity: 0, subStep: 'off', chance: 100, subChance: 100 };
type Grid = Record<Part, T8Hit[]>;
const pick = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)]!;
const strike = (loud: number, random: () => number, more: Partial<T8Hit> = {}): T8Hit => ({ ...OFF, on: true, velocity: Math.min(10, Math.max(2, loud >= 9 ? loud : loud + Math.floor(random() * 3) - 1)) * 10, ...more });
const read = (p: Prm): Grid => Object.fromEntries(PARTS.map((d) => [d, Array.from({ length: p.int('LENGTH') }, (_, i) => t8Hit(p, i + 1, d))])) as Grid;

/** How different two patterns are in which hits play: 0 is the same, 1 shares nothing. Loudness doesn't count. */
export function difference(a: Prm, b: Prm): number {
  const x = read(a), y = read(b); let either = 0, differ = 0;
  for (const d of PARTS) for (let i = 0; i < Math.max(x[d].length, y[d].length); i++) { const p = x[d][i]?.on ?? false, q = y[d][i]?.on ?? false; if (p || q) either++; if (p !== q) differ++; }
  return either ? differ / either : 0;
}

function build(style: Style, long: number, busy: number, random: () => number): Grid {
  const { parts } = STYLES[style] as Recipe, chosen = Object.fromEntries(PARTS.map((d) => [d, pick(parts[d], random)])) as Record<Part, string>;
  // The second bar often swaps one part, so 32 steps aren't the same bar twice.
  const swap = pick(['BD', 'CH', 'OH', 'LT', 'SD'] as const, random), second = { ...chosen, [swap]: pick(parts[swap], random) };
  const g = Object.fromEntries(PARTS.map((d) => [d, Array.from({ length: long }, (_, i): T8Hit => {
    const c = (i < 16 ? chosen : second)[d][i % 16]!, loud = Number(c) || 0, strong = i % 4 === 0;
    if (loud) return loud < 7 && !strong && random() < (1 - busy) * 0.6 ? OFF : strike(loud, random, loud < 7 && random() < 0.2 ? { chance: 50 + 10 * Math.floor(random() * 4) } : {});
    // Quiet extra hits between the main ones, more of them when it's busier.
    const extra = { BD: 0.05, SD: 0.09, HT: 0, CH: 0.16, OH: 0, LT: 0.07 }[d] * busy * 1.6; return !strong && random() < extra ? strike(d === 'BD' ? 6 : 3, random, { chance: pick([60, 80, 100], random) }) : OFF;
  })])) as Grid;
  if (random() < 0.15 + busy * 0.45 && long >= 8) { // a fill at the end
    const drum = pick(['SD', 'LT'] as const, random), from = long - pick([2, 3, 4], random);
    for (let i = from; i < long; i++) if (random() < 0.8) g[drum][i] = strike(4 + Math.round((i - from) * 1.5), random, i === long - 1 && random() < 0.4 ? { subStep: pick(['1/2', '1/3'], random) } : {});
  }
  if (random() < 0.2 + busy * 0.4) { const i = pick(g.CH.map((h, k) => h.on ? k : -1).filter((k) => k % 4 > 1).concat(-1), random); if (i >= 0) g.CH[i] = { ...g.CH[i]!, subStep: pick(['1/2', '1/2', '1/3', '1/4'], random) }; }
  tidy(g); return g;
}
/** The T-8's hats are one instrument, so an open hat replaces a closed one. Something always plays near the start. */
function tidy(g: Grid): void { g.OH.forEach((h, i) => { if (h.on) g.CH[i] = OFF; }); if (!PARTS.some((d) => g[d].some((h) => h.on))) g.BD[0] = { ...OFF, on: true, velocity: 90 }; }
function write(p: Prm, g: Grid): void { for (const d of PARTS) for (let s = 1; s <= 32; s++) setT8Hit(p, s, d, g[d][s - 1] ?? OFF); for (let s = 1; s <= 32; s++) { setT8Hit(p, s, 'CY', OFF); setT8Hit(p, s, 'AC', s <= g.BD.length && (s - 1) % 8 === 0 && g.BD[s - 1]!.on ? { ...OFF, on: true, velocity: 70 } : OFF); } }

/** A new drum pattern, clearly different from the one it replaces. `busy` is 0 to 1. */
export function generateDrums(p: Prm, style: Style, busy = 0.6, random: () => number = Math.random): void {
  const before = p.clone(), long = p.int('LENGTH'); let best: Prm | undefined, far = -1;
  for (let k = 0; k < 24 && far < 0.5; k++) { const next = p.clone(); write(next, build(style, long, busy, random)); const d = difference(before, next); if (d > far) { far = d; best = next; } }
  for (let s = 1; s <= 32; s++) p.set(`STEP ${s}`, best!.raw(`STEP ${s}`));
  p.set('SHUFFLE', pick(STYLES[style].swing, random));
}
/** Keeps the pattern but adds, drops or moves a few hits. The first beat and the loudest hits stay put. */
export function varyDrums(p: Prm, random: () => number = Math.random): void {
  const before = p.clone(), g = read(p), long = p.int('LENGTH'), hits = PARTS.reduce((n, d) => n + g[d].filter((h) => h.on).length, 0);
  // In proportion, so a sparse pattern isn't rewritten. A moved hit counts twice, so the sparsest ones only gain or lose hits.
  const goal = Math.min(5, Math.max(1, Math.round(hits * (0.12 + random() * 0.1)))), moves = hits > 5;
  for (let k = 0, done = 0; k < 200 && done < goal; k++) {
    const d = pick(PARTS, random), i = Math.floor(random() * long), h = g[d][i]!, used = g[d].some((x) => x.on); if (i === 0 || !used) continue;
    // Hats share an instrument, so adding one on top of the other would quietly remove it.
    const other = d === 'OH' ? 'CH' : d === 'CH' ? 'OH' : undefined, clash = (k: number): boolean => !!other && !!g[other][k]?.on;
    if (h.on) { if (hits < 4 || h.velocity >= 90 && random() < 0.8) continue; const to = i + (random() < 0.5 ? 1 : -1); g[d][i] = OFF; if (moves && random() < 0.6 && to > 0 && to < long && !g[d][to]!.on && !clash(to)) g[d][to] = h; done++; }
    else if (!clash(i) && random() < 0.5) { g[d][i] = strike(d === 'BD' ? 7 : 4, random); done++; }
  }
  tidy(g); for (const d of PARTS) g[d].forEach((h, i) => setT8Hit(p, i + 1, d, h));
  if (difference(before, p) === 0) { const i = Math.min(long, 3); setT8Hit(p, i, 'CH', t8Hit(p, i, 'CH').on ? OFF : { ...OFF, on: true, velocity: 50 }); }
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
