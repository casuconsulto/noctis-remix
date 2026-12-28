"use strict";
const assert = require("node:assert");
const gen = require("../public/gen.js");

// deterministic galaxy: same universe every load, for every pilot
const g1 = gen.galaxy();
const g2 = gen.galaxy();
assert.deepStrictEqual(g1, g2);
assert.ok(g1.length >= 200, "galaxy has stars");
assert.strictEqual(new Set(g1.map((s) => s.id)).size, g1.length, "star ids unique");

// systems and planets deterministic, ids stable
const sys = gen.system(g1[3]);
assert.deepStrictEqual(sys, gen.system(g1[3]));
assert.ok(sys.planets.length >= 1);
sys.planets.forEach((p) => assert.ok(p.id.startsWith(g1[3].id)));

// trait soup: species exist, traits drive observation cues,
// cues never leak trait field names
for (const planet of sys.planets) {
  const surf = gen.surface(planet);
  assert.ok(surf.species.length >= 2, "species on " + planet.id);
  assert.ok(surf.critters.length >= surf.species.length, "critters populate");
  assert.deepStrictEqual(surf, gen.surface(planet), "surface deterministic");
  for (const sp of surf.species) {
    const cues = gen.observeSpecies(sp);
    assert.ok(cues.length >= 5, "observable cues");
    const text = cues.join(" ");
    for (const leak of ["body:", "legs:", "covering", "gait", "diet", "temper", "trait"]) {
      assert.ok(!text.includes(leak), "cue leaks trait name: " + leak);
    }
  }
  for (const fl of surf.flora) assert.ok(gen.observeFlora(fl).length >= 3);
  assert.ok(typeof gen.weather(planet, 123456) === "string");
}

console.log("gen.test.js ok");
