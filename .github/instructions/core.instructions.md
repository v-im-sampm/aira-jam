---
applyTo: "src/core/**,test/**"
---
- No browser globals except in `library.ts` (IndexedDB) and types in `drive.ts`. Everything else must run in Node.
- Read and change files only through `Prm` and the helpers in `meaning.ts`. A setter must first read the old value, so it refuses to write over something it doesn't understand.
- Any new setter needs a test that changing one value changes exactly one line.
- Tests run on made-up files by default and on real ones with `BACKUPS=/path npm test`. Both must pass, so don't assert counts that depend on one person's backup.
