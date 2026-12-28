// deterministic sector galaxy for noctis remix, embodied build.
// same seed, same universe, for every pilot. space is divided into
// cubic sectors; each sector's stars derive from a hash of the seed
// and the sector coordinates, so the galaxy is generated on demand
// and never stored. identity is stable: a star id is its sector plus
// its index in that sector, a planet id is its star plus its index.
// traits are internal — they drive how things look; players see cues.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.NoctisGen2 = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const GALAXY_SEED = "noctis-remix-v2";
  const SECTOR_LY = 12; // sector edge, light years

  // shared start region: every new pilot wakes near this star, so
  // early encounters are possible. sector chosen on the galactic
  // plane at a middling radius — neighbors within a short drive.
  const START_SECTOR = [12, 0, 0];

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    // avalanche so neighbouring sectors decorrelate
    h ^= h >>> 16; h = Math.imul(h, 2246822519);
    h ^= h >>> 13; h = Math.imul(h, 3266489917);
    h ^= h >>> 16;
    return h >>> 0;
  }

  function rng(seedStr) {
    let a = hashSeed(seedStr);
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function range(r, lo, hi) { return lo + r() * (hi - lo); }
  function intRange(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }

  // expected stars in a sector, from its centre: dense at the core
  // and on the plane, thinning out with radius and height, so the
  // galaxy has a shape to be lost in. most far sectors are empty.
  function sectorDensity(sx, sy, sz) {
    const x = (sx + 0.5) * SECTOR_LY;
    const y = (sy + 0.5) * SECTOR_LY;
    const z = (sz + 0.5) * SECTOR_LY;
    const radial = Math.sqrt(x * x + z * z);
    const plane = Math.exp(-Math.abs(y) / 30);
    const disc = Math.exp(-radial / 240);
    const core = Math.exp(-radial / 55) * 1.6;
    return 0.008 + plane * (disc * 1.35 + core);
  }

  const SPECTRAL = [
    // class, weight, colour (rgb 0..1), radius range, luminosity
    { cls: "o", w: 0.004, color: [0.62, 0.74, 1.0], radius: [6, 10], lum: 900 },
    { cls: "b", w: 0.02, color: [0.72, 0.82, 1.0], radius: [3.5, 6], lum: 180 },
    { cls: "a", w: 0.06, color: [0.86, 0.9, 1.0], radius: [2, 3.5], lum: 40 },
    { cls: "f", w: 0.12, color: [1.0, 0.97, 0.86], radius: [1.4, 2.2], lum: 6 },
    { cls: "g", w: 0.22, color: [1.0, 0.9, 0.66], radius: [1.0, 1.5], lum: 1.4 },
    { cls: "k", w: 0.28, color: [1.0, 0.76, 0.5], radius: [0.7, 1.1], lum: 0.45 },
    { cls: "m", w: 0.296, color: [1.0, 0.56, 0.38], radius: [0.35, 0.7], lum: 0.08 },
  ];

  function spectralClass(r) {
    let roll = r();
    for (const s of SPECTRAL) {
      if (roll < s.w) return s;
      roll -= s.w;
    }
    return SPECTRAL[SPECTRAL.length - 1];
  }

  const SYLLABLES = [
    "vel", "ka", "ru", "mi", "tho", "an", "se", "lo", "qui", "dra",
    "nu", "fe", "or", "is", "ta", "bre", "sol", "uma", "xi", "gre",
    "hal", "yo", "pir", "cas", "men", "duo", "ash", "ril", "ove", "tan",
  ];

  // a short pronounceable catalogue code, derived from identity only.
  // this is a chart label, not a name: naming is the player's layer.
  function starCode(id) {
    const r = rng(GALAXY_SEED + ":code:" + id);
    return pick(r, SYLLABLES) + pick(r, SYLLABLES) + "-" +
      String(intRange(r, 2, 989)).padStart(3, "0");
  }

  function makeStar(sx, sy, sz, index, r, forced) {
    const spec = forced || spectralClass(r);
    const id = "s:" + sx + "," + sy + "," + sz + ":" + index;
    return {
      id: id,
      code: starCode(id),
      sector: [sx, sy, sz],
      index: index,
      // position in light years, galactic coordinates
      pos: [
        sx * SECTOR_LY + r() * SECTOR_LY,
        sy * SECTOR_LY + r() * SECTOR_LY,
        sz * SECTOR_LY + r() * SECTOR_LY,
      ],
      cls: spec.cls,
      color: spec.color.slice(),
      radius: range(r, spec.radius[0], spec.radius[1]),
      luminosity: spec.lum * range(r, 0.6, 1.7),
      planetCount: intRange(r, 1, 9),
    };
  }

  function sectorStars(sx, sy, sz) {
    const r = rng(GALAXY_SEED + ":sector:" + sx + "," + sy + "," + sz);
    const expected = sectorDensity(sx, sy, sz);
    let count = Math.floor(expected);
    if (r() < expected - count) count++;
    // small poisson-ish spread so dense sectors vary
    if (expected > 1 && r() < 0.3) count += intRange(r, -1, 2);
    if (count < 0) count = 0;
    const stars = [];
    const isStart = sx === START_SECTOR[0] && sy === START_SECTOR[1] &&
      sz === START_SECTOR[2];
    if (isStart) {
      // the start star: a steady g, near the sector centre, always
      // index 0 so its identity is the shared front door.
      const g = SPECTRAL[4];
      const star = makeStar(sx, sy, sz, 0, r, g);
      star.pos = [
        sx * SECTOR_LY + SECTOR_LY * 0.5,
        sy * SECTOR_LY + SECTOR_LY * 0.5,
        sz * SECTOR_LY + SECTOR_LY * 0.5,
      ];
      star.planetCount = Math.max(4, star.planetCount);
      stars.push(star);
      count = Math.max(count, 2);
    }
    for (let i = stars.length; i < count; i++) {
      stars.push(makeStar(sx, sy, sz, i, r, null));
    }
    return stars;
  }

  function startStar() {
    return sectorStars(START_SECTOR[0], START_SECTOR[1], START_SECTOR[2])[0];
  }

  // all stars in sectors intersecting a cube of half-edge `reachLy`
  // around a galactic position. chart and neighbourhood queries.
  function starsNear(pos, reachLy) {
    const c = pos.map((v) => Math.floor(v / SECTOR_LY));
    const span = Math.ceil(reachLy / SECTOR_LY);
    const out = [];
    for (let x = c[0] - span; x <= c[0] + span; x++)
      for (let y = c[1] - span; y <= c[1] + span; y++)
        for (let z = c[2] - span; z <= c[2] + span; z++) {
          for (const s of sectorStars(x, y, z)) {
            const dx = s.pos[0] - pos[0], dy = s.pos[1] - pos[1],
              dz = s.pos[2] - pos[2];
            s.distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (s.distance <= reachLy) out.push(s);
          }
        }
    out.sort((a, b) => a.distance - b.distance);
    return out;
  }

  function starById(id) {
    const m = /^s:(-?\d+),(-?\d+),(-?\d+):(\d+)$/.exec(id || "");
    if (!m) return null;
    const stars = sectorStars(+m[1], +m[2], +m[3]);
    return stars[+m[4]] || null;
  }

  const PLANET_KINDS = {
    ember:   { base: [0.42, 0.2, 0.14], band: [0.66, 0.32, 0.16], cap: [0.2, 0.12, 0.1], atmo: [0.9, 0.45, 0.25] },
    rocky:   { base: [0.45, 0.38, 0.3], band: [0.58, 0.5, 0.4], cap: [0.7, 0.66, 0.6], atmo: [0.55, 0.5, 0.45] },
    desert:  { base: [0.72, 0.55, 0.33], band: [0.82, 0.66, 0.42], cap: [0.88, 0.78, 0.58], atmo: [0.9, 0.75, 0.5] },
    verdant: { base: [0.2, 0.42, 0.26], band: [0.32, 0.58, 0.34], cap: [0.85, 0.9, 0.88], atmo: [0.45, 0.75, 0.85] },
    ocean:   { base: [0.14, 0.34, 0.52], band: [0.22, 0.48, 0.62], cap: [0.9, 0.94, 0.96], atmo: [0.5, 0.8, 0.95] },
    frozen:  { base: [0.62, 0.72, 0.82], band: [0.78, 0.86, 0.92], cap: [0.96, 0.98, 1.0], atmo: [0.7, 0.85, 0.95] },
    giant:   { base: [0.76, 0.62, 0.44], band: [0.6, 0.44, 0.3], cap: [0.85, 0.76, 0.6], atmo: [0.9, 0.78, 0.55] },
  };

  // kind by where the planet sits relative to the star's warmth:
  // scorched inside, temperate in the middle, frozen and giants out.
  function planetKind(r, warmth, isGiant) {
    if (isGiant) return "giant";
    if (warmth > 2.6) return pick(r, ["ember", "ember", "rocky"]);
    if (warmth > 1.5) return pick(r, ["desert", "rocky", "ember"]);
    if (warmth > 0.55) return pick(r, ["verdant", "ocean", "verdant", "desert"]);
    if (warmth > 0.22) return pick(r, ["rocky", "frozen", "ocean"]);
    return pick(r, ["frozen", "frozen", "rocky"]);
  }

  function system(star) {
    const r = rng(GALAXY_SEED + ":system:" + star.id);
    const planets = [];
    let orbit = range(r, 320, 520);
    for (let i = 0; i < star.planetCount; i++) {
      orbit *= range(r, 1.45, 2.05);
      const warmth = star.luminosity * 90000 / (orbit * orbit) * 10;
      const isGiant = orbit > 2600 && r() < 0.42;
      const kind = planetKind(r, warmth, isGiant);
      const radius = isGiant ? range(r, 85, 150) : range(r, 16, 42);
      const id = star.id + ":p" + i;
      const moons = [];
      const moonCount = isGiant ? intRange(r, 1, 4)
        : (r() < 0.4 ? intRange(r, 1, 2) : 0);
      for (let j = 0; j < moonCount; j++) {
        moons.push({
          id: id + ":m" + j,
          code: star.code + "." + (i + 1) + String.fromCharCode(97 + j),
          orbitRadius: radius * range(r, 2.6, 5.2),
          radius: radius * range(r, 0.14, 0.3),
          phase: r() * Math.PI * 2,
          period: range(r, 40, 220),
          color: [range(r, 0.5, 0.75), range(r, 0.5, 0.72), range(r, 0.48, 0.7)],
        });
      }
      planets.push({
        id: id,
        code: star.code + "." + (i + 1),
        starId: star.id,
        index: i,
        kind: kind,
        palette: PLANET_KINDS[kind],
        orbitRadius: orbit,
        orbitPhase: r() * Math.PI * 2,
        orbitPeriod: 240 * Math.pow(orbit / 600, 1.5) * range(r, 0.85, 1.2),
        inclination: range(r, -0.06, 0.06),
        radius: radius,
        ring: (isGiant && r() < 0.55) || r() < 0.07,
        ringTilt: range(r, 0.25, 0.7),
        moons: moons,
        // internal traits, unexposed: later slices read these
        gravity: range(r, 0.35, isGiant ? 2.6 : 1.5),
        dayLength: range(r, 9, 60),
        atmosphere: isGiant ? 1 : range(r, 0, 1),
        bandSeed: r(),
        terrainSeed: hashSeed(GALAXY_SEED + ":terrain:" + id),
      });
    }
    return { star: star, planets: planets };
  }

  // planet position in system coordinates at time t (seconds).
  // system units are abstract: star radius ~60, orbits hundreds out.
  function planetPos(planet, t) {
    const a = planet.orbitPhase + (t / planet.orbitPeriod) * Math.PI * 2;
    return [
      Math.cos(a) * planet.orbitRadius,
      Math.sin(a) * planet.orbitRadius * planet.inclination,
      Math.sin(a) * planet.orbitRadius,
    ];
  }

  function moonPos(planet, moon, t) {
    const p = planetPos(planet, t);
    const a = moon.phase + (t / moon.period) * Math.PI * 2;
    return [
      p[0] + Math.cos(a) * moon.orbitRadius,
      p[1] + Math.sin(a) * moon.orbitRadius * 0.24,
      p[2] + Math.sin(a) * moon.orbitRadius,
    ];
  }

  return {
    GALAXY_SEED: GALAXY_SEED,
    SECTOR_LY: SECTOR_LY,
    START_SECTOR: START_SECTOR,
    sectorDensity: sectorDensity,
    sectorStars: sectorStars,
    starsNear: starsNear,
    starById: starById,
    startStar: startStar,
    system: system,
    planetPos: planetPos,
    moonPos: moonPos,
    PLANET_KINDS: PLANET_KINDS,
    rng: rng,
    hashSeed: hashSeed,
  };
});
