# source study: ship and travel

lane 1 of 2, 2026-12-28. read from the original-derived reference
clone (`reference/noctis-iv-lr/src/`: noctis.cpp, noctis-0.cpp,
noctis-1.cpp, headers). findings in own words, pointers to
file/function. no code copied. this is the LR port: input layer
(wasd/mouse) is port-era; cabin logic, geometry, menus, drive math
are original-derived. hull mesh is an external binary model, so hull
shape is reconstructed from bounds/station coordinates — marked
inference where so.

standing rule (oz, 2026-12-28): source is the baseline, deviations
deliberate and named. each section ends with what that means for us.

## 1. the cabin is a room with stations, not a cockpit

### layout

- one open cabin, walkable box hard-clamped: 6200 wide × 5500 long
  units, no other collision, no station blocking (loop clamp,
  noctis.cpp ~3111). hull inferred ~6450 × 6150 from corner marker
  lights (other_vehicle_at, noctis.cpp ~1368). walk box sits ~125
  inside the walls. it is spacious — oz's correction stands.
- center of the room (0, z=-3100) is the landing capsule: two
  panoramic domes, radius 1800, height 1667, 18 longitude segments
  (cupola/polycupola, noctis-0.cpp ~5507). open, the upper dome is
  the cabin roof and the lower dome is sunk forming a floor bowl
  [inference]. you live around/over your landing capsule.
- front wall (z=0 plane): the main display. not a prop — text
  glyphs drawn in 3d on the front plane, 4 rows × 128 char cells
  (screen(), noctis.cpp ~686). left column: four system selectors
  (flight control drive / onboard devices / preferences / disable
  display). right: info lines, four command slots along the bottom.
- right wall: three screens in a row, each 750 wide × 510 tall,
  60-unit gaps, front to rear (vehicle(), noctis.cpp ~1160):
  1. GOESnet command terminal, 21×7 chars, boot banner on top,
     command line row 3.
  2. GOESnet output / starmap tree, scrollable 21×7 window.
  3. planetary landing map, blank until a landing is requested,
     then a 48×32 lon/lat surface window with fixed crosshair and
     an `LQ lon:lat` readout.
  active screen gets a lit frame strip. left wall screens exist
  only as commented-out code. rear wall: nothing.
- roof/observation deck: up-arrow runs a lifter, player rises
  0 → -750 (negative y is up) with scripted pitch sway; on the
  roof only dome + hull draw, no menus/screens/status; drifting
  over the dome center auto-descends (noctis.cpp ~2747). a place
  to just look, deliberately functionless.
- small stuff: internal lamp (tiny additive fan + lens flare),
  pitch arrows at the display edges — glowing `<-`/`->` glyphs,
  clicking pitches the ship.

### movement and activation

- mouse look, pitch clamped ±44.9°, yaw wraps. wasd walk,
  horizontal only, speed scaled by cos(pitch) — looking down slows
  you, never flies you. decayed velocity, no inertia beyond that.
- main display: gaze selection. a ray marches to the front plane;
  where it lands selects system row / command slot / passive info.
  left-click executes, highlight frame around the gazed cell.
  keyboard equivalents: 5/r/p/x systems, 6/7/8/9 commands.
- wall screens: proximity + facing right wall + right-click
  toggle. which screen by z-slot. leaving the zone deselects.
  keyboard captured while active. GOES typing forced uppercase,
  83 chars max, some chars rejected.
- right-double-click auto-walk: glides you to the GOES screens or
  the front display depending on facing, exponential approach.
  the game walks you to the station.
- menus can auto-hide: with menusalwayson off, selectors only
  render while gazed at; autoscreenoff sleeps the display after
  100 idle frames (~5.5s at 18fps).

### transparent walls: yes, it's an option, called depolarize

- `depolarize`, default off (polarized/opaque), persisted.
- toggled in-world: main display → preferences → command 4, label
  flips with state; status word confirms ACQUIRED/DISABLED
  (prefs/pfs_commands, noctis.cpp ~2268).
- effect: hull drawn in "smoked" fill mode (darkens what's behind
  instead of painting opaque) plus one extra level of polygon
  subdivision. net [inference]: walls become dark smoked glass,
  outside visible through the whole hull, structure faintly
  present. the domes are always glass regardless.
- oz's memory was right: it is an in-universe option, not a
  rendering accident.

### diegetic settings: everything is on the main display

all persisted, all changed in-world, no settings menu exists
outside the ship. defaults from noctis-0.cpp ~565.

preferences page: autoscreenoff (off), reverse pitch controls
(off), menus always on (on), depolarize (off).

onboard devices page, four sub-pages:

