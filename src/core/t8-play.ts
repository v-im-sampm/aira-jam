/**
 * Turns a T-8 pattern into sounds to play, one step at a time.
 * How shuffle, flam and loudness are read follows T-8 Editor by wcmCloud (MIT). It is close to the unit, not exact.
 */
import { T8_DRUMS, t8Bass, t8Hit, type T8Drum, type T8Hit } from './meaning.ts';
import type { Prm } from './prm.ts';

export interface T8Pattern { drums: Prm; bass: Prm }
/** `at` and `length` are in steps. Velocity is MIDI's 1 to 127. */
export type T8Sound = { kind: 'drum'; drum: T8Drum; velocity: number; at: number } | { kind: 'bass'; note: number; velocity: number; at: number; length: number; slide: boolean };

const loudness = (v: number, accent: boolean): number => Math.min(127, 10 + Math.round(v * 0.9) + (accent ? 27 : 0));

/** The sounds one hit makes, repeats included. Loudness 0 is taken as silent; what the T-8 itself does there is unconfirmed. */
export function hitSounds(drum: T8Drum, h: T8Hit, o: { accent?: boolean; late?: number; flam?: number; random?: () => number } = {}): T8Sound[] {
  const { accent = false, late = 0, flam = 0.18, random = () => 0 } = o, out: T8Sound[] = [];
  if (!h.on || !h.velocity || random() * 100 >= h.chance) return out;
  const velocity = loudness(h.velocity, accent), hit = (at: number, v = velocity): void => { out.push({ kind: 'drum', drum, velocity: v, at }); };
  if (h.subStep === 'flam') { hit(late, Math.max(1, velocity >> 1)); hit(late + flam); }
  else { const times = h.subStep === 'off' ? 1 : Number(h.subStep[2]); for (let k = 0; k < times; k++) if (!k || random() * 100 < h.subChance) hit(late + k / times); }
  return out;
}
/** Sounds that start on step `n`, counted from zero since Play. Drums and bass each loop on their own length. */
export function t8Step(p: T8Pattern, n: number, random: () => number = Math.random): T8Sound[] {
  const out: T8Sound[] = [], long = p.drums.int('LENGTH'), bassLong = p.bass.int('LENGTH'), s = n % long + 1;
  const late = n % 2 ? p.drums.int('SHUFFLE') / 600 : 0, flam = p.drums.int('FLAM') / 200, accent = t8Hit(p.drums, s, 'AC').on;
  for (const drum of T8_DRUMS) {
    if (drum === 'AC' || drum === 'CY') continue; // AC only makes the step louder, and CY has no sound on the T-8
    out.push(...hitSounds(drum, t8Hit(p.drums, s, drum), { accent, late, flam, random }));
  }
  const at = (k: number) => t8Bass(p.bass, (n + k) % bassLong + 1), b = at(0);
  if (b.kind === 'note') {
    let held = 0; while (held < bassLong - 1 && at(held + 1).kind === 'hold') held++;
    const slide = b.slide && at(held + 1).kind === 'note';
    out.push({ kind: 'bass', note: b.note, velocity: b.accent ? 127 : 90, at: 0, length: slide ? held + 1.02 : held + 0.5, slide });
  }
  return out;
}
