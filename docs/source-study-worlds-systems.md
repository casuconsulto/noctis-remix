# source study, lane 2: worlds and systems

reference read: `reference/noctis-iv-lr` (`src/noctis.cpp`, `src/noctis-0.cpp`,
`src/noctis-1.cpp`, `src/noctis-0.h`, `src/noctis-d.h`, `src/goesnet/*.cpp`).
findings in my own words, file/function pointers only, no code copied.
this is a modernized port of the original, so some input handling is
port-era (wasd surface movement especially); generation and systems
logic reads as original-derived. uncertain readings marked *inference*.

standing rule applied throughout: source is the baseline; deviations
deliberate and named.

## 1. galaxy generation (feltyrion)

### what it does

- space is a cubic sector grid, sector edge 100,000 parsis units.
  exactly one candidate star per sector: its position inside the sector
  is a deterministic integer hash of the sector coordinates
  (`sky()` and `isthere()` in noctis-0.cpp, same hash both places, so
  the star you see is the star you can target and the star a saved
  label resolves to). no star table exists; the galaxy is a function.
- visible cube: 9×9×9 = 729 sectors normally, 14×14×14 = 2,744 with
  the starfield amplificator device on. only stars in that cube are
  drawn/targetable.
- hud distance conversion: parsis × 5e-5 = light-years
  (noctis.cpp main loop, remote target readout). so one sector =
  5 ly, normal sensor cube = 45 ly across, amplified = 70 ly.
- galaxy shape: rarity thinning by distance from origin, with the
  vertical axis weighted ×30 — a crushed disc. inside ~400M units
  (20,000 ly) no thinning; then 50%, 75%, 87.5% of sector stars
  eliminated in successive shells; past the 2-billion-unit metric
  (100,000 ly, vertical counted ×30) targets are out of range
  entirely (`fix_remote_target()` in noctis.cpp, `sky()` comment
  table). thinning is a bitmask test on the star's coordinates, so
  which stars survive is deterministic too.
- star identity: a single double, product of the three coordinates
  each scaled by 1e-5 (`nearstar_identity`, `isthere()`). identity is
  derived from position, never assigned. *inference:* the product form
  means distinct coordinate triples can collide to the same id; the
  game tolerates this rather than preventing it.
- star class: seeded from the coordinates, uniform draw over 12
  classes (`extract_ap_target_infos()`), each class with fixed color,
  base radius + variance, max planet count, and a one-line description
  (`star_description`, `class_ray`, `class_rayvar`, `class_planets`
  tables in noctis-0.cpp). classes: 0 medium yellow (life-suitable),
  1 blue giant, 2 white dwarf, 3 red giant, 4 orange giant,
  5 brown dwarf, 6 dead gray giant, 7 blue dwarf, 8 multiple system,
  9 young/cloudy, 10 runaway, 11 pulsar. radii in internal units run
  250 (pulsar) to 30,000 (runaway), yellow star 5,000±2,000.
  planet-count ceilings by class: yellow 12, blue giant 18,
  white dwarf 8, red giant 15, orange giant 20, brown dwarf 3,
  dead giant 0, blue dwarf 1, multiple 7, young 20, runaway 2,
  pulsar 5. actual count is a uniform draw 0..ceiling, so empty
  systems are common and normal.
- time: real wall-clock seconds since 1984-01-01 drive everything
  (`getsecs()`); epoc = 6011 + secs/1e9. the galaxy has a clock that
  is the player's clock.

### what it feels like and why

the galaxy is not big because it contains many authored things; it is
big because any direction you point contains more generated stars
than you can visit, and the disc thinning means leaving the plane or
heading rimward visibly empties the sky. sensor range being a small
cube (45 ly) inside a 100,000 ly disc is the vastness mechanism:
you are always looking at a keyhole.

### implications

- baseline: sector hash, one star per sector, disc thinning with
  strong vertical squash, small sensor cube, position-derived
  identity, class table with ceilings and empty systems allowed.
  our 2a sector galaxy already matches this shape; check density
  against it: original is 1 star / 125 ly³ before thinning, i.e.
  ~37 stars within 30 ly is roughly original density. good.
