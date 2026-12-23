// Page side: load the app in the iframe, inject `suite` into it, and report. The app's modules are
// top-level consts, reachable only from code evaluated inside its own page.
const saved = { ...localStorage };
const restore = () => { localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]); };
const frame = document.getElementById('app');
frame.onload = async () => {
  const w = frame.contentWindow, out = document.getElementById('out'), sum = document.getElementById('sum');
  try {
    for (let i = 0; i < 100 && !w.eval('typeof map !== "undefined" && !!map && !!Inspector.groups'); i++) await new Promise(r => setTimeout(r, 100));
    const only = new URLSearchParams(location.search).get('only') || '';
    const results = await w.eval(`(${suite})`)(only, r => {
      const li = document.createElement('li');
      li.className = r.error ? 'fail' : 'pass';
      li.textContent = `${r.name} (${r.ms} ms)` + (r.error ? `\n${r.error}` : '');
      out.appendChild(li);
    });
    const bad = results.filter(r => r.error).length;
    sum.textContent = `${results.length - bad} passed, ${bad} failed`;
    window.RESULTS = results;
  } catch (e) { sum.textContent = 'Could not run: ' + e; window.RESULTS = [{ name: 'setup', error: String(e) }]; }
  finally { frame.remove(); restore(); }
};

// Runs INSIDE the app page.
async function suite(only, report) {
  const eq = (a, b, m) => { if (a !== b) throw new Error(`${m}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
  const ok = (v, m) => { if (!v) throw new Error(m); };
  const $ = id => document.getElementById(id);
  const set = o => { for (const k in o) { const e = $(k); ok(e, 'no control ' + k); if (e.type === 'checkbox') e.checked = o[k]; else e.value = o[k]; } };

  // ── a made-up world, 0.1° square: a cone, with a caldera lake when asked ──
  const S = 40, W = 10, E = 10.1, N = 40.1;
  let world = {};
  const dist = (la, lo) => Math.hypot((la - 40.05) / 0.05, (lo - 10.05) / 0.05);
  const lake = (la, lo) => dist(la, lo) < 0.35;
  const cone = (la, lo) => 1000 + 1500 * Math.max(0, 1 - dist(la, lo)) + 40 * Math.sin(la * 900) * Math.cos(lo * 700);
  const sample = (b, res, f) => {
    const n = b.getNorth(), s = b.getSouth(), w = b.getWest(), e = b.getEast();
    for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) f(n - (y + 0.5) / res * (n - s), w + (x + 0.5) / res * (e - w), y * res + x);
  };
  const saveFns = [[Elevation, 'fetchElevation'], [WaterDetection, 'detect'], [Satellite, 'fetch'], [Landcover, 'fetch'], [Bathymetry, 'forBounds'], [Bathymetry, 'floor']].map(([o, k]) => [o, k, o[k]]);
  Elevation.fetchElevation = async (b, res) => {
    const data = new Float32Array(res * res);
    sample(b, res, (la, lo, i) => { data[i] = (world.ground || cone)(la, lo); });
    return { width: res, height: res, data, bounds: { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() } };
  };
  WaterDetection.detect = async (b, res) => {
    if (world.waterDelay) await new Promise(r => setTimeout(r, world.waterDelay));
    const m = new Uint8Array(res * res);
    if (world.water) sample(b, res, (la, lo, i) => { m[i] = world.water(la, lo) ? 1 : 0; });
    return { lakeMask: m, flattenMask: m.slice(), oceanMask: new Uint8Array(res * res), shoreMask: null, source: 'test' };
  };
  const photo = (la, lo) => { const d = dist(la, lo); return d < 0.3 ? [150, 130, 110] : d < 0.7 ? [95, 90, 60] : [35, 50, 25]; };
  Satellite.fetch = async (b, res) => {
    const rgb = new Uint8Array(res * res * 3);
    sample(b, res, (la, lo, i) => rgb.set((world.photo || photo)(la, lo), i * 3));
    return { width: res, height: res, rgb, missing: 0, total: 1 };
  };
  Landcover.fetch = async (b, res) => {
    const rgb = new Uint8Array(res * res * 3), pick = n => LC_RGB[LANDCOVER_CLASSES.findIndex(c => c.name === n)];
    sample(b, res, (la, lo, i) => rgb.set(pick(dist(la, lo) < 0.5 ? 'Bare' : 'Trees'), i * 3));
    return { width: res, height: res, rgb };
  };
  Bathymetry.forBounds = async () => (world.drain ? [{ name: 'Test Lake', surface: 1900 }] : []);
  Bathymetry.floor = async (l, b, res) => {
    const f = new Float32Array(res * res).fill(NaN);
    sample(b, res, (la, lo, i) => { if (dist(la, lo) < 0.32) f[i] = 300; });
    return f;
  };
  window.confirm = () => true;
  let files = []; const realDownload = downloadBlob; downloadBlob = (blob, name) => files.push({ blob, name });
  let toasts = []; const realToast = toast; toast = (m, o) => { toasts.push(String(m)); realToast(m, o); };

  const base = {
    'mesh-res': '128', 'print-size': '150', 'vert-exag': '2', 'base-height': '4', 'step-mode': false, 'adv-colors-on': true, 'adv-count': '4',
    'adv-source': 'satellite', 'color-source': 'satellite', 'sat-base-auto': true, 'sat-detail': '5', 'sat-deshade': '0', 'sat-autolevels': false, 'sat-high': '0',
    'winter-on': false, 'snowline': '1800', 'water-detect': true, 'river-recess': '0', 'drain-lakes': false, 'drain-floor': 'water', 'buildings-enable': false,
    'bnd-engrave': false, 'frame-enable': false, 'snap-filaments': false, 'ams-units': '1', 'layer-height': '0.2', 'export-bambu': true, 'export-bambu-settings': true,
    'poster-title': '', 'frame-title': '', 'tiling-enable': false,
  };
  const select = (shape = 'rect', b = [[S, W], [N, E]]) => {
    State.selectedBounds = L.latLngBounds(b); State.selectionShape = shape; State.boundaryPoly = null; State.customRect = null;
  };
  const fresh = (w = {}, o = {}, shape = 'rect') => {
    if (Project.active) Project.activate('', { quiet: true });
    world = w; UI._cache.m.clear(); files = []; toasts = [];
    State.waterOverride = State.colorOverride = null; set({ ...base, ...o }); select(shape);
  };
  const build = async (w, o, shape) => { fresh(w, o, shape); await UI.generateModel(); ok(State.meshData, 'no model: ' + toasts.join(' | ')); return State.meshData; };

  // Written separately from SolidCheck on purpose: a slow, obvious edge count.
  const audit = ({ v, t }) => {
    const m = new Map(); let open = 0, minZ = Infinity;
    for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) {
      const a = t[i + k], b = t[i + (k + 1) % 3], key = Math.min(a, b) + '_' + Math.max(a, b);
      m.set(key, (m.get(key) || 0) + (a < b ? 1 : -1));
    }
    for (const c of m.values()) if (c) open++;
    for (let i = 2; i < v.length; i += 3) minZ = Math.min(minZ, v[i]);
    return { open, minZ };
  };
  const parts = md => ThreeMFExport._buildTerrainSolids(md).built;
  const sound = (list, what) => { for (const p of list) { const a = audit(p.solid); eq(a.open, 0, `${what} · ${p.name} open edges`); ok(a.minZ > -1e-3, `${what} · ${p.name} reaches ${a.minZ} mm`); } };
  // Read an exported 3MF back.
  const read3mf = async blob => {
    const z = await JSZip.loadAsync(blob), x = await z.file('3D/3dmodel.model').async('string'), c = z.file('Metadata/model_settings.config');
    const list = [...x.matchAll(/<object id="(\d+)"[^>]*>\s*<mesh>([\s\S]*?)<\/mesh>/g)].map(m => ({
      name: 'part ' + m[1],
      solid: { v: [...m[2].matchAll(/<vertex x="(.*?)" y="(.*?)" z="(.*?)"/g)].flatMap(q => [+q[1], +q[2], +q[3]]),
               t: [...m[2].matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)].flatMap(q => [+q[1], +q[2], +q[3]]) } }));
    return { list, xml: x, hexes: [...x.matchAll(/displaycolor="(.*?)"/g)].map(m => m[1].toLowerCase()),
             slots: c ? [...(await c.async('string')).matchAll(/<part[\s\S]*?extruder" value="(\d+)"/g)].map(m => +m[1]) : [] };
  };
  const tiles = async (w, o) => {
    await build(w, { 'tiling-enable': true, 'tile-rows': '2', 'tile-cols': '2', ...o });
    files = []; await UI.generateTiles();
    eq(files.length, 1, 'zip written (' + toasts.join(' | ') + ')');
    const z = await JSZip.loadAsync(files[0].blob), out = {};
    for (const n of Object.keys(z.files)) out[n] = await read3mf(await z.file(n).async('blob'));
    return out;
  };
  const surface = (p, cond) => { const e = State.elevationData.data, vb = p.vertexBands, r = {}; for (let i = 0; i < vb.length; i++) if (!cond || cond(e[i], i)) r[vb[i]] = (r[vb[i]] || 0) + 1; return r; };

  const T = [];
  const test = (name, fn) => T.push([name, fn]);

  for (const mode of ['satellite', 'hybrid', 'landcover', 'elevation']) for (const shape of ['rect', 'circle'])
    test(`every part is closed: ${mode}, ${shape}`, async () => {
      const md = await build({ water: lake }, { 'adv-source': mode, 'color-source': mode }, shape);
      ok(parts(md).length > 1, 'more than one part'); sound(parts(md), mode); ok(md.repairStats.ok, md.repairStats.issues.join());
    });
  test('every part is closed: contour steps', async () => { sound(parts(await build({}, { 'adv-source': 'elevation', 'color-source': 'elevation', 'step-mode': true })), 'steps'); });

  test('flat underside keeps the shape on ragged outlines', async () => {
    const n = 40, mesh = { gridW: n, gridH: n, meshW: 100, meshH: 100, vertices: new Float32Array(n * n * 3), shapeMask: new Uint8Array(n * n) };
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n * n; i++) { mesh.vertices.set([(i % n) * 2.5, (n - 1 - (i / n | 0)) * 2.5, 5 + rnd()], i * 3); mesh.shapeMask[i] = rnd() < 0.85 ? 1 : 0; }
    const spec = flat => ({ active: () => true, floor: () => 0, ceil: i => mesh.vertices[i * 3 + 2], flat });
    const a = ThreeMFExport._buildStackSolid(mesh, spec(true)), b = ThreeMFExport._buildStackSolid(mesh, spec(false));
    eq(audit(a).open, 0, 'open edges'); ok(a.t.length < b.t.length, 'fewer triangles');
    ok(Math.abs(SolidCheck.solid(a).volume - SolidCheck.solid(b).volume) < 1e-3, 'same volume');
  });
  test('the ledger check catches a hole and sunken ground', async () => {
    const md = await build({}), p = parts(md)[0];
    eq(SolidCheck.solid(p.solid).open, 0, 'intact part'); eq(SolidCheck.solid({ v: p.solid.v, t: p.solid.t.slice(3) }).open, 3, 'one triangle removed');
    const v = md.vertices.slice(); v[2] = -5;
    ok(!SolidCheck.all([p], { ...md, vertices: v }).ok, 'sunken ground reported');
  });
  test('worker and page build the same model', async () => {
    const a = await build({ water: lake }); eq(MeshWorker.last, 'worker', 'ran in');
    const u = MeshWorker.usable; MeshWorker.usable = () => false;
    let b; try { b = await build({ water: lake }); } finally { MeshWorker.usable = u; }
    const sig = md => parts(md).map(p => p.name + p.hex + p.solid.t.length + ':' + p.solid.v.reduce((x, y) => x + y, 0)).join();
    eq(sig(a), sig(b), 'parts');
  });

  test('drained lake in tiles stays on the plate', async () => {
    const z = await tiles({ water: lake, drain: true }, { 'drain-lakes': true, 'adv-source': 'elevation', 'color-source': 'elevation' });
    eq(Object.keys(z).length, 4, 'tiles');
    for (const n in z) { sound(z[n].list, n); ok(Math.min(...z[n].list.map(p => audit(p.solid).minZ)) < 0.01, n + ' rests on the plate'); }
    ok(!toasts.some(t => /Check before/.test(t)), toasts.join(' | '));
  });
  test('photo tiles share one palette and fit one AMS', async () => {
    // Every quarter has its own strong colours, so palettes chosen tile by tile cannot agree.
    const quarters = (la, lo) => {
      const q = (la > 40.05 ? 2 : 0) + (lo > 10.05 ? 1 : 0), k = dist(la, lo) < 0.7 ? 1 : 0.55;
      return [[210, 90, 60], [70, 150, 60], [70, 90, 190], [215, 200, 120]][q].map(v => v * k);
    };
    const z = await tiles({ water: lake, photo: quarters }, {}), slotOf = {};
    for (const n in z) { sound(z[n].list, n); z[n].slots.forEach((s, i) => {
      ok(s >= 1 && s <= 4, `${n} uses slot ${s}`); const h = z[n].hexes[i];
      ok(!slotOf[h] || slotOf[h] === s, `${h} moved slot`); slotOf[h] = s; }); }
    ok(Object.keys(slotOf).length <= 4, 'colours: ' + Object.keys(slotOf)); eq(Project.active, null, 'project restored');
  });

  for (const water of [false, true]) test(`winter: no snow below the snowline, ${water ? 'with' : 'no'} water`, async () => {
    // Pale valley floor: the lightest colour is low down.
    const w = { photo: (la, lo) => (dist(la, lo) > 0.8 ? [225, 220, 205] : photo(la, lo)) };
    if (water) w.water = (la, lo) => la < 40.01;
    const md = await build(w, { 'winter-on': true, snowline: '1800' }), top = getBandConfig().colors.length - 1;
    eq(surface(md, e => e < 1750)[top] || 0, 0, 'white samples in the valley');
    ok((surface(md, e => e > 2100)[top] || 0) > 50, 'snow on the peak');
    ok(new Set(parts(md).map(p => p.hex)).size <= 4, 'fits four filaments');
  });
  test('winter: elevation colours start snow at the snowline', async () => {
    const md = await build({}, { 'winter-on': true, snowline: '2000', 'adv-source': 'elevation', 'color-source': 'elevation' });
    const snow = parts(md).find(p => p.name === 'Snow'), z = (2000 - md.minElev) * md.elevScale + md.baseHeight;
    ok(snow, 'has snow'); let hi = -Infinity; for (let i = 2; i < snow.solid.v.length; i += 3) hi = Math.max(hi, snow.solid.v[i]);
    let lo = Infinity; for (let i = 2; i < snow.solid.v.length; i += 3) lo = Math.min(lo, snow.solid.v[i]);
    // Cells that cross the line dip to the ground at their lower corner: up to one cell's rise.
    const rise = Math.max(...Array.from(md.vertices.subarray(0)).filter((_, i) => i % 3 === 2 && i % (128 * 3) > 2).map((v, i, a) => (i % 127 ? Math.abs(v - a[i - 1]) : 0))) * 2;
    ok(lo <= z + 0.01 && z - lo <= rise, `snow starts at ${lo.toFixed(2)} mm, the snowline is ${z.toFixed(2)} mm`); ok(hi > z, 'and rises above it');
  });

  test('water outside a circle costs no colour', async () => {
    const corner = (la, lo) => la < 40.005 && lo < 10.005;
    await build({ water: corner }, {}, 'circle'); const a = State.colorCapture.count;
    await build({}, {}, 'circle'); eq(a, State.colorCapture.count, 'land colours');
  });
  test('a circle learns colours only from ground that prints', async () => {
    // The corner patches are inside the square selection but outside the disc.
    await build({ photo: (la, lo) => (dist(la, lo) > 1.1 ? [250, 40, 40] : photo(la, lo)) }, {}, 'circle');
    for (const h of State.colorCapture.tints) ok(!(parseInt(h.slice(1, 3), 16) > 200 && parseInt(h.slice(3, 5), 16) < 90), 'corner red in the palette: ' + h);
  });
  test('small printable patches of a rare colour survive', async () => {
    // Pale 7 mm square: 0.2 % of the model, under the default Detail threshold.
    const patch = (la, lo) => Math.abs(la - 40.02) < 0.0024 && Math.abs(lo - 10.02) < 0.0024;
    const md = await build({ photo: (la, lo) => (patch(la, lo) ? [235, 225, 205] : photo(la, lo)) });
    const b = State.colorCapture.tints.findIndex(h => parseInt(h.slice(1, 3), 16) > 190) + 1;
    ok(b > 0, 'in the palette: ' + State.colorCapture.tints); ok((surface(md)[b] || 0) > 5, 'printed');
  });
  test('land below sea level is not water', async () => {
    const md = await build({ ground: (la, lo) => cone(la, lo) - 3000 });
    // Terrarium-style sea detection is off here because the map says there is no ocean.
    eq(md.waterMask.reduce((a, v) => a + v, 0), 0, 'water samples'); ok(!parts(md).some(p => p.name === 'Water'), 'no water part');
  });

  test('a lost imagery tile is filled from the next zoom up, or reported', async () => {
    const real = saveFns.find(f => f[0] === Satellite)[2], load = loadTileImage, b = L.latLngBounds([[S, W], [N, E]]);
    const img = document.createElement('canvas'); img.width = img.height = 256; img.naturalWidth = 256;
    const c = img.getContext('2d'); c.fillStyle = 'rgb(120,110,80)'; c.fillRect(0, 0, 256, 256);
    const run = async upOk => {
      const z0 = Math.min(terrainZoomForBounds(b), IMAGERY_SOURCES[currentImagerySource].maxZoom); let lost = null;
      loadTileImage = async url => {
        const own = url.includes(`/${z0}/`);
        if (own && !lost) lost = url;
        if (url === lost || (!own && !upOk)) throw new Error('tile failed to load');
        return img;
      };
      try { return await real.call(Satellite, b, 64); } finally { loadTileImage = load; }
    };
    const a = await run(true); eq(a.missing, 0, 'filled'); ok(a.rgb.every(v => v > 60), 'no black');
    const d = await run(false); eq(d.missing, 1, 'reported'); ok(d.rgb.every(v => v > 60), 'no black');
  });
  test('cancel does not wait for a slow layer', async () => {
    fresh({ waterDelay: 4000 }); const g = UI.generateModel(); await new Promise(r => setTimeout(r, 300));
    const t = performance.now(); UI.cancelRun(); await g; ok(performance.now() - t < 500, `took ${Math.round(performance.now() - t)} ms`);
  });
  test('time estimate matches the measured slice', async () => {
    set({ 'layer-height': '0.08' }); const h = PrintEstimate.hoursFor(63, 492); set({ 'layer-height': '0.2' });
    ok(Math.abs(h - 26.8) < 2.7, `Diamond Lake took 26.8 h, estimated ${h.toFixed(1)}`);
  });

  test('a title typed elsewhere names nothing here', async () => {
    fresh({}); const q = Geocode.lastName; Geocode.lastName = Geocode.lastQuery = '';
    const type = v => { $('poster-title').value = v; $('poster-title').dispatchEvent(new Event('input', { bubbles: true })); };
    type('Crater Lake'); ok(exportName('3mf').startsWith('crater-lake_'), exportName('3mf'));
    select('rect', [[45, 5], [45.1, 5.1]]); ok(!/crater/.test(exportName('3mf')), exportName('3mf'));
    await build({}, {}); select('rect', [[45, 5], [45.1, 5.1]]); $('poster-title').value = 'Crater Lake';
    await ThreeMFExport.generate(State.meshData, { slots: {}, bambu: BambuProject.opts() }).then(r => read3mf(r.blob)).then(r => ok(!/Crater/.test(r.xml), 'title inside the file'));
    type(''); Geocode.lastName = q;
  });
  test('settings file round trip', async () => {
    fresh({}, { 'print-size': '185', snowline: '2150', 'winter-on': true, 'sat-detail': '9' });
    Permalink.select(L.circle([40.05, 10.05], { radius: 3000 }), 'circle');
    set({ 'export-sidecar': true }); ExportDialog._sidecar(); set({ 'export-sidecar': false });
    const f = new File([files[0].blob], 'x.json'); const before = State.selectedBounds;
    set(base); select(); ok(await Settings.importFile(f), 'accepted');
    eq($('print-size').value, '185', 'print size'); eq($('snowline').value, '2150', 'snowline'); eq($('winter-on').checked, true, 'winter'); eq($('sat-detail').value, '9', 'detail');
    eq(State.selectionShape, 'circle', 'shape'); ok(Math.abs(State.selectedBounds.getNorth() - before.getNorth()) < 1e-6 && Math.abs(State.selectedBounds.getEast() - before.getEast()) < 1e-6, 'same circle');
    eq(await Settings.importFile(new File(['{"a":1}'], 'y.json')), false, 'other files refused');
  });
  test('an imported project cannot inject code', async () => {
    const x = `"><img src=x onerror="window.__pwned=1">`, n = Project._list.length;
    Project.importFile({ files: [new File([JSON.stringify({ terraprintProject: 1, id: `a'${x}`, name: x, controls: {}, kind: x, count: x, lcYear: x, created: x, datum: { minElev: x, mmPerM: 1, elevScale: 1 },
      color: { tints: [x], names: [x] }, filaments: [{ name: x, hex: x }], models: [{ key: x, box: { s: 1, w: 1, n: 2, e: 2 }, label: x, at: x }], slots: { [x]: 1 } })], 'p.json')], value: '' });
    await new Promise(r => setTimeout(r, 300)); eq(Project._list.length, n + 1, 'imported');
    const id = Project._list[0].id; Project.activate(id, { quiet: true }); Project.renderDialog(); await new Promise(r => setTimeout(r, 400));
    Project.activate('', { quiet: true }); Project._list = Project._list.filter(p => p.id !== id); Project._save();
    ok(!window.__pwned, 'script ran'); ok(/^[\w-]+$/.test(id), 'id ' + id);
  });
  test('every setting is documented', async () => {
    Docs.index(); eq(Inspector._fields($('side-panel')).map(e => e.id).filter(id => !Docs.forControl(id)).join(), '', 'undocumented');
  });

  const results = [];
  for (const [name, fn] of T) {
    if (only && !name.includes(only)) continue;
    const t = performance.now(); let error = null;
    try { await fn(); } catch (e) { error = (e && e.stack) || String(e); hideLoading(); }
    const r = { name, ms: Math.round(performance.now() - t), error };
    results.push(r); report(r);
  }
  return results;
}
