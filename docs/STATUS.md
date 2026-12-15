# Status

Last updated December 15, 2026.

## Works

- **Library.** Add backups as zips or folders, or read a unit directly. Every pattern is drawn. Compare two dates, copy one pattern to another slot, put a whole backup back, add notes, export everything.
- **Transfer.** Guided back up, write and check for all four units, with a hand-copy route for browsers that can't open drives.
- **T-8 editor.** Drums and bass: loudness, chance, repeats, flam, accents, slides, holds, separate lengths, swing, undo. A drum generator with six styles, each with its usual tempo (set when you pick the style; the T-8 doesn't store tempo in a pattern), where each press gives a clearly different rhythm, a smaller "change a little", and a bass line generator that follows a key. Changes are kept automatically and wait for the next write.
- **Pattern book.** 170 credited drum patterns to browse, search, hear and load, one or two bars at a time. Says which drums were swapped because the T-8 doesn't have them.
- **T-8 playback.** Three ways: stand-in sounds in the browser, the T-8's own sounds over MIDI, or the T-8's own sequencer following Jam's clock.
- **Tests.** Core tests pass on made-up files and on a real set from all four units (272 files). Browser tests cover whole journeys on a pretend drive.

## Not proven

Writing to a unit hasn't been tried yet. The owner needs to check:

- [x] T-8 playback over USB works (owner, December 15, 2026). Which of the two modes wasn't said.
- [ ] T-8 sounds: do loudness, repeats and flam change what the T-8 plays? Jam sends the right notes, but how the T-8 responds to note loudness is unconfirmed.
- [ ] T-8: is a stored loudness of 0 really silent? Jam treats it that way.
- [ ] T-8: back up, copy a pattern to a spare slot, write, press ACCENT, then "Check it".
- [ ] The same on the J-6, S-1 and P-6.
- [ ] P-6: does a backup really leave out empty patterns? One real backup had 16 of 64.
- [ ] P-6: does a chance of `13` play on the first of every two passes?
- [ ] T-8 sounds: does the right drum play for each row (Tom and Clap are inferred), and do shuffle, flam and repeats feel close to the unit's own playback?
- [ ] Pattern book: do the swaps sound right on the T-8 (ride on the closed hat, rim on a quiet snare, cowbell on the tom)?
- [ ] T-8 sequencer: does it switch pattern, start, stay in time for 30 minutes and stop?
- [ ] Stand-in sounds: nobody has judged them by ear yet.
- [ ] Each unit: play a note and switch pattern with `tools/midi-check.html`.
- [ ] Chrome and Edge writing to the units' small drives on Windows and Mac.

## Next

1. Fix whatever the hardware checks above turn up.
2. The J-6 editor, from `design/screens/EditorJ6.png`. `data/j6-chord-sets.json` has every chord and `data/j6-styles.json` the playing styles. Add a `setJ6Step` beside `j6Step` in `src/core/meaning.ts`. `player.svelte.ts` is written for the T-8 and needs splitting so the J-6 can use its clock.
3. The S-1 live view and sounds. `design/mockups/SoundsS1.dc.html` has a working synth and 24 presets to port.
4. P-6 patterns, then samples.

## Known gaps

- The editor's key is remembered in the browser but isn't shared with other units yet.
- On a phone the step grid scrolls sideways. The mockup shows eight steps at a time instead.
- Older backups can be copied from but not opened in the editor.

## Ideas not agreed yet

- Host the built file on GitHub Pages so there's nothing to download.
- A light theme. The plan calls for one; only dark exists.
