---
applyTo: "src/ui/**,e2e/**"
---
- Follow `docs/DESIGN.md`. The approved mockups are in `design/screens/`.
- Core logic stays in `src/core`. Components call `app` in `state.svelte.ts`.
- Text on a unit colour is always `#17151C`. Touch targets are at least 44 pixels high, and every control has a visible focus ring and a name.
- Never use colour as the only signal.
- Sentence case, plain words, no em dashes, no exclamation marks.
- Check new screens with `accessible(page)` in an end-to-end test.
