// deterministic procedural generation for the noctis remix galaxy.
// same seed, same universe, for every pilot. traits are internal:
// they drive what things look like and how they behave, and the
// observation layer turns them into describable cues. the trait
// names themselves are never shown to the player.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.NoctisGen = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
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

  const GALAXY_SEED = "noctis-remix-v1";
  const STAR_COUNT = 260;

  function galaxy() {
    const r = rng(GALAXY_SEED + ":galaxy");
    const stars = [];
    for (let i = 0; i < STAR_COUNT; i++) {
      // spiral-ish disc, denser toward the middle
      const arm = Math.floor(r() * 3);
      const t = Math.pow(r(), 0.72);
      const angle = arm * ((Math.PI * 2) / 3) + t * 2.6 + range(r, -0.34, 0.34);
      const radius = 40 + t * 460;
      stars.push({
        id: "s" + i,
        code: "s-" + String(i).padStart(3, "0"),
        x: Math.cos(angle) * radius + range(r, -14, 14),
        y: Math.sin(angle) * radius * 0.62 + range(r, -10, 10),
        hue: pick(r, [38, 48, 205, 190, 16, 280]),
        size: range(r, 0.8, 2.6),
        planets: intRange(r, 1, 6),
      });
    }
    return stars;
  }

  const PLANET_KINDS = [
    { kind: "dust", sky: ["#1a140f", "#3a2a1a"], ground: "#6b4e2e", accent: "#c99a5b" },
    { kind: "mire", sky: ["#0c1712", "#1d3325"], ground: "#2e4a33", accent: "#7fb069" },
    { kind: "frost", sky: ["#0d1420", "#24344d"], ground: "#5d7186", accent: "#cfe3f5" },
    { kind: "ember", sky: ["#1c0f0c", "#40201a"], ground: "#59302a", accent: "#e07a4a" },
    { kind: "shallow", sky: ["#0a1a22", "#173d4d"], ground: "#2a5a66", accent: "#8fd0d8" },
    { kind: "violet", sky: ["#150f24", "#2c1e4d"], ground: "#3d2d5e", accent: "#b49ae0" },
    { kind: "pale", sky: ["#191917", "#3d3d38"], ground: "#6e6e63", accent: "#d8d8c8" },
    { kind: "verdant", sky: ["#0e1c14", "#274d33"], ground: "#3a6b45", accent: "#a8d88a" },
  ];

  function system(star) {
    const r = rng(GALAXY_SEED + ":system:" + star.id);
    const planets = [];
    for (let i = 0; i < star.planets; i++) {
      const kind = pick(r, PLANET_KINDS);
      planets.push({
        id: star.id + "p" + i,
        code: star.code + "." + (i + 1),
        starId: star.id,
        orbit: 0.16 + (i / Math.max(1, star.planets)) * 0.78 + range(r, -0.03, 0.03),
        angle: range(r, 0, Math.PI * 2),
        size: range(r, 7, 17),
        kind: kind.kind,
        sky: kind.sky, ground: kind.ground, accent: kind.accent,
        gravity: range(r, 0.4, 1.6),
        dayLength: intRange(r, 180, 900), // seconds
        weatherSeed: Math.floor(r() * 1e9),
      });
    }
    return { star, planets };
  }

  // ---- trait soup -------------------------------------------------
  // each species is a bundle of traits. visuals and behavior are
  // derived; observation cues describe what a watcher can actually
  // see, in plain words, without naming the underlying trait.
  const BODY_PLANS = ["long", "round", "tall", "low", "segmented"];
  const COVERINGS = ["striped", "spotted", "banded", "plain", "crested", "fringed"];
  const GAITS = ["amble", "hop", "skitter", "glide", "lumber"];
  const DIETS = ["grazer", "browser", "sifter", "hunter", "drinker"];
  const VOICES = ["silent", "clicking", "humming", "chirping", "booming"];
  const TEMPERS = ["shy", "placid", "curious", "wary"];

  function speciesFor(planet) {
    const r = rng(GALAXY_SEED + ":species:" + planet.id);
    const count = intRange(r, 2, 5);
    const out = [];
    for (let i = 0; i < count; i++) {
      const traits = {
        body: pick(r, BODY_PLANS),
        legs: pick(r, [0, 2, 4, 4, 6, 8]),
        covering: pick(r, COVERINGS),
        gait: pick(r, GAITS),
        diet: pick(r, DIETS),
        voice: pick(r, VOICES),
        temper: pick(r, TEMPERS),
        antennae: r() < 0.45,
        tail: pick(r, ["none", "short", "long", "fan"]),
        hue: Math.floor(range(r, 0, 360)),
        scale: range(r, 0.6, 1.7),
      };
      out.push({ id: planet.id + "sp" + i, planetId: planet.id, traits });
    }
    return out;
  }

  function floraFor(planet) {
    const r = rng(GALAXY_SEED + ":flora:" + planet.id);
    const count = intRange(r, 2, 4);
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push({
        id: planet.id + "fl" + i,
        planetId: planet.id,
        traits: {
          form: pick(r, ["spike", "fan", "bulb", "creeper", "umbrella", "tower"]),
          covering: pick(r, COVERINGS),
          hue: Math.floor(range(r, 0, 360)),
          scale: range(r, 0.5, 1.9),
          glow: r() < 0.3,
          sway: range(r, 0.2, 1.4),
        },
      });
    }
    return out;
  }

  // surface population: individual critters and plants at fixed
  // home positions (deterministic), wandering around them live.
  function surface(planet) {
    const r = rng(GALAXY_SEED + ":surface:" + planet.id);
    const species = speciesFor(planet);
    const flora = floraFor(planet);
    const critters = [];
    species.forEach((sp) => {
      const n = intRange(r, 3, 7);
      for (let i = 0; i < n; i++) {
        critters.push({
          id: sp.id + "c" + i,
          speciesId: sp.id,
          planetId: planet.id,
          homeX: range(r, 0.04, 0.96),
          homeY: range(r, 0.52, 0.94),
          phase: range(r, 0, Math.PI * 2),
        });
      }
    });
    const plants = [];
    flora.forEach((fl) => {
      const n = intRange(r, 5, 12);
      for (let i = 0; i < n; i++) {
        plants.push({
          id: fl.id + "c" + i,
          floraId: fl.id,
          planetId: planet.id,
          x: range(r, 0.02, 0.98),
          y: range(r, 0.5, 0.96),
          phase: range(r, 0, Math.PI * 2),
        });
      }
    });
    const rocks = [];
    for (let i = 0; i < intRange(r, 4, 10); i++) {
      rocks.push({
        id: planet.id + "rk" + i,
        planetId: planet.id,
        x: range(r, 0.02, 0.98),
        y: range(r, 0.52, 0.96),
        size: range(r, 0.5, 1.6),
        facets: intRange(r, 3, 7),
      });
    }
    return { species, flora, critters, plants, rocks };
  }

  // observable cues: what a patient watcher can write down.
  function observeSpecies(sp) {
    const t = sp.traits;
    const cues = [];
    cues.push({ long: "a long low body", round: "a round body", tall: "a tall narrow body", low: "a body held close to the ground", segmented: "a body in visible segments" }[t.body]);
    cues.push(t.legs === 0 ? "no legs; it moves on its belly" : t.legs + " legs");
    cues.push({ striped: "stripes along the flank", spotted: "spots across the back", banded: "bands around the body", plain: "an unmarked coat", crested: "a crest along the spine", fringed: "a fringe that moves as it walks" }[t.covering]);
    cues.push({ amble: "ambles, unhurried", hop: "moves in short hops", skitter: "skitters, stops, skitters", glide: "glides more than it steps", lumber: "lumbers, weight shifting side to side" }[t.gait]);
    cues.push({ grazer: "feeds head-down on ground growth", browser: "stretches up to feed on tall growth", sifter: "sifts the soil with its mouthparts", hunter: "stalks smaller things", drinker: "drinks from standing water, often" }[t.diet]);
    if (t.voice !== "silent") cues.push({ clicking: "clicks, in bursts", humming: "a low hum when feeding", chirping: "chirps at intervals", booming: "an occasional deep boom" }[t.voice]);
    if (t.antennae) cues.push("two antennae, constantly testing the air");
    if (t.tail !== "none") cues.push({ short: "a short tail", long: "a long tail, carried high", fan: "a tail that opens like a fan" }[t.tail]);
    cues.push({ shy: "flees early, from far off", placid: "barely reacts to approach", curious: "comes closer to look", wary: "watches you while it feeds" }[t.temper]);
    return cues;
  }

  function observeFlora(fl) {
    const t = fl.traits;
    const cues = [];
    cues.push({ spike: "grows in stiff spikes", fan: "opens in flat fans", bulb: "a swollen bulb at the base", creeper: "creeps along the ground", umbrella: "a cap on a thin stalk", tower: "stacked segments, taller than you" }[t.form]);
    cues.push({ striped: "striped surfaces", spotted: "spotted surfaces", banded: "banded surfaces", plain: "plain surfaces", crested: "crested edges", fringed: "fringed edges" }[t.covering]);
    if (t.glow) cues.push("faintly luminous at dusk");
    cues.push(t.sway > 0.9 ? "sways even in still air" : "barely moves in wind");
    return cues;
  }

  function weather(planet, nowSeconds) {
    const r = rng(GALAXY_SEED + ":weather:" + planet.id + ":" + Math.floor(nowSeconds / 600));
    const roll = r();
    if (roll < 0.55) return "clear";
    if (roll < 0.75) return "wind";
    if (roll < 0.9) return planet.kind === "frost" ? "snow" : "rain";
    return "dust haze";
  }

  return { hashSeed, rng, galaxy, system, speciesFor, floraFor, surface, observeSpecies, observeFlora, weather, GALAXY_SEED };
});
