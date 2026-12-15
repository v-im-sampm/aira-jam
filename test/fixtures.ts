/**
 * Made-up backups in the exact layout each unit writes, so every test runs without anyone's real patterns.
 * The key names and line counts are facts about the format; the notes are random. Nothing here comes from a unit.
 */
import { readFileSync } from 'node:fs';
import type { Files } from '../src/core/backup.ts';
import { j6Chord, type ChordSet } from '../src/core/meaning.ts';
import { PATTERNS, UNITS, type UnitId } from '../src/core/units.ts';

const words = (s: string): string[] => s.trim().split(/\s+/);
const S1 = words(`
  LENG SCALE TRANSPOSE LEVEL TEMPO SHUFFLE ARP_TYPE ARP_RATE
  MOTION_CC1 MOTION_CC2 MOTION_CC3 MOTION_CC4 MOTION_CC5 MOTION_CC6 MOTION_CC7 MOTION_CC8
  LFO_RATE LFO_WAVE_FORM VCO_MOD_DEPTH VCO_RANGE VCO_PULSE_WIDTH VCO_PWM_SOURCE VCO_PWM_LEVEL VCO_SAW_LEVEL
  VCO_SUB_LEVEL VCO_SUB_TYPE VCO_NOISE_LEVEL VCF_CUTOFF VCF_RESONANCE VCF_ENV_DEPTH VCF_MOD_DEPTH VCF_KEY_FOLLOW
  VCA_ENV_MODE ENV_TRG_MODE ENV_ATTACK ENV_DECAY ENV_SUSTAIN ENV_RELEASE ASSIGN_MODE CHORD_VOICE2_SW
  CHORD_VOICE3_SW CHORD_VOICE4_SW CHORD_VOICE2_KEY_SHIFT CHORD_VOICE3_KEY_SHIFT CHORD_VOICE4_KEY_SHIFT VCO_BEND_SENS VCF_BEND_SENS LFO_MOD_DEPTH
  PORTAMENTO_MODE PORTAMENTO_TIME NOISE_MODE LFO_MODE FINE_TUNE TEMPO_SYNC CHORUS DELAY_LEVEL
  DELAY_TIME DELAY_TEMPO DELAY_FEEDBACK DELAY_LOW_CUT DELAY_HIGH_CUT DELAY_SW REVERB_TYPE REVERB_TIME
  REVERB_LEVEL REVERB_PRE_DELAY REVERB_LOW_CUT REVERB_HIGH_CUT REVERB_DENSITY OSC_DRAW_SW OSC_DRAW_MULT OSC_DRAW_P1
  OSC_DRAW_P2 OSC_DRAW_P3 OSC_DRAW_P4 OSC_DRAW_P5 OSC_DRAW_P6 OSC_DRAW_P7 OSC_DRAW_P8 OSC_CHOP_TYPE
  OSC_CHOP_OVERTONE OSC_CHOP_COMB_TYPE OSC_CHOP_COMB OSC_CHOP_PWM OSC_CHOP_SAW OSC_CHOP_SUB OSC_CHOP_NOISE RISER_MODE
  RISER_SW RISER_CTRL RISER_BEAT RISER_RESO RISER_LEVEL DM_ASSIGN_X DM_ASSIGN_Y DM_ASSIGN_TAP
  DM_ASSIGN_FF DM_SENS_X DM_SENS_Y LFO_KEY_TRIG LFO_SYNC RISER_SHAPE PRM1 PRM2
  PRM3 PRM4 PRM5 PRM6 PRM7 PRM8 PRM9 PRM10
  PRM11`);
const J6 = words(`
  MEAS BEAT TRANSPOSE DSYNC LEVEL ACC_VELO SOUND TEMPO
  FILTER ENV DELAY REVERB RESONANCE ATTACK DELAY_TIME REVERV_TIME
  GENRE KEY SHUFFLE STYLE VARIATION STYLE_SW PTN_CHANGE`);
