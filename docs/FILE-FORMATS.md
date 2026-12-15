# Pattern files

All four units store patterns as plain ASCII text: `KEY<TAB>= value`, one per line, `\n` endings. Header settings come first, then numbered step lines whose value is a list of `NAME=number`. All 272 files from a real set of units round-trip byte for byte.

**Checked** means it was compared against every file in that set or against Roland's manual. **Inferred** means it fits the files but nobody has confirmed it on a unit.

| | T-8 | J-6 | S-1 | P-6 |
|---|---|---|---|---|
| Files | `BASS/PTN_BANK01/T8_BASS_PTN01_01.PRM` and `RHYTHM/…/T8_RHYTHM_…` | `J6_PTN01.PRM` to `64` | `S1_PTN1-01.PRM` to `4-16` | `P6_PTN1-01.PRM` to `4-16` |
| Lines | 34 bass, 36 drums | 87 | 689 | 768 |
| Slots in a backup | Always 64 | Always 64 | Always 64 | Only stored patterns (inferred) |
| Banks | 4 of 16 | 8 of 8 | 4 of 16 | 4 of 16 |

`TEMPO` is beats per minute times 100 (checked). The T-8 stores no tempo in its patterns.

## T-8

Bass: `LENGTH` (1 to 32), `TRIPLET` (always 0, unknown), then `STEP n = STATE NOTE ACCENT SLIDE`. `STATE` is 0 rest, 1 note, 2 hold. Notes 12 to 72 seen.

Drums: `LENGTH`, `SCALE` (always 1, unknown), `SHUFFLE` (0 to 200 seen), `FLAM` (20 or 36 seen), then 32 steps of eight five-character cells:

    AC=170AA   1 on · 7 velocity · 0 sub step · A chance · A sub-step chance

`A` is ten. Velocity and chances are in tens of percent. Sub step: 0 off, 1 two hits, 2 three, 3 four, 4 flam. Tracks are `AC BD SD LT HT CY CH OH`. `LT` is the tom and `HT` the hand clap (inferred). `CY` has no sound on the T-8. `AC` accents the step.

Bass and drums have separate lengths and can drift against each other.

## J-6

`MEAS` is the number of steps used (checked against the last used step). `BEAT` 0 to 10 is the length of a step (the order is unknown). `SOUND` 0 to 63. `STYLE` and `VARIATION` are -1 when unset.

`BAR n`: `NOTE1`–`NOTE4` (-1 is empty), `TIE` 1 holds the previous chord, `STYLE`, `VARI` and `STYLE_SW` change the playing style from that step, and `GENRE`, `PAD_NUM`, `PAD_OCT` say which chord set, key and octave the chord came from. All three are stored from zero, and -1 means the notes were set another way.

The stored notes matched the manual's chord table for all 123 chords that name a set (checked). `CHORD_MODE` is unknown. `REVERV_TIME` is Roland's own spelling.

## S-1

113 settings, 64 `STEP_NOTE n` and 512 `STEP_MOTION id`.

- Steps hold four notes with velocity and gate length, plus `SUBSTEP` and `PROB` (0 to 10, tens of percent).
- Motion ids are step times ten plus a tick from 1 to 8. A lane is off when `MOTION_CCn` is -1. `PB=-32768` means no pitch bend.
- Most knobs are 0 to 255 in the file and 0 to 127 over MIDI. Convert only for display or MIDI, never through MIDI and back.
- `PRM1` to `PRM11`, and several menu orders, are unknown.

## P-6

Header settings (grain sound, effects, mutes), 64 `STEP_NOTE_SMPL`, 64 `STEP_NOTE_GRNL`, 512 `STEP_MOTION`.

- Sample steps have eight slots: `PARTn` is the pad, 0 (A1) to 47 (H6). `NOTEn` -1 is empty. A slot can name a pad and still be empty, so test the note.
- `MTn` is micro timing. Values from -25 to 58 were seen; the manual gives -50 to 99 percent.
- `PROBn` 0 to 47: 0 to 10 is tens of percent, 11 first time only, 12 all but the first, then 13 to 47 is every "A of B" from 1 of 2 to 8 of 8. This fits the manual's order and the highest value seen, but is **inferred**.
- Samples are not part of a pattern backup.
