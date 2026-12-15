# Architecture

One TypeScript codebase, built by Vite into a single HTML file. No server.

    src/core   file formats, drive access, library, transfer planning. Runs in Node.
    src/ui     Svelte 5 screens. state.svelte.ts holds all shared state.
    data       J-6 chord tables and playing styles, and the drum pattern book, with their licences
    test       core tests (node --test)      e2e   whole journeys (Playwright)
    design     approved mockups              tools  standalone helpers

## Core

| File | Job |
|---|---|
| `prm.ts` | Reads a pattern file and changes single values in the original text |
| `units.ts` | Facts about each unit: file names, line counts, buttons, MIDI channels, colour |
| `backup.ts` | Finds backups in a folder or zip. `Backup` holds the original bytes plus edits |
| `meaning.ts` | What the numbers mean: drum steps, bass steps, chords, chances |
| `t8-play.ts` | Which sounds a T-8 step makes, and when |
| `t8-book.ts` | Fits patterns from the book to the T-8's drums, and suggests tempos |
| `t8-generate.ts` | Drum styles, bass lines and musical keys |
| `summary.ts` | Small pictures of patterns and plain-words differences |
| `drive.ts` | Reads `BACKUP`, writes `RESTORE`, reads it back and compares |
| `transfer.ts` | `Change` (a waiting pattern with its own bytes) and `plan()`, which works out a write before it happens |
| `library.ts` | IndexedDB: backups as zips, waiting changes, the last write |

## How a write flows

1. Choosing a pattern makes a `Change`, saved in the `waiting` store. It carries its own copy of the pattern, so deleting a backup can't break it.
2. Transfer reads the unit's `BACKUP` folder and saves it in the library. `Library.add` reads it back from storage and compares.
3. `plan(fresh, changes)` applies the changes to that fresh copy. It throws if any pattern would change that nobody asked for.
4. `writeDrive` fills `RESTORE`, clears leftovers from earlier restores, reads every file back and compares.
5. Only then does the app say which button to press. The written set is stored as the newest backup, so the library always shows what's on the unit.
6. "Check it" reads the unit again and compares with what was sent.

The P-6 backs up and restores in different modes, so its write has an extra restart step and asks for the drive twice.

## Playing

`player.svelte.ts` owns the clock. A worker wakes it every 20 ms, and it queues sounds or MIDI 110 ms ahead with exact times, so a busy page doesn't make playback stumble. It asks the editor for the current pattern at every step, so edits are heard straight away. `voices.ts` makes the stand-in sounds with Web Audio. Pressing Stop replaces the whole sound graph, which drops anything already queued.

## Browser support

Reading and writing a drive directly needs `showDirectoryPicker`: Chrome and Edge on a computer. It also works from a `file://` page. Elsewhere the app falls back to choosing the folder or zip and downloading a zip to copy across. The picker isn't allowed inside a cross-origin iframe, so the app can't be hosted in one.

## Storage

IndexedDB database `jam`, version 1: `backups`, `waiting`, `written`. Browsers can clear it, so the app asks for persistent storage and offers a zip of everything. If you change the shape, raise the version and migrate in `onupgradeneeded`.
