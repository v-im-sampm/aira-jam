/** Small pictures and plain-words differences for the library. Reads only; never changes a pattern. */
import { same, type Backup } from './backup.ts';
import { T8_DRUMS, t8Bass, t8Hit } from './meaning.ts';
import type { Prm } from './prm.ts';

/** A drawing on a grid of `cols` by `rows`. Each cell is [column, row]. */
export interface Picture { cols: number; rows: number; cells: [number, number][] }
export interface Summary { empty: boolean; steps: number; bpm?: number; picture: Picture }

const PITCH_ROWS = 12;
/** Fits notes into a fixed number of rows: one row a semitone if they fit, otherwise squeezed. */
function pitches(steps: number[][]): [number, number][] {
  const all = steps.flat(); if (!all.length) return [];
  const lo = Math.min(...all), span = Math.max(Math.max(...all) - lo, PITCH_ROWS - 1);
  const seen = new Set<string>(), out: [number, number][] = [];
  steps.forEach((notes, x) => { for (const n of notes) { const y = PITCH_ROWS - 1 - Math.round((n - lo) / span * (PITCH_ROWS - 1)), k = `${x},${y}`; if (!seen.has(k)) { seen.add(k); out.push([x, y]); } } });
  return out;
}
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
const notes = (p: Prm, key: string, names: string[]): number[] => names.map((n) => p.field(key, n)).filter((n) => n >= 0);
const NOTES = ['NOTE1', 'NOTE2', 'NOTE3', 'NOTE4'];
const clampSteps = (n: number, max: number): number => Math.min(max, Math.max(1, n));

export function summarise(b: Backup, index: number): Summary {
  const id = b.unit.id;
  if (id === 't8') {
    const r = b.read(index, 'rhythm'), s = b.read(index, 'bass'), drums = T8_DRUMS.slice(1);
    const long = clampSteps(r.int('LENGTH'), 32), bass = clampSteps(s.int('LENGTH'), 32), cells: [number, number][] = [];
    for (const n of range(long)) drums.forEach((d, y) => { if (t8Hit(r, n, d).on) cells.push([n - 1, y]); });
    for (const n of range(bass)) if (t8Bass(s, n).kind !== 'rest') cells.push([n - 1, drums.length + 1]);
    return { empty: !cells.length, steps: Math.max(long, bass), picture: { cols: Math.max(long, bass), rows: drums.length + 2, cells } };
  }
  const p = b.read(index), bpm = p.int('TEMPO') / 100;
  if (id === 'p6') {
    const steps = clampSteps(p.int('LENG'), 64), rows = new Map<string, number[]>();
    const add = (row: string, x: number): void => { const r = rows.get(row); if (r) { if (r.at(-1) !== x) r.push(x); } else rows.set(row, [x]); };
    for (const n of range(steps)) {
      for (const i of [1, 2, 3, 4]) if (p.field(`STEP_NOTE_SMPL ${n}`, `NOTE${i}`) >= 0) add(String(p.field(`STEP_NOTE_SMPL ${n}`, `PART${i}`)).padStart(2, '0'), n - 1);
      if (notes(p, `STEP_NOTE_GRNL ${n}`, NOTES).length) add('grain', n - 1);
    }
    const order = [...rows.keys()].sort(), cells = order.flatMap((k, y) => rows.get(k)!.map((x): [number, number] => [x, y]));
    return { empty: !cells.length, steps, bpm, picture: { cols: steps, rows: Math.max(6, order.length), cells } };
  }
  const steps = clampSteps(p.int(id === 'j6' ? 'MEAS' : 'LENG'), 64), key = id === 'j6' ? 'BAR' : 'STEP_NOTE';
  const cells = pitches(range(steps).map((n) => notes(p, `${key} ${n}`, NOTES)));
  return { empty: !cells.length, steps, bpm, picture: { cols: steps, rows: PITCH_ROWS, cells } };
}

