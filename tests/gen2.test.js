"use strict";
const assert = require("node:assert");
const gen = require("../public/v2/gen2.js");

// determinism: same sector, same stars, every call, every pilot
for (const [x, y, z] of [[12, 0, 0], [0, 0, 0], [-40, 3, 17], [200, -9, -130]]) {
  assert.deepStrictEqual(gen.sectorStars(x, y, z), gen.sectorStars(x, y, z),
    "sector deterministic " + [x, y, z]);
}

// identity stability: starById round-trips, ids unique across a region
const region = gen.starsNear(gen.startStar().pos, 60);
assert.ok(region.length >= 12, "start region has neighbours: " + region.length);
assert.strictEqual(new Set(region.map((s) => s.id)).size, region.length,
  "star ids unique in region");
for (const s of region) {
  const again = gen.starById(s.id);
  assert.ok(again, "starById finds " + s.id);
  assert.strictEqual(again.code, s.code, "code stable for " + s.id);
  assert.deepStrictEqual(again.pos, s.pos, "position stable for " + s.id);
}
assert.strictEqual(gen.starById("nonsense"), null);
assert.strictEqual(gen.starById("s:9999,9999,9999:0"), null);

// start star: shared front door, steady class, enough planets
const start = gen.startStar();
assert.strictEqual(start.cls, "g");
assert.ok(start.planetCount >= 4);
assert.deepStrictEqual(start, gen.startStar());
const nearStart = region.filter((s) => s.id !== start.id && s.distance < 30);
assert.ok(nearStart.length >= 3,
  "drive targets within 30 ly: " + nearStart.length);

// density sanity: core/plane dense, far/high sparse, most far sectors empty
function avgStars(cx, cy, cz, span) {
  let total = 0, sectors = 0, empty = 0;
  for (let x = cx - span; x <= cx + span; x++)
    for (let y = cy - span; y <= cy + span; y++)
      for (let z = cz - span; z <= cz + span; z++) {
        const n = gen.sectorStars(x, y, z).length;
        total += n; sectors++; if (n === 0) empty++;
      }
  return { avg: total / sectors, emptyFrac: empty / sectors };
}
const core = avgStars(0, 0, 0, 2);
const startArea = avgStars(12, 0, 0, 2);
const farOut = avgStars(60, 0, 0, 2);
const highUp = avgStars(12, 14, 0, 2);
assert.ok(core.avg > startArea.avg, "core denser than start area");
assert.ok(startArea.avg > farOut.avg * 3, "start area denser than far outskirts");
assert.ok(startArea.avg > highUp.avg * 5, "plane denser than high above it");
assert.ok(farOut.emptyFrac > 0.5, "most far sectors empty");
assert.ok(gen.sectorDensity(0, 0, 0) > gen.sectorDensity(12, 0, 0));
assert.ok(gen.sectorDensity(12, 0, 0) > gen.sectorDensity(12, 14, 0));

// systems: 1-9 planets, stable ids, kinds/palettes/rings/moons sane
const kinds = new Set(Object.keys(gen.PLANET_KINDS));
let sawRing = false, sawMoon = false, sawGiant = false, sawVerdant = false;
for (const star of region.slice(0, 30)) {
  const sys = gen.system(star);
  assert.deepStrictEqual(sys, gen.system(star), "system deterministic");
  assert.ok(sys.planets.length >= 1 && sys.planets.length <= 9,
    "planet count 1-9 for " + star.id);
  let lastOrbit = 0;
  for (const p of sys.planets) {
    assert.ok(p.id.startsWith(star.id + ":p"), "planet id keys on star");
    assert.ok(kinds.has(p.kind), "known kind " + p.kind);
    assert.ok(p.palette && p.palette.base.length === 3, "palette present");
    assert.ok(p.orbitRadius > lastOrbit, "orbits ordered outward");
    lastOrbit = p.orbitRadius;
    assert.ok(p.radius > 0 && p.gravity > 0 && p.dayLength > 0);
    assert.strictEqual(typeof p.ring, "boolean");
    if (p.ring) sawRing = true;
    if (p.kind === "giant") sawGiant = true;
    if (p.kind === "verdant" || p.kind === "ocean") sawVerdant = true;
    for (const m of p.moons) {
      sawMoon = true;
      assert.ok(m.id.startsWith(p.id + ":m"), "moon id keys on planet");
      assert.ok(m.radius < p.radius, "moon smaller than planet");
    }
    // positions deterministic and on-orbit
    const pos = gen.planetPos(p, 12345);
    assert.deepStrictEqual(pos, gen.planetPos(p, 12345));
    const r = Math.hypot(pos[0], pos[2]);
    assert.ok(Math.abs(r - p.orbitRadius) < 0.01, "planet on its orbit");
  }
}
assert.ok(sawRing && sawMoon && sawGiant, "rings, moons, giants all occur");
assert.ok(sawVerdant, "temperate worlds occur near start");

// start system specifically: somewhere kind to wake up near
const startSys = gen.system(start);
assert.ok(startSys.planets.some((p) => p.kind === "verdant" || p.kind === "ocean"),
  "start system has a temperate world");

console.log("gen2.test.js ok (" + region.length + " stars within 60 ly of start, " +
  nearStart.length + " within 30 ly)");
