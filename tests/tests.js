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
    if (world.offline) return null;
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
  // Trees 30 m tall on the west half; rock units in three north-south strips.
  Canopy.fetch = async (b, res) => { const m = new Uint8Array(res * res); sample(b, res, (la, lo, i) => { m[i] = lo < 10.05 ? 30 : 0; }); return m; };
  const T_ = k => Geology.TYPES.findIndex(t => t.key === k);
  Geology.fetch = async (b, res) => {
    const ids = new Int16Array(res * res);
    sample(b, res, (la, lo, i) => { ids[i] = lo < 10.03 ? 0 : lo < 10.06 ? 1 : la < 40.07 ? 2 : 3; });
    return { kind: 'geology', width: res, height: res, ids, sources: ['Test survey'],
      units: [{ type: T_('loose'), sub: 'Alluvium', age: 0.01 }, { type: T_('basalt'), sub: 'Old flow', age: 15 }, { type: T_('granite'), sub: 'Batholith', age: 120 }, { type: T_('granite'), sub: 'Stock', age: 90 }] };
  };
  window.confirm = () => true;
  let files = []; const realDownload = downloadBlob; downloadBlob = (blob, name) => files.push({ blob, name });
  let toasts = []; const realToast = toast; toast = (m, o) => { toasts.push(String(m)); realToast(m, o); };

  const base = {
    'mesh-res': '128', 'print-size': '150', 'vert-exag': '2', 'base-height': '4', 'step-mode': false, 'adv-count': '4',
    'color-source': 'satellite', 'sat-base-auto': true, 'sat-detail': '5', 'sat-deshade': '0', 'sat-autolevels': false,
    'winter-on': false, 'snowline': '1800', 'water-detect': true, 'river-recess': '0', 'drain-lakes': false, 'drain-floor': 'water', 'buildings-enable': false,
    'bnd-engrave': false, 'snap-filaments': false, 'layer-height': '0.2', 'export-bambu': true, 'export-bambu-settings': true,
    'relief-boost': '0', 'forest-texture': '0', 'geo-strata': true, 'export-zaa': false, 'sat-depth': '2.5', 'poster-title': '', 'tiling-enable': false,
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

  for (const mode of ['satellite', 'hybrid', 'landcover', 'geology', 'offline']) for (const shape of ['rect', 'circle'])
    test(`every part is closed: ${mode}, ${shape}`, async () => {
      const md = await build({ water: lake, offline: mode === 'offline' }, { 'color-source': mode === 'offline' ? 'satellite' : mode }, shape);
      ok(parts(md).length > 1, 'more than one part'); sound(parts(md), mode); ok(md.repairStats.ok, md.repairStats.issues.join());
    });
  test('every part is closed: contour steps', async () => { for (const offline of [false, true]) sound(parts(await build({ offline }, { 'step-mode': true })), 'steps'); });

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
    const tints = State.colorCapture.tints; ok(parts(a).every(p => p.name === 'Water' || tints.includes(p.hex)), 'printed colours are the photo’s: ' + parts(a).map(p => p.hex));
    const u = MeshWorker.usable; MeshWorker.usable = () => false;
    let b; try { b = await build({ water: lake }); } finally { MeshWorker.usable = u; }
    const sig = md => parts(md).map(p => p.name + p.hex + p.solid.t.length + ':' + p.solid.v.reduce((x, y) => x + y, 0)).join();
    eq(sig(a), sig(b), 'parts');
  });

  for (const offline of [false, true]) test(`drained lake in tiles stays on the plate${offline ? ', no imagery' : ''}`, async () => {
    const z = await tiles({ water: lake, drain: true, offline }, { 'drain-lakes': true });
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
  test('winter without imagery starts snow at the snowline', async () => {
    const md = await build({ offline: true }, { 'winter-on': true, snowline: '2000' });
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
  test('glaciers are not water', async () => {
    const kind = WaterDetection.TILE_SOURCES[0].kind;
    eq(kind('water_polygons', { kind: 'glacier' }), null, 'glacier'); eq(kind('water_polygons', { kind: 'water' }), 'still', 'lake');
  });
  test('the model stays level however it is turned', async () => {
    await build({}, {}); const P = Preview, up = () => { P._lastCam = null; P.updateCamera(); P.camera.updateMatrixWorld(); return P.camera.matrixWorld.elements; };
    try {
      for (let t = -3; t < 3; t += 0.7) for (const phi of [0.3, 0.9, 1.45]) { P.spherical.theta = t; P.spherical.phi = phi; ok(Math.abs(up()[2]) < 1e-6 && up()[6] > 0, `level at ${t}, ${phi}`); }
      const go = f => { f(); P._move(performance.now() + 1000); P._tween = null; };
      go(() => P.view({ theta: -Math.PI / 2, phi: 0 })); let e = up(); ok(e[0] > 0.999 && e[5] > 0.999, 'from above, east is right and north is up');
      P.spherical.theta = -Math.PI / 2 + 0.2; const q = () => Math.round(P.spherical.theta * 180 / Math.PI);
      go(() => P.turn(1)); eq(q(), -45, 'turn'); go(() => P.turn(-1)); eq(q(), -90, 'back'); go(() => P.turn(-1)); eq(q(), -135, 'and on');
      P.turn(1); P.turn(1); P._move(performance.now() + 1000); eq(q(), -45, 'two quick turns add up');
      P.spin(true); P._move(1000); const a = P.spherical.theta; P._move(1050); ok(P.spherical.theta < a, 'spins'); P.view({ phi: 1 }); ok(!P.spinning, 'a view button stops it');
    } finally { P.fitView(); }
  });
  test('printed view: quality and layer height are one setting', async () => {
    const seen = { ...PrintLook.state };
    try {
      eq(PrintLook.PRESETS.length, 10, 'presets');
      for (const p of PrintLook.PRESETS) {
        PrintLook.set({ quality: p.id });
        eq(parseFloat($('layer-height').value), p.h, p.name); eq($('look-quality').value, p.id, 'stays selected');
      }
      set({ 'layer-height': '0.12' }); $('layer-height').dispatchEvent(new Event('change'));
      eq(PrintLook.preset().h, 0.12, 'follows the panel'); eq(PrintLook.uniforms.tpH.value, 0.12, 'drawn at');
      ok($('cap-base').textContent.includes('0.12 mm'), 'base caption follows');
      localStorage.setItem(PrintLook.KEY, JSON.stringify({ mode: 'x', light: 'toString', quality: 'gone', az: 'n' }));
      PrintLook.init(); ok(PrintLook.LIGHTS[PrintLook.state.light] && PrintLook.preset(), 'bad saved values are ignored');
    } finally { set({ 'layer-height': '0.2' }); PrintLook.set(seen); }
  });
  test('printed view: draws in every light, and smooth is unchanged', async () => {
    const seen = { ...PrintLook.state }, R = Preview.renderer; ok(R, 'needs WebGL');
    const px = () => {
      Preview.updateCamera(); R.render(Preview.scene, Preview.camera);
      const g = R.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, d = new Uint8Array(w * h * 4);
      g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, d); return d;
    };
    const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) > 6) n++; return n; };
    try {
      PrintLook.set({ mode: 'smooth', light: 'workbench', quality: '20-std' }); await build({}, {}); Preview.resize();
      const plain = px(); ok(!R.shadowMap.enabled, 'no shadows on the workbench');
      PrintLook.set({ mode: 'printed' }); const std = px(); ok(differ(plain, std) > 500, 'layers show');
      // A level surface has no slope direction, which once turned lakes black.
      const quad = new THREE.Group(), geo = new THREE.PlaneBufferGeometry(400, 400);
      const flat = new THREE.Mesh(geo, PrintLook.material('#2d6abf')); flat.userData.hex = '#2d6abf'; flat.position.z = 40; quad.add(flat);
      Preview.scene.add(quad);
      const d = px(), c = (d.length / 4 >> 1) * 4; Preview.scene.remove(quad);
      ok(d[c + 2] > 90, `level ground keeps its colour: ${[...d.slice(c, c + 3)]}`);
      await build({}, {}); PrintLook.set({ mode: 'printed' });
      PrintLook.set({ quality: '28-draft' }); ok(differ(std, px()) > 500, 'quality changes the look');
      let last = px();
      for (const light of ['window', 'low', 'gallery']) { PrintLook.set({ light }); ok(R.shadowMap.enabled, light + ' casts shadows'); const now = px(); ok(differ(last, now) > 500, light + ' looks different'); last = now; }
      PrintLook.set({ az: 90 }); ok(differ(last, px()) > 500, 'the light turns');
      ok(R.info.programs.every(p => !p.diagnostics || p.diagnostics.runnable), 'shaders compile');
      PrintLook.set({ mode: 'smooth', light: 'workbench' }); eq(differ(plain, px()), 0, 'smooth is back as it was');
    } finally { PrintLook.set(seen); set({ 'layer-height': '0.2' }); }
  });
  test('printed view: controls work with no WebGL and no model', async () => {
    const r = Preview.renderer, g = Preview.modelGroup, m = State.meshData, seen = { ...PrintLook.state };
    Preview.renderer = null; Preview.modelGroup = null; State.meshData = null;
    try { PrintLook.set({ mode: 'printed' }); PrintLook.set({ light: 'low' }); PrintLook.set({ quality: '08-hq' }); }
    finally { Preview.renderer = r; Preview.modelGroup = g; State.meshData = m; PrintLook.set(seen); }
  });
  test('land cover is asked for the exact area, not one grown to a square', async () => {
    const real = window.Image, fetchLc = saveFns.find(f => f[0] === Landcover)[2]; let src = '';
    window.Image = class { set src(v) { src = v; setTimeout(() => this.onerror()); } };
    try { await fetchLc.call(Landcover, L.latLngBounds([[42.86, -122.41], [43.26, -121.87]]), 64); } finally { window.Image = real; }
    ok(/adjustAspectRatio=false/.test(src), src);
  });
  test('rivers start thin at their source', async () => {
    const n = 400, c = document.createElement('canvas'); c.width = c.height = n;
    const lineW = Object.assign(() => 8, { pxPerMm: 10 }), reach = WaterDetection.SOURCE_TAPER_MM;   // 0.8 mm wide
    WaterDetection.SOURCE_TAPER_MM = 20;                   // full width after 200 px
    const run = (lines, lake) => {
      const x = c.getContext('2d'); x.clearRect(0, 0, n, n); x.strokeStyle = 'white';
      const still = new Uint8ClampedArray(n * n * 4); if (lake) for (let i = 0; i < n * n; i++) if (i % n < 20) still[i * 4] = 255;
      WaterDetection._strokeRivers(x, lines.map(l => ({ width: 8, whole: true, clip: null, ...l })), lineW, still, new Uint8ClampedArray(n * n * 4), n);
      const d = x.getImageData(0, 0, n, n).data; return px => { let k = 0; for (let y = 0; y < n; y++) if (d[(y * n + px) * 4 + 3] > 128) k++; return k; };
    };
    // The mapped river comes in two tile pieces; the second starts in the buffer, upstream of the cut.
    const cut = [{ pts: [[20, 200], [160, 200]], clip: [0, 0, 150, n] }, { pts: [[140, 200], [390, 200]], whole: false, clip: [150, 0, 250, n] }];
    let w = run(cut); ok(w(30) <= 6 && w(30) >= 4, 'source ' + w(30)); ok(w(149) > w(30), 'widens'); ok(Math.abs(w(149) - w(152)) <= 1, 'no step at the tile edge'); eq(w(300), 8, 'downstream');
    w = run(cut, true); eq(w(40), 8, 'out of a lake'); w = run([{ ...cut[0], whole: false }]); eq(w(40), 8, 'from outside the map');
    // A thin tributary leaves the main river alone.
    w = run([{ pts: [[-50, 200], [390, 200]] , whole: false }, { pts: [[150, 100], [200, 200]] }]); eq(w(190) > 8 && w(300), 8, 'main river past a tributary');
    WaterDetection.SOURCE_TAPER_MM = reach;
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

  // ── relief boost, forest texture, geology, smooth slopes ──
  const top = md => { let m = 0; for (let i = 2; i < md.vertices.length; i += 3) if (!md.shapeMask || md.shapeMask[(i - 2) / 3]) m = Math.max(m, md.vertices[i]); return m; };
  const rough = d => { const n = Math.sqrt(d.length); let s = 0; for (let i = n + 1; i < d.length - n - 1; i++) s += Math.abs(4 * d[i] - d[i - 1] - d[i + 1] - d[i - n] - d[i + n]); return s; };
  for (const shape of ['rect', 'circle']) test(`relief boost sharpens without growing the model: ${shape}`, async () => {
    // Deep corners, outside the disc: carving toward them would lift the whole model.
    const w = { water: lake, ground: (la, lo) => (lake(la, lo) ? 1975 : cone(la, lo) - (dist(la, lo) > 1.05 ? 400 : 0)) };
    const a = await build(w, {}, shape), r = rough(State.elevationData.data), h = top(a);
    const b = await build(w, { 'relief-boost': '60' }, shape), e = State.elevationData.data;
    ok(rough(e) > r * 1.15, `detail ${rough(e) / r}`); ok(Math.abs(top(b) - h) < 0.15, `height ${h} → ${top(b)}`);
    const lk = new Set(); b.waterMask.forEach((v, i) => { if (v) lk.add(b.vertices[i * 3 + 2].toFixed(3)); });
    eq(lk.size, 1, 'lake levels'); sound(parts(b), 'boost');
  });
  test('relief boost and forest agree across a seam', async () => {
    fresh({}, { 'relief-boost': '60', 'forest-texture': '0.8' });
    const whole = L.latLngBounds([[S, W], [N, E]]), quarter = L.latLngBounds([[S, W], [40.05, 10.05]]), run = async (b, res) => {
      const ed = await Elevation.fetchElevation(b, res);
      await Relief.apply(ed, null, b, 1.2, 500, 3000); return ed.data; };
    const a = await run(whole, 128), q = await run(quarter, 64), mm = 150 / 11132;
    const fa = Canopy.relief(await Canopy.fetchPadded(whole, 128), whole, 128, mm), fq = Canopy.relief(await Canopy.fetchPadded(quarter, 64), quarter, 64, mm);
    let d = 0, f = 0;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const i = (y + 64) * 128 + x, j = y * 64 + x; d = Math.max(d, Math.abs(a[i] - q[j])); f = Math.max(f, Math.abs(fa[i] - fq[j])); }
    ok(d < 0.5, `ground differs by ${d} m`); ok(f < 0.02, `crowns differ by ${f} mm`);
  });
  test('forest texture stands only where trees do', async () => {
    const a = await build({ water: lake }, {}), b = await build({ water: lake }, { 'forest-texture': '0.8' });
    let west = 0, east = 0, wet = 0;
    for (let i = 0; i < a.waterMask.length; i++) { const d = b.vertices[i * 3 + 2] - a.vertices[i * 3 + 2]; if (a.waterMask[i]) wet = Math.max(wet, Math.abs(d)); else if (i % 128 < 64) west = Math.max(west, d); else east = Math.max(east, Math.abs(d)); }
    ok(west > 0.6 && west < 1.4, `crowns ${west} mm`); eq(east, 0, 'bare ground'); eq(wet, 0, 'water');
    eq(a.pixelBands.join(''), b.pixelBands.join(''), 'colours'); sound(parts(b), 'forest');
  });
  test('geology: rock types, names and layers in the base', async () => {
    const md = await build({}, { 'color-source': 'geology', 'base-height': '10', 'adv-count': '8' }), p = parts(md);
    sound(p, 'geology');
    for (const n of ['Loose deposits', 'Basalt', 'Other granite', 'Batholith (granite)', 'Other granite layer', 'Loose deposits layer']) ok(p.some(q => q.name === n), `${n} missing: ${p.map(q => q.name)}`);
    const z = n => Math.max(...p.find(q => q.name === n).solid.v.filter((v, i) => i % 3 === 2));
    ok(z('Batholith (granite) layer') < z('Basalt layer') && z('Basalt layer') < z('Loose deposits layer'), 'oldest rock lowest');
    const vol = l => l.reduce((x, q) => x + SolidCheck.solid(q.solid).volume, 0), under = p.filter(q => q.stratum || q.name === 'Base');
    set({ 'geo-strata': false }); const plain = parts(md);
    ok(!plain.some(q => q.stratum), 'layers off'); ok(Math.abs(vol(under) - vol(plain.filter(q => q.name === 'Base'))) < 1, 'layers fill the base exactly');
    const thin = parts(await build({}, { 'color-source': 'geology', 'base-height': '4' })); sound(thin, 'thin base');
    eq(thin.filter(q => q.stratum).length, 3, 'layers a 4 mm base has room for');
  });
  test('geology tiles share one set of rocks', async () => {
    // Each tile's own rocks would sort into other groups: one corner has only granites and basalt, enough colors to split the granites.
    const real = ThreeMFExport.generate, seen = {}; let z;
    ThreeMFExport.generate = function (md, o) { for (const p of parts(md)) (seen[p.name.replace(/ layer$/, '')] ??= new Set()).add(p.hex); return real.call(this, md, o); };
    try { z = await tiles({ water: lake }, { 'color-source': 'geology', 'base-height': '10', 'adv-count': '4' }); } finally { ThreeMFExport.generate = real; }
    eq(Object.keys(z).length, 4, 'tiles');
    for (const n in z) sound(z[n].list, n);
    const whole = [...State.advNames].sort().join();
    eq(Object.keys(seen).filter(k => k !== 'Base').sort().join(), whole, 'rocks'); for (const k in seen) eq(seen[k].size, 1, k + ' colors');
  });
  test('rock names sort into the right types', async () => {
    for (const [key, p] of [
      ['ba', { name: 'Late High Cascade Volcanics; Mt. McLoughlin Volcano', descrip: 'Basaltic andesite of Mt. McLoughlin; lava flows', best_age_top: 0.1 }],
      ['loose', { name: 'Quaternary surficial deposits; Glacial deposits', lith: 'Major: {mixed glacial sediment}' }],
      ['sed', { name: 'Clarno Formation', lith: 'Major: {fluviatile gravel, tuffaceous matrix}', best_age_top: 33 }],
      ['sed', { name: 'John Day Formation', lith: 'Major: {tuffaceous claystone, buff} Minor: {vitric tuff}', best_age_top: 20 }],
      ['ash', { name: 'Mazama Volcano; Mazama Ash', lith: 'Major: {lithic ignimbrite; rhyodacite}' }],
      ['lime', { name: 'Martin Bridge Formation', lith: 'Major: {fossiliferous limestone; weathering: fine calcite gravel}', best_age_top: 220 }],
      ['granite', { name: 'Wallowa Batholith', lith: 'Major: {tonalite}', best_age_top: 120 }], ['volc', { name: '', lith: 'volcanic rocks' }], ['other', { name: '', lith: '' }],
    ]) eq(Geology.TYPES[Geology.typeOf(p)].key, key, p.name || p.lith);
  });
  test('smooth slopes writes a file OrcaSlicer accepts', async () => {
    const md = await build({}), cfg = async on => {
      set({ 'export-zaa': on });
      const { blob } = await ThreeMFExport.generate(md, { slots: ExportDialog.slotMap(), bambu: BambuProject.opts() }), z = await JSZip.loadAsync(blob);
      return [JSON.parse(await z.file('Metadata/project_settings.config').async('string')), await z.file('3D/3dmodel.model').async('string')];
    };
    const [a, ax] = await cfg(false), [b, bx] = await cfg(true);
    eq(a.zaa_enabled, undefined, 'off'); ok(ax.includes('BambuStudio-02.06'), 'usual version when off');
    eq(b.zaa_enabled, '1', 'on'); ok(bx.includes('BambuStudio-02.04'), 'version Orca 2.4 opens');
    eq([b.tree_support_wall_count, b.raft_first_layer_expansion].join(), '0,2', 'values Orca rejects');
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
  test('no imagery: even elevation bands that fit one AMS', async () => {
    await build({ photo: () => [200, 40, 40] }); const red = State.bandTints[0];
    const md = await build({ offline: true, water: (la, lo) => la < 40.01 }), p = parts(md);
    ok(toasts.some(t => /unavailable/.test(t)), 'says so'); eq(p.map(q => q.name).join(), 'Water,Tint 1,Tint 2,Tint 3', 'bands');
    ok(!p.some(q => q.hex === red), 'no colours from the last model'); eq(ExportDialog._colors(md).length, 4, 'filaments');
    eq(State.bandLimits.join(), [1, 2].map(i => Math.round((md.minElev + i / 3 * (md.maxElev - md.minElev)) / 10) * 10).join(), 'limits');
    await build({}); ok(photoColorMode() && !State.elevColor, 'the next build is back to normal');
  });
  test('settings and projects from before the panel was cut down still load', async () => {
    const old = { 'color-source': 'elevation', 'adv-source': 'elevation', 'adv-colors-on': true, 'adv-color-1': '#ff0000', 'adv-thresh-1': '900', 'sat-cap': '60', 'water-slope': '20', 'ams-units': '1',
      'frame-enable': true, 'frame-title': 'Old Peak', 'frame-subtitle': 'Somewhere', 'poster-title': '', 'poster-subtitle': '', 'print-size': '170', 'sat-detail': '8' };
    fresh({}); $('poster-subtitle').value = '';
    ok(await Settings.importFile(new File([JSON.stringify(old)], 'old.json')), 'accepted');
    eq($('color-source').value, 'satellite', 'source'); eq($('print-size').value, '170', 'print size'); eq($('sat-detail').value, '8', 'detail');
    eq($('poster-title').value, 'Old Peak', 'poster title'); eq($('poster-subtitle').value, 'Somewhere', 'poster subtitle');
    $('poster-subtitle').value = ''; set(base); select();
    Project._list.unshift({ id: 'old1', name: 'Old', kind: 'elevation', count: 3, controls: { ...old, 'poster-title': 'Mine' }, datum: null, color: null, models: [] });
    Project.activate('old1', { quiet: true }); eq($('color-source').value, 'satellite', 'project source'); eq($('poster-title').value, 'Mine', 'a poster title of its own stays');
    await UI.generateModel(); ok(State.meshData.satellite, 'photo colours'); sound(parts(State.meshData), 'old project');
    Project.activate('', { quiet: true }); Project._list = Project._list.filter(p => p.id !== 'old1'); Project._save();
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