- navigation: starfield amplificator (off), local planets finder
  (off), tracking mode nsync 0-5 (default 1: fixed-point chase;
  far chase / syncrone orbit / high-speed orbit / near chase,
  hold distances 1.2–5.4 planet radii), anti-radiation limit (on:
  vimana stop distance 44 star radii vs 1.5 off).
- miscellaneous: internal light on/off (brightness 0-63 ramps),
  three datasheet overlays (remote target / local target /
  environment).
- galactic cartography: assign/remove star and planet labels
  (typed, ≤20 chars, uppercase, duplicates rejected), targets in
  range list, manual parsis coordinate entry.
- emergency: reset onboard system, send help request (only when
  truly out of power), lithium collector toggle, clear status.

fcs page is flight actions, not settings: set remote target,
start/stop vimana, set local target / fine approach, deploy
capsule.

ship displays: a single ≤10-char status word lower-left, always
present in cabin (STANDBY, CHARGING, TRACKING, NEED RECAL...),
priority-queued. lithium/power readout on the fcs info line.
target labels + distances as hud glyphs. power failure state:
emergency light, wall screens blank, display flickers, devices
forced off — the ship visibly dies around you.

### implications for our rebuild

- baseline cabin is a spacious room organized around stations on
  walls, capsule in the middle, roof deck for looking. our current
  cabin (window front, terminal right, chart table left, helm seat
  center) is a cockpit arrangement — different interior type, not
  a reskin. a drifter-faithful interior means: front display wall
  with gaze-selected systems, right-wall screen trio, central
  capsule domes, roof lifter.
- gaze-and-click is the interaction model; proximity+facing for
  wall screens; auto-walk to stations. keyboard equivalents exist
  but are secondary. our verb buttons are the deviation to name.
- depolarize is a diegetic preference; transparent walls as an
  option in settings matches the source, and the smoked-glass
  treatment (darken behind, structure faint) is the look.
- settings belong in-world on a display. our settings panel is a
  deviation; moving style/resolution/sensitivity onto a cabin
  display would be baseline-faithful. (browser necessities like
  resolution may still need an out-of-world escape hatch
  [inference].)
- status word: one word, always, lower-left. cheap and very
  noctis. adopt.
- cabin styles as different interior types (oz): drifter layout
  above is one type; house room / clean / arcade should differ in
  layout and stations, not only palette.

## 2. navigation: no chart, you aim at the sky

- there is no graphical galactic chart [inference from absence].
  cartography is: aim at stars, a labeled-target list, manual
  coordinate entry, labeling, GOESnet modules.
- remote target, three routes:
  1. sky aiming: fcs "set remote target", then the procedural
     starfield (one star per 100,000-parsis sector, 9³ cube around
     ship ≈ 45 ly across, 14³ amplified) — whichever star projects
     nearest screen center is the candidate; mouse to aim, double
     right-click fixes, esc cancels. star density thins with
     weighted galactic distance; beyond the bound, no selectable
     stars.
  2. targets in range: scans the starmap label file, keeps labeled
     stars inside the sensor cube (max 50, shows 3), arrows scroll,
     enter fixes (does not auto-start flight).
  3. manual parsis entry: type x/y/z. direct coordinate target,
     arrival radius fixed 25,000 parsis.
  GOESnet modules can also write a target and auto-start the drive.
- local target: requires calibrated at the star ("NEED RECAL"
  otherwise). aim at bodies (planets, moons, companion stars)
  nearest screen center, or type a planet number / moon/planet.
- units: ship position in parsis; 1 ly = 20,000 parsis, 1 dyam =
  100 parsis. star radii 0.25–35 parsis by class; planet radii
  ~0.017–0.029 typical, gas giant ~0.154. orbits are pure
  functions of wall-clock time.

### implications

- our 3d chart is a deliberate deviation (oz hasn't ruled against
  it; it serves touch). baseline alternative worth offering:
  aim-at-sky targeting from the cabin/roof. the labeled-target
  list maps directly onto our guide/naming design — names you
  assigned are how you find your way back. that is already noctis.
- manual coordinate entry = shareable coordinates, diegetic.

## 3. vimana drive: exponential approach, phases by distance

everything updates per frame, no dt scaling; frame cap 55ms
(~18 fps). durations below at 18 fps; they scale with fps.

motion model: a coefficient lerps toward a phase-requested value
each frame; ship moves distance/coefficient toward the target.
speed grows exponentially through a phase rather than settling —
slow wind-up, very fast middle, exponential settle. that curve is
the feel.

phases, precedence order (first match wins; D = distance to
target, D0 = initial distance, ras = arrival radius):

