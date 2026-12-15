# Design

`design/screens/` holds pictures of the approved mockups; `design/mockups/` holds their sources. The sources need claude.ai's design viewer, but their markup and scripts are readable. Match the look and the ideas, not every detail: the app has real data the mockups made up.

| Picture | Screen | Built |
|---|---|---|
| `Main`, `RigPhone` | Jam: all four units together | No, last phase |
| `EditorT8`, `EditorPhone` | T-8 editor | See `STATUS.md` |
| `EditorJ6`, `EditorP6` | J-6 and P-6 editors | No |
| `LiveS1` | S-1 live view, both ways over MIDI | No |
| `InspectorS1` | Every S-1 setting in the file | No |
| `SoundsS1` | 24 S-1 presets, line generator and a small synth. The source has a working Web Audio version | No |
| `Transfer` | Guided write | Yes |

The Library has no mockup. What's built is the design.

## Look

- Ground `#17151C`, light surface `#F6F3F8`, font Instrument Sans (bundled, no network request).
- One colour per unit: T-8 `#FF7D5C`, J-6 `#7CC7FF`, S-1 `#FFD84D`, P-6 `#F7A8DA`. A unit's screens are filled with its colour, with `#17151C` text.
- Big plain headings, round buttons, few borders, no shadows except on things that float.
- Original throughout: no copies of Roland's panels, fonts or logos.

## Words

- Written for someone new to synths. Say what a thing does, then its name.
- Sentence case. No exclamation marks, no em dashes, no jargon like "sync" or "commit".
- Unit button names stay in capitals, as printed: press ACCENT.
- Say what can't be done instead of showing a control that does nothing.

## Accessibility

WCAG 2.2 AA. Full keyboard use, 44 pixel targets, focus moves to the new heading when a step changes, and nothing relies on colour alone.
