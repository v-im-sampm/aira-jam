# Status

Last updated December 15, 2026.

## Works

- **Library.** Add backups as zips or folders, or read a unit directly. Every pattern is drawn. Compare two dates, copy one pattern to another slot, put a whole backup back, add notes, export everything.
- **Transfer.** Guided back up, write and check for all four units, with a hand-copy route for browsers that can't open drives.
- **Tests.** Core tests pass on made-up files and on a real set from all four units (272 files). Browser tests cover whole journeys on a pretend drive.

## Not proven

Nobody has run this on a real unit yet. The owner needs to check:

- [ ] T-8: back up, copy a pattern to a spare slot, write, press ACCENT, then "Check it".
- [ ] The same on the J-6, S-1 and P-6.
- [ ] P-6: does a backup really leave out empty patterns? One real backup had 16 of 64.
- [ ] P-6: does a chance of `13` play on the first of every two passes?
- [ ] Each unit: play a note and switch pattern with `tools/midi-check.html`.
- [ ] Chrome and Edge writing to the units' small drives on Windows and Mac.

## Next

1. The T-8 editor, starting from `design/screens/EditorT8.png`.
2. Live playback through the connected unit. `tools/midi-check.html` has a working clock to start from.
3. The S-1 live view.

## Ideas not agreed yet

- Host the built file on GitHub Pages so there's nothing to download.
- A light theme. The plan calls for one; only dark exists.