- CHARGING: D > 0.9999·D0 — steady ~1,000 parsis/frame
- PARKING: D < 7,500+ras — ~200/frame, slow reaction (100-frame
  time constant)
- LINKING: D < 15,000+ras — ~200/frame, reaction 400-frame time
  constant: the slowest regime in the game
- DRIVING: D < 0.9990·D0 — steady 100,000/frame (never quite
  reached)
- IGNITION: the 0.9990–0.9999 band — ~5,000/frame

arrival at D < ras: ras = 44 star radii with anti-radiation on,
1.5 off, 25,000 for manual coordinates. status CALIBRATED.

consequences: short trips never reach DRIVING; trips landing in
the linking band are the slowest of all. simulated durations
(ras=220): 1,000 parsis → 41s; 5,000 → 47s; 10,000 → 119s
(linking trap); 20,000 (1 ly) → 20.5s; 100,000 (5 ly, one sector)
→ 15.6s; 1e6 (50 ly) → 18s; 1e8 (5,000 ly) → 78s. peak speed
~97,800 parsis/frame ≈ 88 ly/s on the longest trips.

so duration is only weakly distance-dependent past ~1 ly — the
wind-up and wind-down dominate, and they are the same ceremony
every trip. oz's "wind-up, travel, wind-down" is literally the
phase structure; his "timing different depending on distance" is
true mostly at the extremes.

lithium: two-level tank, pwr 15,000–20,000 plus charge 0–120g;
1g refills pwr. vimana cost per frame is int(D·1e-5): free below
100,000 parsis (5 ly), so ordinary hops cost nothing; a 50-ly trip
~0.4g; max range on full tank ≈ 4,250 ly. refuel only at class-5
stars (or large class-6) via the collector, slowly. auxiliary
drains: tracking modes, amplificator, internal light, planet
finder each sip pwr on their own intervals. help request when
dry: rescue after a randomized wait, restores ≥3g.

### implications

- our drive (8–34s linear in distance) is roughly right in total
  but wrong in shape: baseline is ~15–20s for almost any real hop,
  dominated by exponential wind-up/settle, with phase names
  CHARGING → IGNITION → DRIVING → LINKING → PARKING → CALIBRATED
  as the status word. adopt the phase vocabulary and the
  exponential curve; keep distance scaling mild.
- lithium is nearly free for normal travel and only bites on
  huge jumps — a soft range limit, not a resource grind. matches
  free mode; cosmonaut can tighten it.
- anti-radiation stop distance (44 radii) is why you arrive far
  from the star and approach inward. our arrival placement should
  match: far out, system spread before you.

## 4. interplanetary approach and orbit

fine approach, same coefficient model, phases: WARMING UP →
IGNITION → APPROACH (steady 20 parsis/frame) → BREAKING →
REFINING (last two only if the trip started >500 parsis out).
arrival at D < 2 planet radii. cost zero in-system. simulated
durations: 10 parsis → 14s; 100 → 19s; 500 → 23s; 1,000 → 36s;
5,000 → 52s; 10,000 → 72s. most of a short approach is warm-up
decay and final settle, not cruise — oz's "sit there and wait a
good minute for the approach" is accurate for cross-system trips.

tracking/orbit (nsync): once reached, ship chases a hold point
offset 1.2–5.4 planet radii, angle from player pitch control,
planet rotation, or a 51-second full circle (high-speed orbit).
chase closes 5% of error per frame (~1.1s time constant). the
only collision-ish mechanic: emergency pushback near the star.

flight control model: no manual thrust or steering of the ship,
ever. translation is fully autopilot — pick targets, start/stop
drives, pick tracking mode, pick landing lon/lat. the one
orientation control is ship pitch (navigation_beta): arrow keys
or clicking screen edges, rotates the outside view and the chase
hold angle, doesn't change velocity.

### implications

- direct control is our named deviation (oz likes it). baseline
  speeds explain his "too fast": even autopilot approach is
  15–60s of mostly waiting. our manual cap should keep a
  planet approach in that envelope, which the last tuning
  (clearance × 0.07) approximates.
- tracking modes are a good diegetic orbit verb set; "syncrone
  orbit" holding over one longitude is the landing-relevant one.
- arrival at 2 planet radii, then tracking holds you there —
  landing starts from a held orbit, not from manual parking.

## 5. landing capsule sequence

- deploy only when local target reached; refused for gas giant /
  substellar / companion / Io-like types. selection on the
  right-wall planetary map: arrows move lon/lat 1° (modified 3°),
  lat clamps 1–119 (60 = equator), enter lands, esc cancels.
