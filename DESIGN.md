---
name: TerraPrint
description: Client-side terrain-to-3D-print pipeline — map, mesh, multi-color export
colors:
  bg: "#0A0C0F"
  bg-deep: "#11151A"
  bg-well: "#0C0F13"
  surface: "#14181D"
  surface-2: "#1B2027"
  surface-hover: "#1C2128"
  bg-hover: "#222831"
  line: "#2D343D"
  line-soft: "#212830"
  ink-primary: "#E7E9EC"
  ink-2: "#C9CED5"
  ink-3: "#A3AAB4"
  ink-4: "#8B939E"
  ink-5: "#5E656F"
  accent: "#4BB8A4"
  accent-bright: "#66CDB8"
  accent-text: "#A9E7D9"
  accent-tint: "#102623"
  accent-tint-hover: "#14312C"
  accent-line: "#23564D"
  on-accent-fill: "#04130F"
  topo-water: "#2D6ABF"
  topo-lowland: "#C47F17"
  topo-forest: "#3D8C40"
  topo-alpine: "#C8C8C8"
  model-base: "#2B2D38"
  warning: "#E0B341"
  danger: "#E5705F"
  success: "#8CCB6A"
typography:
  wordmark:
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "14px"
    fontWeight: 600
  group-title:
    fontFamily: "'Inter', -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 600
  panel-kicker:
    fontFamily: "'Inter', -apple-system, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.08em"
  sub-head:
    fontFamily: "'Inter', -apple-system, sans-serif"
    fontSize: "10px"
    fontWeight: 500
    letterSpacing: "0.12em"
  label:
    fontFamily: "'Inter', -apple-system, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  button:
    fontFamily: "'Inter', -apple-system, sans-serif"
    fontSize: "12px"
    fontWeight: 500
  caption:
    fontFamily: "'Inter', -apple-system, sans-serif"
    fontSize: "10.5px"
    fontWeight: 400
  data:
    fontFamily: "'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace"
    fontSize: "12px"
    fontWeight: 400
  data-figure:
    fontFamily: "'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace"
    fontSize: "13px"
    fontWeight: 400
rounded:
  control: "4px"
  inner: "3px"
  dialog: "6px"
spacing:
  row: "8px"
  prop: "2px"
  section: "22px"
  group-pad: "16px"
components:
  button:
    background: "linear-gradient(180deg, #252B33, #1B2027)"
    borderColor: "#2E353E"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.control}"
    padding: "7px 13px"
    shadow: "inset 0 1px 0 rgba(255,255,255,.07), 0 1px 0 rgba(0,0,0,.55), 0 2px 5px -1px rgba(0,0,0,.5)"
  button-primary:
    background: "linear-gradient(180deg, #5ECAB5, #44AC98)"
    borderColor: "#3C9E8B"
    textColor: "{colors.on-accent-fill}"
    rounded: "{rounded.control}"
    padding: "7px 13px"
  input:
    backgroundColor: "{colors.bg-well}"
    borderColor: "{colors.line}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.control}"
    shadow: "inset 0 1px 2px rgba(0,0,0,.55)"
---

# Design System: TerraPrint

## 1. Overview

**The workbench.** A slate-black instrument ground, one glacial-teal accent, and controls you
can feel: things you press stand up, things that hold a value sit down. The app is a bench for
a machine that makes a physical object, so the chrome recedes and two things stay loud: the
terrain, and what printing it will cost.

The layout is a **split bench** with an **inspector**. A 52px rail picks the tool; a 352px
inspector holds every setting in collapsible groups; the map half and the model half sit side
by side in the workspace. A status bar runs along the bottom. The user never has to open a
dialog to find a setting or to see what their model weighs.

Six rules carry the system:

1. **One accent, for action and selection.** Teal marks what you can do next (Generate), what
   is chosen (selection outline, slider fill, toggle on, active rail tool) and focus. It is
   never decoration.
2. **One light, from above.** Buttons are raised, fields are recessed. Depth explains what a
   control *is*; it is never ornament.
3. **Every knob states its cost.** A slider is never bare: one line under it says what it costs
   in millimetres of bed margin, triangles, megabytes or layers.
4. **One rhythm.** Rows 8px apart, sections 22px apart behind a rule. Spacing comes from the
   stylesheet, never from inline margins.
5. **Prose folds away.** Explanations are one quiet line until asked for. Settings are scanned,
   not read.
6. **The data is not the theme.** Filament hexes and poster ink are real-world values. They
   never take a token and never re-theme.

## 2. Colors

### Ground and surface

