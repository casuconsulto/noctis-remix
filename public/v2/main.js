// noctis remix, embodied build: cabin, chart, drive, flight.
// free mode only. the galaxy is generated, never stored; what the
// pilot makes is the only state, and it lives in local storage here.
(function () {
  "use strict";
  const G = window.NoctisGen2;
  const L = window.NoctisGL;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const dist3 = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
  const KIND_WORDS = {
    ember: "ember world", rocky: "rocky world", desert: "desert world",
    verdant: "verdant world", ocean: "ocean world", frozen: "frozen world",
    giant: "gas giant",
  };
  const CLASS_WORDS = {
    o: "blue supergiant", b: "blue-white star", a: "white star",
    f: "pale yellow star", g: "yellow star", k: "orange star",
    m: "red dwarf",
  };
  // lithium: the one gentle pressure. tank 120 g, read off the
  // fuel orb in the room; short hops are free, long crossings burn.
  const lithiumCost = (ly) => ly < 5 ? 0 : Math.max(1, Math.round((ly - 5) * 1.5));
  const SHAPE = { o: "✦", b: "✦", a: "◆", f: "●", g: "●", k: "■", m: "▲" };

  let renderer;
  try {
    renderer = new L.Renderer($("view"));
  } catch (e) {
    const f = $("fatal");
    f.hidden = false;
    f.textContent = "this ship needs webgl2 to fly. try a newer browser.";
    return;
  }
  const gl = renderer.gl;

  // ---------- persistent state ----------
  const store = {
    load() {
      try { return JSON.parse(localStorage.getItem("noctis-remix-v2")) || {}; }
      catch (e) { return {}; }
    },
    save() {
      try { localStorage.setItem("noctis-remix-v2", JSON.stringify(saved)); }
      catch (e) { /* private mode: fly anyway */ }
    },
  };
  const rawSaved = store.load();
  const saved = Object.assign(
    { starId: null, visited: [], res: window.innerWidth > 700 ? "native" : "360",
      look: 100, sound: false, style: "drifter", depolarize: false,
      lithium: 120, internalLight: true },
    rawSaved);
  // one-time bump: profiles saved when 270 was the default read
  // blurry (oz dec 28); move them to 360 once, then respect choice
  if (rawSaved.res === "270" && !rawSaved.resBumped360) saved.res = "360";
  if (!saved.resBumped360) { saved.resBumped360 = true; store.save(); }
  // screens read blurry until right in front (oz dec 28): bump
  // 360 profiles to 480 on desktop once, then respect choice
  if (rawSaved.res === "360" && !rawSaved.resBumped480 &&
      window.innerWidth > 700) saved.res = "480";
  if (!saved.resBumped480) { saved.resBumped480 = true; store.save(); }
  // text still blurry at distance (oz dec 28): desktop default
  // is native now; bump 480 profiles once, then respect choice
  if (rawSaved.res === "480" && !rawSaved.resBumpedNative &&
      window.innerWidth > 700) saved.res = "native";
  if (!saved.resBumpedNative) { saved.resBumpedNative = true; store.save(); }
  saved.lithium = clamp(typeof saved.lithium === "number" ? saved.lithium : 120, 0, 120);
  if (typeof saved.internalLight !== "boolean") saved.internalLight = true;
  if (!saved.starId || !G.starById(saved.starId))
    saved.starId = G.startStar().id;

  // ---------- visual styles ----------
  // redecoration changes the cabin and the whole visual language:
  // hud palette (css, body[data-style]), sky/clear/fog tint, and a
  // presentation tint over star/planet colours. generation data is
  // untouched — same galaxy, different light. default is the
  // original drifter: spacious, pale grey-blue, warm trim.
  const THEMES = {
    drifter: {
      label: "drifter",
      clear: [0.012, 0.016, 0.035], chartClear: [0.008, 0.012, 0.028],
      fog: [0.01, 0.012, 0.03], tint: [1, 0.97, 0.9], tintAmt: 0.08,
      saturate: 1, orbit: [0.3, 0.42, 0.34], grid: [0.16, 0.24, 0.2],
      ringHere: [0.62, 0.93, 0.44], ringSel: [1, 0.91, 0.66],
      cabinAmbient: 0.74, furniture: "drifter",
      pal: { wall: [0.52, 0.58, 0.62], wallDark: [0.38, 0.44, 0.5],
        trim: [0.62, 0.68, 0.72], floorA: [0.36, 0.4, 0.43],
        floorB: [0.43, 0.47, 0.5], frame: [0.27, 0.32, 0.37],
        seat: [0.45, 0.36, 0.28], light: [1.0, 0.9, 0.7],
        screen: [0.03, 0.14, 0.07], screenText: [0.74, 1, 0.8],
        keys: [[0.45,0.9,0.45],[0.85,0.7,0.4],[0.5,0.8,0.85],[0.9,0.6,0.45]],
        holo: [0.35, 0.75, 0.65] },
    },
    house: {
      label: "house room",
      clear: [0.016, 0.014, 0.03], chartClear: [0.012, 0.01, 0.026],
      fog: [0.014, 0.012, 0.028], tint: [1, 0.88, 0.72], tintAmt: 0.16,
      saturate: 1.05, orbit: [0.45, 0.4, 0.3], grid: [0.24, 0.2, 0.16],
      ringHere: [0.95, 0.8, 0.5], ringSel: [1, 0.91, 0.66],
      cabinAmbient: 0.55, furniture: "house",
      pal: { wall: [0.36, 0.4, 0.38], wallDark: [0.26, 0.3, 0.29],
        trim: [0.55, 0.42, 0.28], floorA: [0.3, 0.26, 0.22],
        floorB: [0.36, 0.31, 0.26], frame: [0.2, 0.23, 0.22],
        seat: [0.42, 0.3, 0.24], light: [1.0, 0.92, 0.72],
        screen: [0.14, 0.32, 0.2], screenText: [0.55, 0.95, 0.6],
        keys: [[0.6,0.95,0.55],[0.95,0.8,0.45],[0.55,0.8,0.95],[0.95,0.6,0.5]],
        holo: [0.35, 0.75, 0.65] },
    },
    clean: {
      label: "clean",
      clear: [0.03, 0.045, 0.07], chartClear: [0.025, 0.04, 0.065],
      fog: [0.04, 0.06, 0.09], tint: [0.85, 0.93, 1], tintAmt: 0.18,
      saturate: 0.75, orbit: [0.45, 0.6, 0.75], grid: [0.2, 0.32, 0.45],
      ringHere: [0.4, 0.85, 1], ringSel: [1, 0.85, 0.4],
      cabinAmbient: 0.78, furniture: "clean",
      pal: { wall: [0.82, 0.85, 0.88], wallDark: [0.68, 0.72, 0.77],
        trim: [0.55, 0.68, 0.8], floorA: [0.74, 0.77, 0.8],
        floorB: [0.8, 0.83, 0.86], frame: [0.45, 0.52, 0.6],
        seat: [0.6, 0.7, 0.82], light: [0.95, 0.98, 1.0],
        screen: [0.75, 0.88, 0.95], screenText: [0.15, 0.35, 0.55],
        keys: [[0.5,0.8,0.95],[0.65,0.85,0.9],[0.8,0.9,0.95],[0.45,0.7,0.9]],
        holo: [0.4, 0.75, 0.95] },
    },
    arcade: {
      label: "arcade",
      clear: [0.02, 0.005, 0.045], chartClear: [0.016, 0.004, 0.04],
      fog: [0.03, 0.01, 0.06], tint: [1, 0.55, 1], tintAmt: 0.14,
      saturate: 1.6, orbit: [0.9, 0.3, 0.9], grid: [0.35, 0.1, 0.5],
      ringHere: [0.2, 1, 0.9], ringSel: [1, 0.9, 0.2],
      cabinAmbient: 0.5, furniture: "arcade",
      pal: { wall: [0.16, 0.1, 0.3], wallDark: [0.1, 0.06, 0.2],
        trim: [0.9, 0.25, 0.85], floorA: [0.08, 0.05, 0.16],
        floorB: [0.3, 0.12, 0.45], frame: [0.12, 0.08, 0.26],
        seat: [0.55, 0.15, 0.6], light: [0.3, 0.95, 1.0],
        screen: [0.05, 0.1, 0.3], screenText: [0.3, 1, 0.9],
        keys: [[1,0.3,0.9],[0.2,1,0.9],[1,0.9,0.2],[0.5,0.4,1]],
        holo: [1, 0.35, 0.95] },
    },
  };
  if (!THEMES[saved.style]) saved.style = "drifter";
  const theme = () => THEMES[saved.style];
  // presentation tint: pull a generated colour toward the style's
  // light and scale its saturation. never written back to generation.
  function tint(col) {
    const t = theme();
    const gray = (col[0] + col[1] + col[2]) / 3;
    return [0, 1, 2].map((i) => {
      const sat = gray + (col[i] - gray) * t.saturate;
      return clamp(lerp(sat, t.tint[i] * Math.max(sat, 0.15), t.tintAmt), 0, 1);
    });
  }

  // ---------- world state ----------
  const state = {
    mode: "cabin", // cabin | helm | chart | drive
    prevMode: "cabin",
    time: 0,
    star: null,
    system: null,
    ship: { pos: [0, 0, 0], vel: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, yawRate: 0 },
    cabin: { pos: [0, 1.62, 1.4], yaw: 0, pitch: -0.04 },
    chart: { yaw: 0.6, pitch: 0.55, dist: 58, stars: [], selected: null },
    drive: null,
    orbit: null,
    target: null, // {kind:'planet'|'star', planet?, dist}
    readout: null,
    fov: 0.85, // source dpp=200, 306x180 view: ~48deg vertical
    shake: 0,
  };

  function enterSystem(star, arrive) {
    state.star = star;
    state.system = G.system(star);
    state.orbit = null;
    state.target = null;
    planetMeshes.clear();
    if (!saved.visited.includes(star.id)) saved.visited.push(star.id);
    saved.starId = star.id;
    store.save();
    const planets = state.system.planets;
    if (arrive) {
      const outer = planets[planets.length - 1].orbitRadius;
      const a = G.rng("arrive:" + star.id + ":" + saved.visited.length)() * Math.PI * 2;
      state.ship.pos = [Math.cos(a) * outer * 1.18, outer * 0.16, Math.sin(a) * outer * 1.18];
      faceToward([0, 0, 0]);
      state.ship.vel = [0, 0, 0];
    } else {
      // wake near the kindest-looking planet, drifting toward it
      const kind = planets.find((p) => p.kind === "verdant" || p.kind === "ocean")
        || planets[0];
      const pp = G.planetPos(kind, state.time);
      state.ship.pos = [pp[0] + kind.radius * 7, pp[1] + kind.radius * 2.2,
        pp[2] + kind.radius * 7];
      faceToward(pp);
      state.ship.vel = [0, 0, 0];
      state.target = { kind: "planet", planet: kind, dist: dist3(state.ship.pos, pp) };
    }
    refreshChartStars();
    updateWhere();
  }

  function faceToward(point) {
    const d = [point[0]-state.ship.pos[0], point[1]-state.ship.pos[1],
      point[2]-state.ship.pos[2]];
    const len = Math.hypot(d[0], d[1], d[2]) || 1;
    state.ship.yaw = Math.atan2(-d[0], -d[2]);
    state.ship.pitch = Math.asin(clamp(d[1] / len, -1, 1));
    state.ship.roll = 0;
  }

  function refreshChartStars() {
    state.chart.stars = G.starsNear(state.star.pos, 62);
    if (!state.chart.selected ||
        !state.chart.stars.some((s) => s.id === state.chart.selected.id))
      state.chart.selected = null;
  }

  // ---------- procedural scene pieces ----------
  function starfieldMesh(count, seed, band) {
    const r = G.rng(seed);
    const data = [];
    for (let i = 0; i < count; i++) {
      let x, y, z;
      do {
        x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1;
      } while (x*x + y*y + z*z > 1 || x*x + y*y + z*z < 0.05);
      const l = Math.hypot(x, y, z);
      x /= l; y /= l; z /= l;
      if (band) y *= 0.16; // milky-way band hugging the plane
      const warm = r();
      const bright = band ? 0.25 + r() * 0.4 : 0.45 + r() * 0.55;
      const col = tint(warm < 0.18 ? [1, 0.82, 0.62]
        : warm < 0.4 ? [0.75, 0.85, 1] : [0.92, 0.94, 0.98]);
      data.push(x * 8800, y * 8800, z * 8800,
        col[0] * bright, col[1] * bright, col[2] * bright, 0, 1, 0);
    }
    return renderer.mesh(new Float32Array(data));
  }
  let starsFar, starsBand, starsBright, nebula;

  // faint coloured dust clusters, deep-space nebula feel
  function nebulaMesh() {
    const r = G.rng("sky:nebula");
    const data = [];
    const hues = [[0.35,0.5,0.75],[0.55,0.35,0.65],[0.3,0.65,0.55],[0.75,0.5,0.35]].map(tint);
    for (let c = 0; c < 7; c++) {
      const th = r() * Math.PI * 2, ph = Math.acos(r() * 2 - 1);
      const centre = [Math.sin(ph)*Math.cos(th), Math.cos(ph)*0.5, Math.sin(ph)*Math.sin(th)];
      const hue = hues[c % hues.length];
      for (let i = 0; i < 160; i++) {
        const spread = 0.16 * Math.pow(r(), 1.6);
        const p = centre.map((v) => v + (r() * 2 - 1) * spread);
        const l = Math.hypot(p[0], p[1], p[2]) || 1;
        const b = 0.05 + r() * 0.13;
        data.push(p[0]/l*8600, p[1]/l*8600, p[2]/l*8600,
          hue[0]*b, hue[1]*b, hue[2]*b, 0, 1, 0);
      }
    }
    return renderer.mesh(new Float32Array(data));
  }
  function disposeMesh(m) {
    if (!m) return;
    gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.buf);
  }
  function buildSky() {
    [starsFar, starsBand, starsBright, nebula].forEach(disposeMesh);
    starsFar = starfieldMesh(1500, "sky:far", false);
    starsBand = starfieldMesh(1100, "sky:band", true);
    starsBright = starfieldMesh(130, "sky:bright", false);
    nebula = nebulaMesh();
  }
  buildSky();

  const unitSphere = (() => {
    const b = new L.Builder();
    b.sphere([0, 0, 0], 1, 14, 20, () => [0.62, 0.6, 0.57]);
    return renderer.mesh(b);
  })();

  const planetMeshes = new Map();
  function planetMesh(planet) {
    if (planetMeshes.has(planet.id)) return planetMeshes.get(planet.id);
    const pal = planet.palette;
    const r = G.rng("surface:" + planet.id);
    const faceRand = [];
    for (let i = 0; i < 18 * 28; i++) faceRand.push(r());
    const b = new L.Builder();
    b.sphere([0, 0, 0], planet.radius, 18, 28, (lat, lon, rand) => {
      const bandWave = Math.sin((lat * 9 + planet.bandSeed * 4) * Math.PI);
      let col = bandWave > 0.25 ? pal.band : pal.base;
      if (planet.kind === "giant" && Math.abs(lat - 0.62) < 0.05 &&
          Math.abs(lon - planet.bandSeed) < 0.09)
        col = [0.78, 0.42, 0.3]; // one long storm
      if (lat < 0.09 || lat > 0.91) col = pal.cap;
      else if ((planet.kind === "verdant" || planet.kind === "ocean") &&
               rand > 0.72 && lat > 0.18 && lat < 0.82)
        col = planet.kind === "ocean" ? [0.3, 0.5, 0.34] : [0.16, 0.34, 0.5];
      else if (rand > 0.86) col = pal.band;
      const shade = 0.92 + rand * 0.16;
      return tint([col[0]*shade, col[1]*shade, col[2]*shade]);
    }, (la, lo) => faceRand[la * 28 + lo]);
    const mesh = renderer.mesh(b);
    let ring = null;
    if (planet.ring) {
      const rb = new L.Builder();
      rb.ring([0, 0, 0], planet.radius * 1.45, planet.radius * 2.35, 56,
        (t) => {
          const band = 0.55 + 0.45 * Math.sin(t * Math.PI * 14);
          const c = pal.band;
          return tint([c[0]*band + 0.25, c[1]*band + 0.23, c[2]*band + 0.2]);
        });
      ring = renderer.mesh(rb);
    }
    const entry = { mesh, ring };
    planetMeshes.set(planet.id, entry);
    return entry;
  }

  function orbitLineMesh(planet) {
    const data = [];
    const col = theme().orbit;
    let prev = null;
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const p = [Math.cos(a) * planet.orbitRadius,
        Math.sin(a) * planet.orbitRadius * planet.inclination,
        Math.sin(a) * planet.orbitRadius];
      if (prev) {
        data.push(prev[0], prev[1], prev[2], col[0], col[1], col[2], 0, 1, 0);
        data.push(p[0], p[1], p[2], col[0], col[1], col[2], 0, 1, 0);
      }
      prev = p;
    }
    return renderer.mesh(new Float32Array(data));
  }
  let orbitLines = [];
  let orbitLinesFor = null;
  function ensureOrbitLines() {
    if (orbitLinesFor === state.star.id) return;
    orbitLinesFor = state.star.id;
    orbitLines = state.system.planets.map(orbitLineMesh);
  }

  // ---------- interiors ----------
  // cabin styles are different interior types, not reskins: layout,
  // stations and furniture placement differ per style. drifter is
  // the baseline from the source study: a spacious station room,
  // capsule dome in the middle, main display on the front wall,
  // three screens on the right wall, gaze/proximity activation.
  // hull panels live in their own mesh so depolarize can smoke
  // them; frames/ribs stay solid, so the glass reads subdivided.
  function shell(b, hull, e, P, o) {
    const hw = o.hw, front = o.front, back = o.back, h = o.height;
    const depth = back - front, midZ = (front + back) / 2;
    // floor plates, alternating so the deck reads by pattern
    const cols = Math.max(4, Math.round(hw * 2 / 0.575));
    for (let i = 0; i < cols; i++)
      b.box([-hw + (i + 0.5) * (hw * 2 / cols), -0.03, midZ],
        [hw / cols + 0.01, 0.03, depth / 2 + 0.12], i % 2 ? P.floorA : P.floorB);
    // ceiling: hull panels between solid beams
    const rows = Math.max(3, Math.round(depth / 1.5));
    for (let i = 0; i < rows; i++) {
      const z0 = front + i * depth / rows, z1 = front + (i + 1) * depth / rows;
      const hole = o.domeHole; // skylight over the capsule: stand
      // under the dome and look up/out, depolarize or not
      if (hole && z1 > hole.z0 && z0 < hole.z1) {
        for (const side of [-1, 1])
          hull.box([side * (hole.x + hw + 0.12) / 2, h, (z0 + z1) / 2],
            [(hw + 0.12 - hole.x) / 2, 0.05, (z1 - z0) / 2 + 0.01], P.wallDark);
        if (z0 < hole.z0) hull.box([0, h, (z0 + hole.z0) / 2],
          [hole.x, 0.05, (hole.z0 - z0) / 2 + 0.01], P.wallDark);
        if (z1 > hole.z1) hull.box([0, h, (hole.z1 + z1) / 2],
          [hole.x, 0.05, (z1 - hole.z1) / 2 + 0.01], P.wallDark);
      } else
        hull.box([0, h, (z0 + z1) / 2], [hw + 0.12, 0.05, (z1 - z0) / 2 + 0.01], P.wallDark);
      if (i > 0 && !(hole && z0 > hole.z0 && z0 < hole.z1))
        b.box([0, h - 0.09, z0], [hw, 0.008, 0.008], P.wall);
    }
    e.box([0, h - 0.06, midZ], [0.14, 0.02, depth * 0.36], P.light);
    // side walls: smoked-glass-capable panels, solid posts between
    for (const side of [-1, 1]) {
      for (let i = 0; i < rows; i++) {
        const z0 = front + i * depth / rows, z1 = front + (i + 1) * depth / rows;
        hull.box([side * (hw + 0.06), h / 2, (z0 + z1) / 2],
          [0.06, h / 2 + 0.06, (z1 - z0) / 2 + 0.01], P.wall);
        hull.box([side * (hw + 0.06), h * 0.72, (z0 + z1) / 2],
          [0.065, 0.03, (z1 - z0) / 2 + 0.01], P.wallDark);
        if (i > 0) b.box([side * (hw - 0.02), h / 2, z0], [0.006, h / 2, 0.006], P.wall);
      }
      b.box([side * (hw - 0.02), 0.5, midZ], [0.025, 0.025, depth / 2], P.trim);
      b.box([side * (hw - 0.02), h - 0.12, midZ], [0.025, 0.025, depth / 2], P.trim);
    }
    // back wall panels + door outline
    const bcols = Math.max(3, Math.round(hw * 2 / 1.4));
    for (let i = 0; i < bcols; i++) {
      const bw = hw + 0.12;
      const x0 = -bw + i * bw * 2 / bcols, x1 = -bw + (i + 1) * bw * 2 / bcols;
      hull.box([(x0 + x1) / 2, h / 2, back + 0.06],
        [(x1 - x0) / 2 + 0.01, h / 2 + 0.06, 0.06], P.wall);
      if (i > 0) b.box([x0, h / 2, back - 0.02], [0.006, h / 2, 0.006], P.wall);
    }
    if (!o.noDoor) b.box([o.doorX || -hw + 0.8, 1.05, back - 0.03], [0.45, 1.05, 0.03], P.wallDark);
    if (!o.noDoor) { b.box([o.doorX || -hw + 0.8, 1.05, back - 0.05], [0.38, 0.98, 0.02], P.frame);
    e.box([(o.doorX || -hw + 0.8) + 0.34, 1.05, back - 0.07], [0.03, 0.03, 0.02], P.screenText); }
    // front wall around the window opening
    const w = o.win;
    hull.box([(-hw - 0.12 + w.x0) / 2, h / 2, front - 0.06],
      [(w.x0 + hw + 0.12) / 2, h / 2 + 0.06, 0.06], P.wall);
    hull.box([(hw + 0.12 + w.x1) / 2, h / 2, front - 0.06],
      [(hw + 0.12 - w.x1) / 2, h / 2 + 0.06, 0.06], P.wall);
    hull.box([(w.x0 + w.x1) / 2, (w.y0 - 0.12) / 2, front - 0.06],
      [(w.x1 - w.x0) / 2, (w.y0 + 0.12) / 2, 0.06], P.wall);
    hull.box([(w.x0 + w.x1) / 2, (h + 0.12 + w.y1) / 2, front - 0.06],
      [(w.x1 - w.x0) / 2, (h + 0.12 - w.y1) / 2, 0.06], P.wall);
    // window frame + mullions
    b.box([w.x0, (w.y0 + w.y1) / 2, front + 0.02], [0.05, (w.y1 - w.y0) / 2, 0.05], P.frame);
    b.box([w.x1, (w.y0 + w.y1) / 2, front + 0.02], [0.05, (w.y1 - w.y0) / 2, 0.05], P.frame);
    b.box([(w.x0 + w.x1) / 2, w.y1, front + 0.02], [(w.x1 - w.x0) / 2, 0.05, 0.05], P.frame);
    b.box([(w.x0 + w.x1) / 2, w.y0, front + 0.02], [(w.x1 - w.x0) / 2, 0.05, 0.05], P.frame);
    const mull = o.mullions == null ? 2 : o.mullions;
    for (let i = 1; i <= mull; i++) {
      const x = w.x0 + (w.x1 - w.x0) * i / (mull + 1);
      b.box([x, (w.y0 + w.y1) / 2, front], [0.006, (w.y1 - w.y0) / 2, 0.008], P.frame);
    }
    if (o.glass) o.glass.box([(w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2, front - 0.01],
      [(w.x1 - w.x0) / 2, (w.y1 - w.y0) / 2, 0.008], [0.4, 0.55, 0.65]);
    if (!o.noSill) b.box([(w.x0 + w.x1) / 2, w.y0 - 0.04, front + 0.18],
      [(w.x1 - w.x0) / 2, 0.04, 0.16], P.trim); // sill
  }
  // a wall screen: frame, glowing face, glyph bars. face = +x/-x/+z.
  // bare = frame bezel only: terminal screens carry the diegetic
  // console quad as their one display plane, so no emissive face or
  // glyph bars may sit under/over it (z-fighting green bars).
  function screen(b, e, P, x, y, z, wdt, hgt, face, bare) {
    const t = 0.04;
    if (bare) {
      // panel built into the wall, not floating over it (oz dec
      // 28): dark recess in the wall plane, thin molding frame
      // flush around it, quad sits just proud of the recess.
      const m = 0.05; // molding width
      if (face === "z") {
        b.box([x, y, z - 0.012], [wdt / 2, hgt / 2, 0.012], P.wallDark);
        b.box([x, y + hgt / 2 + m / 2, z], [wdt / 2 + m, m / 2, 0.015], P.frame);
        b.box([x, y - hgt / 2 - m / 2, z], [wdt / 2 + m, m / 2, 0.015], P.frame);
        b.box([x - wdt / 2 - m / 2, y, z], [m / 2, hgt / 2, 0.015], P.frame);
        b.box([x + wdt / 2 + m / 2, y, z], [m / 2, hgt / 2, 0.015], P.frame);
      } else {
        const s = face === "x" ? 1 : -1;
        b.box([x + s * 0.012, y, z], [0.012, hgt / 2, wdt / 2], P.wallDark);
        b.box([x, y + hgt / 2 + m / 2, z], [0.015, m / 2, wdt / 2 + m], P.frame);
        b.box([x, y - hgt / 2 - m / 2, z], [0.015, m / 2, wdt / 2 + m], P.frame);
        b.box([x, y, z - wdt / 2 - m / 2], [0.015, hgt / 2, m / 2], P.frame);
        b.box([x, y, z + wdt / 2 + m / 2], [0.015, hgt / 2, m / 2], P.frame);
      }
      return;
    }
    if (face === "z") {
      b.box([x, y, z], [wdt / 2 + 0.04, hgt / 2 + 0.04, t], P.frame);
      e.box([x, y, z + t], [wdt / 2, hgt / 2, 0.015], P.screen);
      for (let i = 0; i < 5; i++)
        e.box([x - wdt * 0.18 + (i % 2) * wdt * 0.2, y + hgt * 0.3 - i * hgt * 0.15, z + t + 0.02],
          [wdt * (0.28 - (i % 3) * 0.06), 0.025, 0.01], P.screenText);
    } else {
      const s = face === "x" ? 1 : -1;
      b.box([x, y, z], [t, hgt / 2 + 0.04, wdt / 2 + 0.04], P.frame);
      e.box([x - s * t, y, z], [0.015, hgt / 2, wdt / 2], P.screen);
      for (let i = 0; i < 5; i++)
        e.box([x - s * (t + 0.02), y + hgt * 0.3 - i * hgt * 0.15,
          z - wdt * 0.18 + (i % 2) * wdt * 0.2],
          [0.01, 0.025, wdt * (0.28 - (i % 3) * 0.06)], P.screenText);
    }
  }
  function seat(b, P, x, z, big) {
    const s = big ? 1.25 : 1;
    b.box([x, 0.28, z], [0.16 * s, 0.28, 0.16 * s], P.frame);
    b.box([x, 0.62, z], [0.34 * s, 0.07, 0.32 * s], P.seat);
    b.box([x, 1.05, z + 0.33 * s], [0.34 * s, 0.45, 0.07], P.seat);
    b.box([x, 1.42, z + 0.33 * s], [0.2 * s, 0.12, 0.07], P.seat);
  }
  function keysRow(e, P, x, y, z, n, alongZ) {
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 0.145;
      e.box(alongZ ? [x, y, z + off] : [x + off, y, z],
        alongZ ? [0.07, 0.012, 0.045] : [0.045, 0.012, 0.07],
        P.keys[i % P.keys.length]);
    }
  }
  function plant(b, x, y, z, pot, leaf, n) {
    b.cylinder([x, y, z], 0.09, 0.07, 0.14, 9, pot, [0.25, 0.18, 0.12]);
    for (let i = 0; i < (n || 7); i++) {
      const a = (i / (n || 7)) * Math.PI * 2;
      b.cylinder([x + Math.cos(a) * 0.05, y + 0.14, z + Math.sin(a) * 0.05],
        0.028, 0.004, 0.22 + (i % 3) * 0.05, 5, leaf);
    }
  }

  const INTERIORS = {
    // the original drifter, from the study: spacious station room,
    // capsule dome center, main display front, right-wall screens.
    drifter(P) {
      // rebuilt element-by-element from source layout (1000u = 1m,
      // z mirrored so front is -z, capsule center at origin):
      // walk box x +-3.1, z -2.8..+2.7 (source -300..-5800 rel
      // capsule -3100); right screens on wall x=+3.54, each
      // 0.75 wide x 0.51 tall, centers z=-1.17/-0.36/+0.46 beside
      // the capsule, y at eye height; main display is the front
      // wall itself (text plane), not a console; capsule domes
      // r=1.8 h=1.667 center, upper dome overhead (rim 0.52 above
      // eye), lower sunk as floor bowl; left wall and rear empty.
      // named deviation: window band above the main display for
      // direct-control helm (source sees space via dome/depolarize).
      const b = new L.Builder(), hull = new L.Builder(), e = new L.Builder();
      const net = new L.Builder(); // drawn translucent, see drawCabin
      const glass = new L.Builder(); // dome glass, faint, see drawCabin
      shell(b, hull, e, P, { hw: 3.54, front: -3.1, back: 3.05, height: 3.4,
        win: { x0: -2.6, x1: 2.6, y0: 2.92, y1: 3.32 }, mullions: 2,
        noDoor: true, noSill: true, glass,
        domeHole: { x: 1.55, z0: -1.55, z1: 1.55 } });
      // landing capsule center: floor bowl + dome overhead
      // bowl is walkable floor (source: walk across it), sunk
      // flush with the deck — a rim ring and a shallow dish the
      // pilot crosses, not a platform blocking the room's centre
      b.cylinder([0, 0, 0], 1.8, 1.8, 0.035, 36, P.wallDark, P.frame);
      b.cylinder([0, 0.035, 0], 1.55, 1.55, 0.015, 36, P.frame, P.wallDark);
      e.cylinder([0, 0.05, 0], 1.82, 1.82, 0.012, 36, P.screenText);
      // dome is a section on top of the ship: glass cap over the
      // ceiling skylight, faint subdivision only — no dark ribs
      // or bands slashing across the view (oz dec 28)
      const dome = new L.Builder();
      dome.sphere([0, 2.35, 0], 1.75, 12, 32, () => [0.45, 0.6, 0.65]);
      for (let i = 0; i < dome.data.length; i += 27) {
        const ys = [dome.data[i+1], dome.data[i+10], dome.data[i+19]];
        const ay = (ys[0] + ys[1] + ys[2]) / 3;
        if (ay < 3.38) continue; // cap above the ceiling plane only
        for (let j = 0; j < 27; j++) glass.data.push(dome.data[i + j]);
      }
      // skylight frame ring at the ceiling opening
      for (let i = 0; i < 36; i++) {
        const a = (i + 0.5) / 36 * Math.PI * 2;
        const seg = 2 * Math.PI * 1.55 / 36;
        const horiz = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a));
        b.box([Math.cos(a) * 1.55, 3.4, Math.sin(a) * 1.55],
          horiz ? [0.02, 0.03, seg / 2] : [seg / 2, 0.03, 0.02], P.wallDark);
      }
      // capsule net: floor to ceiling around the bowl, the pilot
      // walks around it; the fuel orb hangs inside it (drawn live,
      // its size/flash is the lithium gauge)
      // fine net, not planks: 8 ribs, near-black, drawn at low
      // alpha so sightlines to display/screens stay clear
      const netCol = [0.13, 0.15, 0.16];
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        net.cylinder([Math.cos(a) * 1.8, 0.18, Math.sin(a) * 1.8],
          0.003, 0.003, 3.22, 5, netCol);
      }
      // rings kept clear of the eye line: a ring at eye height
      // reads as a beam across the whole view
      for (const ry of [0.35, 1.05, 2.15, 3.3])
        for (let i = 0; i < 36; i++) {
          const a = (i + 0.5) / 36 * Math.PI * 2;
          const seg = 2 * Math.PI * 1.8 / 36;
          const horiz = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a));
          net.box([Math.cos(a) * 1.8, ry, Math.sin(a) * 1.8],
            horiz ? [0.003, 0.003, seg / 2] : [seg / 2, 0.003, 0.003], netCol);
        }
      // main display: front wall text plane (source screen()).
      // frame bezel only — the console quad at z=-3.02 is the one
      // display plane; the old emissive face/bars sat offset from
      // it and in front of it, doubling the panel into green bars.
      // wide landscape panels built into the wall (oz dec 28:
      // wider rather than taller, integrated not floating)
      screen(b, e, P, -0.85, 1.85, -3.08, 1.84, 1.93, "z", true);
      // right wall trio spread along the wall, wide panels
      for (const z of [-1.95, 0, 1.95])
        screen(b, e, P, 3.52, 1.85, z, 1.63, 1.83, "x", true);
      b.box([3.44, 2.95, 0], [0.05, 0.07, 0.09], P.frame); // lamp housing, above panels
      // detail density so the big room reads as a lived-in ship,
      // not a bare hangar: subdivision mosaic on the empty walls,
      // ceiling beams, floor inlay, warm light strips
      const mosaic = [[0.46, 0.52, 0.57], [0.58, 0.63, 0.67], [0.5, 0.56, 0.61]];
      for (let i = 0; i < 6; i++) { // left wall subdivision mosaic
        const z = -2.6 + i * 1.05;
        for (let r = 0; r < 3; r++)
          b.box([-3.51, 0.58 + r * 1.12, z + 0.52], [0.012, 0.53, 0.5],
            mosaic[(i + r) % 3]);
      }
      for (let i = 0; i < 6; i++) { // back wall subdivision mosaic
        const x = -2.9 + i * 1.16;
        for (let r = 0; r < 3; r++)
          b.box([x + 0.57, 0.58 + r * 1.12, 3.01], [0.55, 0.53, 0.012],
            mosaic[(i + r + 1) % 3]);
      }
      // right wall mosaic only clear of the trio panels: skip
      // zone = quad bounds + margin. trio quads (pre-scale) span
      // z -2.725..-1.175 / -0.775..0.775 / 1.175..2.725, so the
      // only clear wall is the end slivers; the old z=+-2.95
      // half-0.4 slabs overlapped the edge quads and, sitting
      // proud of the quad plane, occluded their edges as grey
      // slabs (oz dec 28). same rule audited all interiors:
      // house poster, clean cubes, arcade neon all clear their
      // console/chart quads by >0.4m.
      for (const z of [-2.93, 2.93]) for (let r = 0; r < 3; r++)
        b.box([3.525, 0.58 + r * 1.12, z], [0.008, 0.53, 0.09],
          mosaic[r % 3]);
      for (const z of [-2.2, 2.2]) // ceiling beams, clear of the dome
        b.box([0, 3.3, z], [3.54, 0.02, 0.02], P.wallDark);
      for (const side of [-1, 1]) // warm strips high on the wall,
        // clear above the chart screens — never crossing them
        e.box([side * 3.48, 3.2, 0], [0.02, 0.02, 2.9], P.light);
      e.box([0, 3.2, 3.0], [3.4, 0.02, 0.02], P.light);
      for (let i = 0; i < 8; i++) { // floor inlay spokes around bowl
        const a = i / 8 * Math.PI * 2;
        b.box([Math.cos(a) * 2.45, 0.012, Math.sin(a) * 2.45],
          [0.5, 0.012, 0.025], P.trim);
      }
      // storage niches + canisters along the left wall
      for (const z of [-1.9, 0.4, 2.3]) {
        b.box([-3.25, 0.45, z], [0.28, 0.45, 0.55], P.wallDark);
        b.cylinder([-3.25, 0.9, z - 0.18], 0.09, 0.09, 0.34, 10, P.trim, P.frame);
        b.cylinder([-3.25, 0.9, z + 0.16], 0.07, 0.07, 0.26, 10, P.frame, P.trim);
      }
      // warm light pools on the deck where the pilot stands
      for (const [px, pz] of [[-2.2, 2.3], [2.6, -0.4], [-1.2, -2.2], [0, 2.4]])
        e.cylinder([px, 0.015, pz], 0.85, 0.85, 0.012, 24, [0.4, 0.29, 0.16]);
      // wall panels + vents at human height, both side walls
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
        const z = -2.4 + i * 1.2;
        if (side > 0) continue; // right wall is the trio panels now
        b.box([side * 3.5, 1.2, z], [0.02, 0.5, 0.5], P.wallDark);
        b.box([side * 3.48, 1.2, z], [0.012, 0.42, 0.42], P.wall);
        for (let v = 0; v < 4; v++)
          b.box([side * 3.46, 0.95 + v * 0.16, z], [0.01, 0.015, 0.34], P.trim);
      }
      // conduit runs + junction boxes, front wall flanks
      for (const side of [-1, 1]) {
        b.box([side * 2.9, 1.0, -3.02], [0.45, 0.035, 0.035], P.frame);
        b.box([side * 2.9, 1.55, -3.02], [0.45, 0.025, 0.025], P.trim);
        b.box([side * 3.25, 1.28, -3.0], [0.14, 0.2, 0.05], P.wallDark);
        e.box([side * 3.25, 1.38, -2.96], [0.03, 0.03, 0.015], P.screenText);
      }
      // floor guide stripes along the walkways
      for (const side of [-1, 1]) {
        b.box([side * 2.55, 0.014, 0], [0.03, 0.012, 2.9], P.trim);
        b.box([side * 2.38, 0.014, 0], [0.025, 0.012, 2.9], P.frame);
      }
      b.box([0, 0.014, 2.55], [3.4, 0.012, 0.03], P.trim);
      // lower visual ceiling: dropped beams + hanging warm lights
      for (const z of [-2.2, 2.2]) { // dropped beams clear of dome
        b.box([0, 3.05, z], [3.54, 0.03, 0.03], P.wallDark);
        for (const x of [-2.4, 0, 2.4]) {
          b.box([x, 2.93, z], [0.03, 0.06, 0.03], P.frame);
          e.box([x, 2.85, z], [0.16, 0.035, 0.09], P.light);
        }
      }
      // named deviation, oz-directed 2026-12-28: source dimensions
      // felt like "a small room in a house, not a whole spaceship",
      // so the drifter scales up 2.25x (small house, not massive),
      // layout/proportions kept.
      // eye height stays human — the ship grows around the pilot.
      // floor plan scales 2.25x, height only 1.35x: wide and
      // low-ceilinged reads small-house; uniform scale read hangar
      const S = 2.25, SY = 0.80; // ceiling 3.4*0.80=2.72m
      // source ratio (oz dec 28, checked in reference): screens
      // y -300..+210 around eye plane 0, dome rim 515 above eye,
      // roof eye 750 above, manual box ~5x5x1 -> height/width
      // ~1100/6450 = 0.17. ours 2.72/15.9 = 0.17. scale is the
      // named deviation, proportions are source.
      for (const bd of [b, hull, e, net, glass])
        for (let i = 0; i < bd.data.length; i += 9) {
          bd.data[i] *= S; bd.data[i + 1] *= SY; bd.data[i + 2] *= S;
        }
      return { b, hull, e, net, glass,
        // walk the whole ship: bounds near the hull, no invisible
        // wall a metre short of every bulkhead (oz dec 28)
        bounds: { x: 3.38 * S, z0: -2.95 * S, z1: 2.9 * S },
        // no centre solid: bowl + net are walkable/crossable,
        // the whole floor plan is the pilot's (oz dec 28).
        // only the storage niches against the left wall block.
        solids: [[-3.25 * S, -1.9 * S, 0.7],
          [-3.25 * S, 0.4 * S, 0.7], [-3.25 * S, 2.3 * S, 0.7]],
        bowlR: 1.8 * S,
        walkSpeed: 2.4, holoScale: S * 0.8,
        // spawn back-left, as in the manual interior shot: looking
        // across the room past the orb to display and screens
        spawn: [-4.9, 1.62, 5.15], spawnYaw: -0.62,
        helmEye: [0, 2.5 * SY, -2.55 * S],
        holo: [-2.1 * S, 0.85 * SY, 0],
        // orb hangs above the eye line, small and warm: a gauge
        // you glance up at, not a sun in the sightline
        orb: { pos: [0, 2.28, 0], maxR: 0.42 },
        console: { c: [-0.85 * S, 1.85 * SY, -3.08 * S], w: 1.76 * S, h: 1.85 * SY, n: [0, 0, 1] },
        quads: [-1.95, 0, 1.95].map((z, i) => ({
          c: [3.52 * S, 1.85 * SY, z * S], w: 1.55 * S, h: 1.75 * SY, n: [-1, 0, 0],
          screen: i })), // goesnet / chart / planetary map, as manual
        // station points at human height, xz scaled: the display
        // centre is metres overhead now, interaction isn't
        stations: [
          { id: "terminal", label: "main display", pos: [-0.85 * S, 1.62, -2.9 * S], r: 2.2 * S },
          { id: "chart", label: "chart screen", pos: [7.1, 1.62, 0], r: 3.6,
            lamp: [3.4 * S, 2.95 * SY, 0] },
          { id: "helm", label: "take the helm", pos: [0, 1.62, -2.45 * S], r: 1.4 * S },
        ] };
    },
    // house room: domestic arrangement — rug zone, sofa, shelf wall,
    // desk terminal, chart table, seat at the window
    house(P) {
      const b = new L.Builder(), hull = new L.Builder(), e = new L.Builder();
      shell(b, hull, e, P, { hw: 2.3, front: -3.3, back: 2.7, height: 2.7,
        win: { x0: -1.55, x1: 1.55, y0: 0.85, y1: 2.35 }, mullions: 2, doorX: -1.2 });
      for (let i = 0; i < 7; i++)
        b.box([-0.5, 0.012, -0.2 + i * 0.34], [1.05, 0.012, 0.16],
          i % 2 ? [0.45, 0.22, 0.2] : [0.62, 0.44, 0.3]);
      seat(b, P, 0, -2.35);
      b.box([0, 0.78, -2.95], [0.95, 0.1, 0.24], P.wallDark);
      keysRow(e, P, 0, 0.885, -2.95, 12, false);
      b.cylinder([-1.15, 0.84, -3.12], 0.055, 0.05, 0.11, 9,
        [0.75, 0.4, 0.3], [0.35, 0.2, 0.14]);
      plant(b, 1.2, 0.84, -3.12, [0.5, 0.32, 0.22], [0.3, 0.55, 0.32]);
      // desk terminal, right wall
      b.box([1.95, 0.45, -1.5], [0.35, 0.45, 0.75], P.wallDark);
      b.box([1.95, 0.93, -1.5], [0.4, 0.04, 0.8], P.trim);
      screen(b, e, P, 2.14, 1.42, -1.5, 1.73, 0.7, "x", true);
      b.box([1.78, 0.98, -1.5], [0.16, 0.025, 0.5], P.frame);
      seat(b, P, 1.45, -1.5);
      // chart table, left wall
      b.cylinder([-1.55, 0, -0.7], 0.42, 0.3, 0.92, 12, P.wallDark, P.trim);
      e.cylinder([-1.55, 0.92, -0.7], 0.52, 0.52, 0.03, 20,
        P.holo.map((v) => v * 0.55), P.holo);
      // sofa + bookshelf along the back, poster right
      b.box([0.7, 0.35, 2.25], [1.1, 0.35, 0.4], [0.5, 0.34, 0.26]);
      b.box([0.7, 0.85, 2.55], [1.1, 0.4, 0.14], [0.45, 0.3, 0.23]);
      b.box([-0.45, 0.55, 2.25], [0.12, 0.55, 0.4], [0.45, 0.3, 0.23]);
      b.box([1.85, 0.55, 2.25], [0.12, 0.55, 0.4], [0.45, 0.3, 0.23]);
      b.box([-1.9, 1.1, 1.2], [0.18, 1.1, 0.9], P.trim);
      const bookCols = [[0.6,0.3,0.28],[0.3,0.45,0.6],[0.65,0.55,0.3],
        [0.35,0.55,0.4],[0.55,0.4,0.6]];
      for (let shelf = 0; shelf < 3; shelf++) {
        b.box([-1.78, 0.55 + shelf * 0.62, 1.2], [0.06, 0.03, 0.85], P.wallDark);
        for (let i = 0; i < 6; i++)
          b.box([-1.78, 0.72 + shelf * 0.62, 0.85 + i * 0.14], [0.11, 0.15, 0.05],
            bookCols[(i + shelf) % bookCols.length]);
      }
      b.box([2.28, 1.75, 0.9], [0.02, 0.5, 0.38], [0.12, 0.16, 0.26]);
      for (let i = 0; i < 4; i++)
        b.box([2.26, 1.95 - i * 0.11, 0.9], [0.012, 0.04, 0.24 - i * 0.035],
          [[0.85,0.6,0.4],[0.75,0.5,0.42],[0.6,0.42,0.5],[0.45,0.4,0.6]][i]);
      b.box([2.26, 1.38, 0.9], [0.012, 0.05, 0.34], [0.3, 0.45, 0.4]);
      plant(b, -1.8, 0, 2.3, [0.5, 0.32, 0.22], [0.3, 0.55, 0.32], 9);
      return { b, hull, e, bounds: { x: 1.95, z0: -2.75, z1: 2.35 },
        solids: [[0, -2.35, 0.55], [-1.55, -0.7, 0.72], [1.95, -1.5, 0.72],
          [0.7, 2.3, 0.85], [-1.9, 1.2, 0.6]],
        spawn: [0, 1.62, 1.4], helmEye: [0, 1.62, -2.3],
        holo: [-1.55, 1.32, -0.7],
        console: { c: [2.14, 1.42, -1.5], w: 1.65, h: 0.62, n: [-1, 0, 0] },
        stations: [
          { id: "chart", label: "chart table", pos: [-1.55, 1.2, -0.7], r: 1.5, lamp: [-1.55, 1.62, -0.7] },
          { id: "helm", label: "take the helm", pos: [0, 1.4, -2.2], r: 1.3 },
          { id: "terminal", label: "terminal", pos: [1.8, 1.4, -1.5], r: 1.5 },
        ] };
    },
    // clean: minimal lab — chart wall-screen left, terminal pillar
    // right-rear, standing helm pedestal, bench along the back
    clean(P) {
      const b = new L.Builder(), hull = new L.Builder(), e = new L.Builder();
      shell(b, hull, e, P, { hw: 2.8, front: -3.6, back: 3.0, height: 3.0,
        win: { x0: -2.2, x1: 2.2, y0: 1.7, y1: 2.7 }, mullions: 3, doorX: 2.0 });
      // helm pedestal, front center, standing
      b.box([0, 0.55, -3.0], [0.55, 0.55, 0.3], P.wallDark);
      b.box([0, 1.12, -3.05], [0.7, 0.05, 0.4], P.trim);
      keysRow(e, P, 0, 1.16, -3.05, 9, false);
      screen(b, e, P, 0, 1.45, -3.5, 1.5, 0.45, "z");
      // chart: one big wall screen, left
      screen(b, e, P, -2.72, 1.5, -0.6, 2.58, 1.08, "x", true);
      b.box([-2.5, 0.45, -0.6], [0.25, 0.45, 1.1], P.wallDark);
      // terminal pillar, right-rear
      b.cylinder([2.25, 0, 1.6], 0.3, 0.24, 1.05, 14, P.wallDark, P.trim);
      screen(b, e, P, 2.45, 1.65, 1.6, 1.68, 0.68, "x", true);
      // bench + stools + storage cubes along the back
      b.box([-0.6, 0.5, 2.55], [1.6, 0.06, 0.45], P.trim);
      b.box([-2.05, 0.25, 2.55], [0.08, 0.25, 0.4], P.wallDark);
      b.box([0.85, 0.25, 2.55], [0.08, 0.25, 0.4], P.wallDark);
      for (const x of [-1.5, -0.4, 0.7]) {
        b.cylinder([x, 0, 1.95], 0.26, 0.26, 0.08, 14, P.seat);
        b.cylinder([x, 0.08, 1.95], 0.05, 0.05, 0.55, 8, P.frame);
      }
      for (let i = 0; i < 3; i++)
        b.box([2.35, 0.3 + i * 0.62, -1.8], [0.32, 0.3, 0.32],
          i % 2 ? [0.85, 0.88, 0.9] : P.trim);
      plant(b, -2.3, 0, 2.4, [0.9, 0.91, 0.93], [0.45, 0.7, 0.5], 5);
      b.box([0, 0.012, -0.4], [1.4, 0.012, 2.2], [0.88, 0.9, 0.92]);
      e.box([-2.6, 0.06, -0.4], [0.03, 0.02, 2.4], P.light);
      e.box([2.6, 0.06, -0.4], [0.03, 0.02, 2.4], P.light);
      return { b, hull, e, bounds: { x: 2.45, z0: -3.1, z1: 2.65 },
        solids: [[0, -3.0, 0.75], [-2.5, -0.6, 0.7], [2.25, 1.6, 0.6],
          [-0.6, 2.55, 0.8]],
        spawn: [0, 1.62, 1.6], helmEye: [0, 1.72, -2.75],
        holo: [-2.15, 1.75, -0.6],
        console: { c: [2.45, 1.65, 1.6], w: 1.6, h: 0.6, n: [-1, 0, 0] },
        quads: [{ c: [-2.72, 1.5, -0.6], w: 2.5, h: 1.0, n: [1, 0, 0] }],
        stations: [
          { id: "chart", label: "chart wall", pos: [-2.3, 1.6, -0.6], r: 1.7, lamp: [-2.62, 2.48, -1.85] },
          { id: "terminal", label: "terminal", pos: [2.1, 1.5, 1.6], r: 1.5 },
          { id: "helm", label: "take the helm", pos: [0, 1.4, -2.7], r: 1.3 },
        ] };
    },
    // arcade: cockpit — wraparound console, side pods, checker deck,
    // rear cabinet screen, neon everything
    arcade(P) {
      const b = new L.Builder(), hull = new L.Builder(), e = new L.Builder();
      shell(b, hull, e, P, { hw: 1.9, front: -3.0, back: 2.4, height: 2.5,
        win: { x0: -1.45, x1: 1.45, y0: 1.0, y1: 2.25 }, mullions: 1, doorX: -1.1 });
      for (let ix = 0; ix < 5; ix++) for (let iz = 0; iz < 7; iz++)
        if ((ix + iz) % 2)
          b.box([-1.52 + ix * 0.76, 0.012, -2.6 + iz * 0.72],
            [0.37, 0.012, 0.35], [0.42, 0.16, 0.62]);
      // wraparound console: stepped arc of blocks with key rows
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.72, z = -2.55 + Math.abs(i) * 0.28;
        b.box([x, 0.42, z], [0.36, 0.42, 0.3], P.wallDark);
        b.box([x, 0.88, z], [0.38, 0.05, 0.34], P.frame);
        keysRow(e, P, x, 0.92, z, 4, false);
        e.box([x, 0.7, z + 0.31], [0.3, 0.03, 0.01], P.trim);
      }
      seat(b, P, 0, -1.75, true);
      // side pods: chart left, terminal right, angled screens
      b.box([-1.55, 0.5, -0.9], [0.3, 0.5, 0.75], P.wallDark);
      screen(b, e, P, -1.82, 1.35, -0.9, 1.83, 0.78, "-x", true);
      b.box([1.55, 0.5, -0.9], [0.3, 0.5, 0.75], P.wallDark);
      screen(b, e, P, 1.82, 1.55, -0.9, 1.68, 0.68, "x", true);
      keysRow(e, P, -1.5, 1.02, -0.9, 5, true);
      keysRow(e, P, 1.5, 1.02, -0.9, 5, true);
      // rear cabinet: big screen + neon shelf
      b.box([0.6, 0.9, 2.15], [0.75, 0.9, 0.25], P.wallDark);
      screen(b, e, P, 0.6, 1.55, 1.88, 1.3, 0.85, "z");
      const neon = [[1,0.3,0.9],[0.2,1,0.9],[1,0.9,0.2],[0.5,0.4,1]];
      for (let i = 0; i < 6; i++)
        e.box([-1.55, 1.3, 0.6 + i * 0.26], [0.11, 0.14, 0.1], neon[i % 4]);
      for (const side of [-1, 1]) {
        e.box([side * 1.87, 2.3, -0.3], [0.02, 0.04, 2.6], P.trim);
        e.box([side * 1.87, 0.25, -0.3], [0.02, 0.04, 2.6], P.light);
      }
      e.box([0, 2.32, -2.96], [1.5, 0.035, 0.02], P.trim);
      b.cylinder([-1.15, 1.02, -3.0 + 0.55], 0.07, 0.07, 0.24, 8, [0.2, 0.9, 0.85], P.trim);
      return { b, hull, e, bounds: { x: 1.55, z0: -2.35, z1: 2.05 },
        solids: [[0, -1.75, 0.6], [-1.55, -0.9, 0.65], [1.55, -0.9, 0.65],
          [0.6, 2.15, 0.8], [0, -2.55, 0.8]],
        spawn: [0, 1.62, 1.2], helmEye: [0, 1.58, -1.95],
        holo: [-1.35, 1.55, -0.9],
        console: { c: [1.82, 1.55, -0.9], w: 1.6, h: 0.6, n: [-1, 0, 0] },
        quads: [{ c: [-1.82, 1.35, -0.9], w: 1.75, h: 0.7, n: [1, 0, 0] }],
        stations: [
          { id: "chart", label: "chart pod", pos: [-1.35, 1.4, -0.9], r: 1.4, lamp: [-1.72, 2.08, -1.58] },
          { id: "terminal", label: "terminal pod", pos: [1.35, 1.4, -0.9], r: 1.4 },
          { id: "helm", label: "take the helm", pos: [0, 1.4, -1.7], r: 1.25 },
        ] };
    },
  };

  // ---------- diegetic console ----------
  // preferences live on the ship's own display, in universe, as in
  // the original: gaze at a row, click/e to change it; tap a row on
  // touch; arrows + enter. the DOM panel is fallback only.
  const consoleCanvas = document.createElement("canvas");
  consoleCanvas.width = 2560; consoleCanvas.height = 960;
  const con = { page: "status", sel: 0, gaze: -1, kb: false, dirty: true, clock: 0,
    flashRow: -1, flashUntil: 0 };
  const STYLE_ORDER = ["drifter", "house", "clean", "arcade"];
  const RES_ORDER = ["180", "270", "360", "480", "native"];
  function consoleRows() {
    if (con.page === "prefs") return [
      { label: "cabin style", value: theme().label, act: "style" },
      { label: "depolarize hull", value: saved.depolarize ? "on" : "off", act: "depolarize" },
      { label: "internal light", value: saved.internalLight ? "on" : "off", act: "light" },
      { label: "sound", value: saved.sound ? "on" : "off", act: "sound" },
      { label: "render height", value: saved.res, act: "res" },
      { label: "look sensitivity", value: String(saved.look), act: "look" },
      { label: "back", value: "", act: "back" },
    ];
    return [
      { label: "flight control", value: statusWord(), act: "chart" },
      { label: "onboard devices", value: "lithium " + Math.round(saved.lithium) + " g", act: "chart" },
      { label: "preferences", value: "depolarize " + (saved.depolarize ? "on" : "off"), act: "prefs" },
      { label: "take the helm", value: "direct control", act: "helm" },
    ];
  }
  // right-wall trio, distinct per manual (oz dec 28): goesnet
  // terminal / chart / planetary map. one canvas each, labeled.
  const screenCanvases = [0, 1, 2].map(() => {
    const c = document.createElement("canvas");
    c.width = 1920; c.height = 768; return c;
  });
  const chartCanvas = screenCanvases[1];
  const PHOS = [0.3, 1, 0.45]; // p4 phosphor, all terminals
  function screenBase(ctx, title, sub) {
    const P = Object.assign({}, theme().pal, { screenText: PHOS });
    const rgb = (c, a) => "rgba(" + c.map((v) => Math.round(clamp(v,0,1)*255)).join(",") + "," + (a == null ? 1 : a) + ")";
    // 1.5x backing store, logical layout stays 1280x512: glyphs
    // rasterize finer, less glow-blur at reading distance
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 1280, 512); // p4 phosphor on pure black
    ctx.fillStyle = rgb(P.screenText);
    ctx.font = "800 58px BigBlueTerm, ui-monospace, monospace";
    ctx.fillText(title, 40, 76);
    ctx.font = "700 44px BigBlueTerm, ui-monospace, monospace";
    ctx.fillText(sub, 40, 132);
    ctx.strokeStyle = rgb(P.screenText, 0.35); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(40, 156); ctx.lineTo(1240, 156); ctx.stroke();
    return { P, rgb };
  }
  function drawGoesScreen() {
    const ctx = screenCanvases[0].getContext("2d");
    const { rgb } = screenBase(ctx, "goesnet", "guide terminal");
    ctx.font = "700 46px BigBlueTerm, ui-monospace, monospace";
    const left = [
      "here: " + (state.star ? state.star.code : "—"),
      state.star ? CLASS_WORDS[state.star.cls] + " star" : "",
      "visited: " + saved.visited.length + " stars",
      "lithium: " + Math.round(saved.lithium) + " g",
    ];
    const right = [
      "status: " + statusWord(),
      "depolarize: " + (saved.depolarize ? "on" : "off"),
      "internal light: " + (saved.internalLight ? "on" : "off"),
      "planets: " + (state.system ? state.system.planets.length : 0),
    ];
    left.forEach((ln, i) => ctx.fillText(ln, 40, 226 + i * 58));
    right.forEach((ln, i) => ctx.fillText(ln, 680, 226 + i * 58));
    ctx.fillText("> " + (Math.sin(state.time * 3) > 0 ? "_" : " "), 40, 486);
  }
  function drawLandingScreen() {
    const ctx = screenCanvases[2].getContext("2d");
    const { P, rgb } = screenBase(ctx, "planetary map",
      state.star ? state.star.code : "—");
    const cx = 320, cy = 336;
    // orbits stay inside the panel, above the footer divider
    // (y=452): outer ring capped at r=100, spacing compresses
    // as systems grow (oz dec 28: rings crossed the divider)
    ctx.save(); ctx.beginPath(); ctx.rect(24, 168, 620, 276); ctx.clip();
    ctx.fillStyle = state.star ? rgb(tint(state.star.color)) : "#ffe9a8";
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.fill();
    const planets = state.system ? state.system.planets : [];
    const orbitStep = planets.length > 1
      ? Math.min(24, 66 / (planets.length - 1)) : 24;
    planets.forEach((pl, i) => {
      const r = 34 + i * orbitStep;
      ctx.strokeStyle = rgb(P.screenText, 0.22); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
      const a = i * 2.4 + state.time * 0.01;
      ctx.fillStyle = rgb(tint(pl.palette ? pl.palette.base : [0.7,0.7,0.7]));
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r,
        pl.kind === "giant" ? 12 : 8, 0, 7); ctx.fill();
    });
    ctx.strokeStyle = rgb(P.screenText, 0.6); ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy); ctx.lineTo(cx + 28, cy);
    ctx.moveTo(cx, cy - 28); ctx.lineTo(cx, cy + 28); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = rgb(P.screenText);
    ctx.font = "700 42px BigBlueTerm, ui-monospace, monospace";
    // list ends well above the footer: 5 rows at 46px spacing
    // from y=224, last baseline 408; footer below its divider
    const listed = planets.length > 5 ? 4 : planets.length;
    planets.slice(0, listed).forEach((pl, i) =>
      ctx.fillText(pl.code + "  " + pl.kind, 680, 224 + i * 46));
    if (planets.length > 5)
      ctx.fillText("+ " + (planets.length - 4) + " more", 680, 224 + 4 * 46);
    ctx.strokeStyle = rgb(P.screenText, 0.35); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(40, 452); ctx.lineTo(1240, 452); ctx.stroke();
    ctx.font = "700 42px BigBlueTerm, ui-monospace, monospace";
    ctx.fillText(statusWord() + " · capsule ready", 680, 492);
  }
  function drawChartScreens() {
    drawGoesScreen(); drawLandingScreen();
    const ctx = chartCanvas.getContext("2d");
    const { P, rgb } = screenBase(ctx, "chart",
      state.star ? state.star.code : "—");
    const stars = state.chart.stars.slice(0, 60);
    let labelled = 0;
    for (const st of stars) {
      if (!state.star) break;
      const dx = (st.pos[0] - state.star.pos[0]) / 62, dz = (st.pos[2] - state.star.pos[2]) / 62;
      const x = 640 + dx * 560, y = 336 + dz * 150;
      if (x < 24 || x > 1256 || y < 176 || y > 432) continue;
      const here = st.id === state.star.id;
      ctx.fillStyle = here ? "#ffe9a8" : rgb(tint(st.color));
      ctx.beginPath(); ctx.arc(x, y, here ? 13 : 9, 0, 7); ctx.fill();
      if (here) { ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.stroke(); }
      if ((here || labelled < 3) && Math.hypot(dx, dz) < 0.5) {
        ctx.fillStyle = rgb(P.screenText, 0.95);
        ctx.font = "700 42px BigBlueTerm, ui-monospace, monospace";
        ctx.fillText(st.code, x + 22, y + 14); labelled++;
      }
    }
    ctx.fillStyle = rgb(P.screenText);
    ctx.strokeStyle = rgb(P.screenText, 0.35); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(40, 452); ctx.lineTo(1240, 452); ctx.stroke();
    ctx.font = "700 42px BigBlueTerm, ui-monospace, monospace";
    ctx.fillText("lithium " + Math.round(saved.lithium) + " g · " +
      statusWord() + " · e for chart", 40, 492);
    if (cabin && cabin.quads)
      for (const q of cabin.quads) renderer.updateTexture(q);
  }
  function makeConsoleQuad(spec) {
    if (!spec) return null;
    const n = spec.n;
    // sit clearly proud of the bezel/wall: the drifter chart quad
    // was exactly coplanar with its bezel's front face (both
    // x=3.46 pre-scale), so depth-fighting dithered the screen
    // into a checker pattern, half behind the wall (oz dec 28)
    spec = Object.assign({}, spec,
      { c: spec.c.map((v, i) => v + n[i] * 0.015) });
    const right = [n[2], 0, -n[0]]; // up x normal, screen-right
    const corner = (sx, sy) => [
      spec.c[0] + right[0] * sx * spec.w / 2,
      spec.c[1] + sy * spec.h / 2,
      spec.c[2] + right[2] * sx * spec.w / 2];
    return renderer.texturedQuad(
      [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
      spec.canvas || consoleCanvas);
  }
  function drawConsole() {
    // menu on glass, wide landscape panel: rows left, live
    // overview right. canvas 2048x768 matches quad aspect
    // (2.67) so glyphs never stretch.
    const ctx = consoleCanvas.getContext("2d");
    const P = Object.assign({}, theme().pal, { screenText: PHOS });
    const rgb = (c, a) => "rgba(" + c.map((v) => Math.round(clamp(v,0,1)*255)).join(",") + "," + (a == null ? 1 : a) + ")";
    ctx.setTransform(1.25, 0, 0, 1.25, 0, 0); // finer raster, same layout
    ctx.clearRect(0, 0, 2048, 768);
    ctx.fillStyle = "#000"; // p4 phosphor on pure black
    ctx.fillRect(0, 0, 2048, 768);
    ctx.shadowBlur = 0;
    ctx.fillStyle = rgb(P.screenText);
    ctx.font = "700 80px BigBlueTerm, ui-monospace, monospace";
    ctx.fillText(con.page === "prefs" ? "preferences" : (state.star ? state.star.code : "stardrifter"), 64, 96);
    ctx.font = "700 52px BigBlueTerm, ui-monospace, monospace";
    ctx.fillText(con.page === "prefs"
      ? "gaze a row · click / e · arrows + enter"
      : (state.star ? CLASS_WORDS[state.star.cls] + " · " + state.system.planets.length : "—") +
        " planets · " + statusWord(), 64, 164);
    const rows = consoleRows();
    const flashing = state.time < con.flashUntil;
    rows.forEach((row, i) => {
      const y = 252 + i * 70;
      const hot = i === con.sel;
      if (hot) {
        ctx.fillStyle = rgb(P.screenText, 0.16);
        ctx.fillRect(48, y - 54, 1020, 66);
        ctx.strokeStyle = rgb(P.screenText); ctx.lineWidth = 4;
        ctx.strokeRect(48, y - 54, 1020, 66);
      }
      const flash = flashing && i === con.flashRow;
      ctx.globalAlpha = flash ? (Math.sin(state.time * 26) > 0 ? 1 : 0.25) : 1;
      ctx.fillStyle = rgb(P.screenText);
      ctx.font = (hot ? "800 " : "700 ") + "58px BigBlueTerm, ui-monospace, monospace";
      ctx.fillText(row.label, 76, y);
      ctx.globalAlpha = 1;
    });
    // info area right of the rows: values live here, never in box
    const selRow = rows[con.sel];
    ctx.font = "700 52px BigBlueTerm, ui-monospace, monospace";
    ctx.fillText(selRow ? "▸ " + selRow.label : "", 1160, 252);
    if (selRow && selRow.value) ctx.fillText(selRow.value, 1160, 322);
    ctx.fillText("lithium " + Math.round(saved.lithium) + " g", 1160, 442);
    ctx.fillText(statusWord(), 1160, 512);
    if (state.star) ctx.fillText(state.star.code, 1160, 582);
    ctx.textAlign = "right";
    ctx.font = "700 54px BigBlueTerm, ui-monospace, monospace";
    ctx.fillText(con.page === "prefs" ? "prefs" : "fcs menu", 1984, 716);
    ctx.textAlign = "left";
    con.dirty = false;
    if (cabin && cabin.consoleQuad) renderer.updateTexture(cabin.consoleQuad);
  }
  // ray vs console plane -> row index or -1. ray from eye along dir.
  function consoleHit(eye, dir) {
    const spec = cabin.console;
    if (!spec) return -1;
    const n = spec.n;
    const denom = dir[0]*n[0] + dir[1]*n[1] + dir[2]*n[2];
    if (denom > -0.05) return -1; // facing away / edge-on
    const rel = spec.c.map((v, i) => v - eye[i]);
    const t = (rel[0]*n[0] + rel[1]*n[1] + rel[2]*n[2]) / denom;
    if (t < 0 || t > 22) return -1;
    const hit = eye.map((v, i) => v + dir[i] * t);
    const right = [n[2], 0, -n[0]];
    const u = ((hit[0]-spec.c[0])*right[0] + (hit[2]-spec.c[2])*right[2]) / spec.w + 0.5;
    const v = (hit[1] - spec.c[1]) / spec.h + 0.5;
    if (u < 0 || u > 0.54 || v < 0 || v > 1) return -1; // rows are left column
    const canvasY = (1 - v) * 768;
    const row = Math.floor((canvasY - 198) / 70);
    return row >= 0 && row < consoleRows().length ? row : -1;
  }
  function consoleGaze() {
    if (state.mode !== "cabin") return -1;
    return consoleHit(state.cabin.pos,
      L.forward(state.cabin.yaw, state.cabin.pitch));
  }
  function consoleActivate(i, dirSign) {
    const rows = consoleRows();
    if (i < 0 || i >= rows.length) return false;
    con.sel = i;
    con.flashRow = i; con.flashUntil = state.time + 0.55; // chosen row flashes
    const act = rows[i].act;
    const step = dirSign || 1;
    if (act === "prefs") { con.page = "prefs"; con.sel = 0; con.kb = true; }
    else if (act === "back") { con.page = "status"; con.sel = 2; con.kb = false; }
    else if (act === "chart") { toggleChart(); }
    else if (act === "helm") { toggleHelm(); }
    else if (act === "style") {
      const next = STYLE_ORDER[(STYLE_ORDER.indexOf(saved.style) + step + 4) % 4];
      applyStyle(next);
    } else if (act === "depolarize") {
      saved.depolarize = !saved.depolarize; store.save();
      flashStatus(saved.depolarize ? "depolarize acquired" : "depolarize disabled", 5);
    } else if (act === "light") {
      saved.internalLight = !saved.internalLight; store.save();
      flashStatus(saved.internalLight ? "internal light on" : "internal light off", 4);
    } else if (act === "sound") {
      $("btn-sound").click();
    } else if (act === "res") {
      saved.res = RES_ORDER[(RES_ORDER.indexOf(saved.res) + step + RES_ORDER.length) % RES_ORDER.length];
      store.save(); applyResolution();
    } else if (act === "look") {
      saved.look = clamp(saved.look + step * 10, 40, 220); store.save();
    }
    con.dirty = true;
    return true;
  }

  function buildCabin() {
    const P = theme().pal;
    const room = INTERIORS[theme().furniture](P);
    return { solid: renderer.mesh(room.b), hull: renderer.mesh(room.hull),
      net: room.net ? renderer.mesh(room.net) : null,
      glass: room.glass ? renderer.mesh(room.glass) : null,
      emissive: renderer.mesh(room.e), bounds: room.bounds,
      solids: room.solids, spawn: room.spawn, helmEye: room.helmEye,
      holo: room.holo, stations: room.stations,
      walkSpeed: room.walkSpeed || 1.82, holoScale: room.holoScale || 1,
      bowlR: room.bowlR || 0,
      console: room.console, consoleQuad: makeConsoleQuad(room.console),
      quadSpecs: room.quads || [],
      quads: (room.quads || []).map((q) =>
        makeConsoleQuad(Object.assign(
          { canvas: screenCanvases[q.screen == null ? 1 : q.screen] }, q))),
      spawnYaw: room.spawnYaw || 0,
      orb: room.orb || null };
  }

  let cabin = buildCabin();
  const lineMesh = renderer.dynamicMesh(4096);
  const streakMesh = renderer.dynamicMesh(1200);

  // ---------- input ----------
  const keys = {};
  const stick = { active: false, id: null, x: 0, y: 0 };
  const thrustBtn = { up: false, down: false };
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  let pointerLocked = false;

  window.addEventListener("keydown", (ev) => {
    if (ev.repeat) return;
    if (state.mode === "cabin" && con.page === "prefs" &&
        ["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Enter","Escape"].includes(ev.code)) {
      const rows = consoleRows();
      if (ev.code === "ArrowUp") con.sel = (con.sel + rows.length - 1) % rows.length;
      else if (ev.code === "ArrowDown") con.sel = (con.sel + 1) % rows.length;
      else if (ev.code === "ArrowLeft") consoleActivate(con.sel, -1);
      else if (ev.code === "ArrowRight" || ev.code === "Enter") consoleActivate(con.sel, 1);
      else if (ev.code === "Escape") { con.page = "status"; con.sel = 2; con.kb = false; }
      if (ev.code !== "Escape") con.kb = true; // arrows hold vs gaze
      con.dirty = true;
      ev.preventDefault();
      return;
    }
    keys[ev.code] = true;
    if (ev.code === "KeyM" || ev.code === "KeyC") toggleChart();
    if (ev.code === "KeyB") brake();
    if (ev.code === "KeyF") toggleHelm();
    if (ev.code === "KeyE") interact();
    if (ev.code === "KeyO") toggleOrbit();
    if (ev.code === "KeyI" && state.mode === "cabin") { // manual: i = internal light
      saved.internalLight = !saved.internalLight; store.save();
      flashStatus(saved.internalLight ? "internal light on" : "internal light off", 4);
      con.dirty = true;
    }
    if (ev.code === "Enter" && state.mode === "chart") startDrive();
    if (ev.code === "Escape" && state.mode === "chart") closeChart();
    if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(ev.code))
      ev.preventDefault();
  });
  window.addEventListener("keyup", (ev) => { keys[ev.code] = false; });

  const canvas = $("view");
  canvas.addEventListener("click", () => {
    if (pointerLocked && state.mode === "cabin") {
      if (consoleGaze() >= 0 || con.kb) { consoleActivate(con.sel, 1); return; }
    }
    if (!isTouch && (state.mode === "cabin" || state.mode === "helm") &&
        document.pointerLockElement !== canvas)
      canvas.requestPointerLock();
  });
  document.addEventListener("pointerlockchange", () => {
    pointerLocked = document.pointerLockElement === canvas;
  });
  document.addEventListener("mousemove", (ev) => {
    if (!pointerLocked) return;
    look(ev.movementX, ev.movementY);
  });

  function look(dx, dy) {
    const s = 0.0021 * (saved.look / 100);
    if (state.mode === "cabin") {
      con.kb = false; // looking elsewhere hands selection back to gaze
      state.cabin.yaw -= dx * s;
      state.cabin.pitch = clamp(state.cabin.pitch - dy * s, -0.79, 1.15); // look up/out the dome (oz dec 28)
    } else if (state.mode === "helm") {
      steer(dx * s, dy * s);
    } else if (state.mode === "chart") {
      state.chart.yaw -= dx * s * 1.4;
      state.chart.pitch = clamp(state.chart.pitch + dy * s * 1.4, -1.3, 1.3);
    }
  }
  function steer(dYaw, dPitch) {
    state.ship.yaw -= dYaw;
    state.ship.pitch = clamp(state.ship.pitch - dPitch, -1.45, 1.45);
    state.ship.yawRate = clamp(state.ship.yawRate - dYaw * 1.0, -0.25, 0.25);
  }

  // touch / drag look, tap select, pinch zoom on chart
  const pointers = new Map();
  let dragMoved = 0, pinchDist = 0;
  canvas.addEventListener("pointerdown", (ev) => {
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    dragMoved = 0;
    if (pointers.size === 2) {
      const p = [...pointers.values()];
      pinchDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    }
    audioWake();
  });
  canvas.addEventListener("pointermove", (ev) => {
    const prev = pointers.get(ev.pointerId);
    if (!prev) return;
    const dx = ev.clientX - prev.x, dy = ev.clientY - prev.y;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    dragMoved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 2 && state.mode === "chart") {
      const p = [...pointers.values()];
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (pinchDist > 0)
        state.chart.dist = clamp(state.chart.dist * (pinchDist / d), 18, 160);
      pinchDist = d;
      return;
    }
    if (pointers.size === 1 && !pointerLocked)
      look(dx * 0.8, dy * 0.8); // drag gain halved, oz dec 28
  });
  function pointerEnd(ev) {
    const wasTap = pointers.has(ev.pointerId) && dragMoved < 9 &&
      pointers.size === 1;
    pointers.delete(ev.pointerId);
    // mouse clicks go through the click handler (highlighted row);
    // pointerup tap is touch-only, else one click activates twice
    if (wasTap && ev.pointerType !== "mouse") tapSelect(ev.clientX, ev.clientY);
  }
  canvas.addEventListener("pointerup", pointerEnd);
  canvas.addEventListener("pointercancel", pointerEnd);
  canvas.addEventListener("wheel", (ev) => {
    if (state.mode === "chart") {
      state.chart.dist = clamp(state.chart.dist * (ev.deltaY > 0 ? 1.12 : 0.89), 18, 160);
      ev.preventDefault();
    }
  }, { passive: false });

  // virtual stick
  const stickEl = $("stick"), knob = $("stick-knob");
  function stickMove(ev) {
    const r = stickEl.getBoundingClientRect();
    let x = (ev.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = (ev.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    stick.x = x; stick.y = y;
    knob.style.transform = "translate(calc(-50% + " + x * 30 + "px), calc(-50% + " + y * 30 + "px))";
  }
  stickEl.addEventListener("pointerdown", (ev) => {
    stick.active = true; stick.id = ev.pointerId;
    stickEl.setPointerCapture(ev.pointerId); stickMove(ev);
    ev.preventDefault();
  });
  stickEl.addEventListener("pointermove", (ev) => {
    if (stick.active && ev.pointerId === stick.id) stickMove(ev);
  });
  const stickEnd = (ev) => {
    if (ev.pointerId !== stick.id) return;
    stick.active = false; stick.x = 0; stick.y = 0;
    knob.style.transform = "translate(-50%, -50%)";
  };
  stickEl.addEventListener("pointerup", stickEnd);
  stickEl.addEventListener("pointercancel", stickEnd);

  for (const [id, key] of [["btn-thrust-up", "up"], ["btn-thrust-down", "down"]]) {
    const el = $(id);
    el.addEventListener("pointerdown", (ev) => { thrustBtn[key] = true; ev.preventDefault(); });
    for (const t of ["pointerup", "pointerleave", "pointercancel"])
      el.addEventListener(t, () => { thrustBtn[key] = false; });
  }

  // ---------- verbs ----------
  function setMode(mode) {
    state.mode = mode;
    syncHud();
  }
  function toggleChart() {
    if (state.mode === "drive") return;
    if (state.mode === "chart") closeChart();
    else {
      state.prevMode = state.mode;
      refreshChartStars();
      setMode("chart");
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }
  function closeChart() { setMode(state.prevMode === "chart" ? "cabin" : state.prevMode); }
  function toggleHelm() {
    if (state.mode === "cabin") setMode("helm");
    else if (state.mode === "helm") setMode("cabin");
  }
  // stations: proximity + gaze, as in the original — walk to a
  // station and face it; the nearest faced station is the verb.
  function stationNear() {
    if (state.mode !== "cabin") return null;
    const p = state.cabin.pos;
    const fwd = L.forward(state.cabin.yaw, state.cabin.pitch);
    let best = null, bestScore = -1;
    for (const st of cabin.stations) {
      const d = dist3(p, st.pos);
      if (d > st.r) continue;
      const to = st.pos.map((v, i) => v - p[i]);
      const dot = (to[0]*fwd[0] + to[1]*fwd[1] + to[2]*fwd[2]) / (d || 1);
      if (dot < -0.05 && d > 1.2) continue; // proximity wakes it; only facing fully away refuses
      const score = dot - d * 0.12;
      if (score > bestScore) { bestScore = score; best = st; }
    }
    return best;
  }
  function interact() {
    // e activates exactly the highlighted row when one is
    // highlighted; station verbs only when no row is. (before:
    // terminal proximity overrode the row, and click used a fresh
    // gaze row — preferences highlighted, helm activated.)
    if ((consoleGaze() >= 0 || con.kb) && consoleActivate(con.sel, 1)) return;
    const st = stationNear();
    if (!st) return;
    if (st.id === "chart") toggleChart();
    else if (st.id === "helm") toggleHelm();
    else if (st.id === "terminal") { con.page = "prefs"; con.sel = 0; con.kb = true; con.dirty = true; }
  }
  function startDrive() {
    const target = state.chart.selected;
    if (!target || target.id === state.star.id) return;
    state.drive = {
      target: target, t: 0,
      duration: clamp(7 + dist3(state.star.pos, target.pos) * 0.55, 8, 34), // oz dec 28: wind-up/travel/wind-down, distance-scaled, vast
      fromYaw: state.ship.yaw, fromPitch: state.ship.pitch,
      distance: dist3(state.star.pos, target.pos),
      lithiumCost: lithiumCost(dist3(state.star.pos, target.pos)),
      lithiumStart: saved.lithium,
    };
    setMode("drive");
    audioDrive();
  }
  function toggleOrbit() {
    if (state.orbit) { state.orbit = null; syncHud(); return; }
    const t = state.target;
    if (!t || t.kind !== "planet") return;
    const pp = G.planetPos(t.planet, state.time);
    const d = dist3(state.ship.pos, pp);
    if (d > t.planet.radius * 9) return;
    state.orbit = {
      planet: t.planet, radius: Math.max(d, t.planet.radius * 1.8),
      angle: Math.atan2(state.ship.pos[2] - pp[2], state.ship.pos[0] - pp[0]),
      height: state.ship.pos[1] - pp[1],
      speed: 0.05 * Math.sqrt(t.planet.radius * 3 / Math.max(d, 1)),
    };
    syncHud();
  }

  $("btn-chart").addEventListener("click", toggleChart);
  $("btn-helm").addEventListener("click", toggleHelm);
  $("btn-drive").addEventListener("click", startDrive);
  $("btn-orbit").addEventListener("click", toggleOrbit);
  function brake() {
    if (state.mode !== "helm" || state.orbit) return;
    state.ship.vel = state.ship.vel.map((v) => v * 0.25);
  }
  $("btn-brake").addEventListener("click", brake);
  $("prompt").addEventListener("click", interact);

  // ---------- update ----------
  function nearestBody() {
    let best = { kind: "star", dist: dist3(state.ship.pos, [0, 0, 0]),
      radius: state.star.radius * 42 };
    for (const p of state.system.planets) {
      const d = dist3(state.ship.pos, G.planetPos(p, state.time));
      if (d - p.radius < best.dist - best.radius)
        best = { kind: "planet", planet: p, dist: d, radius: p.radius };
    }
    return best;
  }

  function update(dt) {
    state.time += dt;
    if (state.mode === "cabin") updateCabin(dt);
    else if (state.mode === "helm") updateFlight(dt);
    else if (state.mode === "drive") updateDrive(dt);
    // gentle banking from yaw rate, always settling
    state.ship.yawRate *= Math.exp(-dt * 2.4);
    const targetRoll = state.mode === "helm"
      ? clamp(state.ship.yawRate * 0.9, -0.4, 0.4) : 0;
    state.ship.roll = lerp(state.ship.roll, targetRoll, 1 - Math.exp(-dt * 3));
    if (state.mode !== "drive") updateTarget();
  }

  function updateCabin(dt) {
    const base = cabin.walkSpeed; // source steady ~1818u/s; drifter scaled ship walks faster
    const speed = (keys.ShiftLeft || keys.ShiftRight) ? base * 1.65 : base;
    let mx = 0, mz = 0;
    if (keys.KeyW || keys.ArrowUp) mz -= 1;
    if (keys.KeyS || keys.ArrowDown) mz += 1;
    if (keys.KeyA || keys.ArrowLeft) mx -= 1;
    if (keys.KeyD || keys.ArrowRight) mx += 1;
    if (stick.active) { mx += stick.x; mz += stick.y; }
    const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    const yaw = state.cabin.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    state.cabin.pos[0] += (fx * -mz + rx * mx) * speed * dt;
    state.cabin.pos[2] += (fz * -mz + rz * mx) * speed * dt;
    // cabin bounds + furniture + console face: the pilot walks
    // around things, not through them. iterated, bounds last, so
    // one push-out can't shove the eye through another surface.
    for (let pass = 0; pass < 3; pass++) {
      for (const [sx, sz, sr] of cabin.solids) {
        const dx = state.cabin.pos[0] - sx, dz = state.cabin.pos[2] - sz;
        const d = Math.hypot(dx, dz);
        if (d < sr) {
          const ux = d > 0.001 ? dx / d : 1, uz = d > 0.001 ? dz / d : 0;
          state.cabin.pos[0] = sx + ux * sr;
          state.cabin.pos[2] = sz + uz * sr;
        }
      }
      // display planes (console + chart screens): stop at a
      // readable distance, never clip into screen geometry
      const planes = [];
      if (cabin.console) planes.push([cabin.console, 0.85]);
      for (const q of cabin.quadSpecs || []) planes.push([q, 1.1]);
      for (const [spec, keep] of planes) {
        const rel = state.cabin.pos.map((v, i) => v - spec.c[i]);
        const dist = rel[0]*spec.n[0] + rel[1]*spec.n[1] + rel[2]*spec.n[2];
        const right = [spec.n[2], 0, -spec.n[0]];
        const u = rel[0]*right[0] + rel[2]*right[2];
        // vertical margin generous: eye sits below the chart
        // screens' lower edge, the plane still blocks the walk
        if (dist < keep && Math.abs(u) < spec.w / 2 + 0.25 &&
            Math.abs(rel[1]) < spec.h / 2 + 1.0)
          for (let i = 0; i < 3; i++)
            state.cabin.pos[i] += spec.n[i] * (keep - dist);
      }
      state.cabin.pos[0] = clamp(state.cabin.pos[0], -cabin.bounds.x, cabin.bounds.x);
      state.cabin.pos[2] = clamp(state.cabin.pos[2], cabin.bounds.z0, cabin.bounds.z1);
    }
    // head-bob, barely: a lived-in sway, not a bounce
    // shallow dip crossing the capsule bowl: floor, not a wall
    const bowlDip = cabin.bowlR
      ? 0.1 * smooth(clamp(1 - Math.hypot(state.cabin.pos[0], state.cabin.pos[2]) / cabin.bowlR, 0, 1))
      : 0;
    state.cabin.pos[1] = 1.62 - bowlDip + Math.sin(state.time * 1.7) * 0.006 +
      (l > 0.1 ? Math.sin(state.time * 7) * 0.012 : 0);
    // the ship drifts very slowly when nobody is flying it
    state.ship.vel = state.ship.vel.map((v) => v * Math.exp(-dt * 0.05));
    state.ship.pos = state.ship.pos.map((v, i) => v + state.ship.vel[i] * dt);
  }

  function updateFlight(dt) {
    const ship = state.ship;
    if (state.orbit) {
      const o = state.orbit;
      const pp = G.planetPos(o.planet, state.time);
      o.angle += o.speed * dt;
      const next = [pp[0] + Math.cos(o.angle) * o.radius,
        pp[1] + o.height, pp[2] + Math.sin(o.angle) * o.radius];
      ship.vel = next.map((v, i) => (v - ship.pos[i]) / Math.max(dt, 0.001));
      ship.pos = next;
      if (keys.KeyW || keys.KeyS || thrustBtn.up || thrustBtn.down) {
        state.orbit = null;
        ship.vel = ship.vel.map((v) => v * 0.35);
        syncHud();
      }
      return;
    }
    const fwd = L.forward(ship.yaw, ship.pitch);
    const right = [Math.cos(ship.yaw), 0, -Math.sin(ship.yaw)];
    let thrust = 0, strafe = 0;
    if (keys.KeyW || keys.ArrowUp) thrust += 1;
    if (keys.KeyS || keys.ArrowDown) thrust -= 0.7;
    if (keys.KeyA) strafe -= 1;
    if (keys.KeyD) strafe += 1;
    if (thrustBtn.up) thrust += 1;
    if (thrustBtn.down) thrust -= 0.7;
    if (stick.active) { thrust += -stick.y; strafe += stick.x; }
    if (keys.KeyQ) ship.roll = clamp(ship.roll + dt * 0.9, -0.9, 0.9);
    if (keys.KeyE) ship.roll = clamp(ship.roll - dt * 0.9, -0.9, 0.9);

    const near = nearestBody();
    const clearance = Math.max(near.dist - near.radius, 1);
    // approach slowdown: the closer a body, the gentler the ship.
    // this is the whole flight feel — fast between worlds, careful
    // near them, no jitter, no sudden stops.
    const speedCap = clamp(clearance * 0.07, 3, 140); // oz dec 28: noctis approach takes a good minute
    const accel = clamp(clearance * 0.05, 3, 45);
    for (let i = 0; i < 3; i++)
      ship.vel[i] += (fwd[i] * thrust + right[i] * strafe) * accel * dt;
    const brake = keys.Space ? 2.6 : 0.32;
    const damp = Math.exp(-dt * brake);
    ship.vel = ship.vel.map((v) => v * damp);
    const speed = Math.hypot(ship.vel[0], ship.vel[1], ship.vel[2]);
    if (speed > speedCap) {
      // ease into the cap rather than hitting a wall
      const eased = lerp(speed, speedCap, 1 - Math.exp(-dt * 2.2));
      ship.vel = ship.vel.map((v) => v / speed * eased);
    }
    ship.pos = ship.pos.map((v, i) => v + ship.vel[i] * dt);
    // soft collision: slide around bodies, never through them
    const bodies = [{ pos: [0, 0, 0], radius: state.star.radius * 42 * 1.6 }];
    for (const p of state.system.planets)
      bodies.push({ pos: G.planetPos(p, state.time), radius: p.radius * 1.3 });
    for (const body of bodies) {
      const d = dist3(ship.pos, body.pos);
      if (d < body.radius && d > 0.001) {
        const n = ship.pos.map((v, i) => (v - body.pos[i]) / d);
        ship.pos = body.pos.map((v, i) => v + n[i] * body.radius);
        const inward = ship.vel[0]*n[0] + ship.vel[1]*n[1] + ship.vel[2]*n[2];
        if (inward < 0)
          ship.vel = ship.vel.map((v, i) => v - inward * n[i] * 1.4);
      }
    }
    state.shake = clamp(speed / 950, 0, 1) * (thrust !== 0 ? 0.5 : 0.18);
  }

  function updateDrive(dt) {
    const d = state.drive;
    d.t += dt / d.duration;
    // the orb shrinks as the crossing burns
    saved.lithium = clamp(d.lithiumStart - d.lithiumCost * clamp(d.t, 0, 1), 0, 120);
    if (d.t >= 1) {
      const target = d.target;
      state.drive = null;
      saved.lithium = clamp(d.lithiumStart - d.lithiumCost, 0, 120);
      store.save();
      enterSystem(target, true);
      setMode("helm");
      flashFade();
      flashStatus("calibrated", 7);
      showReadout(target.code, [
        CLASS_WORDS[target.cls] + " · " + d.distance.toFixed(1) + " ly",
        "vimana flight complete · lithium " + d.lithiumCost + " g burned · " +
          Math.round(saved.lithium) + " g left",
        state.system.planets.length + " planets — fly, or chart onward",
      ]);
    }
  }

  function updateTarget() {
    if (state.mode === "chart" || state.mode === "drive") return;
    // whatever the pilot is looking at, if it is a body worth reading
    const view = viewAngles();
    const fwd = L.forward(view.yaw, view.pitch);
    let best = null, bestScore = 0.16; // radians-ish cone
    const consider = (kind, planet, pos, radius) => {
      const to = pos.map((v, i) => v - state.ship.pos[i]);
      const d = Math.hypot(to[0], to[1], to[2]) || 1;
      const dot = (to[0]*fwd[0] + to[1]*fwd[1] + to[2]*fwd[2]) / d;
      const angle = Math.acos(clamp(dot, -1, 1));
      const angularSize = Math.atan2(radius, d);
      const score = angle - angularSize;
      if (score < bestScore) {
        bestScore = score;
        best = { kind, planet, dist: d };
      }
    };
    consider("star", null, [0, 0, 0], state.star.radius * 42);
    for (const p of state.system.planets)
      consider("planet", p, G.planetPos(p, state.time), p.radius);
    if (best && (!state.target || state.target.kind !== best.kind ||
        (best.planet && state.target.planet !== best.planet))) {
      state.target = best;
      showBodyReadout(best);
      syncHud();
    } else if (best) {
      state.target.dist = best.dist;
    }
  }

  function showBodyReadout(t) {
    if (t.kind === "star") {
      showReadout(state.star.code, [
        CLASS_WORDS[state.star.cls],
        state.system.planets.length + " planets",
      ]);
    } else {
      const p = t.planet;
      const lines = [KIND_WORDS[p.kind] +
        (p.ring ? " · ringed" : "") +
        (p.moons.length ? " · " + p.moons.length +
          (p.moons.length === 1 ? " moon" : " moons") : "")];
      lines.push("gravity " + p.gravity.toFixed(2) + " · day " +
        Math.round(p.dayLength) + "h");
      showReadout(p.code, lines);
    }
  }

  function viewAngles() {
    if (state.mode === "cabin")
      return { yaw: state.ship.yaw + state.cabin.yaw,
        pitch: clamp(state.ship.pitch + state.cabin.pitch, -1.5, 1.5),
        roll: state.ship.roll * 0.4 };
    return { yaw: state.ship.yaw, pitch: state.ship.pitch, roll: state.ship.roll };
  }

  // ---------- render ----------
  function vpMatrix(eye, yaw, pitch, roll, fov, near, far) {
    const aspect = canvas.width / Math.max(canvas.height, 1);
    // portrait: widen vertical fov so horizontal doesn't tunnel
    // (390x844 was ~31deg across; this lands ~55deg, capped)
    const fovy = aspect >= 1 ? fov
      : Math.min(1.45, 2 * Math.atan(Math.tan(fov / 2) / Math.pow(aspect, 0.85)));
    return L.mul(L.perspective(fovy, aspect, near, far),
      L.viewFrom(eye, yaw, pitch, roll));
  }
  function project(vp, point) {
    const m = vp;
    const x = m[0]*point[0] + m[4]*point[1] + m[8]*point[2] + m[12];
    const y = m[1]*point[0] + m[5]*point[1] + m[9]*point[2] + m[13];
    const w = m[3]*point[0] + m[7]*point[1] + m[11]*point[2] + m[15];
    if (w <= 0) return null;
    return {
      x: (x / w * 0.5 + 0.5) * window.innerWidth,
      y: (0.5 - y / w * 0.5) * window.innerHeight,
      behind: false,
    };
  }

  function drawSky(vp, camPos, brightness) {
    const model = L.translate(camPos[0], camPos[1], camPos[2]);
    const base = { vp, model, camPos, emissive: 1, ambient: 1,
      mode: gl.POINTS, blend: "add", alpha: brightness };
    renderer.draw(nebula, Object.assign({}, base, { pointSize: 1.6 }));
    renderer.draw(starsBand, Object.assign({}, base, { pointSize: 1.1 }));
    renderer.draw(starsFar, Object.assign({}, base, { pointSize: 1.1 }));
    renderer.draw(starsBright, Object.assign({}, base, { pointSize: 1.9 }));
  }

  function drawSystem(vp, camPos) {
    ensureOrbitLines();
    const star = state.star;
    const starR = star.radius * 42;
    const lightDir = (() => {
      const d = [-camPos[0], -camPos[1], -camPos[2]];
      const l = Math.hypot(d[0], d[1], d[2]) || 1;
      return [d[0]/l, d[1]/l, d[2]/l];
    })();
    // orbit paths, faint
    for (const line of orbitLines)
      renderer.draw(line, { vp, camPos, emissive: 1, ambient: 1,
        mode: gl.LINES, alpha: 0.5, blend: "alpha" });
    // the star: body + two glow shells
    const starCol = star.color;
    const starBuilder = drawSystem._starBuilder;
    if (!starBuilder || drawSystem._starId !== star.id) {
      const b = new L.Builder();
      b.sphere([0, 0, 0], 1, 16, 24, (lat, lon, rand) => {
        const granule = 0.9 + rand * 0.2;
        return tint([Math.min(1, starCol[0]*granule + 0.25),
          Math.min(1, starCol[1]*granule + 0.18),
          Math.min(1, starCol[2]*granule + 0.1)]);
      }, (la, lo) => ((la * 31 + lo * 17) % 23) / 23);
      drawSystem._starBuilder = renderer.mesh(b);
      drawSystem._starId = star.id;
    }
    renderer.draw(drawSystem._starBuilder, { vp, camPos, emissive: 1,
      ambient: 1, model: L.mul(L.rotY(state.time * 0.004), L.scale(starR, starR, starR)) });
    for (const [scaleF, alpha] of [[1.7, 0.16], [2.9, 0.06]]) {
      renderer.draw(unitSphere, { vp, camPos, emissive: 1, ambient: 1,
        blend: "add", alpha, noCull: true,
        model: L.scale(starR * scaleF, starR * scaleF, starR * scaleF) });
    }
    // planets, rings, moons, atmosphere
    for (const p of state.system.planets) {
      const pos = G.planetPos(p, state.time);
      const d = dist3(camPos, pos);
      const { mesh, ring } = planetMesh(p);
      const spin = L.rotY(state.time * (Math.PI * 2 / (p.dayLength * 14)) + p.bandSeed * 6);
      const model = L.mul(L.translate(pos[0], pos[1], pos[2]),
        L.mul(L.rotZ(p.ringTilt * 0.4), spin));
      renderer.draw(mesh, { vp, camPos, model, lightDir,
        ambient: 0.16, fogNear: 6000, fogFar: 16000, fogColor: theme().fog });
      if (ring) {
        const ringModel = L.mul(L.translate(pos[0], pos[1], pos[2]),
          L.rotX(p.ringTilt));
        renderer.draw(ring, { vp, camPos, model: ringModel, lightDir,
          ambient: 0.3, alpha: 0.85, blend: "alpha", noCull: true });
      }
      if (p.atmosphere > 0.25 && d < p.radius * 60) {
        const atmo = p.palette.atmo;
        // tint via a dedicated shell mesh per kind would cost memory;
        // the unit sphere is grey, so scale alpha by atmosphere and
        // rely on additive brightness — colour comes from the planet.
        renderer.draw(unitSphere, { vp, camPos, emissive: 1, ambient: 1,
          blend: "add", alpha: 0.05 + p.atmosphere * 0.05, noCull: true,
          model: L.mul(L.translate(pos[0], pos[1], pos[2]),
            L.scale(p.radius * 1.07, p.radius * 1.07, p.radius * 1.07)) });
        void atmo;
      }
      for (const moon of p.moons) {
        const mp = G.moonPos(p, moon, state.time);
        renderer.draw(unitSphere, { vp, camPos, lightDir, ambient: 0.18,
          model: L.mul(L.translate(mp[0], mp[1], mp[2]),
            L.scale(moon.radius, moon.radius, moon.radius)) });
      }
    }
    return lightDir;
  }

  function drawCabin(vpCabin, camPos) {
    renderer.clearDepth();
    const lightDir = [0.25, 0.9, 0.35];
    // interior tinted by the local star; internal light toggle
    // dims the room and kills the orb, as in the original
    const sc = state.star ? state.star.color : [1, 1, 1];
    const lightColor = [0, 1, 2].map((i) => lerp([1, 0.87, 0.7][i], sc[i], 0.35)); // warm room, star-tinted
    const amb = theme().cabinAmbient * (saved.internalLight ? 1 : 0.32);
    renderer.draw(cabin.solid, { vp: vpCabin, camPos, lightDir, lightColor, ambient: amb, noCull: true });
    renderer.draw(cabin.emissive, { vp: vpCabin, camPos, lightDir,
      ambient: 1, emissive: 1, noCull: true,
      blend: saved.internalLight ? null : "alpha",
      alpha: saved.internalLight ? 1 : 0.4 });
    // hull: solid by default; depolarized, the panels go smoked
    // glass and space shows through the framed subdivisions
    if (saved.depolarize)
      renderer.draw(cabin.hull, { vp: vpCabin, camPos, lightDir, lightColor,
        ambient: amb, noCull: true, blend: "alpha", alpha: 0.34 });
    else
      renderer.draw(cabin.hull, { vp: vpCabin, camPos, lightDir, lightColor,
        ambient: amb, noCull: true });
    if (cabin.net) renderer.draw(cabin.net, { vp: vpCabin, camPos, lightDir,
      lightColor, ambient: amb, noCull: true, blend: "alpha", alpha: 0.12 });
    // dome glass: faint cap over the skylight, space through it
    // whether or not the hull is depolarized
    if (cabin.glass) renderer.draw(cabin.glass, { vp: vpCabin, camPos, lightDir,
      lightColor, ambient: 1, emissive: 1, noCull: true,
      blend: "alpha", alpha: 0.14 });
    if (cabin.consoleQuad) renderer.drawTextured(cabin.consoleQuad, vpCabin, state.time);
    if (cabin.quads) for (const q of cabin.quads) renderer.drawTextured(q, vpCabin, state.time);
    // fuel orb: size and flash are the lithium gauge. big and
    // flashing at 120 g, a dull ember near empty.
    if (cabin.orb) {
      const frac = clamp(saved.lithium / 120, 0, 1);
      const flash = frac > 0.75 ? 0.86 + 0.14 * Math.sin(state.time * 6) : 1;
      const r = cabin.orb.maxR * (0.22 + 0.78 * Math.sqrt(frac)) *
        (1 + 0.03 * Math.sin(state.time * 6) * frac);
      const pos = cabin.orb.pos;
      const lit = saved.internalLight;
      // warm ember, never white: tinted, modest alpha, small halo
      renderer.draw(unitSphere, { vp: vpCabin, camPos, emissive: 1, ambient: 1,
        blend: "add", alpha: lit ? 0.62 * flash : 0.03, noCull: true,
        tint: [1, 0.58, 0.24],
        model: L.mul(L.translate(pos[0], pos[1], pos[2]), L.scale(r, r, r)) });
      renderer.draw(unitSphere, { vp: vpCabin, camPos, emissive: 1, ambient: 1,
        blend: "add", alpha: lit ? 0.13 * flash : 0.015, noCull: true,
        tint: [1, 0.5, 0.2],
        model: L.mul(L.translate(pos[0], pos[1], pos[2]),
          L.scale(r * 1.65, r * 1.65, r * 1.65)) });
    }
    // proximity lamp: standing in front of a screen lights it —
    // presence is the switch, no use key needed to wake it
    const near = stationNear();
    for (const st of cabin.stations) {
      if (!st.lamp) continue;
      const awake = near && near.id === st.id;
      const lr = awake ? 0.18 + 0.03 * Math.sin(state.time * 5) : 0.08;
      renderer.draw(unitSphere, { vp: vpCabin, camPos, emissive: 1, ambient: 1,
        blend: "add", alpha: awake ? 1 : 0.5, noCull: true,
        tint: awake ? [1, 0.72, 0.3] : [0.7, 0.55, 0.35],
        model: L.mul(L.translate(st.lamp[0], st.lamp[1], st.lamp[2]),
          L.scale(lr, lr, lr)) });
    }
    // chart hologram points removed (oz dec 28: floating
    // confetti mid-room). chart lives on the wall panels.
  }
  function drawDriveStreaks(vp, camPos, intensity) {
    const r = G.rng("drive:streaks");
    const segs = 420;
    const data = new Float32Array(segs * 2 * 9);
    const fwd = L.forward(state.ship.yaw, state.ship.pitch);
    const right = [Math.cos(state.ship.yaw), 0, -Math.sin(state.ship.yaw)];
    const up = [right[1]*fwd[2]-right[2]*fwd[1],
      right[2]*fwd[0]-right[0]*fwd[2], right[0]*fwd[1]-right[1]*fwd[0]];
    for (let i = 0; i < segs; i++) {
      const ang = r() * Math.PI * 2;
      const rad = 30 + r() * 260;
      const phase = (r() + state.time * (0.35 + intensity * 0.9)) % 1;
      const along = 900 - phase * 1500;
      const len = 20 + intensity * 420 * phase;
      const base = [0, 1, 2].map((j) => camPos[j] +
        right[j] * Math.cos(ang) * rad + up[j] * Math.sin(ang) * rad +
        fwd[j] * along);
      const warm = r();
      const col = tint(warm < 0.15 ? [1, 0.85, 0.6] : warm < 0.65 ? [0.62, 0.8, 1] : [0.92, 0.96, 1]);
      const bright = intensity * (0.35 + phase * 0.65);
      for (let e = 0; e < 2; e++) {
        const o = (i * 2 + e) * 9;
        data[o] = base[0] - fwd[0] * len * e;
        data[o+1] = base[1] - fwd[1] * len * e;
        data[o+2] = base[2] - fwd[2] * len * e;
        data[o+3] = col[0] * bright; data[o+4] = col[1] * bright;
        data[o+5] = col[2] * bright;
        data[o+6] = 0; data[o+7] = 1; data[o+8] = 0;
      }
    }
    renderer.updateDynamic(streakMesh, data);
    renderer.draw(streakMesh, { vp, camPos, emissive: 1, ambient: 1,
      mode: gl.LINES, blend: "add", alpha: 0.9 });
  }

  const labelPool = [];
  function setLabels(items) {
    const wrap = $("labels");
    while (labelPool.length < items.length) {
      const el = document.createElement("div");
      el.className = "label";
      wrap.appendChild(el);
      labelPool.push(el);
    }
    labelPool.forEach((el, i) => {
      if (i >= items.length) { el.style.display = "none"; return; }
      const it = items[i];
      el.style.display = "block";
      el.style.left = it.x + "px";
      el.style.top = it.y + "px";
      el.className = "label" + (it.selected ? " selected" : "");
      const text = (it.shape ? it.shape + " " : "") + it.text;
      if (el.textContent !== text) el.textContent = text;
    });
  }

  function render() {
    const mode = state.mode;
    if (mode === "chart") return renderChart();
    const view = viewAngles();
    const speed = Math.hypot(state.ship.vel[0], state.ship.vel[1], state.ship.vel[2]);
    let fov = state.fov;
    let shakeAmp = 0;
    if (mode === "drive") {
      const t = state.drive.t;
      const surge = Math.sin(clamp(t, 0, 1) * Math.PI);
      fov = state.fov + surge * surge * 0.22;
      shakeAmp = surge * 0.008;
    } else if (mode === "helm") {
      fov = state.fov + clamp(speed / 950, 0, 1) * 0.16;
      shakeAmp = state.shake * 0.004;
    }
    const shakeYaw = Math.sin(state.time * 31) * shakeAmp;
    const shakePitch = Math.cos(state.time * 27) * shakeAmp;
    const camPos = state.ship.pos;
    renderer.begin(theme().clear);
    const vp = vpMatrix(camPos, view.yaw + shakeYaw, view.pitch + shakePitch,
      view.roll, fov, 0.5, 20000);
    drawSky(vp, camPos, mode === "drive" ? 0.35 : 1);
    if (mode === "drive") {
      const t = state.drive.t;
      drawDriveStreaks(vp, camPos, Math.pow(Math.sin(clamp(t, 0, 1) * Math.PI), 1.5));
      // the destination star grows ahead
      const grow = smooth(clamp((t - 0.55) / 0.45, 0, 1));
      if (grow > 0) {
        const fwd = L.forward(state.ship.yaw, state.ship.pitch);
        const pos = camPos.map((v, i) => v + fwd[i] * 3000);
        const r = 40 + grow * 420;
        renderer.draw(unitSphere, { vp, camPos, emissive: 1, ambient: 1,
          blend: "add", alpha: 0.25 + grow * 0.6, noCull: true,
          model: L.mul(L.translate(pos[0], pos[1], pos[2]), L.scale(r, r, r)) });
      }
    } else {
      drawSystem(vp, camPos);
    }
    // cabin over the window view, own camera, depth cleared
    const cabinEye = mode === "helm" ? cabin.helmEye : state.cabin.pos;
    const cabinYaw = mode === "helm" ? 0 : state.cabin.yaw;
    const cabinPitch = mode === "helm" ? -0.02 : state.cabin.pitch;
    const vpCabin = vpMatrix(cabinEye, cabinYaw + shakeYaw * 0.4,
      cabinPitch + shakePitch * 0.4, mode === "helm" ? state.ship.roll * 0.55 : 0,
      state.fov, 0.03, 60);
    drawCabin(vpCabin, cabinEye);
    updateFlightLabels(vp);
  }

  function updateFlightLabels(vp) {
    if (state.mode !== "helm") { setLabels([]); return; } // labels are a helm overlay, not cabin graffiti
    const items = [];
    for (const p of state.system.planets) {
      const pos = G.planetPos(p, state.time);
      const d = dist3(state.ship.pos, pos);
      if (d > p.radius * 90) continue;
      const s = project(vp, [pos[0], pos[1] + p.radius * 1.25, pos[2]]);
      if (s && s.x > -60 && s.x < innerWidth + 60 && s.y > 0 && s.y < innerHeight)
        items.push({ x: s.x, y: s.y, text: p.code,
          selected: state.target && state.target.planet === p });
    }
    setLabels(items);
  }

  function renderChart() {
    const centre = state.star.pos;
    const { yaw, pitch, dist } = state.chart;
    const eye = [
      centre[0] + Math.sin(yaw) * Math.cos(pitch) * dist,
      centre[1] + Math.sin(pitch) * dist,
      centre[2] + Math.cos(yaw) * Math.cos(pitch) * dist,
    ];
    const lookYaw = Math.atan2(-(centre[0]-eye[0]), -(centre[2]-eye[2]));
    const lookPitch = Math.asin(clamp((centre[1]-eye[1]) / dist, -1, 1));
    renderer.begin(theme().chartClear);
    const vp = vpMatrix(eye, lookYaw, lookPitch, 0, 1.05, 0.1, 600);
    drawSky(vp, eye, 0.5);
    // galactic plane grid, one cell per sector
    const grid = [];
    const gc = theme().grid;
    const span = 72, step = G.SECTOR_LY;
    const gx = Math.round(centre[0] / step) * step;
    const gz = Math.round(centre[2] / step) * step;
    for (let i = -span; i <= span; i += step) {
      grid.push(gx + i, 0, gz - span, ...gc, 0, 1, 0, gx + i, 0, gz + span, ...gc, 0, 1, 0);
      grid.push(gx - span, 0, gz + i, ...gc, 0, 1, 0, gx + span, 0, gz + i, ...gc, 0, 1, 0);
    }
    renderer.updateDynamic(lineMesh, new Float32Array(grid));
    renderer.draw(lineMesh, { vp, camPos: eye, emissive: 1, ambient: 1,
      mode: gl.LINES, alpha: 0.55, blend: "alpha" });
    // stars as points, sized by class; selected gets a ring + stem
    const stars = state.chart.stars;
    const bySize = [[], [], []];
    for (const s of stars) {
      const bucket = s.radius > 2 ? 2 : s.radius > 1 ? 1 : 0;
      const bright = s.id === state.star.id ? 1.4 : 0.95;
      const tc = tint(s.color);
      bySize[bucket].push(s.pos[0], s.pos[1], s.pos[2],
        Math.min(1, tc[0]*bright), Math.min(1, tc[1]*bright),
        Math.min(1, tc[2]*bright), 0, 1, 0);
    }
    const sizes = [2, 3.2, 4.6];
    bySize.forEach((data, i) => {
      if (!data.length) return;
      renderer.updateDynamic(lineMesh, new Float32Array(data));
      renderer.draw(lineMesh, { vp, camPos: eye, emissive: 1, ambient: 1,
        mode: gl.POINTS, pointSize: sizes[i] * (canvas.height / 270),
        blend: "add" });
    });
    const sel = state.chart.selected;
    const ringData = [];
    const ringAround = (pos, radius, col) => {
      let prev = null;
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const p = [pos[0] + Math.cos(a) * radius, pos[1],
          pos[2] + Math.sin(a) * radius];
        if (prev) ringData.push(...prev, ...col, 0, 1, 0, ...p, ...col, 0, 1, 0);
        prev = p;
      }
      ringData.push(pos[0], 0, pos[2], ...col, 0, 1, 0,
        pos[0], pos[1], pos[2], ...col, 0, 1, 0);
    };
    ringAround(state.star.pos, 1.6, theme().ringHere);
    if (sel && sel.id !== state.star.id) ringAround(sel.pos, 1.9, theme().ringSel);
    renderer.updateDynamic(lineMesh, new Float32Array(ringData));
    renderer.draw(lineMesh, { vp, camPos: eye, emissive: 1, ambient: 1,
      mode: gl.LINES, blend: "add", alpha: 0.95 });
    // labels: nearest stars + selected, shape marks the class
    const items = [];
    for (const s of stars.slice(0, 26)) {
      const p = project(vp, s.pos);
      if (!p || p.x < -40 || p.x > innerWidth + 40 || p.y < 0 || p.y > innerHeight)
        continue;
      items.push({ x: p.x, y: p.y - 6, text: s.code, shape: SHAPE[s.cls],
        selected: sel && s.id === sel.id });
    }
    if (sel && !items.some((i) => i.text === sel.code)) {
      const p = project(vp, sel.pos);
      if (p) items.push({ x: p.x, y: p.y - 6, text: sel.code,
        shape: SHAPE[sel.cls], selected: true });
    }
    setLabels(items);
    state.chart._vp = vp;
    state.chart._eye = eye;
  }

  // ---------- hud ----------
  function updateWhere() {
    $("where").textContent = state.star.code + " · " + CLASS_WORDS[state.star.cls];
  }
  let readoutTimer = null;
  function showReadout(title, lines) {
    $("readout-title").textContent = title;
    $("readout-lines").innerHTML = lines
      .map((l) => l.replace(/</g, "&lt;")).join("<br>");
    $("readout").hidden = false;
    clearTimeout(readoutTimer);
    readoutTimer = setTimeout(() => { $("readout").hidden = true; }, 9000);
  }
  function syncHud() {
    const mode = state.mode;
    $("btn-chart").textContent = mode === "chart" ? "close chart [m]" : "chart [m]";
    $("btn-helm").textContent = mode === "helm" ? "stand [f]" : "helm [f]";
    $("btn-helm").hidden = mode === "chart" || mode === "drive";
    $("btn-chart").hidden = mode === "drive";
    const sel = state.chart.selected;
    $("btn-drive").hidden = !(mode === "chart" && sel && sel.id !== state.star.id);
    if (sel && mode === "chart")
      $("btn-drive").textContent = "drive [enter] · " +
        dist3(state.star.pos, sel.pos).toFixed(1) + " ly · " +
        lithiumCost(dist3(state.star.pos, sel.pos)) + " g";
    const t = state.target;
    $("btn-orbit").hidden = !(mode === "helm" && t && t.kind === "planet" &&
      (state.orbit || t.dist < t.planet.radius * 9));
    $("btn-orbit").textContent = state.orbit ? "leave orbit [o]" : "orbit [o]";
    $("btn-brake").textContent = "brake [b]";
    $("btn-brake").hidden = mode !== "helm" || !!state.orbit;
    $("stick").hidden = !(isTouch && (mode === "cabin" || mode === "helm"));
    $("thrust").hidden = !(isTouch && mode === "helm" && !state.orbit);
    $("reticle").style.display = mode === "chart" ? "none" : "block";
    updatePrompt();
  }
  // original drive phase vocabulary, by fraction of the crossing:
  // charging → ignition → driving → linking → parking → calibrated
  function drivePhase(t) {
    if (t < 0.12) return "charging";
    if (t < 0.22) return "ignition";
    if (t < 0.7) return "driving";
    if (t < 0.88) return "linking";
    if (t < 0.97) return "parking";
    return "calibrated";
  }
  // one status word, lower-left, always — as in the original.
  // transient words (calibrated, depolarize acquired) hold briefly.
  let statusOverride = null, statusOverrideUntil = 0;
  function flashStatus(word, seconds) {
    statusOverride = word;
    statusOverrideUntil = state.time + (seconds || 5);
  }
  function statusWord() {
    if (statusOverride && state.time < statusOverrideUntil)
      return statusOverride;
    if (state.mode === "drive") return drivePhase(clamp(state.drive.t, 0, 1));
    if (state.orbit) return "orbiting";
    const speed = Math.hypot(state.ship.vel[0], state.ship.vel[1], state.ship.vel[2]);
    if (state.mode === "helm" && speed > 2.5) return "underway";
    if (state.mode === "chart") return "charting";
    return "drifting";
  }
  function updateStatus() {
    const el = $("status");
    const word = statusWord();
    if (el.textContent !== word) el.textContent = word;
    // visor rim: hotkeys for the current menu on top, ship facts below
    const keysEl = $("visor-keys");
    const keysText = state.mode === "cabin"
      ? (con.page === "prefs" ? "arrows select · enter change · esc back"
        : "m chart · f helm · e use · i light")
      : state.mode === "chart" ? "click star · enter drive · m close"
      : state.mode === "helm" ? "w/s thrust · b brake · o orbit · m chart · f stand"
      : "";
    if (keysEl.textContent !== keysText) keysEl.textContent = keysText;
    const botEl = $("visor-bottom");
    const botText = "lithium " + Math.round(saved.lithium) + " g · " + word;
    if (botEl.textContent !== botText) botEl.textContent = botText;
  }
  function updatePrompt() {
    const el = $("prompt");
    let text = "";
    if (state.mode === "cabin") {
      const st = stationNear();
      if (con.gaze >= 0 || (con.page === "prefs" && con.kb)) {
        const row = consoleRows()[con.sel];
        text = (isTouch ? "tap row — " : "click / e — ") + row.label;
      }
      else if (st) text = st.label + " awake — " + (isTouch ? "tap" : "e") +
        (st.id === "terminal" ? " · preferences" : "");
      else if (!isTouch && !pointerLocked) text = "click to look · wasd walk · m chart · f helm";
      else if (!isTouch) text = "wasd walk · face a station, e to use · m chart · f helm";
      else text = "stick to walk · face a station, tap to use";
    } else if (state.mode === "chart") {
      text = state.chart.selected
        ? state.chart.selected.code + " · " + CLASS_WORDS[state.chart.selected.cls] +
          (isTouch ? "" : " · enter drive · m close")
        : (isTouch ? "tap a star" : "click a star · m close");
    } else if (state.mode === "drive") {
      const d = state.drive, t = clamp(d.t, 0, 1);
      const phase = drivePhase(t);
      if (phase === "charging") text = "charging — vimana coefficient rising";
      else if (phase === "ignition") text = "ignition — " + d.target.code;
      else if (phase === "driving" || phase === "linking") text =
        phase + " · " + (d.distance * (1 - t)).toFixed(1) +
        " ly · lithium " + Math.round(saved.lithium) + " g";
      else if (phase === "parking") text = "parking — " + d.target.code;
      else text = "calibrated — " + d.target.code;
    } else if (state.mode === "helm" && state.orbit) {
      text = "orbiting " + state.orbit.planet.code + (isTouch ? "" : " · o leave · f stand");
    } else if (state.mode === "helm" && !isTouch) {
      text = "mouse steer · w/s thrust · b brake · o orbit · m chart · f stand";
    }
    el.textContent = text;
    el.hidden = !text;
  }
  function flashFade() {
    const f = $("fade");
    f.style.transition = "none";
    f.style.opacity = "0.85";
    requestAnimationFrame(() => {
      f.style.transition = "opacity 1.6s ease-out";
      f.style.opacity = "0";
    });
  }

  function tapSelect(x, y) {
    if (state.mode === "chart") {
      const vp = state.chart._vp;
      if (!vp) return;
      let best = null, bestD = 44;
      for (const s of state.chart.stars) {
        const p = project(vp, s.pos);
        if (!p) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = s; }
      }
      if (best) {
        state.chart.selected = best;
        showReadout(best.code, [
          CLASS_WORDS[best.cls] + " · " + SHAPE[best.cls],
          dist3(state.star.pos, best.pos).toFixed(1) + " ly" +
            (best.id === state.star.id ? " · you are here" : ""),
          saved.visited.includes(best.id) ? "visited" : "unvisited",
        ]);
        syncHud();
      }
      return;
    }
    if (state.mode === "cabin") {
      // tap ray through the tapped point, console rows first
      const aspect = canvas.width / Math.max(canvas.height, 1);
      const ndcX = (x / window.innerWidth) * 2 - 1;
      const ndcY = 1 - (y / window.innerHeight) * 2;
      const tanH = Math.tan(state.fov / 2);
      const fwd = L.forward(state.cabin.yaw, state.cabin.pitch);
      const right = [Math.cos(state.cabin.yaw), 0, -Math.sin(state.cabin.yaw)];
      const up = [right[1]*fwd[2]-right[2]*fwd[1],
        right[2]*fwd[0]-right[0]*fwd[2], right[0]*fwd[1]-right[1]*fwd[0]];
      const dir = [0,1,2].map((i) => fwd[i] +
        right[i] * ndcX * tanH * aspect + up[i] * ndcY * tanH);
      const row = consoleHit(state.cabin.pos, dir);
      if (row >= 0 && consoleActivate(row, 1)) return;
      if (stationNear()) { interact(); return; }
    }
    if (state.mode === "helm" || state.mode === "cabin") {
      // tap a planet through the window to read it
      const view = viewAngles();
      const vp = vpMatrix(state.ship.pos, view.yaw, view.pitch, view.roll,
        state.fov, 0.5, 20000);
      let best = null, bestD = 52;
      for (const p of state.system.planets) {
        const pos = G.planetPos(p, state.time);
        const s = project(vp, pos);
        if (!s) continue;
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < bestD) { bestD = d; best = p; }
      }
      if (best) {
        state.target = { kind: "planet", planet: best,
          dist: dist3(state.ship.pos, G.planetPos(best, state.time)) };
        showBodyReadout(state.target);
        syncHud();
      }
    }
  }

  // ---------- audio: hum + wind + drive, synthesized ----------
  let audio = null;
  function audioWake() {
    if (!saved.sound || audio) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const master = ctx.createGain(); master.gain.value = 0.5;
      master.connect(ctx.destination);
      const hum = ctx.createOscillator(); hum.type = "sine";
      hum.frequency.value = 54;
      const humGain = ctx.createGain(); humGain.gain.value = 0.035;
      hum.connect(humGain); humGain.connect(master); hum.start();
      const hum2 = ctx.createOscillator(); hum2.type = "triangle";
      hum2.frequency.value = 108.5;
      const hum2Gain = ctx.createGain(); hum2Gain.gain.value = 0.012;
      hum2.connect(hum2Gain); hum2Gain.connect(master); hum2.start();
      const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf; noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass"; filter.frequency.value = 320;
      const noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
      noise.connect(filter); filter.connect(noiseGain);
      noiseGain.connect(master); noise.start();
      audio = { ctx, master, filter, noiseGain };
    } catch (e) { audio = null; }
  }
  function audioDrive() {
    if (!audio) return;
    const t = audio.ctx.currentTime;
    audio.filter.frequency.cancelScheduledValues(t);
    audio.filter.frequency.setValueAtTime(240, t);
    audio.filter.frequency.exponentialRampToValueAtTime(2400, t + 2.6);
    audio.filter.frequency.exponentialRampToValueAtTime(300, t + 6.2);
  }
  function audioTick(dt) {
    if (!audio) return;
    const speed = Math.hypot(state.ship.vel[0], state.ship.vel[1], state.ship.vel[2]);
    let target = 0.004 + clamp(speed / 950, 0, 1) * 0.05;
    if (state.mode === "drive")
      target = 0.02 + Math.sin(clamp(state.drive.t, 0, 1) * Math.PI) * 0.11;
    const g = audio.noiseGain.gain;
    g.value = lerp(g.value, target, 1 - Math.exp(-dt * 3));
  }
  function syncSoundButton() {
    $("btn-sound").textContent = saved.sound ? "sound on" : "sound off";
  }
  $("btn-sound").addEventListener("click", () => {
    saved.sound = !saved.sound;
    store.save(); syncSoundButton();
    if (saved.sound) audioWake();
    else if (audio) { audio.ctx.close(); audio = null; }
  });

  // ---------- style switching ----------
  function applyStyle(name) {
    if (!THEMES[name]) name = "drifter";
    saved.style = name;
    store.save();
    document.body.dataset.style = name;
    disposeMesh(cabin.solid); disposeMesh(cabin.emissive);
    disposeMesh(cabin.hull);
    cabin = buildCabin();
    state.cabin.pos = cabin.spawn.slice();
    state.cabin.yaw = cabin.spawnYaw; state.cabin.pitch = -0.02;
    buildSky();
    planetMeshes.clear();
    orbitLinesFor = null;
    drawSystem._starId = null;
  }

  // ---------- settings + resize ----------
  function applyResolution() {
    const cssW = window.innerWidth, cssH = window.innerHeight;
    let h;
    if (saved.res === "native") h = Math.round(cssH * Math.min(devicePixelRatio || 1, 2));
    else h = parseInt(saved.res, 10);
    canvas.height = Math.max(90, h);
    canvas.width = Math.max(120, Math.round(h * cssW / Math.max(cssH, 1)));
  }
  window.addEventListener("resize", applyResolution);
  // settings live in the ship: the terminal/main display opens
  // preferences in-world, as in the original. the hud button is
  // the secondary path to the same panel.
  function openSettings(diegetic) {
    $("settings").hidden = false;
    $("settings-title").textContent = diegetic ? "preferences" : "settings";
    $("set-res").value = saved.res;
    $("set-look").value = saved.look;
    $("set-style").value = saved.style;
    $("set-depolarize").checked = !!saved.depolarize;
    $("set-sound").checked = !!saved.sound;
    $("set-light").checked = !!saved.internalLight;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  $("btn-settings").addEventListener("click", () => openSettings(false));
  $("set-depolarize").addEventListener("change", (ev) => {
    saved.depolarize = ev.target.checked;
    store.save();
    flashStatus(saved.depolarize ? "depolarize acquired" : "depolarize disabled", 5);
  });
  $("set-light").addEventListener("change", (ev) => {
    saved.internalLight = ev.target.checked; store.save(); con.dirty = true;
  });
  $("set-sound").addEventListener("change", (ev) => {
    if (ev.target.checked !== saved.sound) $("btn-sound").click();
  });
  $("btn-settings-close").addEventListener("click", () => {
    $("settings").hidden = true;
  });
  $("set-res").addEventListener("change", (ev) => {
    saved.res = ev.target.value; store.save(); applyResolution();
  });
  $("set-style").addEventListener("change", (ev) => applyStyle(ev.target.value));
  $("set-look").addEventListener("input", (ev) => {
    saved.look = parseInt(ev.target.value, 10); store.save();
  });

  // ---------- main loop ----------
  let last = performance.now();
  let hudClock = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    dt = clamp(dt, 0.0001, 0.05);
    update(dt);
    const gaze = consoleGaze();
    if (gaze !== con.gaze) { con.gaze = gaze; con.dirty = true; }
    // gaze owns selection unless arrows are holding it (kb); sync
    // every frame so look() clearing kb re-agrees prompt/highlight
    if (gaze >= 0 && !con.kb && con.sel !== gaze) {
      con.sel = gaze; con.dirty = true;
    }
    if (state.time < con.flashUntil) con.dirty = true;
    con.clock += dt;
    if (con.clock > 0.5) { con.clock = 0; con.dirty = true; drawChartScreens(); }
    if (con.dirty) drawConsole();
    render();
    audioTick(dt);
    hudClock += dt;
    if (hudClock > 0.25) {
      hudClock = 0;
      updatePrompt();
      updateStatus();
      if (state.mode === "helm") syncHud();
    }
  }

  document.body.dataset.style = saved.style;
  state.cabin.pos = cabin.spawn.slice();
  state.cabin.yaw = cabin.spawnYaw; state.cabin.pitch = -0.02;
  enterSystem(G.starById(saved.starId), false);
  drawConsole(); drawChartScreens();
  // terminal font arrives async: redraw panels in BigBlueTerm
  // once it lands (first paint may use the monospace fallback)
  if (document.fonts && document.fonts.load)
    document.fonts.load('58px "BigBlueTerm"').then(() => {
      drawConsole(); drawChartScreens();
    }).catch(() => {});
  applyResolution();
  syncSoundButton();
  syncHud();
  showReadout(state.star.code, [
    CLASS_WORDS[state.star.cls] + " · " + state.system.planets.length + " planets",
    isTouch ? "drag to look · stick to walk" : "click to look · wasd to walk",
  ]);
  window.NoctisDebug = { state, stationNear, updatePrompt, con, updateCabin, keys,
    consoleRows, consoleActivate, consoleGaze, interact, saved,
    get cabin() { return cabin; } };
  requestAnimationFrame(frame);
})();