const P6 = words(`
  LENG SCALE TRANSPOSE LEVEL TEMPO SHUFFLE PART_MUTE RESERVED_PTN1
  PART_QUANTIZE RESERVED_PTN2 RESERVED_PTN3 MOTION_PRM1_PART MOTION_PRM1_PRM MOTION_PRM2_PART MOTION_PRM2_PRM MOTION_PRM3_PART
  MOTION_PRM3_PRM MOTION_PRM4_PART MOTION_PRM4_PRM MOTION_PRM5_PART MOTION_PRM5_PRM MOTION_PRM6_PART MOTION_PRM6_PRM MOTION_PRM7_PART
  MOTION_PRM7_PRM MOTION_PRM8_PART MOTION_PRM8_PRM GRANU_PHRASE GRANU_HEAD_POS GRANU_HEAD_SPEED GRANU_SIZE GRANU_GRAINS
  GRANU_SPREAD GRANU_START_MODE GRANU_REVERSE_PROB GRANU_TIME_KEYF GRANU_COARSE_TUNE GRANU_FINE_TUNE GRANU_DETUNE GRANU_LOFI_SW
  GRANU_LOFI GRANU_RESERVED GRANU_GENV_SHAPE GRANU_TENV_MODE GRANU_TENV_ATTACK GRANU_TENV_DECAY GRANU_TENV_SUSTAIN GRANU_TENV_RELEASE
  GRANU_TENV_TIME_KEYF GRANU_TVF_TYPE GRANU_TVF_CUTOFF GRANU_TVF_RESO GRANU_TVF_KEYF GRANU_TVF_VELO_SENS GRANU_TVF_DEPTH GRANU_TVA_SW
  GRANU_LEVEL GRANU_PAN_MODE GRANU_PAN GRANU_OUTPUT_SEL GRANU_SEND_DELAY GRANU_SEND_REVERB GRANU_RAND_TIMING GRANU_RAND_LEVEL
  GRANU_ALIGN_PHASE GRANU_ARP_SCALE GRANU_ARP_TYPE ASSIGN_MODE RESERVED_1 RESERVED_2 RESERVED_3 RESERVED_4
  RESERVED_5 RESERVED_6 RESERVED_7 RESERVED_8 RESERVED_9 RESERVED_10 RESERVED_11 RESERVED_12
  TEMPO_SYNC RESERVED_13 RESERVED_14 RESERVED_15 DELAY_SW DELAY_LEVEL DELAY_TIME DELAY_TEMPO
  DELAY_FEEDBACK DELAY_LOW_CUT DELAY_HIGH_CUT DELAY_FDBK_MODE REVERB_TYPE REVERB_TIME REVERB_LEVEL REVERB_PRE_DELAY
  REVERB_LOW_CUT REVERB_HIGH_CUT REVERB_DENSITY DELAY_TO_REVERB EFX_SW EFX_SEL MFX_TYPE EFX_CTRL1
  EFX_CTRL2 EFX_CTRL3 EFX_CTRL4 EFX_CTRL5 EFX_CTRL6 EFX_PRM1 EFX_PRM2 EFX_PRM3
  PRM1 PRM2 PRM3 PRM4 PRM5 PRM6 PRM7 PRM8
  PRM9 PRM10 PRM11 PRM12 PRM13 PRM14 PRM15 PRM16`);

/** The same numbers every run. */
function random(seed: number): (n: number) => number { let a = seed >>> 0; return (n) => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n); }; }
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
const line = (key: string, value: string | number): string => `${key}\t= ${value}\n`;
const header = (keys: string[], set: Record<string, string | number>): string => keys.map((k) => line(k, set[k] ?? 0)).join('');
const motion = (): string => range(64).flatMap((s) => range(8).map((t) => line(`STEP_MOTION ${s * 10 + t}`, `${range(8).map((m) => `M${m}=-1`).join(' ')} PB=-32768`))).join('');
const list49 = Array.from({ length: 49 }, (_, i) => `${i}=0`).join(' ') + ' ';

