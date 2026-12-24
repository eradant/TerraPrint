# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# TerraPrint

Client-side terrain-to-3D-print pipeline. The entire live app is a single file — `docs/index.html`
— with no build step, no bundler, no package manager. It is served as-is via GitHub Pages from the
`docs/` directory.

## Dev workflow

- **Edit** `docs/index.html` directly. There is no compile step.
- **Run locally**: open `docs/index.html` in a browser, or `python3 -m http.server 8000` from
  `docs/` and visit `http://localhost:8000/` (a local server is only needed if you want to test
  something that requires a real origin).
- **Deploy**: push to `main`; GitHub Pages serves `docs/index.html`.
- **Tests**: serve the repository root (`python3 -m http.server 8000`) and open
  `http://localhost:8000/tests/`. `tests/tests.js` runs the real page in an iframe on made-up
  terrain, with the map fetches stubbed, in about 10 seconds; `?only=text` filters. It covers closed
  parts in every color mode, tiles, winter, circles, titles, settings and project import. Add a case
  for each bug fixed, and check that it fails without the fix. No linter, no CI.
- Then verify by hand on real data: search a place → draw a selection → Generate → inspect the 3D
  preview → export STL/3MF.
- The root-level `index.html` is a legacy prototype that is **not** served. Edit `docs/index.html`.

## File layout

`docs/index.html` is structured as three contiguous regions:

- **CSS** (`<style>…</style>`). All design tokens live in `:root` custom properties
  matching DESIGN.md.
- **HTML body**. Header (LED, wordmark, utility buttons), left faceplate panel
  with collapsible sections, full-bleed map, floating 3D preview, modals.
- **JavaScript** (the inline `<script>…</script>`). Organized as namespaced object
  literals (`const Foo = { … }`) rather than classes or ES modules — see below.

External libraries are loaded from public CDNs in `<head>`: Leaflet 1.9.4 + leaflet-draw 1.0.4
(map + selection tools), three.js r128 (3D preview), JSZip 3.10.1 (3MF packaging). Bootstrapping
happens in `initApp()` at the bottom of the script; it polls until `L`, `THREE`, and `JSZip` are
defined, then calls `MapModule.init()`, `Preview.init()`, `Settings.restore()`, `Settings.attach()`.

## JS module map

Every capability lives in a top-level object. Find them with `grep -n "^const [A-Z]" docs/index.html`.
Rough pipeline order:

1. **Data / state**: `State` (selection, elevation grid, mesh, per-pixel overrides), `Settings`
   (persisted UI values), `Intro`, `Led`, `toast`, `showLoading`/`hideLoading`.
2. **Map + selection**: `MapModule` (Leaflet init, draw controls, imagery-source switching),
   `Geocode` (place search), `IMAGERY_SOURCES` (EOX Sentinel-2 vs. USGS NAIP), `drawTileGrid`,
   `Permalink` (URL hash `#r=s,w,n,e` / `#c=lat,lng,radius` mirrors the selection; written from
   `UI.updateSelectionInfo`, restored in `initApp`; `#q=46121-G7` for a USGS quad).
   `Quads` (USGS 7.5′ quad grid overlay from the carto.nationalmap.gov map-index service; a picked
   quad is an exact-bounds rect selection plus `State.quad`, honoured only while `Quads.active()`
   matches the selection; caps Print size at 220 mm and feeds poster titles + filenames).
3. **Fetching**: `Elevation` (AWS Terrarium PNG tiles → Float32 heightmap; `terrainZoomForBounds`
   picks z11–z15 by selection span), `Satellite` (basemap RGB extraction), `Landcover`
   (Esri/Impact Observatory Sentinel-2 LULC), `WaterDetection` (OSM vector tiles via `MVT`:
   VersaTiles, then OpenFreeMap, then Overpass; tiles also supply `oceanMask`, which replaces
   the 0.5 m sea-level threshold in MeshGen; `riverSurface` then gives mapped rivers a
   downhill-only surface recessed `#river-recess` layers, on the grid before MeshGen),
   `Geology` (Macrostrat units → rock types; `group` shares out the filaments, `mesh.geoStrata` drives the
   rock layers in the base), `Canopy` (forest texture: Meta canopy height read from COGs by byte range),
   `Bathymetry` (drained lakes: floor surveys cut into Terrarium tiles under `docs/bathy/` by
   `tools/bathy_tiles.py`, listed in `docs/bathy/index.json`, spliced in before the series datum), `Buildings` (OSM), `Gpx`, `Boundaries`.
   All map tiles load through `loadTileImage` (retry + backoff). All Overpass queries go through
   `Boundaries._overpass` (mirror fallback, max 2 concurrent). `UI._buildMeshForBounds` starts
   every layer fetch concurrently; Overpass water detection is usually the slowest by far.
   `Relief` (relief boost) edits the finished grid before the datum and lake steps; `Canopy.relief` never
   touches the grid but travels as `elevationData.canopyMm`, added to vertex z only, so colour and water
   logic see true ground. Both read past the edges so tiles and project quads agree at a seam.
