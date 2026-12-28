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
  const saved = Object.assign(
    { starId: null, visited: [], res: "270", look: 100, sound: false, style: "drifter" },
    store.load());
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
      cabinAmbient: 0.62, furniture: "drifter",
      pal: { wall: [0.42, 0.46, 0.48], wallDark: [0.3, 0.34, 0.37],
        trim: [0.55, 0.45, 0.32], floorA: [0.34, 0.36, 0.37],
        floorB: [0.4, 0.42, 0.43], frame: [0.24, 0.27, 0.3],
        seat: [0.45, 0.36, 0.28], light: [1.0, 0.9, 0.7],
        screen: [0.08, 0.28, 0.14], screenText: [0.55, 0.95, 0.6],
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
    fov: 1.15,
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

  // ---------- the cabin ----------
  // x: -2.3..2.3, y: 0..2.7, z: -3.3 window .. 2.7 back wall.
  // one shell, one layout — window, helm, terminal, chart table
  // never move; the style swaps palette and dressing. default
  // drifter follows the original ship: spacious, pale grey-blue,
  // warm trim, big window, green terminal, room to breathe.
  function buildCabin() {
    const P = theme().pal;
    const b = new L.Builder();   // lit surfaces
    const e = new L.Builder();   // emissive: screens, lights, hologram
    const wall = P.wall, wallDark = P.wallDark, trim = P.trim;

    // floor plates, alternating so the deck reads by pattern
    for (let i = 0; i < 8; i++)
      b.box([-2.3 + 0.29 + i * 0.575, -0.03, -0.3], [0.28, 0.03, 3.0],
        i % 2 ? P.floorA : P.floorB);
    // ceiling + beams + light strip
    b.box([0, 2.74, -0.3], [2.3, 0.06, 3.0], wallDark);
    for (const z of [-2.4, -0.6, 1.2])
      b.box([0, 2.62, z], [2.3, 0.07, 0.12], trim);
    e.box([0, 2.66, -0.3], [0.14, 0.02, 2.2], P.light);
    // side walls with panel seams
    for (const side of [-1, 1]) {
      b.box([side * 2.36, 1.35, -0.3], [0.06, 1.35, 3.0], wall);
      for (const z of [-2.2, -0.9, 0.4, 1.7])
        b.box([side * 2.29, 1.35, z], [0.015, 1.3, 0.03], wallDark);
      b.box([side * 2.29, 0.5, -0.3], [0.015, 0.05, 3.0], trim);
    }
    // back wall + door outline
    b.box([0, 1.35, 2.76], [2.3, 1.35, 0.06], wall);
    b.box([-1.2, 1.05, 2.68], [0.45, 1.05, 0.03], wallDark);
    b.box([-1.2, 1.05, 2.66], [0.38, 0.98, 0.02], P.frame);
    e.box([-0.86, 1.05, 2.64], [0.03, 0.03, 0.02], P.screenText);
    // front wall around the window opening (x -1.55..1.55, y 0.85..2.35)
    b.box([-1.93, 1.35, -3.3], [0.38, 1.35, 0.07], wall);
    b.box([1.93, 1.35, -3.3], [0.38, 1.35, 0.07], wall);
    b.box([0, 0.42, -3.3], [1.55, 0.43, 0.07], wall);
    b.box([0, 2.53, -3.3], [1.55, 0.18, 0.07], wall);
    // window frame + mullions, riveted corners
    b.box([-1.57, 1.6, -3.28], [0.05, 0.78, 0.05], P.frame);
    b.box([1.57, 1.6, -3.28], [0.05, 0.78, 0.05], P.frame);
    b.box([0, 2.37, -3.28], [1.6, 0.05, 0.05], P.frame);
    b.box([0, 0.83, -3.28], [1.6, 0.05, 0.05], P.frame);
    b.box([-0.52, 1.6, -3.3], [0.025, 0.75, 0.03], P.frame);
    b.box([0.52, 1.6, -3.3], [0.025, 0.75, 0.03], P.frame);
    for (const x of [-1.5, 1.5]) for (const y of [0.9, 2.3])
      e.box([x, y, -3.24], [0.03, 0.03, 0.02], P.light);
    b.box([0, 0.8, -3.12], [1.6, 0.04, 0.16], trim); // sill
    // helm seat under the window
    b.box([0, 0.28, -2.35], [0.16, 0.28, 0.16], P.frame);
    b.box([0, 0.62, -2.35], [0.34, 0.07, 0.32], P.seat);
    b.box([0, 1.05, -2.02], [0.34, 0.45, 0.07], P.seat);
    b.box([0, 1.42, -2.02], [0.2, 0.12, 0.07], P.seat);
    // console arc in front of the seat, glowing keys
    b.box([0, 0.78, -2.95], [0.95, 0.1, 0.24], wallDark);
    for (let i = 0; i < 12; i++)
      e.box([-0.8 + i * 0.145, 0.885, -2.95], [0.045, 0.012, 0.07],
        P.keys[i % P.keys.length]);
    // terminal, right wall: desk, screen with scanlines, keyboard
    b.box([1.95, 0.45, -1.5], [0.35, 0.45, 0.75], wallDark);
    b.box([1.95, 0.93, -1.5], [0.4, 0.04, 0.8], trim);
    b.box([2.14, 1.42, -1.5], [0.05, 0.46, 0.62], P.frame);
    e.box([2.1, 1.42, -1.5], [0.02, 0.4, 0.55], P.screen);
    for (let i = 0; i < 6; i++)
      e.box([2.08, 1.68 - i * 0.11, -1.62 + (i % 3) * 0.1],
        [0.012, 0.025, 0.3 - (i % 3) * 0.07], P.screenText);
    b.box([1.78, 0.98, -1.5], [0.16, 0.025, 0.5], P.frame);
    // chart table, left wall: pedestal + glowing disc (hologram above)
    b.cylinder([-1.55, 0, -0.7], 0.42, 0.3, 0.92, 12, wallDark, trim);
    e.cylinder([-1.55, 0.92, -0.7], 0.52, 0.52, 0.03, 20,
      P.holo.map((v) => v * 0.55), P.holo);
    // pipes along the ceiling corners
    for (const side of [-1, 1]) {
      const pipe = new L.Builder();
      pipe.cylinder([0, 0, 0], 0.05, 0.05, 5.6, 8, trim);
      for (let i = 0; i < pipe.data.length; i += 9) {
        const y = pipe.data[i + 1];
        pipe.data[i + 1] = 2.5;
        pipe.data[i + 2] = y - 3.2;
        pipe.data[i] += side * 2.14;
      }
      b.data.push.apply(b.data, pipe.data);
    }
    // dressing: same anchor spots in every style — sill, floor,
    // left-back shelf zone, right wall zone
    FURNITURE[theme().furniture](b, e, P);
    return { solid: renderer.mesh(b), emissive: renderer.mesh(e) };
  }

  const FURNITURE = {
    // the original drifter: equipment, but airy — a couple of
    // canisters, one conduit run, nothing crowding the pilot
    drifter(b, e, P) {
      b.cylinder([-1.2, 0.84, -3.12], 0.07, 0.07, 0.22, 10,
        [0.5, 0.52, 0.5], P.trim);
      b.box([-1.2, 0.95, -3.12], [0.085, 0.02, 0.085], P.trim);
      for (let i = 0; i < 3; i++)
        b.cylinder([1.25, 0.84 + i * 0.035, -3.12], 0.11 - i * 0.015,
          0.11 - i * 0.015, 0.03, 12, [0.2, 0.22, 0.24]);
      b.box([-2.12, 1.5, 1.5], [0.16, 0.03, 0.85], P.trim);
      for (let i = 0; i < 3; i++) {
        b.box([-2.12, 1.72, 0.95 + i * 0.55], [0.14, 0.2, 0.24],
          i % 2 ? [0.45, 0.48, 0.46] : [0.52, 0.5, 0.42]);
        b.box([-2.04, 1.72, 0.95 + i * 0.55], [0.02, 0.2, 0.05], P.trim);
      }
      for (let i = 0; i < 3; i++)
        b.cylinder([-2.12, 0, 1.05 + i * 0.45], 0.11, 0.11, 0.85, 10,
          [0.48, 0.52, 0.5], P.trim);
      b.box([2.27, 2.12, 0.9], [0.03, 0.045, 1.7], P.frame);
      b.box([2.24, 1.7, 0.55], [0.07, 0.3, 0.24], P.wallDark);
      e.box([2.19, 1.77, 0.55], [0.02, 0.04, 0.04], P.screenText);
      e.box([2.19, 1.63, 0.55], [0.02, 0.04, 0.04], [0.85, 0.65, 0.35]);
    },
    // the house room: rug, books, poster, mug, plant
    house(b, e, P) {
      for (let i = 0; i < 7; i++)
        b.box([0, 0.012, -1.7 + i * 0.34], [1.05, 0.012, 0.16],
          i % 2 ? [0.45, 0.22, 0.2] : [0.62, 0.44, 0.3]);
      b.cylinder([-1.15, 0.84, -3.12], 0.055, 0.05, 0.11, 9,
        [0.75, 0.4, 0.3], [0.35, 0.2, 0.14]);
      b.cylinder([1.2, 0.84, -3.12], 0.09, 0.07, 0.14, 9,
        [0.5, 0.32, 0.22], [0.25, 0.18, 0.12]);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        b.cylinder([1.2 + Math.cos(a) * 0.05, 0.98, -3.12 + Math.sin(a) * 0.05],
          0.028, 0.004, 0.22 + (i % 3) * 0.05, 5, [0.3, 0.55, 0.32]);
      }
      b.box([-2.12, 1.5, 1.5], [0.16, 0.03, 0.85], P.trim);
      const bookCols = [[0.6,0.3,0.28],[0.3,0.45,0.6],[0.65,0.55,0.3],
        [0.35,0.55,0.4],[0.55,0.4,0.6]];
      for (let i = 0; i < 9; i++)
        b.box([-2.12, 1.68, 0.85 + i * 0.15], [0.11, 0.16, 0.055],
          bookCols[i % bookCols.length]);
      b.box([2.28, 1.75, 0.9], [0.02, 0.5, 0.38], [0.12, 0.16, 0.26]);
      for (let i = 0; i < 4; i++)
        b.box([2.26, 1.95 - i * 0.11, 0.9], [0.012, 0.04, 0.24 - i * 0.035],
          [[0.85,0.6,0.4],[0.75,0.5,0.42],[0.6,0.42,0.5],[0.45,0.4,0.6]][i]);
      b.box([2.26, 1.38, 0.9], [0.012, 0.05, 0.34], [0.3, 0.45, 0.4]);
    },
    // clean: pale, minimal, one plant, abstract panel
    clean(b, e, P) {
      b.box([0, 0.012, -0.6], [1.1, 0.012, 1.9], [0.88, 0.9, 0.92]);
      b.cylinder([1.2, 0.84, -3.12], 0.08, 0.06, 0.13, 12,
        [0.9, 0.91, 0.93], P.trim);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        b.cylinder([1.2 + Math.cos(a) * 0.04, 0.97, -3.12 + Math.sin(a) * 0.04],
          0.02, 0.003, 0.2, 5, [0.45, 0.7, 0.5]);
      }
      b.box([-2.12, 1.5, 1.5], [0.16, 0.03, 0.85], P.wallDark);
      for (let i = 0; i < 3; i++)
        b.box([-2.12, 1.68, 0.95 + i * 0.55], [0.13, 0.15, 0.3],
          i % 2 ? [0.85, 0.88, 0.9] : P.trim);
      b.box([2.28, 1.75, 0.9], [0.02, 0.5, 0.38], [0.9, 0.92, 0.94]);
      for (let i = 0; i < 3; i++)
        b.box([2.26, 1.9 - i * 0.16, 0.9], [0.012, 0.05, 0.26 - i * 0.05],
          P.trim);
      e.box([0, 2.6, -0.3], [0.5, 0.015, 2.2], P.light);
    },
    // arcade: neon strips, checker deck, glowing shelf
    arcade(b, e, P) {
      for (let ix = 0; ix < 6; ix++) for (let iz = 0; iz < 8; iz++)
        if ((ix + iz) % 2)
          b.box([-1.9 + ix * 0.76, 0.012, -2.9 + iz * 0.72],
            [0.37, 0.012, 0.35], [0.42, 0.16, 0.62]);
      for (const side of [-1, 1]) {
        e.box([side * 2.27, 2.3, -0.3], [0.02, 0.04, 2.9], P.trim);
        e.box([side * 2.27, 0.25, -0.3], [0.02, 0.04, 2.9], P.light);
      }
      e.box([0, 2.42, -3.26], [1.62, 0.035, 0.02], P.trim);
      b.cylinder([-1.2, 0.84, -3.12], 0.07, 0.07, 0.24, 8,
        [0.2, 0.9, 0.85], P.trim);
      b.cylinder([1.25, 0.84, -3.12], 0.09, 0.06, 0.18, 8,
        [1, 0.35, 0.9], P.light);
      b.box([-2.12, 1.5, 1.5], [0.16, 0.03, 0.85], P.trim);
      const neon = [[1,0.3,0.9],[0.2,1,0.9],[1,0.9,0.2],[0.5,0.4,1]];
      for (let i = 0; i < 6; i++)
        e.box([-2.12, 1.66, 0.85 + i * 0.26], [0.11, 0.14, 0.1],
          neon[i % neon.length]);
      b.box([2.28, 1.75, 0.9], [0.02, 0.55, 0.42], [0.05, 0.03, 0.14]);
      for (let i = 0; i < 5; i++)
        e.box([2.26, 1.98 - i * 0.12, 0.9], [0.012, 0.035, 0.3 - i * 0.04],
          neon[i % neon.length]);
    },
  };
  let cabin = buildCabin();
  const holoPoints = renderer.dynamicMesh(400);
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
    keys[ev.code] = true;
    if (ev.code === "KeyM" || ev.code === "KeyC") toggleChart();
    if (ev.code === "KeyB") brake();
    if (ev.code === "KeyF") toggleHelm();
    if (ev.code === "KeyE") interact();
    if (ev.code === "KeyO") toggleOrbit();
    if (ev.code === "Enter" && state.mode === "chart") startDrive();
    if (ev.code === "Escape" && state.mode === "chart") closeChart();
    if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(ev.code))
      ev.preventDefault();
  });
  window.addEventListener("keyup", (ev) => { keys[ev.code] = false; });

  const canvas = $("view");
  canvas.addEventListener("click", () => {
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
      state.cabin.yaw -= dx * s;
      state.cabin.pitch = clamp(state.cabin.pitch - dy * s, -1.35, 1.35);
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
      look(dx * 1.6, dy * 1.6);
  });
  function pointerEnd(ev) {
    const wasTap = pointers.has(ev.pointerId) && dragMoved < 9 &&
      pointers.size === 1;
    pointers.delete(ev.pointerId);
    if (wasTap) tapSelect(ev.clientX, ev.clientY);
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
  function interact() {
    if (state.mode !== "cabin") return;
    const p = state.cabin.pos;
    if (dist3(p, [-1.55, 1.6, -0.7]) < 1.5) { toggleChart(); return; }
    if (dist3(p, [0, 1.6, -2.2]) < 1.3) { toggleHelm(); return; }
    if (dist3(p, [1.8, 1.6, -1.5]) < 1.5) { showTerminal(); return; }
  }
  function showTerminal() {
    const s = state.star;
    showReadout("terminal", [
      "star " + s.code + " · " + CLASS_WORDS[s.cls],
      state.system.planets.length + " planets charted",
      saved.visited.length + " stars visited",
      "drive ready — chart a star",
    ]);
  }
  function startDrive() {
    const target = state.chart.selected;
    if (!target || target.id === state.star.id) return;
    state.drive = {
      target: target, t: 0,
      duration: clamp(7 + dist3(state.star.pos, target.pos) * 0.55, 8, 34), // oz dec 28: wind-up/travel/wind-down, distance-scaled, vast
      fromYaw: state.ship.yaw, fromPitch: state.ship.pitch,
      distance: dist3(state.star.pos, target.pos),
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
    const speed = (keys.ShiftLeft || keys.ShiftRight) ? 2.6 : 1.45;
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
    // cabin bounds + furniture the pilot walks around, not through
    state.cabin.pos[0] = clamp(state.cabin.pos[0], -1.95, 1.95);
    state.cabin.pos[2] = clamp(state.cabin.pos[2], -2.75, 2.35);
    const solids = [[0, -2.35, 0.55], [-1.55, -0.7, 0.72], [1.95, -1.5, 0.72]];
    for (const [sx, sz, sr] of solids) {
      const dx = state.cabin.pos[0] - sx, dz = state.cabin.pos[2] - sz;
      const d = Math.hypot(dx, dz);
      if (d < sr && d > 0.001) {
        state.cabin.pos[0] = sx + dx / d * sr;
        state.cabin.pos[2] = sz + dz / d * sr;
      }
    }
    // head-bob, barely: a lived-in sway, not a bounce
    state.cabin.pos[1] = 1.62 + Math.sin(state.time * 1.7) * 0.006 +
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
    if (d.t >= 1) {
      const target = d.target;
      state.drive = null;
      enterSystem(target, true);
      setMode("helm");
      flashFade();
      showReadout(target.code, [
        CLASS_WORDS[target.cls] + " · " + d.distance.toFixed(1) + " ly",
        "vimana flight complete · lithium " + Math.round(d.distance * 3) + " g",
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
    return L.mul(L.perspective(fov, aspect, near, far),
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
    renderer.draw(cabin.solid, { vp: vpCabin, camPos, lightDir, ambient: theme().cabinAmbient, noCull: true }); // walls solid from inside (oz dec 28)
    renderer.draw(cabin.emissive, { vp: vpCabin, camPos, lightDir,
      ambient: 1, emissive: 1, noCull: true });
    // chart hologram: nearby stars turning slowly over the table
    const stars = state.chart.stars.slice(0, 90);
    const data = new Float32Array(stars.length * 9);
    const rot = state.time * 0.05;
    stars.forEach((s, i) => {
      const rel = s.pos.map((v, j) => (v - state.star.pos[j]) * 0.011);
      const x = rel[0] * Math.cos(rot) - rel[2] * Math.sin(rot);
      const z = rel[0] * Math.sin(rot) + rel[2] * Math.cos(rot);
      const o = i * 9;
      data[o] = -1.55 + x; data[o+1] = 1.32 + rel[1]; data[o+2] = -0.7 + z;
      const isHere = s.id === state.star.id;
      const c = isHere ? theme().ringSel : tint(s.color);
      data[o+3] = c[0]; data[o+4] = c[1]; data[o+5] = c[2];
      data[o+6] = 0; data[o+7] = 1; data[o+8] = 0;
    });
    renderer.updateDynamic(holoPoints, data);
    renderer.draw(holoPoints, { vp: vpCabin, camPos, emissive: 1,
      ambient: 1, mode: gl.POINTS, pointSize: 2.4, blend: "add" });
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
      fov = state.fov + surge * surge * 0.5;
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
    const cabinEye = mode === "helm" ? [0, 1.62, -2.3] : state.cabin.pos;
    const cabinYaw = mode === "helm" ? 0 : state.cabin.yaw;
    const cabinPitch = mode === "helm" ? -0.02 : state.cabin.pitch;
    const vpCabin = vpMatrix(cabinEye, cabinYaw + shakeYaw * 0.4,
      cabinPitch + shakePitch * 0.4, mode === "helm" ? state.ship.roll * 0.55 : 0,
      state.fov, 0.03, 30);
    drawCabin(vpCabin, cabinEye);
    updateFlightLabels(vp);
  }

  function updateFlightLabels(vp) {
    if (state.mode === "drive") { setLabels([]); return; }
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
        dist3(state.star.pos, sel.pos).toFixed(1) + " ly";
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
  function updatePrompt() {
    const el = $("prompt");
    let text = "";
    if (state.mode === "cabin") {
      const p = state.cabin.pos;
      if (dist3(p, [-1.55, 1.6, -0.7]) < 1.5) text = isTouch ? "tap — chart" : "e — chart";
      else if (dist3(p, [0, 1.6, -2.2]) < 1.3) text = isTouch ? "tap — take the helm" : "e — take the helm";
      else if (dist3(p, [1.8, 1.6, -1.5]) < 1.5) text = isTouch ? "tap — terminal" : "e — terminal";
      else if (!isTouch && !pointerLocked) text = "click to look · m chart · f helm";
      else if (!isTouch) text = "wasd walk · e use · m chart · f helm";
    } else if (state.mode === "chart") {
      text = state.chart.selected
        ? state.chart.selected.code + " · " + CLASS_WORDS[state.chart.selected.cls] +
          (isTouch ? "" : " · enter drive · m close")
        : (isTouch ? "tap a star" : "click a star · m close");
    } else if (state.mode === "drive") {
      const d = state.drive, t = clamp(d.t, 0, 1);
      if (t < 0.22) text = "aligning — vimana coefficient rising";
      else if (t < 0.82) text = "vimana flight · " +
        (d.distance * (1 - t)).toFixed(1) + " ly · lithium " +
        Math.round(d.distance * 3 * t) + " g";
      else text = "decelerating — " + d.target.code;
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
    cabin = buildCabin();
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
  $("btn-settings").addEventListener("click", () => {
    $("settings").hidden = false;
    $("set-res").value = saved.res;
    $("set-look").value = saved.look;
    $("set-style").value = saved.style;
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
    render();
    audioTick(dt);
    hudClock += dt;
    if (hudClock > 0.25) {
      hudClock = 0;
      updatePrompt();
      if (state.mode === "helm") syncHud();
    }
  }

  document.body.dataset.style = saved.style;
  enterSystem(G.starById(saved.starId), false);
  applyResolution();
  syncSoundButton();
  syncHud();
  showReadout(state.star.code, [
    CLASS_WORDS[state.star.cls] + " · " + state.system.planets.length + " planets",
    isTouch ? "drag to look · stick to walk" : "click to look · wasd to walk",
    "chart when you are ready to leave",
  ]);
  requestAnimationFrame(frame);
})();
