# TerraPrint — colour, export and print-quality plan

December 2026. Written after reading the colour pipeline in `docs/index.html`: `Satellite`,
`kmeansRGB`, `Landcover`, `MeshGen` per-region colouring, `PrintEstimate` and `ThreeMFExport`.

The bar stays the same: **print-ready, and the print is the product**. Everything below is judged
by what comes off the plate, not by what the screen shows.

---

## 0. Findings from your reference print: Diamond Lake, 150 mm, P1S

Source: `diamond-lake_150mm_2026-12-16.gcode.3mf`, sliced in Bambu Studio 02.06.00.51. The filament
colours in this file are placeholders, so no conclusion below depends on them.

### The setup

| | |
|---|---|
| **Printer** | P1S, 0.4 mm nozzle, Textured PEI, one AMS (4 slots; a fifth PETG-CF slot is configured but unused) |
| **Process** | `0.20mm Standard @BBL X1C`. This is an **X1C** process on a **P1S**. |
| **Layers** | Variable layer height. The adaptive profile sits at **0.08 mm for almost the entire height** (0.2 mm first layer, 0.1 mm at the very top). The result is 266 layers over 21.8 mm. |
| **Walls / infill** | 2 walls (Arachne), 15 % grid infill, 1 mm top shell, monotonic top surface, no ironing, aligned seam |
| **Purge** | Prime tower 35 mm with rib wall. Flush into infill **off**, flush into objects **off**, flush multiplier 1.0 (Studio's default flush matrix, 123–585 mm³ per swap) |
| **Result** | 26 h 50 m, about 215 g, **492 filament swaps** across 250 of the 266 layers |

### Where the filament goes

Measured from the G-code (extrusion inside flush blocks, on the prime tower, and on the model, with
retractions netted out):

| | Grams | Share |
|---|---|---|
| **Purge (flush)** | ~112 g | ~48 % |
| **Prime tower** | ~52 g | ~23 % |
| **The model itself** | ~67 g | **~29 %** |

**About 70 % of the filament, and roughly 10 of the 27 hours, is spent changing colour, not
printing terrain.** That's the single biggest lever on cost, time and how far the colour count can
be pushed. It reframes the plan: the right palette is the one that looks best **per swap**, not
only the one closest to the photo.

### Why there are so many swaps

1. **A swap happens on every layer for every colour present.** The sequence runs 1→2→1→2…, then
   1→3→2→1→3→4…. Layers 56–231 carry three colours and 28–55 carry four.
2. **The 0.08 mm layers multiply that by 2.5×.** Each layer brings the same swaps at 0.08 mm as at
   0.2 mm. The adaptive layer algorithm went to its minimum everywhere because terrain has slope
   everywhere, so it made no real choices.
3. **Photographic colour caps overlap in height.** The rock colour spans layers 19–265, nearly the
   whole model, as the ledger's `PrintEstimate` model predicts for satellite colour.
4. **Purge is dumped, not hidden.** With flush into infill and objects off, every purge goes to
   waste or the tower.

### Immediate settings to try (no code needed)

Test each change on one tile against today's print, one variable at a time.

1. **Flush into objects' infill: on.** The terrain body is 15 % infill under 2.5 mm caps. Purge
   goes into the hidden interior instead of the bin. Expect a large share of the 112 g to move from
   waste into the model.
2. **Flush multiplier: 0.6–0.7** for transitions between similar matte colours (green ↔ olive ↔
   grey). Keep 1.0 when going to light colours and to the translucent water. Studio's matrix is
   deliberately conservative. Check a light-after-dark transition for tint before going lower.
3. **Layer height: test fixed 0.12 mm** against the current adaptive 0.08. That's about 182 layers
   instead of 266, so about a third fewer swaps. At 0.12 mm, colour borders on a 10° slope move
   about 0.7 mm. Print both and judge by eye.
4. **Use a P1S process**, `0.12mm Fine @BBL P1S` or `0.20mm Standard @BBL P1S`, and P1S filament
   profiles. The X1C process works, but speeds and accelerations are tuned for a different machine.
5. **Outer wall about 120 mm/s.** The base walls are the most visible flat faces of the print.
6. **Prime tower:** once flushing goes into infill, try a narrower tower (25 mm).
7. **Remove the unused PETG-CF slot from the project.** It is probably behind the
   "bed temperature too high for filament" warning (70 °C plate for the PETG-CF slot against 55 °C
   for PLA).

### What TerraPrint itself can do about swaps

The app knows the geometry exactly, so it can cut swaps before the slicer ever sees the model:

- **Show swap cost per colour.** `PrintEstimate` already models swaps per layer. Show, for each
  colour, how many swaps it causes and how many grams of purge it costs. The ledger becomes
  "Water: 7 g printed, 28 g purged". The translucent water here is the most expensive colour to
  flush to and from, for 7 g of lake.
- **Swap-aware cleanup.** If a colour appears in a layer only as a sliver (a few mm² of rock in
  an otherwise two-colour layer), reassign those pixels to a neighbouring colour and that layer's
  swap disappears. Run it after island removal, with a slider for "fewer swaps ↔ more colour
  fidelity".
- **Swap-aware palette solving.** The Phase 2 solver's cost becomes
  `perceptual error + λ × estimated purge grams`. The user picks λ with a "print economy" dial.
- **Thinner colour depth.** With caps at 2.5 mm, each colour spans more layers than it needs. Test
  1.2 mm caps, which must stay above the 1 mm top shell.

### Hardware, for later

Purge is a single-nozzle-AMS problem. A tool-changer or nozzle-swapping printer removes most of the
70 %, and that changes what's sensible: 8–12 colours without the time penalty. Re-check the current
Bambu, Prusa and other multi-nozzle machines when it's time to upgrade. The plan's printer picker
should model purge-free swaps so the app's estimates stay honest across machines.

### What this file teaches the Bambu export (Phase 1)

- `slice_info.config` names each filament by Bambu preset id (`tray_info_idx`: `GFA01` Bambu PLA
  Matte, `GFL01` PolyTerra PLA, `GFA17` Bambu PLA Translucent) with type and colour. Those are the
  ids the filament library should carry.
- `project_settings.config` is a flat JSON of 558 keys. Filament settings are per-slot arrays
  (`filament_settings_id`, `filament_colour`, `filament_type`, `nozzle_temperature`, …), and
  `flush_volumes_matrix` is an N×N row-major list.
- `model_settings.config` here holds only the plate (`filament_maps`, `filament_map_mode`). It's a
  **sliced** file, so the geometry and the per-part `extruder` assignments have been stripped.
  **One more file is needed: the same model saved as a project (File → Save Project, a plain
  `.3mf`, not exported G-code).** That shows how each part is bound to a slot.
- `Metadata/layer_heights_profile.txt` stores the variable layer profile as
  `object_id=1|z;h;z;h…`. So TerraPrint can **write its own layer profile**: fine layers only in
  the heights where colour borders cross shallow slopes, and coarse layers elsewhere. That's
  something Studio's slope-only adaptive algorithm can't know.

---

## 0b. Consistency across a series: quads printed one by one

**Goal:** print adjacent quads weeks apart and have them butt together with the **same colours
for the same ground** and the **same heights at the shared edge**.

### Why results drift today

Every per-tile step re-derives its parameters from *that tile's* pixels. A neighbouring quad with
more snow, more forest or a different light angle gets a different answer.

| Step | What it derives per tile | Effect on a neighbour |
|---|---|---|
| Auto-levels | 1 % / 99 % brightness percentiles | the same forest gets a different exposure |
| De-shade | sun azimuth fitted to this tile, and whether to de-shade at all (`r ≥ 0.15`) | flat quads skip de-shading entirely while their neighbours apply it |
| k-means | the band colours themselves | **different palettes**: the main seam (tiled export already warns about this) |
| High tier | elevation of this tile's top 15 % | the rock zone starts at a different height |
| Treeline cap | per-band percentile ceilings | the snowline and treeline jump at the edge |
| Hybrid snow | brightness threshold (mean + 0.6σ) and the 70th-percentile treeline | snow appears or vanishes across the border |
| Land cover | the K largest classes **by area in this tile** | a class gets a slot in one quad and is merged away in the next |
| Geometry | `minElev` and `elevScale` from this tile alone (only tiled export shares them) | **heights don't match at the seam** when quads are printed separately |
| Data versions | EOX is pinned to `s2cloudless-2023` ✓; USGS NAIP and the Esri land-cover year are **not** pinned | a source refresh between sessions silently changes the input |

### The fix: Projects (built)

A **Project** is a saved, named colour and geometry model that every quad in it reuses. While a
project is open, its settings are locked in the panel. **Free** (no project) works as before.

**Where it lives in the UI:**
- the **Project** section at the top of the inspector, with a folder icon in the rail
- a picker (Free, or a project), plus **Manage…**
- a card showing the swatches, datum and scale, "This model: N % matches the project", and the
  number of models exported
- locked controls dimmed, with the tooltip "Set by the project"; **Reset** leaves them alone

**Making a project.** You lock settings from one of three sources:
- **This area and its neighbours:** a 3×3 block of the selection's size. This is the default, and the
  best choice for quads.
- **This area only.**
- **The current model:** no download needed.

The app reads the footprint once at low resolution and derives everything from it.

**What it locks:**
- **Normalisation:** levels, sun azimuth and the de-shade reference shading. The reference shading
  turned out to be a hidden per-tile average.
- **Classification:** the cluster references and each band's tint.
- **Elevation rules, in metres:** high-tier cutoff, treeline cap, and the hybrid snow and treeline
  thresholds.
- **Land cover:** which classes are kept, plus the class-to-band table.
- **Geometry:** base elevation, vertical scale and footprint size.
- **Controls:** everything in Color, plus print size, exaggeration, base height and resolution.
- **Data:** the land-cover year is pinned. The Esri service's default year changes over time; on
  Rainier, snow pixels measured 2019 = 7,952, 2024 = 6,213, default = 5,282. EOX imagery was
  already pinned to 2023.
- **Filaments and AMS slots,** when snapping is on.

**How a quad generates under a project:**
- Each pixel goes to its nearest locked reference (Lab ΔE). No k-means.
- **Edge margin:** colour is classified over the quad plus **25 %** on every side, then cropped.
  Superpixel seeds sit on a global grid, refinement runs 2 rounds, island cleanup uses the model's
  area and never merges a region touching the box edge. Both sides of a seam see the same regions.
- **Shared datum:** ground below the project's base is clamped to it, and the card warns when that
  happens.

**Measured on two adjacent Rainier quads** (satellite, 8 colours), as the share of the shared edge
where both quads chose the same band:

| Setup | Same band at the seam | Mean colour difference (ΔE) |
|---|---|---|
| Free | 50 % | 17.6 |
| Locked palette only | 73 % | 10.2 |
| Plus 8 % margin | 82 % | 9.0 |
| Plus locked shading, 15 % margin, anchored superpixels (384 samples) | 97 % | 0.9 |
| Same, but 256 / 512 samples | 81 % / 88 % | — |
| **25 % margin, edge-safe island cleanup** (256 / 384 / 512) | **96 / 100 / 99 %** | — |

The bench found the resolution dependence: Detail-scaled island cleanup merged regions crossing a
box edge in one quad but not the other.

**Persistence:**
- Kept in `localStorage`.
- Can be exported and imported as a `.terraprint-project.json` file.
- Exported models are recorded on the project and drawn on the map over the dashed footprint.

**Not built yet:**
- the project id in the permalink and the 3MF metadata
- "extend the project" when a quad has terrain the project never saw (today the card reports the
  match %)

---

## 1. Where the pipeline stands

The colour pipeline is better than "several months old" suggests. These parts are already right
and should stay:

- **k-means in CIELAB** with deterministic k-means++ seeding and a minimum gap between centroids
  (`MIN_CENTROID_DE = 12`), so two filament slots never get spent on one visible colour.
- **De-shading.** The app measures the sun azimuth from the photo, clusters on flattened
  reflectance, and takes each band's tint from its well-lit pixels. A physical model casts its own
  shadows, so the photo's baked-in shadows have to come out. This is the most sophisticated piece
  and it is correct.
- **SLIC superpixels** on a bilateral pre-smooth, so colour borders follow real edges.
- **Printability floors**: island removal at about 1.5 mm², a 3×3 majority filter, and colour caps
  over a single base.
- **Hybrid mode**: land cover decides which regions exist, the photo decides their tints, and
  brightness plus elevation arbitrate snow.

### The structural gap

**The pipeline optimises toward the photo, not toward the filaments you own.**

- Band colours come out as free hex values (k-means centroids or land-cover reference hexes).
- You then load whatever real filament is closest, by hand.
- So the preview, the ledger and the poster legend all show colours the print never has.
- And the palette was chosen without knowing which colours are actually available.
  The best 4 *hexes* for a tile and the best 4 *filaments from your shelf* are different answers.

Almost every high-value item below follows from fixing that: make the filament set a first-class
input, and make the 3MF carry it to the printer.

### Smaller issues found while reading

| Where | Issue | Fix |
|---|---|---|
| `Landcover.fetch` | ~~Resampling blends class colours at edges.~~ **Checked and wrong:** the service already returns exact class colours (8 distinct values, no blends). The real issue was the unpinned year (see 0b). | Fixed: the year is pinned per project. |
| Stratified high-tier assignment | It assigns pixels to centroids by **RGB** distance (`palRef` loop), while the clusters were found in Lab. | Use the Lab distance already used inside `kmeansRGB`. |
| `PrintEstimate` | Time and tool changes are calibrated to one slice (the "mtra" model). | Recalibrate from 4–6 real slices once the standard profile (section 4) exists. Store the profile id alongside the constants. |
| Heavy compute | k-means, SLIC, priority-flood and mesh building all run on the main thread. | Move the colour pass and the mesh build into a Web Worker (inline Blob worker, so it stays a single file). The UI stays live and Cancel becomes instant. |
| No regression harness | Colour changes are judged by eye, one tile at a time. | Phase 0 below. |

---

## 2. Phases

### Phase 0: a colour test bench (small, do first)

Without measurement, "better colour" is a matter of opinion. Add a hidden `?bench` mode that runs
a fixed set of 8 golden tiles through Generate and prints a table:

- **Tiles**: Rainier (snow and rock), Hood, a desert tile, a coastline, farmland, a forested
  valley, a lake district, and a city edge.
- **Per tile and mode**:
  - perceptual error between the photo and the *filament-coloured* top surface (ΔE2000, area-weighted)
  - region count
  - smallest region in mm²
  - boundary length in mm (a fragmentation proxy)
  - estimated tool changes
  - generation time
- Results are saved as JSON to `localStorage` so before and after can be diffed.

This also gives the AMS-assignment and profile work a fixed set of tiles to test against.

### Phase 1: Bambu-native export (the menus you asked for)

**Goal.** Opening the 3MF in Bambu Studio lands on a ready plate:

- every band already assigned to the right AMS slot
- filament types and colours set
- the TerraPrint print profile applied
- one click to slice

**What a plain 3MF can't do.** Today's 3MF is core-spec only: `basematerials` with
`displaycolor`, plus one assembly. Bambu Studio ignores `displaycolor` for slot mapping, so every
part lands on filament 1 and has to be reassigned by hand.

**What Bambu Studio reads.** Two package files it writes itself:

- `Metadata/model_settings.config` (XML) — per-object and per-part metadata, including
  `extruder` (the filament slot, 1-based), `name`, and `subtype="normal_part"`.
- `Metadata/project_settings.config` (JSON) — the full process, filament and printer settings,
  including `filament_colour`, `filament_type`, `filament_settings_id`, `layer_height`,
  `wall_loops`, the flush matrix and the prime tower.

**Verified 2026-12-20:** the slot map TerraPrint writes (`Metadata/model_settings.config`, one
`part` per band with `extruder` = slot) opens in Bambu Studio with every colour on its assigned
slot. **Verified in Studio 2026-12-20:** the project settings load: slot colours correct, purge
settings present, Arachne wall generator carried over. Not yet confirmed: layer height, prime
tower position, and Basic/Generic profile names.

**Built 2026-12-20:** "Include print settings" writes
`project_settings.config` from the user's own P1S project (Wild Rogue): per-slot filament
profiles by spool line (Matte, PolyTerra; Basic and Generic use Studio's stock names, unseen),
spool colours, flush volumes from Studio's colour formula (validated exactly against the
template's untouched rows: luminance/hue terms joined at 120°, min 60, + nozzle volume 107,
cap 800), layer height from Output, flush into infill, and the model/tower placed clear of each
other and the purge-chute exclusion. Studio loads project settings only when Application reads
`BambuStudio-…`, so the header carries that string; TerraPrint is named in Description.

**Step one is to verify, not guess.** Save one project from Bambu Studio on your printer and
unzip it. The exact keys and the version stamp vary by Studio release, and a stale
`project_settings` makes Studio prompt or fall back. Build the writer by mirroring that file
and keep it as a test fixture.

**UI, in the Export dialog's 3MF panel.**

- **Printer**:
  - A1 mini or A1 (AMS lite, 4 slots)
  - P1S or X1C (1–4 AMS units, 4–16 slots)
  - H2D (two nozzles: left and right each get their own filament group)
- **Slot map**: one row per band, showing the band swatch, then a filament picker from the library
  (Phase 2), then an AMS slot chip. Slots can be dragged between bands, and two bands can share a
  slot, which merges them.
  - **Auto-assign** orders slots to minimise flush volume (a small travelling-salesman problem
    over the flush matrix, trivial at 4–16 slots).
  - On H2D it splits the bands across the two nozzles so the most frequent swaps never purge.
- **Profile**: TerraPrint Standard, Fine or Draft (from section 4), or "Leave Studio's settings".
  "Leave" writes only `model_settings`, which is the safe fallback if a Studio update breaks
  `project_settings`.
- **Summary line**: slots used, estimated flush grams, estimated swaps and time. These are the same
  numbers as the ledger, now computed against the real slot order.

A per-file "Bambu metadata" toggle should default to on when a Bambu printer is selected. Generic
3MF stays available for PrusaSlicer and Orca. Orca reads the same Bambu-style files, so it should
mostly work too; verify it.

### Phase 2: filament library and palette solving (the biggest quality lever)

**Filament library.** A small built-in catalogue plus your own inventory, stored in `localStorage`:

- **Catalogue**: Bambu PLA Basic, Matte, Silk and the common third-party matte lines. Each entry has
  a nominal hex, a material, a matte or gloss finish and, where known, a transmission distance (TD).
- **Your inventory**: tick what is actually on the shelf.
- **Measured colour (optional)**: print the built-in **swatch card** (one 20 × 20 mm, 1.2 mm chip
  per spool, each with a raised label), photograph it next to a white sheet, and the app reads each
  chip. A printed, matte, in-room colour replaces the vendor hex, which is often far off. This is
  what makes the preview tell the truth.

**Palette solving.** Instead of "cluster to K free colours, then hand-match spools", choose the K
filaments from the inventory that minimise the area-weighted perceptual error over the tile:

- **Seed**: today's k-means centroids, each snapped to its nearest owned filament.
- **Improve**: swap search. Try replacing each chosen filament with each unchosen one and keep the
  swap if the total error drops. With an inventory of 30 and K = 8 this runs in milliseconds.
- **Assign**: pixels go to the nearest chosen filament in Lab, and the existing SLIC, island and
  despeckle steps run unchanged.
- **Hold back**: water stays your choice of blue, and the base filament is pinned (usually the
  darkest or most neutral), because it shows on every wall.
- **Modes**: "Free palette (as now)" and "From my filaments" (new default once the inventory
  exists).

**Print-truth preview.** Render the 3D preview with the filament colours as measured, a matte
material, and the layer stepping and colour-cap boundaries visible at the chosen layer height. A
toggle compares "Photo" with "As printed". The ledger and poster legend then show filaments by
name ("Bambu PLA Matte Ash Grey"), not as hex values.

### Phase 3: the standard print profile

**Goal.** One profile that reliably produces the best result, chosen by measurement rather than
habit.

**Why layer height matters more here than in most prints.** On terrain, a colour border on a
shallow slope is drawn by layer stepping. Its horizontal position error is about
`layer_height / tan(slope)`. On a 10° slope that is about 0.7 mm at 0.12 mm layers and about
1.1 mm at 0.2 mm. Fine layers sharpen colour borders, not just relief.

**Calibration tile.** A 60 × 60 mm slice of a known-good golden tile containing:

- a lake, so there's a flat top
- a 10–40° slope range
- a snowline border
- a 1.5 mm feature

Print it as a matrix and score each print by photograph against the print-truth preview.

**Starting profile to calibrate from.** Every value is a candidate, not a conclusion.

| Setting | Start | Why |
|---|---|---|
| Nozzle | 0.4 mm | 0.2 mm halves the feature floor but roughly triples the time; test as "Fine" only |
| Layer height | 0.12 mm (Standard) · 0.08 (Fine) · 0.2 (Draft) | colour-border accuracy on slopes; see above |
| First layer | 0.2 mm | adhesion; invisible under the base |
| Variable layer height | test on | fine where slopes are shallow, coarse on cliffs; can cut time substantially |
| Walls | 2 | the walls are the base colour; more walls only cost time |
| Top surface | monotonic, one wall on top | clean, even top skin on lakes and flats |
| Colour depth (`sat-depth`) | test 1.2 / 2.5 mm | thinner caps mean less filament per swap, but must exceed top shells |
| Flushing | flush into infill and objects' infill, flush multiplier tuned per pair | most of the waste in multi-colour prints is purge |
| Prime tower | on, rib wall | stability for tall reliefs |
| Ironing | off (or "topmost surface only" for lake tiles) | it smears colour borders on terrace tops |
| Material | matte PLA | gloss shows layer lines and reads as plastic, not map |
| Seam | back / aligned | hidden on the base wall |

The winners become the profiles Phase 1 writes. The `PrintEstimate` constants are then
recalibrated from slices of the golden tiles.

### Phase 4: better input data

- **Fix land-cover decoding.** Use the nearest-neighbour raw classes from the table above. This is
  small and should be done early.
- **Multispectral classification.** RGB tiles are the weakest link. Sentinel-2 L2A is public as
  cloud-optimised GeoTIFFs (Element84 Earth Search STAC). In the browser, with `geotiff.js` from a
  CDN, the app could compute:
  - **NDVI** — vegetation density, which separates forest, meadow and crops far better than green
    hue
  - **NDSI** — snow, robust in shadow, which ends the dark-north-slope snow problem the treeline cap
    works around today
  - **NDWI** — water, a second opinion beside OSM
  - **SCL** — the scene classification layer, with cloud and shadow masks

  These feed hybrid mode as class evidence. The photo still supplies the tints.
  - **Cost**: about 4–6 band reads per tile, range requests on COGs.
  - **Risk**: CORS on the asset host must be verified first.
- **Season selection.** Pick the scene date: late-summer snow minimum versus a winter snowpack.
  That's a creative control no tile basemap can offer, and it pairs with the existing winter mode.
- **ESA WorldCover (10 m)** as a second land-cover source, for regions where the Esri product is
  weak.

### Phase 5: out-of-the-box experiments

Each needs a proof-of-concept print before it earns UI.

1. **Ecotone dithering.** Real treelines and snowlines are ragged gradients, not contour cuts.
   Across a configurable border width (2–6 mm), interleave the two neighbouring filaments with
   blue-noise dithering. Respect the 1.5 mm floor, use only the two adjacent colours, and add no
   swaps beyond what the layer already has. The model gains apparent colours without more slots.
2. **Translucent top skin (HueForge-style).** Over the colour caps, print the last 0.3–0.6 mm as a
   white, grey or black stack whose thickness per pixel follows the photo's luminance, using
   filament TD values. The result keeps solid colour regions and adds photographic tone inside
   them: forest texture, snow cornices, rock striations. It's the most ambitious idea here and
   stays inside the heightfield model the mesh generator already builds.
3. **Lighting-aware tints.** A matte relief under room light reads darker and lower in contrast
   than the photo. Compensate the palette target, lifting lightness by slope-weighted expected
   self-shadowing, so the print reads like the photo rather than measuring like it. Validate
   against swatch-card photos.
4. **Vision-model assist (optional, bring your own key).** A current multimodal model looks at the
   photo plus the print-truth preview and:
   - names the regions ("glacier, moraine, subalpine fir, talus")
   - proposes a palette from your inventory, with reasons
   - flags problems like "the snowline cuts through the summit block"

   Off by default. The key stays in `localStorage`, and the app says plainly what it sends (the
   tile image only, never the location name unless asked). It's a pairing for decisions, not a
   replacement for the pipeline.
5. **Paired posters.** The poster's full-colour vignette already uses the model palette. With the
   filament library it can use the *measured* filament colours, so the print and its poster match
   exactly.

---

## 3. What a current-generation model would do differently

Asked plainly: what would I change if writing this from scratch today?

1. **Optimise against the physical output, not the photo.**
   - The filament set, the layer height and the minimum feature are constraints of the objective,
     not cleanup steps after it.
   - The error metric is the photo against the *simulated print*.

   This is the main shift, and it's Phases 2 and 3.
2. **Use measured data before inferred data.**
   - Multispectral indices and categorical rasters read as values, not decoded from colourised
     pictures.
   - Today's pipeline does impressive inference from RGB, much of it compensating for information
     an extra band would give directly.
3. **Talk to the slicer in its own format.** A project 3MF that carries slots and settings turns
   "export, then 10 minutes of setup" into "export, then slice".
4. **Measure every change.** A golden-tile bench with perceptual metrics (Phase 0). The current code
   comments show careful reasoning, but each improvement was validated on whatever tile was open.
5. **Keep the core.**
   - Lab clustering, de-shading with lit weighting, SLIC, and printability floors are all things a
     strong engineer would still choose.
   - The single-file, no-build architecture is a real strength for this product and should stay.
     Workers can be inline Blob workers.

---

## 4. Suggested order

| # | Work | Size | Depends on |
|---|---|---|---|
| 1 | Land-cover raw-class decode, Lab assignment fix | S | — |
| 2 | Golden-tile bench (`?bench`), including determinism and seam checks — **built**: 6 tiles + seam, baseline diff | S–M | — |
| 2b | **Projects** (built): locked palette, shading and datum, 15 % edge margin, match report, land-cover year pin | M | 2 |
| 3 | Bambu project 3MF: slot map, printer picker, auto-assign | M | your reference Studio file |
| 4 | Filament library, swatch card, print-truth preview | M | — |
| 5 | Palette solving from inventory — **built**: "Fewer swaps" dial, contrast-preserving, AMS-aware | M | 2, 4 |
| 6 | Calibration tile and standard profiles, profiles written into the 3MF | M (mostly printing) | 3 |
| 7 | Move compute to a Web Worker | M | — |
| 8 | Multispectral (Sentinel-2 COG) classification, season pick | L | 2; CORS check |
| 9 | Experiments: dithering, translucent skin, lighting compensation, vision assist | L each | 4, 5 |

## 5. What I need from you

1. ~~One project from Bambu Studio~~ Received (sliced Diamond Lake). Still needed: the **same model
   saved as a project** (File → Save Project, `.3mf` without G-code), for the per-part slot binding.
2. ~~Printer and AMS~~ P1S with one AMS. Open: a second AMS, or a multi-nozzle printer later?
3. **Your filament inventory**: brand, line and colour name, even as a rough list.
4. **Your two or three best prints so far**: the tile (a permalink), colour mode and settings, plus a
   photo. These anchor what "incredible" means, so the bench and the profile reproduce them first.


## Swap-aware region reshaping: measured, not built (2026-12-20)

Recolouring small, edge-of-range patches to a neighbour colour, to shorten each colour's
height range, saves nothing measurable within an accuracy guard. On Rainier, Diamond Lake,
Hood, Grand Canyon and the Palouse, no patch under 25 mm² (1 % of the area) shortened any
colour's range by even 4 layers. Swaps are set by where each colour broadly lives: 99 % of a
colour's area spans 85–95 % of its full height range. Removing them meant recolouring large
areas (Rainier: 4.3 % of the surface, ΔE ≈ 45, for 51 g), which is an accuracy loss. Thinner
caps barely help either (Rainier: 1205 swaps at 2.5 mm, 1157 at 0.6 mm). The real levers stay
what's built: fewer colours (palette solving), flush into infill, and fewer layers.

## Shared base: built 2026-12-20

In photo modes the base now prints with the most-used land colour (toggle "match most-used
colour", on by default), so it takes no AMS slot. The freed slot becomes one more land colour
when the area has no water. In a project, the base and land-colour count come from the
project, so quads stay identical. Bench, 4-colour mode, before → after:

| Tile | Land colours | Purge |
|---|---|---|
| Rainier | 3 → 4 | 269 → 266 g |
| Hood (hybrid) | 3 → 4 | 163 → 175 g |
| Grand Canyon | 3 → 4 | 140 → 102 g |
| Diamond Lake | 3 → 4 | 88 → 59 g |
| Palouse | 3 → 4 | 26 → 26 g |

With 3 land colours and a shared base, purge fell 14–34 % (Rainier 231 g); the 4th colour
spends most of that back on mountains. Needs a print to judge whether the 4th colour reads.