4. **Color science**: `kmeansRGB`, `rgbToLab`, `adjustExposure`, `bilateralRGB`, `slicLabels`,
   `classifyLandcover`, band config helpers (`getBandConfig`, `ADV_DEFAULT_COLORS`,
   `winterizeBands`). `colorSource()` is the chosen source; the land tints a generate picks live in
   `State.bandTints`. With no imagery the build falls back to elevation bands (`State.elevColor`,
   `State.bandLimits`); that is not a user choice.
5. **Mesh + export**: `MeshGen` (elevation grid → watertight per-band meshes with base, walls,
   optional stepping/tiling; runs in a Web Worker via `MeshWorker`, see below), `MeshRepair`, `STLExport` (single-color single-object),
   `ThreeMFExport` (multi-color multi-object with per-band color overlap governed by
   `COLOR_OVERLAP_MM` / `CAP_BASE_OVERLAP_MM`).
6. **UI + preview**: `Preview` (three.js scene), `PrintLook` (the Printed view: layer lines drawn in the
   material's shader, never in the mesh; Bambu presets tied to `#layer-height`; lighting setups), `UI` (panel wiring, generate/export handlers),
   `Paint` (water paint + color-correct modal), `Advanced.sync` (which color controls show).

**`MeshWorker`** runs `MeshGen.generate` in a Web Worker built from the page's own inline
script, so the page stays responsive and Cancel terminates the job. The worker has no DOM: it
sees form controls only as `{value, checked, type}` by id, State only for the fields in
`MeshWorker.STATE_IN`, and hands back only `STATE_OUT`. When `MeshGen` starts reading another
State field or writing one back, add it to those lists; anything else page-only (canvas,
layout, other DOM) must be resolved before the call. A failed job falls back to the main
thread with a console warning; `?noworker` forces the main thread for comparison.

The worker also repairs the mesh, cuts it into colour parts (`mesh.solids`, reused by the preview,
the check and exports while `ThreeMFExport._solidKey` is unchanged; add any new setting that affects
part geometry to that key), runs `SolidCheck` on those parts, and packages the 3MF
(`ThreeMFExport._pack`, which must stay free of DOM and State).

**Tiles** (`UI.generateTiles`) share a datum measured on the finished grid (`gridOnly`) and one palette,
replayed through a temporary in-memory `Project.active`. Anything a tile run changes on `State` must
be in its `keep` list. **`Titles`** decides whether a typed title or the last search belongs to the
current selection; name files and models through `Titles.place()`, not the inputs directly.

**`DOCS`** (just above `Intro`) is the documentation for every setting: one entry per setting or
family, keyed by control ids. It drives the hover tooltips (`Docs.initTips` tags each control and
its label with `data-doc` and drops the native `title`) and the Docs view (defaults and ranges are
read live from the controls). The panel was cut from 103 settings to 49 in December 2026: printed frames, edge text and cards are
gone (titles and legends belong to the poster), and seldom-used knobs became constants. Think hard
before adding one back. When you remove or rename a setting, old saved settings and projects pass
through `Settings._upgrade`. When you add, rename or change a setting, update its entry; in the
console, every id from `Inspector._fields(document.getElementById('side-panel'))` should resolve
via `Docs.forControl(id)`.

The core invariant is **print-ready is the bar**: `MeshGen` output must load into a slicer without
repair, floating objects, or color gaps. Anything touching mesh topology, base thickness, band
overlaps, or the disc/boundary shape masks should be tested against that bar before shipping.

## Design Context

Strategic and visual context for any design work lives in:

- **PRODUCT.md** — register (product), platform (web), users, purpose, positioning, brand
  personality, anti-references, and the five design principles. Read before UI changes.
- **DESIGN.md** — the visual system ("The workbench"): slate-black ground, one glacial-teal
  accent for action and selection, raised controls / recessed wells from one light source,
  rail + inspector + split workspace, the inspector spacing rhythm and folded prose, and the
  data colors (filament hexes, poster ink) that never re-theme. Its tokens mirror `:root` in
  `docs/index.html`.

Core design principles, abbreviated: the terrain is the hero; print-ready is the bar; instrument,
not app; every control earns its place; familiar to a slicer user. Anti-references: the vibe-coded
AI aesthetic (big radii, glows, gradient text, pills, cream) and toy/gamified map apps.
