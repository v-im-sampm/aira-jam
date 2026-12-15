# Working on Jam

Jam is a browser app that backs up, compares, edits and restores patterns on four Roland AIRA Compact units: T-8, J-6, S-1 and P-6. One unit is connected at a time. Everything runs in the browser and nothing is sent anywhere.

Read `docs/STATUS.md` first: it says what works, what is unproven and what to do next.

| Question | File |
|---|---|
| What's done, what's next | `docs/STATUS.md` |
| The full plan and each phase's finish line | `docs/ROADMAP.md` |
| How the code fits together | `docs/ARCHITECTURE.md` |
| What's in a pattern file | `docs/FILE-FORMATS.md` |
| Drive mode, restore steps, MIDI | `docs/HARDWARE.md` |
| Look, wording and the approved mockups | `docs/DESIGN.md`, `design/screens/` |
| Why things are the way they are | `docs/DECISIONS.md` |

## Commands

Node 22.18 or later (tests run TypeScript directly).

    npm ci
    npm run dev          # work on it
    npm run types        # TypeScript and Svelte checks; must be clean
    npm test             # core tests, about 20 seconds
    npx playwright install chromium   # once
    npm run test:e2e     # builds, then drives the real app in Chromium
    npm run check        # all of the above

`npm run build` makes `dist/index.html`, one self-contained file. The root `index.html` is source and can't be opened directly.

Set `CHROMIUM_PATH` to use a Chromium that is already installed.

## Rules that protect people's patterns

A mistake here can wipe music someone can't get back.

1. **Write back exactly what you didn't change.** `Prm` edits the original text in place. Never rebuild a file from parsed values, drop unknown keys, reorder lines or change line endings.
2. **Every write starts from a fresh backup** read from the unit and saved in the library. Changes are applied to that, never to an older copy.
3. **Every write is read back and compared** before the person is told to press the restore button.
4. **If anything is unexpected, stop.** A wrong line count, an unknown value or a different unit is an error with a clear message, not something to guess around.
5. **Say what isn't known.** Don't present an inferred meaning as fact in the app or the docs. `docs/FILE-FORMATS.md` marks which is which.
6. **You can't test on the hardware.** Only the owner has the units. Say "needs a hardware check" instead of claiming it works, and add it to the list in `docs/STATUS.md`.

## Never commit

- Real pattern files (`*.PRM`) or backup zips. They are private, and factory patterns belong to Roland. `test/fixtures.ts` makes up valid files instead.
- Roland logos, panel artwork, samples or manual text. Product names are fine for describing compatibility.
- Code from GPL or unlicensed projects. `docs/DECISIONS.md` lists which sources are facts-only.

## Code style

- TypeScript in strict mode, ES modules, explicit `.ts` in imports. Only syntax that can be erased (no enums or parameter properties), because Node runs the files directly.
- `src/core` has no interface code and no Svelte. It must run in Node.
- Svelte 5 runes. Replace state instead of mutating it where it is `$state.raw`.
- Lines are dense on purpose; match the file you're in. Comments explain why, not what.
- Few dependencies: only `fflate` ships to the browser besides Svelte's runtime. Ask before adding another.
- Error messages are read by musicians: say what happened and what to do, in plain words.

## Before you finish

1. `npm run check` passes.
2. New behaviour has a test. File and transfer logic goes in `test/`, whole journeys in `e2e/`.
3. Interface changes were looked at in a browser at 1440 and 390 pixels wide, and the accessibility checks pass.
4. `docs/STATUS.md` is up to date, and any new hardware question is listed there.