A cool slate, not a neutral black: it sits closer to the teal and away from the warm filament
colors the user is judging.

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#0a0c0f` | App ground; the shell behind everything |
| `--bg-deep` | `#11151a` | Top bar, rail, inspector footer |
| `--bg-well` | `#0c0f13` | Wells: fields, segmented tracks, 3D viewport, paint canvas |
| `--surface` | `#14181d` | Inspector, dialogs, floating panels |
| `--surface-2` | `#1b2027` | Secondary rows, chips |
| `--bg-hover` | `#222831` | Hover fill for flat items |
| `--line` | `#2d343d` | Interactive borders |
| `--line-soft` | `#212830` | Structural dividers, panel edges, disabled borders |

### Accent: glacial teal

| Token | Value | Use |
| --- | --- | --- |
| `--accent` | `#4bb8a4` | Primary fill, slider fill, toggle on, active-rail bar |
| `--accent-bright` | `#66cdb8` | Accent text, map selection stroke, active icons |
| `--accent-text` | `#a9e7d9` | Text on an accent-tinted fill |
| `--accent-tint` | `#102623` | Tinted fill for selected rows and group-reset chips |
| `--accent-line` | `#23564d` | Quieter accent border |
| `--accent-rgb` | `75,184,164` | For `rgba()` tints, focus rings and the stale-mesh pulse |
| `--on-accent-fill` | `#04130f` | Label on a teal fill |

Why teal: it reads as glacier and survey ink rather than warning; it keeps its distance from
the warm lowland and forest filaments; and it is far enough from the water blue (`#2d6abf`)
that action and water never look alike. There is one action color. A second accent would make
the user ask what the difference means.

On the map, teal over snow and pale rock is the hard case, so every accent vector (selection,
quad grid, boundary cutout) carries a dark casing: `drop-shadow(0 0 .6px rgba(0,0,0,.95))
drop-shadow(0 0 2px rgba(0,0,0,.55))`, with a 2px selection stroke.

### Status

| Token | Value | Use |
| --- | --- | --- |
| `--success` | `#8ccb6a` | Done, watertight, valid: a leaf green, distinct in hue from the teal |
| `--warning` | `#e0b341` | Over the bed, heavy file, stale |
| `--danger` | `#e5705f` | Destructive labels; border `rgba(229,112,95,.45)` |

### Data: do not theme

Real filament hexes and real poster ink. They must survive any reskin unchanged.

| Band | Value |
| --- | --- |
| Water | `#2d6abf` |
| Lowland | `#c47f17` |
| Forest | `#3d8c40` |
| Alpine | `#c8c8c8` |
| Model base (3D view only) | `#2b2d38` |

Protected-area overlays use their own categorical inks (`--bnd-park`, `--bnd-forest`,
`--bnd-wild`). The poster sheet renders in literal ink: it is a print artifact, never the app
theme.

### Ink

| Token | Value | Use |
| --- | --- | --- |
| `--text` | `#e7e9ec` | Primary text, values |
| `--text-2` | `#c9ced5` | Control labels |
| `--text-3` | `#a3aab4` | Body copy, sub-heads, unfolded prose |
| `--text-4` | `#8b939e` | Captions, units, folded prose, group summaries |
| `--text-5` | `#5e656f` | Disabled text, empty-state strokes |

## 3. Typography

**Inter for words, JetBrains Mono for numbers.** Mono always carries
`font-variant-numeric: tabular-nums`, because these are numbers a user compares across rebuilds.

| Role | Spec |
| --- | --- |
| Wordmark | Inter 600 / 14px |
| Inspector kicker | 600 / 11px / `.08em` / uppercase / `--text-2` |
| Group title | 600 / 13px / `--text` |
| Sub-head | 500 / 10px / `.12em` / uppercase / `--text-3` |
| Control label | 400 / 12px / `--text-2` |
| Caption (cost line) | 400 / 10.5px / `--text-4`, one line |
| Folded prose | 400 / 11px / `--text-4`, one line |
| Button | 500 / 12px (small: 11.5px) |
| Value well | mono 12px, tabular; unit in `--text-4` |
| Ledger figure | mono 13px, tabular |

## 4. Depth

One light source, from above. Two kinds of surface:

- **Raised: you press it.** Buttons, icon buttons, viewport buttons, the active rail tool, the
  chosen option in a segmented control.
- **Recessed: it holds a value.** Text and number fields, selects, value wells, the search box,
  segmented tracks, toggle tracks, slider grooves.

| Token | Value |
| --- | --- |
| `--raise` | `inset 0 1px 0 rgba(255,255,255,.07), 0 1px 0 rgba(0,0,0,.55), 0 2px 5px -1px rgba(0,0,0,.5)` |
| `--raise-hover` | `inset 0 1px 0 rgba(255,255,255,.09), 0 1px 0 rgba(0,0,0,.55), 0 4px 10px -2px rgba(0,0,0,.6)` |
| `--press` | `inset 0 1px 3px rgba(0,0,0,.6)` and `translateY(1px)` |
| `--well` | `inset 0 1px 2px rgba(0,0,0,.55)` |
| `--raise-grad` | `linear-gradient(180deg, #252b33, #1b2027)` |
| `--accent-grad` | `linear-gradient(180deg, #5ecab5, #44ac98)` |
| Slider cap | `linear-gradient(180deg, #f2f4f6, #bfc6ce)`, ring `0 0 0 1px rgba(0,0,0,.45)`, drop `0 2px 4px rgba(0,0,0,.55)` |
| Header | `0 1px 0 rgba(0,0,0,.4), 0 6px 16px -8px rgba(0,0,0,.7)` |
| Inspector | `1px 0 0 rgba(0,0,0,.35), 10px 0 24px -14px rgba(0,0,0,.8)` |
| Dialog | `0 0 0 1px #3a4048, 0 24px 60px rgba(0,0,0,.6)` |

