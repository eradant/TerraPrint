# Printed view: design and plan

Approved 2026-12-23. Kept at the repo root because `docs/` is the public site.

**Why:** see roughly how a model will look off the printer before spending filament: pick a quality
level and spot terrain that will look stepped.

## Design
- The model view gets `Smooth | Printed`, a quality menu, a lighting menu and a light-direction slider.
  Smooth under Workbench light stays the default and looks exactly as before.
- Quality lists all ten Bambu Studio presets for the P1S with a 0.4 mm nozzle (six layer heights). It is
  linked to the Layer height setting, which gains 0.24 and 0.28 mm. Presets that share a height look the same.
- Printed shows layer steps on slopes, rounded beads on walls, and print lines on flat tops.
- Lights: Workbench, Window, Low sun, Gallery spot. The last three cast shadows.
- Not shown: seams, stringing, exact slicer paths. River channel depth is counted in layers, so a changed
  height asks for a regenerate there.

## Approaches
- **Shade layers onto the existing mesh (chosen):** instant to switch, works at 5 million triangles; the outline stays smooth.
- Stepped geometry: truer outline, slow and memory-heavy per switch.
- Real slicing: most accurate, but takes about a minute in Studio and can't run in a browser.

## Constraints
Single file, no new libraries, three.js r128. No change to meshes or exports beyond layer height.

## Tasks (tests in `tests/tests.js`, seen failing first)
1. `PrintLook` (presets, layer shader, lights) and its use in `Preview`: printed material on every part,
   smooth restores the original material, shadows only in the three shadow setups.
2. Controls: quality to Layer height and back; choices survive a reload; unknown saved values fall back.
3. Docs entry, CLAUDE.md, checks on a real model at every level.

## Review focus
- No WebGL: controls must not throw.
- Changing quality with no model, or mid-build.
- A preset sharing its height with another must stay selected.
- Zoomed out, lines finer than a pixel must fade rather than shimmer.
- Large models: orbiting must stay smooth with shadows on (shadow map drawn only on change).