/** Patterns 1 to 16 hold notes. The J-6 and S-1 fill the rest with blanks; the T-8 has notes everywhere; the P-6 leaves the rest out. */
export function sampleBackup(id: UnitId): Files {
  const out: Files = new Map(), sets = JSON.parse(readFileSync(new URL('../data/j6-chord-sets.json', import.meta.url), 'utf8')) as ChordSet[];
  for (let i = 0; i < PATTERNS; i++) {
    const r = random(i * 7 + id.charCodeAt(0)), full = id === 't8' || i < 16, steps = [16, 32, 64, 8][i % 4]!, tempo = (90 + i * 3) * 100;
    if (id === 'p6' && !full) continue;
    for (const f of UNITS[id].files(i)) {
      let t = '';
      if (f.part === 'rhythm') {
        const cell = (on: boolean): string => on ? `1${words('4 7 A')[r(3)]}${r(8) ? 0 : 1 + r(4)}${r(9) ? 'A' : r(10)}A` : '000AA';
        t = header(words('LENGTH SCALE SHUFFLE FLAM'), { LENGTH: Math.min(32, steps), SCALE: 1, SHUFFLE: r(5) * 20, FLAM: 20 }) + range(32).map((s) => line(`STEP ${s}`, words('AC BD SD LT HT CY CH OH').map((d) => `${d}=${cell(r(4) === 0)}`).join(' '))).join('');
      } else if (f.part === 'bass') {
        t = header(words('LENGTH TRIPLET'), { LENGTH: Math.min(32, steps) }) + range(32).map((s) => line(`STEP ${s}`, `STATE=${r(3)} NOTE=${24 + r(36)} ACCENT=${r(2)} SLIDE=${r(2)}`)).join('');
      } else if (id === 'j6') {
        const set = sets[r(sets.length)]!;
        t = header(J6, full ? { MEAS: steps, BEAT: 4, TEMPO: tempo, LEVEL: 100, ACC_VELO: 127, SOUND: r(64), FILTER: 60 + r(60), STYLE: -1, VARIATION: -1 } : { MEAS: 16, TEMPO: 12000, LEVEL: 100, STYLE: -1, VARIATION: -1 })
          + range(64).map((s) => {
            const on = full && s <= steps && r(3) > 0, key = r(12), octave = r(6) ? 0 : -1, n = on ? j6Chord(sets, set.set, key, octave) : [];
            return line(`BAR ${s}`, `${range(4).map((k) => `NOTE${k}=${n[k - 1] ?? -1}`).join(' ')} STYLE=${on && s === 1 ? 3 : -1} VARI=${on && s === 1 ? 2 : -1} STYLE_SW=${on && s === 1 ? 1 : 0} TIE=0 CHORD_MODE=-1 PAD_NUM=${on ? key : -1} PAD_OCT=${on ? octave : 0} GENRE=${on ? set.set - 1 : -1}`);
          }).join('');
      } else if (id === 's1') {
        t = header(S1, { LENG: full ? steps : 16, SCALE: 1, LEVEL: 100, TEMPO: full ? tempo : 12000, VCO_SAW_LEVEL: 255, VCF_CUTOFF: full ? r(256) : 255, VCF_RESONANCE: full ? r(128) : 0, FINE_TUNE: 128, ...Object.fromEntries(range(8).map((k) => [`MOTION_CC${k}`, -1])) })
          + range(64).map((s) => line(`STEP_NOTE ${s}`, `${range(4).map((k) => full && s <= steps && r(k * 2) === 0 ? `NOTE${k}=${48 + r(30)} VELO${k}=${60 + r(60)} LENG${k}=${20 + r(80)}` : `NOTE${k}=-1 VELO${k}=0 LENG${k}=0`).join(' ')} SUBSTEP=0 PROB=10`)).join('') + motion();
      } else {
        const slots = (n: number, part: boolean, p: () => boolean): string => range(n).map((k) => { const on = p(); return `${part ? `PART${k}=${on ? r(48) : -1} ` : ''}NOTE${k}=${on ? 60 : -1} VELO${k}=${on ? 100 : 0} LENG${k}=${on ? 80 : 0} SUB${k}=0 PROB${k}=${on && !r(4) ? r(48) : 10} MT${k}=${on ? r(21) - 10 : 0}`; }).join('       ');
        t = header(P6, { LENG: steps, SCALE: 1, LEVEL: 100, TEMPO: tempo, PART_MUTE: list49, RESERVED_PTN1: list49, PART_QUANTIZE: list49, ...Object.fromEntries(range(8).flatMap((k) => [[`MOTION_PRM${k}_PART`, -1], [`MOTION_PRM${k}_PRM`, -1]])) })
          + range(64).map((s) => line(`STEP_NOTE_SMPL ${s}`, `${slots(8, true, () => s <= steps && !r(5))} RESERVED_STEP1=0 RESERVED_STEP2=0`)).join('') + range(64).map((s) => line(`STEP_NOTE_GRNL ${s}`, `${slots(4, false, () => s <= steps && !r(16))} RESERVED_STEP3=0 RESERVED_STEP4=0`)).join('') + motion();
      }
      out.set(`BACKUP/${f.path}`, new TextEncoder().encode(t));
    }
  }
  return out;
}