- deviation candidate: our named star codes (kean-355 style) have no
  original counterpart — original stars are UNKNOWN until a player
  labels them (section 6). procedural codes make navigation easier
  and naming less necessary; that is a real design fork, oz's call.
- baseline: keep the real-time clock. rotation, weather drift, and
  guide timestamps all hang off it in the original.

## 2. system and planet generation

### what it does

`prepare_nearstar()` (noctis-0.cpp) builds the whole system from a
seed made of the star coordinates:

- each planet: orbit orientation, axial tilt, orbit tilt,
  eccentricity near 1 (nearly circular, small variation), ring
  presence, type drawn uniform over 10 types (11th value = companion
  star, only in multiple systems).
- planet types (`planet_description`): 0 internally hot/unstable,
  1 small dusty craterized (moon-like), 2 thick atmosphere/clouds
  (venusian), 3 felisian breathable life-suitable, 4 rocky creased,
  5 thin atmosphere (mars-like), 6 gas giant, 7 icy, 8 quartz/oxygen,
  9 substellar, 10 companion star.
- type plausibility passes, in order: class-0 stars get bonus chances
  (1-in-4 each) for planets 3, 4, 5 (index 2,3,4) to be felisian;
  impossible types per star class are rerolled (white dwarf: no
  felisian; brown dwarf: no giants/substellar; blue dwarf: only
  substellar; young: only hot/giant/substellar; pulsar: only
  moon-like/icy); then distance-based edits (felisian only in orbits
  3–7ish, icy only from orbit 8 out, hot worlds usually become
  moon-like). the result: life is concentrated, not sprinkled.
- moons: per-planet ceiling by type (`planet_possiblemoons`): most
  types 1–3, gas giant 18, substellar/companion 20. inner two planets
  get none (except companion). moon types get their own plausibility
  cascade: outer moons freeze, big moons only around giants,
  habitable moons possible around giants/substellars (warmed by the
  failed star), icy moons banned inside orbit 6. total bodies capped
  at 80 (`maxbodies`).
- orbit radii: kepler-ish doubling sequence, deliberately damped
  after the 8th orbit (+22% instead of doubling; moons damped after
  3rd/8th). first orbit radius = 5× star radius, ×2 for multiple
  systems, ×16/×18/×20 for white/blue dwarf and pulsar (tiny star,
  planets not correspondingly close). planet radius = type average
  (0.003–0.125 of star-radius units, companion 5.0) ±25%, scaled
  ×2.4 planets / ×1.8 moons.
- rings: radius 1.5–3× planet radius; small planets keep a ring only
  1 time in 5, giants/substellar 1 in 2.
- rotation: period per planet drawn in `surface()`:
  51–1030 seconds per degree, i.e. full day ≈ 5.1 to 103 hours,
  current rotation phase from wall-clock. terminator is asymmetric:
  night arc 130°, day arc 230° — a rendering cheat the comments admit
  to, effect is days feel longer than nights.

### feel

systems are mostly uninhabitable rock and giants; a felisian world
is an event. moons of giants being sometimes habitable makes giants
worth approaching. nothing is balanced toward the player.

### implications

- baseline for 2b/2c: type table with plausibility cascades, not
  uniform kinds; felisian rarity; habitable moons; damped orbit
  spacing; day length hours-to-days from one seed draw; longer day
  than night.
- our current kinds (rocky/verdant/ocean/desert/frozen/giant) are a
  coarser cut. ocean/desert are surface scenarios of one felisian
  type in the original (section 3), not planet kinds. aligning to
  the 10-type table is the baseline move; keeping our kinds is a
  named deviation.
- companion stars as type-10 bodies with their own planets and a
  second sun in the surface sky (`planetary_main()` secondary sun)
  is original behavior worth keeping in scope for multiple systems.

## 3. surface generation

### what it does

two layers: orbital texture (`surface()` in noctis-0.cpp) and the
walkable landing area (`build_surface()` in noctis-1.cpp).

