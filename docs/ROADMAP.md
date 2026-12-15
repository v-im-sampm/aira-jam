# Roadmap

Each phase ends with something to try on the hardware. The next starts when the owner is happy with it.

1. **Groundwork.** Done: formats, mockups. Open: the MIDI check in `tools/`.
2. **Library and safe transfer.** Built. *Done when* each unit takes a restored backup and plays exactly as before.
3. *T-8 playback is built; the S-1 live view isn't.* **Live playback and S-1 live view, one unit at a time.** The connected unit plays through its own sound. Modes: the app sends notes; the unit's own sequencer follows the app's clock; or the app's stand-in sounds with nothing plugged in. The S-1 view follows knobs both ways, shows a question mark for anything not yet known, draws the sound, follows pattern changes and keeps unsaved edits per pattern. *Done when* a unit stays in time for 30 minutes and the app and the S-1 agree after every knob move.
4. *The T-8 editor is built; the J-6 one isn't.* **T-8 and J-6 editors.** Step grids, generators, a shared key and tempo, stand-in sounds. *Done when* a pattern made in the app sounds the same after writing it to the unit.
5. **S-1, then P-6.** S-1 notes, full patch, 24 sound presets and a line generator. Then P-6 patterns and samples (trim, chop, stretch; 16-bit WAV, 5.9 seconds mono at 44.1 kHz). *Done when* both pass the same write-and-play test.
6. **Native shell.** iPhone first, then Windows and Mac. MIDI written for this app, because the existing Tauri plugin times notes with ordinary timers.
7. **Jam.** All four together: shared clock, pattern launching, scenes. Needs a powered USB hub.

## Targets

| Area | Target |
|---|---|
| First load | Under 500 KB compressed (CI checks it) |
| Time to usable | 1 second on a laptop, 2.5 on a mid-range phone |
| Tap to response | 50 ms |
| MIDI clock | 99% within 2 ms |
| Files | Untouched files identical byte for byte |
| Accessibility | WCAG 2.2 AA |