- ship-side: player pulled to cabin center, domes close over
  43 frames ≈ 2.4s, palette fades to black in 17 steps ≈ 0.9s,
  surface generates, fade in on the ground. descent itself is
  physics on the surface side: capsule falls from height with
  gravity and wind drift, bounces on hard/steep contact (up to
  10), settles snapped to quadrant center. simulated descent
  27–53s depending on planet radius. no steering.
- return: walk back into the capsule radius and it auto-pulls you
  in; closing + lift ≈ 250 frames ≈ 13.9s, fade, ship position
  restored (planet has moved; tracking re-chases), domes reopen
  2.4s, status shows LQ lon:lat. no takeoff button.

### implications

- landing ceremony total: map choice → pull to center → domes
  close 2.4s → fade → ~30s uncontrolled descent with bounce.
  2b should budget the descent as a real duration, not a cut.
- lon/lat choice on a wall map is the landing-spot verb; our
  "choose visible spot" spec is a deviation candidate to name.
- return is proximity-triggered, no verb. keep.

## 6. rendering look

- logical framebuffer 320×200 palette-indexed; 3d view 306×180
  inside a 10px hud frame. focal length gives ~72°×46° fov.
  no z-buffer: painter's order, optional midpoint sort for models.
- palette is the design: 256 entries as 4 ramps of 64 (vehicle /
  cosmos / stars-moons / planets). top two bits = hue family, low
  six = intensity. every blend/light/fade operation works within
  a ramp, so effects can never cross hue families. lighting is
  palette filtering: the whole interior re-tints with the local
  star's color, darkens in eclipse, flickers on emergency power.
  no per-polygon dynamic lighting; polygon shade is baked.
- interior texture: deterministic subdivision mosaic — each
  triangle split into 4 (16 when depolarized), sub-triangles
  offset by a fixed shade pattern. that faceting is the surface.
- planets/stars are not polygons: a 360×180 procedural intensity
  tapestry splatted through a precomputed sphere offset map,
  nearest-sample, splats 1–4px. terminator baked into the
  tapestry (130° band at quarter brightness). atmosphere limb =
  ring of blur brushes ("glass bubble", per planet type).
  distance tiers: rings <250 radii, disc <100, detailed <25,
  else far-pixel diamond spread. only two detailed maps resident.
- starfield: single pixels, additive, intensity by distance, only
  drawn over dim cosmos pixels so it never overdraws the ship.
  coronae are analytic radial discs, saturated core, 2×2 blocks.
  lens flares are stick-ray starbursts, not photographic ghosts.
- post: double 2×2 box blur over the whole frame every frame.
  with 320×200 indexed color and 18fps per-frame animation, that
  blur is most of the soft hazy character. no ordered dithering;
  gradation is 64-step ramps + blur.
- drive effect: frame is not cleared; each frame subtracts 8
  intensity levels from every pixel — previous frames decay to
  black over ~8 frames, ghosting trails while ship/bodies redraw.
  no star streaks anywhere. the target star grows slowly, then
  very fast, then settles (the exponential curve again).
- text: in-world 3d glyphs (32×36 bitmap font, textured quads,
  perspective on bulkheads) plus a tiny 3×5 inverted-pixel hud
  font. suit frame: 10px gradient border always, everything seen
  through the helmet.

### implications

- our 270p nearest-neighbor upscale is in the right family;
  baseline is 320×200 with blur, not crisp pixels. a softening
  pass (or lower internal res + slight blur) would be closer than
  sharp pixelation. oz liked the original visual feel — this is
  probably the gap.
- palette-ramp thinking maps to our themes: a theme is four hue
  families + intensity behavior, and the interior tinting with
  the local star is a cheap, very noctis effect we don't have.
- drive trails via frame decay, not streak lines: our streak
  tunnel is a deviation; frame-feedback ghosting is the baseline
  and simpler.
- baked-shade flat polygons + subdivision mosaic for interior
  surfaces instead of smooth materials.
- suit frame border as always-on framing device.

## 7. summary: baseline vs our current deviations

baseline, adopt or keep: spacious station room, capsule center,
roof deck, gaze activation, depolarize option, diegetic settings,
status word, aim-at-sky targeting option, labeled-target list,
drive phase vocabulary + exponential curve + ~15–20s ceremony,
arrival far from star, approach as a minute of waiting, tracking
modes, landing map + dome ceremony + ~30s descent, proximity
return, 320×200 soft indexed look, palette-ramp themes, interior
star tint, frame-decay drive trails, suit frame.

deliberate deviations already named: direct ship control (oz
likes it), 3d chart (touch), verb buttons/keybinds, settings
panel, streak tunnel, cabin styles beyond drifter, sector galaxy
vs one-star-per-sector field. each stays only as long as oz
keeps choosing it over the baseline above.