const WORDS: Record<string, string> = { VCF: 'filter', TVF: 'filter', VCO: 'oscillator', OSC: 'oscillator', VCA: 'amp', TVA: 'amp', ENV: 'envelope', TENV: 'envelope', GENV: 'grain envelope', GRANU: 'grain', LENG: 'length', MEAS: 'length', BEAT: 'step size',
  REVERV: 'reverb', RESO: 'resonance', PTN: 'pattern', SW: 'on/off', LFO: 'LFO', PWM: 'PWM', ARP: 'arpeggio', TRG: 'trigger', TRIG: 'trigger', SENS: 'sensitivity', VELO: 'velocity', ACC: 'accent', KEYF: 'key follow', CC: 'CC', DM: 'motion sensor', PROB: 'chance', SEL: 'select', MULT: 'multiply', POS: 'position', FF: 'freefall' };
/** "Filter cutoff" for VCF_CUTOFF. Settings nobody has identified keep the unit's own name. */
export function settingName(key: string): string {
  if (/^(PRM|RESERVED)/.test(key) || key.includes('RESERVED')) return `Unidentified setting (${key})`;
  const s = key.split('_').map((w) => WORDS[w] ?? w.toLowerCase().replace(/(\D)(\d+)$/, '$1 $2')).join(' ');
  return s[0]!.toUpperCase() + s.slice(1);
}
/** "1 to 4, 7" for [1,2,3,4,7]. */
export function ranges(n: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < n.length;) { let j = i; while (n[j + 1] === n[j]! + 1) j++; out.push(j > i + 1 ? `${n[i]} to ${n[j]}` : n.slice(i, j + 1).join(', ')); i = j + 1; }
  return out.join(', ');
}
export interface Difference { name: string; from?: string; to?: string; detail?: string }
const STEPS: Record<string, string> = { BAR: 'Chords', STEP_NOTE: 'Notes', STEP_NOTE_SMPL: 'Sample pads', STEP_NOTE_GRNL: 'Grain notes' };

/** What would change if pattern `bi` of `b` replaced pattern `ai` of `a`. */
export function describe(a: Backup, ai: number, b: Backup, bi: number): Difference[] {
  const out: Difference[] = [];
  for (const f of a.unit.files(ai)) {
    const x = a.read(ai, f.part), y = b.read(bi, f.part), steps = new Map<string, number[]>(); let motion = false;
    const prefix = f.part === 'bass' ? 'Bass ' : f.part === 'rhythm' ? 'Drum ' : '';
    for (const key of y.keys) {
      const now = x.has(key) ? x.raw(key) : '', next = y.raw(key); if (now === next) continue;
      const m = /^([A-Z_]+) (\d+)$/.exec(key);
      if (m?.[1] === 'STEP_MOTION') motion = true;
      else if (m) { const name = f.part === 'all' ? STEPS[m[1]!] ?? settingName(m[1]!) : f.part === 'bass' ? 'Bass' : 'Drums'; steps.set(name, [...steps.get(name) ?? [], Number(m[2])]); }
      else if (/=/.test(next)) out.push({ name: settingName(key), detail: 'changed' });
      else { const tempo = key === 'TEMPO', show = (v: string): string => tempo ? `${Number(v) / 100} BPM` : v; const name = settingName(key); out.push({ name: prefix ? prefix + name.toLowerCase() : name, from: show(now), to: show(next) }); }
    }
    out.unshift(...[...steps].map(([name, n]) => ({ name, detail: `${n.length === 1 ? 'step' : 'steps'} ${ranges(n)}` })));
    if (motion) out.push({ name: 'Recorded movement', detail: 'changed' });
  }
  return out;
}

/** Whether two patterns are stored identically. */
export function samePattern(a: Backup, ai: number, b: Backup, bi: number): boolean {
  if (!a.hasPattern(ai) || !b.hasPattern(bi)) return a.hasPattern(ai) === b.hasPattern(bi);
  return a.unit.files(ai).every((f) => same(a.read(ai, f.part).toBytes(), b.read(bi, f.part).toBytes()));
}