orbital texture: 360×180 byte map (one byte per degree), seeded per
planet. starts as smoothed noise, then type-specific passes: volcano
cones + fractures (hot), craters (moon-like), moving storm spots and
bands whose longitude advances with wall-clock (venusian, giant,
thin-atmosphere), cyclones (felisian), quartz sparkle points, ice
fractures. felisian map gets an albedo threshold: below it ocean
(constant value), above it re-noised land — continents from one
threshold. palette: 64-step gradient from type base color averaged
with star color, ± seeded variation, dimmed for outer planets.
night side darkened by the 130° terminator.

landing area: the planet surface is conceptually 360×120 areas
(longitude × latitude bands), each area 200×200 quadrants, quadrant
side 16,384 units ≈ 32.8 m, area ≈ 6.55 km across, total explorable
≈ 1.86M km² (comment in noctis-1.cpp). you land in one area; the
heightmap is 200×200 bytes, heights byte×2048 units, bilinear
interpolation inside quadrants (`hpoint()`). movement is clamped to
a disc of radius ~1.5M units (≈3 km) around area center once landed.

seeding is two-level and important:
- global surface seed from planet radius+orbit+orientation: decides
  planet-wide character (tree shape parameters, animal form/scale,
  sky colors). same planet, same flora body-plan everywhere.
- landing lat×lon seed: decides local terrain. same area, same
  terrain, every visit, every player. latitude also flips the global
  seed by 1 past a threshold, so polar flora differs from equatorial.

felisian areas get a scenario: ocean / plains / desert / icy, mostly
derived from orbital-map albedo at the landing point (dark = ocean,
bright = ice), forced icy above latitude 75, mostly icy above 60.
scenario drives terrain recipe (round hills 5–55 of them for
plains/mountains, dunes for desert, four ice orographies, open sea
with rare island), object classes per quadrant (rocks / vegetation /
trees, denser on flat ground, none floating on water), ground
texture grain, rock size/density.

non-felisian landable types each have a recipe: crater fields
(moon-like, mars-like), house-sized boulders (rocky), crevasses
(icy), quartz domes, venusian hills under permanent overcast.
types 0 (hot), 6 (giant), 9 (substellar), 10 (companion) have no
surface recipe — *inference:* not landable.

