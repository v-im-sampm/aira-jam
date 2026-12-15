# Jam

Follow `AGENTS.md` at the root of the repository. Start with `docs/STATUS.md` for what to do next.

When reviewing code, check these first, because a mistake can wipe someone's music:

- Pattern files are edited in place through `Prm`. Unknown keys, line order and line endings must survive byte for byte.
- Writes start from a backup read moments ago, and are read back and compared before the person is told to continue.
- Unexpected input stops with a clear message. It is never guessed around.
- No real `*.PRM` files, backup zips, Roland artwork or code from GPL or unlicensed projects.
- Claims about how the hardware behaves say whether they were checked on a real unit.
