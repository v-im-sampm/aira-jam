/** What the numbers in the files mean. Each rule is checked against real backups in test/real.test.ts. */
import { Prm } from './prm.ts';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Middle C is C4 = 60, as on the units. */
export const noteName = (n: number): string => NAMES[((n % 12) + 12) % 12]! + (Math.floor(n / 12) - 1);
/** Reads sharps and flats: the J-6's chord tables use both. */
export const noteNumber = (name: string): number => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(name); if (!m) throw new Error(`"${name}" isn't a note.`); return NAMES.indexOf(m[1]!) + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12; };

// ---- P-6: when a step plays -------------------------------------------------------------------------------------------
/** PROB 0-10 is a percentage in tens. 11 and 12 are first time only and all but the first. 13-47 are "time A of every B", 1 of 2 up to 8 of 8. */
export type Chance = { kind: 'percent'; percent: number } | { kind: 'first' } | { kind: 'notFirst' } | { kind: 'cycle'; turn: number; of: number };
export function p6Chance(v: number): Chance {
  if (v >= 0 && v <= 10) return { kind: 'percent', percent: v * 10 };
  if (v === 11) return { kind: 'first' };
  if (v === 12) return { kind: 'notFirst' };
  let k = v - 13;
  for (let of = 2; of <= 8 && k >= 0; of++) { if (k < of) return { kind: 'cycle', turn: k + 1, of }; k -= of; }
  throw new Error(`${v} isn't a chance setting this app knows.`);
}
export function p6ChanceValue(c: Chance): number {
  if (c.kind === 'percent') return Math.round(c.percent / 10);
  if (c.kind === 'first') return 11;
  if (c.kind === 'notFirst') return 12;
  if (c.of < 2 || c.of > 8 || c.turn < 1 || c.turn > c.of) throw new Error('That cycle isn’t possible on the P-6.');
  let v = 13; for (let of = 2; of < c.of; of++) v += of; return v + c.turn - 1;
}
/** Sample pads are numbered 0 (A1) to 47 (H6). */
export const p6Pad = (part: number): string => { if (part < 0 || part > 47) throw new Error(`There is no pad ${part}.`); return 'ABCDEFGH'[Math.floor(part / 6)]! + (part % 6 + 1); };

// ---- J-6: steps and chords ---------------------------------------------------------------------------------------------
export interface J6Step { notes: number[]; tie: boolean; style?: { style: number; variation: number }; from?: { set: number; key: number; octave: number } }
export interface ChordSet { set: number; genre: string; chords: { key: string; chord: string; notes: string[] }[] }

export const j6Length = (p: Prm): number => p.int('MEAS');
export function j6Step(p: Prm, step: number): J6Step {
  const k = `BAR ${step}`, f = (n: string) => p.field(k, n);
  const out: J6Step = { notes: [1, 2, 3, 4].map((i) => f(`NOTE${i}`)).filter((n) => n >= 0), tie: f('TIE') === 1 };
  if (f('STYLE_SW') === 1) out.style = { style: f('STYLE') + 1, variation: f('VARI') + 1 };
  if (f('PAD_NUM') >= 0 && f('GENRE') >= 0) out.from = { set: f('GENRE') + 1, key: f('PAD_NUM'), octave: f('PAD_OCT') };
  return out;
}
/** The notes a chord key plays, from the manual's chord tables. */
export const j6Chord = (sets: ChordSet[], set: number, key: number, octave = 0): number[] => {
  const c = sets.find((s) => s.set === set)?.chords[key];
  if (!c) throw new Error(`Chord set ${set} has no key ${key}.`);
  return c.notes.map((n) => noteNumber(n) + octave * 12);
};

// ---- T-8 ---------------------------------------------------------------------------------------------------------------
export type T8Bass = { kind: 'rest' } | { kind: 'hold' } | { kind: 'note'; note: number; accent: boolean; slide: boolean };
export function t8Bass(p: Prm, step: number): T8Bass {
  const k = `STEP ${step}`, s = p.field(k, 'STATE');
  return s === 0 ? { kind: 'rest' } : s === 2 ? { kind: 'hold' } : { kind: 'note', note: p.field(k, 'NOTE'), accent: p.field(k, 'ACCENT') === 1, slide: p.field(k, 'SLIDE') === 1 };
}
export function setT8Bass(p: Prm, step: number, b: T8Bass): void {
  const k = `STEP ${step}`, set = (n: string, v: number): void => p.setField(k, n, v);
  t8Bass(p, step); // refuse to write over something we couldn't read
  if (b.kind === 'note') { if (b.note < 12 || b.note > 96) throw new Error('The T-8 plays bass notes from C0 to C7.'); set('NOTE', b.note); }
  set('STATE', b.kind === 'rest' ? 0 : b.kind === 'hold' ? 2 : 1); set('ACCENT', b.kind === 'note' && b.accent ? 1 : 0); set('SLIDE', b.kind === 'note' && b.slide ? 1 : 0);
}
export const tempo = (p: Prm): number | undefined => p.has('TEMPO') ? p.int('TEMPO') / 100 : undefined;

/** One drum step, stored as five characters: on, velocity, sub step, chance, sub-step chance. `A` is ten. */
export interface T8Hit { on: boolean; velocity: number; subStep: 'off' | '1/2' | '1/3' | '1/4' | 'flam'; chance: number; subChance: number }
const SUB = ['off', '1/2', '1/3', '1/4', 'flam'] as const;
const DIGITS = '0123456789A';
export const T8_DRUMS = ['AC', 'BD', 'SD', 'LT', 'HT', 'CY', 'CH', 'OH'] as const;
export type T8Drum = typeof T8_DRUMS[number];
const drumPattern = (d: T8Drum): RegExp => new RegExp(`(^|\\s)${d}=([0-9A-Za-z]+)(?=\\s|$)`);
export function t8Hit(p: Prm, step: number, drum: T8Drum): T8Hit {
  const code = drumPattern(drum).exec(p.raw(`STEP ${step}`))?.[2] ?? '';
  const d = [...code].map((c) => DIGITS.indexOf(c));
  if (d.length !== 5 || d.includes(-1) || d[0]! > 1 || d[2]! > 4) throw new Error(`Step ${step} ${drum} is "${code}", which isn't a drum step this app knows.`);
  return { on: d[0] === 1, velocity: d[1]! * 10, subStep: SUB[d[2]!]!, chance: d[3]! * 10, subChance: d[4]! * 10 };
}
export function setT8Hit(p: Prm, step: number, drum: T8Drum, h: T8Hit): void {
  const ten = (n: number, what: string): string => { const i = n / 10; if (!Number.isInteger(i) || i < 0 || i > 10) throw new Error(`${what} has to be 0 to 100 in tens.`); return DIGITS[i]!; };
  const code = (h.on ? '1' : '0') + ten(h.velocity, 'Velocity') + SUB.indexOf(h.subStep) + ten(h.chance, 'Chance') + ten(h.subChance, 'Sub-step chance');
  t8Hit(p, step, drum); // refuse to write over something we couldn't read
  p.set(`STEP ${step}`, p.raw(`STEP ${step}`).replace(drumPattern(drum), (_, before: string) => `${before}${drum}=${code}`));
}