ruins: only on three hardcoded historic systems (felysia around
balastrackonastreya, fenia's peach/pleasance/wetwick, suricrasia),
six architectural styles (skyscrapers, roofless walls, colonnaded
piazzas, palazzi, x-shaped colonial, domed colonial), written
directly into the heightmap with a ruins texture chart. one specific
landing coordinate restores a known landmark cube. ruins are
authored history, not procedural scatter.

flora: fractal trees (recursive branches, seeded scale/spread/peak/
branch width/trunk height; latitude changes treepeaking — broadleaf
vs conifer read), bushes, grass tufts, plus rare variants: transparent
trees (3-in-30), transparent leaves (3-in-15), fibrous trunks,
grass-bump ground shading on felisian non-desert/ice (3-in-4),
transparent quartz rocks sometimes. flora parameters are per-planet,
so a planet has a consistent botany.

### feel

landing somewhere is landing in a place with a consistent character
that was decided by the planet, not the landing. the area is big
enough to get lost in (6.5 km, walk radius 3 km from capsule) and
small enough that the capsule beam matters. most of the planet is
never seen; the orbital map promises more than any landing delivers.

### implications for 2b

- baseline: two-level seeding (planet character vs local terrain),
  albedo-derived scenario, latitude effects, heightmap area with
  quadrant objects, object density by slope, capsule as landmark.
- baseline: landable set excludes hot/giant/substellar/companion.
  landing on a giant should refuse, in fiction.
- deviation candidate: our spec says landing anywhere, terrain the
  only gate. original gates by type and by chosen lat/lon area.
  keep anywhere-landing as named deviation if oz wants it, but the
  area/scenario structure is worth adopting either way.
- ruins: authored, three systems, six styles. our memorials/shrines
  are the player-made analogue; procedural ruins everywhere would be
  a deviation. a small number of authored historic sites is baseline.

## 4. sky, weather, day cycle

- `create_sky()` builds palette + sky texture per landing: cloudy sky
  (felisian, density by scenario: ocean 50, plains 33, desert 10,
  icy 15), nebular sky (venusian), black starry sky (no atmosphere;
  stars visible in daytime). sky brightness by type; thin-atmosphere
  sky lets stars show most of the day.
- sun disc + lens flare, second sun in multiple systems. sun position
  from latitude + exposure (position within day arc); it does not
  move during a surface session — day cycle is between visits, not
  within one. *inference from code:* exposure computed once at entry.
- weather: raininess 0–5 derived from cloud albedo at landing point,
  reduced in desert/ice. rain streaks + lightning flashes (sky
  inversion + ground illumination) when rainy ≥2–3 on felisian.
  wind: direction + power random-walking, pushes capsule during
  descent, tilts rain, drives waves. venusian surface gets a
  permanent grey blur pass (dense atmosphere fog).
- ocean: incoming wave rings, outgoing ripples from swimming,
  wave-face blur when a wave hits you, mirror reflection pass,
  sun glitter. swimming is bobbing at surface level, not diving.
- temperature/pressure computed per landing (section 7), rain
  desaturates palette (`saturation = 1 - 0.15×rainy`).

implications: baseline weather is albedo-driven and scenario-gated,
not a global weather sim; static sun per session is acceptable
baseline and much simpler; day/night is a property of where/when you
land. deviation: live sun movement during a session.

## 5. surface movement and creature interaction

### movement

- capsule descent is physical: spawn 320,000 units above ground,
  gravity accumulates at 0.16× planet gravity, wind drift, bounce on
  touchdown (velocity × −0.32), settle when slow and slope mild or
  after >10 bounces; capsule snaps to quadrant center. opening the
  capsule takes ~32 frames; closing and ascent ~250 frames of rising
  before return to ship. return is by walking back within 1,600
  units of the capsule — proximity triggers recovery, no button.
- gravity: planet_grav = planet radius × 2000 (internal), displayed
  gravity = radius × 38.26 felisian-g. falling, slope resistance
  (uphill slows/stops by gravity×slope), sliding on steep descents,
  look pitch gently follows terrain. low-gravity planets give long
  airborne arcs; there is no jetpack in this source — verticality is
  gravity and terrain only. (scope asked; answer: absent.)
- walk speed depends on scenario: icy fastest (sliding), plains
  medium, other felisian slowest; fixed-step cruise keys 1–9 set a
  constant forward speed (10–90) so long walks are hands-off.
  tiredness accumulates with movement, decays at rest, shows only as
  pulse rate. no stamina gate.
- visor/hud (`surrounding()`): frame whose brightness is the
  "torch" — +/- keys adjust surlight 10–63, lighting the frame
  corners; it is not a spotlight into the world. hud shows epoc
  clock, sub-quadrant coordinates (landing lon/lat + quadrant offset),
  compass strip, and gravity/temperature/pressure/pulse readouts
  that ease toward true values. page up/down opens/closes the visor
  overlay. snapshot key saves a bmp with location/labels burned in;
  wide snapshot stitches three frames.
- eva: `ontheroof` state — pilot outside on the ship roof, menus and
  reflexes skipped, vehicle drawn around you. *inference:* roof
  access is a vantage point, not free-space eva; no tether/oxygen
  mechanics in the code read.

### creatures

- animals exist only on felisian planets (`setup_animals()` returns
  0 otherwise). count by scenario: plains 50–100, ocean 20–100
  (birds only), icy 10–60, desert 10–30, cap 100.
- kinds: bird, mammal, reptile by scenario-weighted probability.
  mammal movement types: feline-like, rabbit-like, kangaroo-like —
  same base model, reshaped (rear body scaled, tail bent, hop
  animation differs). bird/mammal base models are fixed polygon
  files, per-planet scaled/reshaped/ear-modified by seed, per-animal
  scale 5–15. skin texture is the planet surface texture. *inference:*
  reptile type is assigned but has no draw/behavior branch in
  `live_animal()` — reptiles are invisible in this build, likely an
  unfinished original feature.
- behavior is target-seeking noise: each animal has target speed/
  heading/altitude, re-rolled on seeded timers; mammals stop often
  (tendence_to_stop up to 0.8), tail wags when idle; birds cycle
  ground/flight altitudes. animals farther than 250,000 units
  teleport to near the player; drawn within 150,000, depth-sorted
  within 75,000, textured within 12,500. the population is a stage
  set that follows you, not a simulated ecosystem.
- interaction: birds flee if you approach fast (step speed thresholds
  at 5,000/3,000 units), but a slow close approach under 500 units
  captures the bird: it is tied with cords and dragged behind you,
  step penalty applied. mammals do not react to the player at all in
  the code read. no combat, no feeding, no naming of creatures.

### implications for 2b

- baseline: physical capsule descent with bounce/settle, walk-back-
  to-capsule return, gravity from planet radius, scenario walk
  speeds, fixed-step cruise, animals felisian-only with
  scenario counts, bird flee/capture-by-stealth, mammals indifferent.
- deviation candidates (ours, deliberate): jetpack (absent in
  original), torch as real light, creature naming/taxonomy (oz
  design, no original counterpart), critters on non-felisian worlds,
  ecosystem simulation. capture-and-drag a bird sits oddly with
  "no death for dinner" — it is non-lethal but it is capture;
  oz's call whether it survives into the remix.
- reptile invisibility is a bug-shaped gap; implementing visible
  reptiles is completing, not deviating, *inference*.

## 6. naming, guide, goesnet

### naming

- only stars and planets/moons can be labeled. label is 20 visible
  chars + type marker (S/P) + index digits, stored in
  `data/STARMAP.BIN` as 32-byte records: 8-byte id double + 24-byte
  label. unlabeled bodies display UNKNOWN STAR / NAMELESS PLANET
  with class/index.
- labels are globally unique: assigning an existing name (case-
  insensitive) is refused with EXTANT. first-come owns the name.
- records before the consolidated offset (the shipped/community
  starmap) cannot be removed — DENIED. your own later labels can be
  removed. this is the entire anti-vandalism system: consolidation
  freezes history.
- planet finder reports "N labeled out of M" per system; labeled
  stars in sensor range can be listed as targets (max 50) and
  targeted. naming is cartography: a label makes a star findable.

### guide / goesnet

three external modules run from the onboard console, output rendered
on the diegetic screen, 21-char lines:

- CAST name:notes — appends a guide record keyed to a labeled star
  or planet. record = 8-byte subject id + text, padded to 84 bytes,
  so notes cap at 76 chars. no author, no date, no title in the
  record. subject must already be labeled; ambiguous name prefix
  lists candidates and refuses.
- CAT name[:start..end] — reads guide records for a subject,
  numbered, word-wrapped to the screen. prefix search works.
- WHERE planetname — reports parent star if catalogued.
- transmission is file append: instant, local, no delay, no
  propagation, no receipt beyond ACCEPTED. sharing happens by
  exchanging STARMAP.BIN/GUIDE.BIN files outside the game
  (community consolidation), not by network.

### feel

naming is claiming; the guide is a guestbook bolted to names.
knowledge accumulates in files you carry. the 76-char cap and
21-char screen make entries terse field notes, not essays.

### implications for 2c

- baseline: label-only naming for stars/planets, global uniqueness,
  consolidated records immutable, guide entries keyed to labeled
  subjects, short entries, prefix search with ambiguity refusal,
  diegetic terminal presentation.
- oz's design deliberately departs here, already decided: no name
  registry, names never auto-resolve, naming any entity, taxonomy by
  hand, sub-etha delay. those are named deviations from this
  baseline, not accidents — keep them, but know exactly what they
  replace: original naming is a land-claim registry with a guestbook;
  oz's is a personal layer with a slow broadcast. the one original
  mechanic worth stealing back is consolidation-freezes-history:
  published guide entries becoming immutable after some point fits
  shrine permanence.
- 76-char guide cap vs oz's freeform entries: deviation already
  chosen; the microsocial board (≤250 chars) is closer to original
  spirit than the notebook is.

## 7. survival-adjacent systems

there is no hunger, oxygen, health, or death in the code read.
what exists:

- lithium/power: ship power drains by device use (additional_consumes
  table: vimana orbit 1 charge-unit/7s down to planet finder /155s,
  internal light /84s, field amplificator /41s). at floor power,
  consumes a charge cell or systems drop (POWER LOSS, target lost).
  lithium scoped from brown dwarfs / large dead giants; help request
  (only when powerless) brings another vehicle after a delay scaled
  by distance from origin, restoring charges. stranding is a wait,
  not a death.
- radiation: displayed value by star class/distance/eclipse;
  anti-radiation device forces parking farther from the star
  (44× radius vs 1.5×). no damage model found.
- environment readouts: temperature from distance-to-star, atmosphere,
  latitude, scenario clamps (ocean 10–60°C, plains −10–45, desert
  20–80, icy −120–4); pressure by type (felisian 0.6–1.4 atm,
  venusian up to ~20+albedo, thin 0.01–0.06, airless 0). displayed,
  eased, never enforced. pulse = 118×(1+tiredness) ± noise.
- gravity is the only environmental number with mechanical teeth
  (movement, capsule bounce, slope).

implications: cosmonaut mode is oz's addition with no original
counterpart except lithium scarcity and the help-request wait.
baseline free mode should keep environment as readout, not threat.
temperature/pressure/gravity formulas above are a ready-made
baseline for the cosmonaut seams (edibility, exposure) when built.

## 8. surface rendering

- 320×200 indexed palette, four 64-color ramps (ground, sky, horizon,
  vegetation), each ramp gradient-built per planet in `create_sky()`.
  terrain is two triangles per quadrant, textured from the orbital
  map, shaded by height-difference toward the sun plus distance fog
  (depth/2, capped), visibility radius 64 quadrants with circular
  cutoff faking horizon curvature. objects/animals drawn to depth 40
  quadrants, halved beyond 16. painter's order by scan direction,
  no z-buffer. whole-frame smoothing/dither passes every frame
  (psmooth) — the soft, smeared look is a postprocess, not texture
  resolution.
- horizon is a textured quad ring (sea/plains/desert/ice variants),
  reflection pass for water, capsule light beam (brighter at night)
  as the way home.

implications: our 270p nearest-neighbor upscale is in the right
family; the original softness is dither+smooth, so a slight blur/
dither postprocess is more faithful than crisp pixels. palette ramps
per planet (ground/sky/horizon/vegetation from star+type) is the
baseline color system and maps cleanly onto our theme tints.
fog-to-horizon-color and circular visibility cutoff are cheap and
load-bearing for the feel.

## 9. baseline vs deviation summary for 2b/2c

baseline (adopt unless oz rules otherwise):
sector-hash galaxy, disc thinning, sensor keyhole; 12 star classes,
10 planet types with plausibility cascades, felisian rarity,
habitable moons, damped orbits, 5–103h days, longer day than night;
two-level surface seeding, albedo scenario, latitude effects,
200×200 quadrant area, slope-based object density, authored ruins
only; albedo weather, static sun per session, second sun;
physical capsule descent/bounce, walk-back return, radius gravity,
scenario walk speeds, cruise keys; felisian-only animals, bird
stealth-capture, indifferent mammals; label registry with
consolidation freeze (as the thing oz's naming replaces); short
guide entries keyed to subjects; lithium drain + help wait;
environment as readout; per-planet palette ramps, fog, dither softness.

deliberate deviations already chosen by oz (keep, named):
direct ship control; no name registry / names never auto-resolve /
name anything / hand taxonomy; sub-etha delay and graph; notebook +
board; memorials/shrines/repeaters; cosmonaut survival + no death
for dinner; cabin styles/themes; landing anywhere (if kept).

deviation candidates needing oz's call:
procedural star codes vs UNKNOWN-until-labeled; jetpack; real torch
light; bird capture vs no-death-for-dinner spirit; critters beyond
felisian; live sun movement; visible reptiles (completion, likely
free); guide entry length cap; consolidation-freeze for published
entries.
