# The units

## Drive mode

From Roland's manuals. A unit in drive mode can't play. Nothing on it changes until its restore button is pressed.

| | Hold at power-on to back up | To restore | Wait for the drive | After ejecting, press | Finished when |
|---|---|---|---|---|---|
| T-8 | PLAY | PLAY | about a minute | ACCENT | display says dOnE |
| J-6 | PLAY | PLAY | about a minute | CHORD | lights stop blinking |
| S-1 | PLAY | PLAY | 1 to 2 minutes | HOLD | display says dOnE |
| P-6 | PLAY | **REC** | a few minutes | KYBD | display says donE, about 5 minutes |

- Read `BACKUP`, write `RESTORE`. The T-8 keeps `BASS` and `RHYTHM` folders inside each.
- P-6 files can take minutes to appear after the drive does, so an early copy can be incomplete.
- Roland warns that switching off during a restore can damage the unit.
- A restore is assumed to replace all 64 patterns, so the app always writes a full set. On the P-6, slots missing from `RESTORE` are reported to stay as they are (from another project, not checked).

Manuals: [T-8](https://static.roland.com/manuals/T-8_manual_v102/eng/28312320.html), [J-6](https://static.roland.com/manuals/J-6_manual_v102/eng/26654319.html), [S-1](https://static.roland.com/manuals/s-1_manual_v102/eng/87294956.html), P-6 [back up](https://static.roland.com/manuals/p-6/en-US/124089099124687115.html) and [restore](https://static.roland.com/manuals/p-6/en-US/124478731124687627.html).

## MIDI

None of the units supports SysEx, so patterns can't be sent over MIDI and no unit can report its settings. All of them follow clock, start and stop when sync is Auto or USB, and switch pattern on program change 0 to 63 when receiving program changes is on.

| | Notes | Program change | Change its sound |
|---|---|---|---|
| T-8 | bass channel 2 (12 to 96), drums channel 10 | 16 | No |
| J-6 | channel 1, at pitch only with CHORD unlit | 16 | No |
| S-1 | channel 3 | 16 | Yes, list below |
| P-6 | pads channel 11, notes 48 (A1) to 95 (H6); grain channel 4 | 16 | Grain sound and effects only |

T-8 drum notes: kick 36, snare 38, clap 50, tom 47, closed hat 42, open hat 46.

### S-1 control changes

From [Roland's chart](https://static.roland.com/manuals/s-1_manual_v102/eng/87294690.html). The S-1 receives all of them and sends all but those marked *.

1 mod wheel*, 3 LFO rate, 5 portamento time, 10 pan*, 11 expression*, 12 LFO wave, 13 oscillator LFO, 14 range, 15 pulse width, 16 pulse width source, 17 LFO depth, 18 oscillator bend, 19 square level, 20 saw level, 21 sub level, 22 sub type, 23 noise level, 24 filter envelope, 25 filter LFO, 26 filter key follow, 27 filter bend, 28 amp envelope mode, 29 envelope trigger, 30 sustain, 31 portamento mode, 64 damper*, 65 portamento*, 71 resonance, 72 release, 73 attack, 74 cutoff, 75 decay, 76 fine tune, 77 transpose*, 78 noise mode, 79 LFO mode, 80 poly mode, 81 to 83 chord voices 2 to 4 on, 85 to 87 chord voices 2 to 4 pitch, 89 reverb time, 90 delay time, 91 reverb level, 92 delay level, 93 chorus, 102 draw multiply, 103 chop overtone, 104 chop comb, 105 LFO key trigger, 106 LFO sync, 107 draw on.

19 and 20 show as symbols in Roland's chart; square and saw come from other projects' hardware tests.

### P-6 control changes

On channel 4, from the rp6 project's hardware tests: 7 level, 10 pan, 12 filter type, 17 lo-fi, 71 resonance, 74 cutoff, 85 delay send, 86 reverb send, 88 grain source, 89 reverb time, 90 delay time, 91 reverb level, 92 delay level. Sample pad settings can't be reached.

## Sending a steady clock

Send each message with a timestamp about 100 ms ahead. Wake the page from a worker, because page timers slow down in hidden tabs. `tools/midi-check.html` does this and reports how close it came to running late.