Shadows are always dark. A coloured glow is never depth. The only accent-coloured ring is the
focus ring (`0 0 0 3px rgba(var(--accent-rgb),.16)` on a field) and the stale-mesh pulse on
Generate. Disabled controls drop their depth entirely and go flat: if it can't be pressed, it
doesn't stand up.

An open inspector group reads as one shallow tray: a top-down darkening
(`rgba(0,0,0,.16)` → transparent over 60px), so neighbouring groups stop running together.

## 5. Components

**Radii are 4px** for controls, **3px** for anything nested inside a control (segment keys,
value wells), **6px** for dialogs. No pills, no large cards.

- **Button.** Raised gradient, 1px `#2e353e`, `--text`. Hover lifts (`--raise-hover`); press
  sinks (`--press`). **Primary** is the teal gradient with `--on-accent-fill` text, 600 weight.
  **Ghost** is flat and gains `--bg-hover` on hover. **Destructive** is 1px
  `rgba(229,112,95,.45)` with `--danger` text.
- **Segmented control.** A recessed `--bg-well` track with a 2px inset; the chosen option is a
  raised key (`--raise-grad` hover stop, `--raise`), the rest `--text-4`.
- **Field.** `--bg-well`, 1px `--line`, `--well` shadow. Focus: border `--accent` plus the
  focus ring.
- **Slider.** 3px grooved track, filled `--accent` to the value; a 10×14 raised cap that scales
  on hover and drag. Value well (mono) to the right, cost caption below.
- **Toggle.** 30×16 recessed track, radius 3: off `--line`, on `--accent`. 12px square knob.
- **Property row.** Grid `104px | control | 70px value well`, min-height 32px. The cost caption
  spans the whole row underneath, on one line, ellipsised, with the full text as a tooltip.
- **Inspector group.** 42px header: chevron, title, mono summary right-aligned, optional reset
  chip. Body padding `2px 16px 20px`.
- **Sub-section.** Sub-head with a `--line-soft` rule 22px above it (6px and no rule when it is
  first in a group); 10px to its first row.
- **Revealed options.** Options that appear when a toggle turns on are indented 10px behind a
  1px `--line-soft` guide, so ownership is visible.
- **Folded prose.** Help paragraphs clamp to one line in `--text-4` with `cursor: help`. Click
  unfolds to `--text-3`; hover shows the full text. Status lines (paragraphs with an `id`) are
  never folded and disappear when empty.
- **Filament ledger.** Kicker, a stacked bar sized by mass share in the filament colors,
  per-band masses in mono, then time and AMS changes over a `watertight · no floating parts`
  note.

### Interaction states

Every interactive element gets a themed hover and press. No browser defaults anywhere.

- Raised controls: hover lifts, press sinks 1px with an inner shadow.
- Flat rows and ghost buttons: background → `--bg-hover`.
- Focus: `:focus-visible` uses the accent, never the default blue ring.
- Transitions: 120ms color, 160ms shadow, 80ms press, `cubic-bezier(.2,.8,.2,1)`. Group rows
  rise in a 28ms stagger when a group opens, never at rest. `prefers-reduced-motion` makes state
  changes instant.

## 6. Do's and Don'ts

### Do

- Keep the map and the model on screen together. That pairing is the product.
- Put the print consequence where the model is, not behind a disclosure.
- Give every slider a cost caption. A number with no unit of cost teaches nothing.
- Use mono and tabular numerals for anything a user compares between runs.
- Space settings with the rhythm rules. If a row needs a special margin, the structure is wrong.
- Re-theme third-party chrome (Leaflet controls, attribution, popups). Default widgets on this
  ground read as a bug.
- Mark the mesh stale when a geometry knob moves: dim the model, pulse Generate, grey the ledger
  figures. Never auto-regenerate.

### Don't

- Don't use the accent for decoration, and don't add a second action color.
- Don't use a coloured glow as depth, or give depth to something that can't be pressed or
  filled.
- Don't let explanatory prose run to several lines in the inspector. Fold it.
- Don't add inline `margin` styles to inspector markup.
- Don't theme the filament hexes or the poster ink. They are data and print.
- Don't use pills or radii above 6px.
- Don't reach for a spinner where a progress line on the thing being rebuilt would do.
