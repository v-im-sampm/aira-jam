/** What the app knows about each unit: its files, how to switch it into drive mode, and what MIDI can reach. */
export type UnitId = 't8' | 'j6' | 's1' | 'p6';

export interface PatternFile { path: string; part: 'all' | 'bass' | 'rhythm' }
export interface Unit {
  id: UnitId; name: string; banks: number; perBank: number;
  /** Every file that makes up pattern `index` (0 to 63), relative to BACKUP or RESTORE. */
  files(index: number): PatternFile[];
  /** Lines in a well-formed file. A different count means a firmware change or a damaged file. */
  lines: Record<PatternFile['part'], number | undefined>;
  backupHold: string; restoreHold: string; restorePress: string;
  /** How long the unit's drive takes to appear, and how the unit shows that a restore has finished. From Roland's manuals. */
  driveWait: string; finished: string; finishedWord?: string;
  color: string;
  /** Matches the unit's USB MIDI port name. */
  port: RegExp;
  midi: { notes: { name: string; channel: number }[]; programChannel: number; liveSound: 'none' | 'some' | 'most' };
  /** Whether the unit leaves empty banks out of its backup. */
  partialBackup: boolean;
}

const two = (n: number): string => String(n).padStart(2, '0');
const at = (index: number, perBank: number): [number, number] => [Math.floor(index / perBank) + 1, index % perBank + 1];

export const UNITS: Record<UnitId, Unit> = {
  t8: {
    id: 't8', name: 'T-8', banks: 4, perBank: 16, lines: { all: undefined, bass: 34, rhythm: 36 }, partialBackup: false,
    files: (i) => { const [b, p] = at(i, 16); return (['bass', 'rhythm'] as const).map((part) => { const P = part.toUpperCase(); return { part, path: `${P}/PTN_BANK${two(b)}/T8_${P}_PTN${two(b)}_${two(p)}.PRM` }; }); },
    backupHold: 'PLAY', restoreHold: 'PLAY', restorePress: 'ACCENT',
    driveWait: 'about a minute', finished: 'the display says dOnE', finishedWord: 'dOnE', color: '#FF7D5C',
    port: /\bT-?8\b/i,
    midi: { notes: [{ name: 'Bass', channel: 2 }, { name: 'Drums', channel: 10 }], programChannel: 16, liveSound: 'none' },
  },
  j6: {
    id: 'j6', name: 'J-6', banks: 8, perBank: 8, lines: { all: 87, bass: undefined, rhythm: undefined }, partialBackup: false,
    files: (i) => [{ part: 'all', path: `J6_PTN${two(i + 1)}.PRM` }],
    backupHold: 'PLAY', restoreHold: 'PLAY', restorePress: 'CHORD',
    driveWait: 'about a minute', finished: 'the lights have completely stopped blinking', color: '#7CC7FF',
    port: /\bJ-?6\b/i,
    midi: { notes: [{ name: 'Chords', channel: 1 }], programChannel: 16, liveSound: 'none' },
  },
  s1: {
    id: 's1', name: 'S-1', banks: 4, perBank: 16, lines: { all: 689, bass: undefined, rhythm: undefined }, partialBackup: false,
    files: (i) => { const [b, p] = at(i, 16); return [{ part: 'all', path: `S1_PTN${b}-${two(p)}.PRM` }]; },
    backupHold: 'PLAY', restoreHold: 'PLAY', restorePress: 'HOLD',
    driveWait: '1 to 2 minutes', finished: 'the display says dOnE', finishedWord: 'dOnE', color: '#FFD84D',
    port: /\bS-?1\b/i,
    midi: { notes: [{ name: 'Synth', channel: 3 }], programChannel: 16, liveSound: 'most' },
  },
  p6: {
    id: 'p6', name: 'P-6', banks: 4, perBank: 16, lines: { all: 768, bass: undefined, rhythm: undefined }, partialBackup: true,
    files: (i) => { const [b, p] = at(i, 16); return [{ part: 'all', path: `P6_PTN${b}-${two(p)}.PRM` }]; },
    backupHold: 'PLAY', restoreHold: 'REC', restorePress: 'KYBD',
    driveWait: 'a few minutes', finished: 'the display says donE', finishedWord: 'donE', color: '#F7A8DA',
    port: /\bP-?6\b/i,
    midi: { notes: [{ name: 'Pads', channel: 11 }, { name: 'Grain synth', channel: 4 }], programChannel: 16, liveSound: 'some' },
  },
};
export const PATTERNS = 64;
/** "2-5" for index 20 of a unit with 16 patterns a bank. */
export const slotName = (u: Unit, index: number): string => at(index, u.perBank).join('-');
export const UNIT_IDS = ['t8', 'j6', 's1', 'p6'] as const satisfies readonly UnitId[];
