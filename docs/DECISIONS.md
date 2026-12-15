# Decisions

Agreed with the owner unless marked as ours.

| Decision | Why |
|---|---|
| Web app first, native shell last | Fastest way to something useful. iPhone browsers have no Web MIDI or folder access, so iPhone needs a shell (Tauri 2) |
| One unit connected at a time | The owner can't connect all four yet. Playing them together is the last phase |
| T-8 and J-6 editors, then S-1, then P-6 | Drums, bass and chords make a whole track. The S-1 already has a good free editor |
| TypeScript and Svelte, not the .NET port | An earlier port of T-8 Editor to the browser works but downloads 6 MB, draws on a canvas and is too small for phones |
| MIT licence | See sources below |
| The four-unit screen is called Jam, not Rig | Owner's choice |
| Edit the original text in place (ours) | Nothing the app doesn't understand can be lost |
| Always write a full set (ours) | Roland doesn't say what a partial restore does |
| No drag-and-drop of drives (ours) | The folder picker gives write access and works from a file on disk |

## Where facts and code came from

| Project | Licence | Use |
|---|---|---|
| [T-8 Editor](https://github.com/wcmCloud/Roland-Aira-Compact-T8) | MIT or GPL-3 | T-8 format; code may be reused under MIT with notice |
| [j6-chords](https://github.com/nicc/j6-chords) | MIT | Chord tables and styles in `data/` |
| [Pocket Operations](https://shittyrecording.studio/) via [Pocket Patterns](https://github.com/darosh/pocket-patterns) | CC BY (2019 edition) and MIT | 170 drum patterns in `data/`, with credit in the app and the README. The later editions say only "some rights reserved", so don't add patterns from them without checking |
| [PyP6](https://github.com/j0kerpack/Roland-P6-sample-manager) and the [HomoHabilis fork](https://github.com/HomoHabilis/Roland-P6-files-manager) | MIT | P-6 formats and sample limits; reusable with notice |
| [rp6](https://github.com/mono4loop/rp6) | MIT | P-6 MIDI behaviour |
| [Synths](https://github.com/russellyvr/Synths) | MIT | S-1 findings checked on hardware |
| [RolandStuff](https://github.com/liotier/RolandStuff) | Public domain | J-6 files and measurements |
| [S1Utility](https://github.com/denzlobin/S1Utility) | GPL-3 | **Facts only, no code** |
| [S-1 Grid](https://github.com/pzuzarte/s1-grid), [Song Grid](https://github.com/pzuzarte/song-grid), [j6reader](https://github.com/sa48k/j6reader) | None | **Facts and ideas only, no code** |
