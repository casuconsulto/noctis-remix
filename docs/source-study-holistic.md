# source study, holistic lane: the whole program as one system

reference read: `reference/noctis-iv-lr` as a whole — `src/noctis.cpp`
(ship, menus, main loop), `src/noctis-0.cpp` (rendering, generation,
sky/planets), `src/noctis-1.cpp` (surface), headers `noctis-0.h` /
`noctis-d.h`, `src/goesnet/{cast,cat,where}.cpp`. own words,
file/function pointers, no code copied, nothing run inside
`reference/`. this is a modernized port: raylib window, wasd, and
frame limiter are port-era; architecture, generation, and systems
logic read as original-derived. uncertain readings marked *inference*.

companion lanes: `source-study-worlds-systems.md` (lane 2, read and
incorporated). `source-study-ship-travel.md` (lane 1) did not exist
when this was written; ship/travel claims here are from my own skim
of `noctis.cpp` and should be reconciled against lane 1 when it lands.

standing rule: source is the baseline; deviations deliberate, named.

## 1. whole-program architecture

### three files, three worlds, one bag of globals

the program is three translation units sharing ~200 extern globals
declared in `noctis-0.h`. there is no engine/object split:

- `noctis.cpp` — the ship: main loop, cabin rendering (`vehicle()`),
  onboard computer screens and menus (`fcs()`, `devices()`, `prefs()`,
  dispatched by `commands()` on a `sys` selector), targeting, vimana
  and approach integration, persistence (`freeze()`/`unfreeze()`),
  goesnet module execution (`run_goesnet_module()`).
- `noctis-0.cpp` — the space renderer and generator: palette/framebuffer
  postprocess, polygon library, `sky()` (starfield + sector hash),
  `prepare_nearstar()` (system generation), `surface()` (orbital
  planet texture), `draw_planets()`, visor hud (`surrounding()`),
  power drain (`additional_consumes()`).
- `noctis-1.cpp` — the surface: `build_surface()`, `create_sky()`,
  animals, and `planetary_main()`, a self-contained second main loop.
- `goesnet/*.cpp` — three separate small programs (CAST/CAT/WHERE),
  historically external executables the ship shells out to, output
  redirected to a file and rendered on the diegetic screen.

memory is a fixed arena of aliased buffers (`noctis-d.h`): the same
bytes serve as sea texture, font, sky map, shading buffer, object
chart, ruins chart, texture source. buffers are reused across modes
because modes never coexist. *inference:* this aliasing is why mode
transitions feel like leaving one world for another — literally, the
previous world is overwritten.

### state machine: modes are loops, not states

there is no central state enum. mode = which loop is running, plus a
constellation of flag globals (`ap_targetting/ap_targetted`,
`ip_targetting/ip_targetted/ip_reaching/ip_reached`, `stspeed`,
`landing_point`, `land_now`, `ontheroof`, `lifter`, `active_screen`,
`sys`/`dev_page` for menus):

- **ship loop** (`loop()` in noctis.cpp, called repeatedly by `main()`
  until esc with no flight in progress): lifter/roof handling, reset
  ceremony, power/emergency-light logic, input, targeting, then
  render: sky, planets, vehicle interior over it, onboard screen,
  menus. flight (vimana `stspeed`, fine approach `ip_reaching`) is
  integrated inside this loop as coefficient easing: current
  coefficient chases requested coefficient at a reaction-time rate,
  position moves by distance/coefficient each frame. wind-up and
  wind-down are not animations; they are the exponential approach of
  one number to another. that single mechanism produces the whole
  travel feel, both interstellar and interplanetary, at different
  coefficient scales.
- **surface loop** (`planetary_main()` in noctis-1.cpp): entered from
  the ship loop when landing completes, and re-entered directly from
  `main()` at startup if a surface situation file exists. it runs
  until capsule recovery or exit, then returns; the ship loop resumes
  with `opencapcount` animating the capsule back. surface is a
  subroutine that takes over the program.
- **roof** (`ontheroof`, `lifter`): a sub-mode of the ship loop —
  camera rises through the hull to an observation deck, menus and
  reflexes skipped. eva as vantage, not free flight.
- **goesnet**: synchronous shell-out from inside the ship loop
  (`run_goesnet_module()`): freeze situation, run module, read output
  file, possibly read a comm file back that sets a target and
  auto-starts flight. the guide can literally steer the ship
  (WHERE/target handoff via 2-byte and 24-byte comm records).

interlock points are few and explicit: targeting flags hand a planet
from ship to surface; `landing_pt_lon/lat` hand a place; the comm
file hands a target from guide to flight; `freeze()` is called before
goesnet and at exit so external modules and the next session see the
same world.

### global state shape

state is three kinds, and the distinction is the architecture:

1. **derived state** — galaxy, system, planet texture, surface. never
   saved; regenerated from coordinates/seeds on demand
   (`prepare_nearstar()` on load, `build_surface()` on landing).
   identity is position-derived (star id = scaled coordinate product).
2. **situation state** — where you are and what the ship is doing:
   position (`dzat_*`), near star, targets, coefficients, power,
   charge, device flags, prefs, goesnet command line. saved by
   `freeze()` as a flat binary dump of globals in fixed order;
   `unfreeze()` reads it back and then *evolves it forward* by
   elapsed wall-clock time: power drain, lithium collection, help
   arrival all settle accounts for the time you were away. the world
   does not pause when you quit; it is reconciled on return.
3. **accumulated state** — starmap labels and guide entries, append-
   only files (`STARMAP.BIN`, `GUIDE.BIN`), shared by exchanging
   files, with a consolidated prefix that becomes immutable. this is
   the only state other humans ever touch, and it is deliberately
   outside the save.

prefs are situation state, not a config file: `depolarize`,
`revcontrols`, `menusalwayson`, `autoscreenoff` live in the same
dump as position and power, toggled from the onboard `prefs()` menu.
settings are ship state because there is no outside-the-ship place
for them to live. that is the diegetic-settings fact at the
architecture level, not a ui choice.

### save/persistence model

one pilot, one situation, no slots, no death, no respawn. quitting
mid-flight, mid-landing, or on a surface resumes there (surface
situation file re-enters `planetary_main()` from `main()`). esc does
not quit while a flight/approach/lifter is in progress — the main
loop condition refuses exit until motion settles. persistence is
continuity, not checkpointing: you cannot reload an earlier self.

## 2. design grammar: patterns that repeat across subsystems

named patterns, each with evidence in at least two subsystems:

- **the galaxy is a function.** stars, systems, surfaces, flora body
  plans, animal forms: deterministic hash/seed of coordinates, no
  tables, no storage. what is saved is only what the player added
  (labels, guide, position). (lane 2 §1–3; `sky()`, `prepare_nearstar()`,
  two-level surface seeding.)
- **identity from position.** star id from coordinates, planet from
  star+index, landing area from lat/lon, guide records keyed to
  subject id. nothing gets a uuid; to refer to a thing is to know
  where it is. corollary: two things at the same place are the same
  thing, and the game tolerates id collisions rather than preventing
  them.
- **waiting is the mechanic.** vimana/approach coefficient easing,
  capsule descent bounce/settle, ~250-frame ascent, help-request
  rescue delay scaled by distance, lithium collection over real
  minutes, reset ceremony counting down through staged statuses,
  power drain per device. time costs are how distance, scarcity, and
  ceremony are expressed; there is almost no other cost.
- **the ship is the interface.** flight commands, devices, prefs,
  cartography, emergency functions, and the guide are all onboard
  computer screens/menus (`fcs/devices/prefs`, goesnet screen),
  operated from inside the cabin; status is reported in terse
  in-fiction strings (CONFLICT, NEED RECAL, IMPOSSIBLE, STANDBY).
  even failure is diegetic: power loss drops systems and targets
  rather than showing an error dialog.
- **readouts, not threats.** temperature, pressure, radiation,
  gravity, pulse: computed, displayed, eased toward true values —
  and (gravity excepted) never enforced. environment is information
  for the notebook, not a health bar. (lane 2 §7.)
- **rarity by cascade, not by loot table.** felisian worlds, habitable
  moons, rings, ruins: plausibility passes and probability gates
  concentrate the interesting thing so finding it is an event.
  empty systems and barren planets are normal and unapologized for.
- **the keyhole.** sensor cube 45 ly in a 100,000 ly disc; landing
  area 6.5 km of a planet; guide entries 76 chars on a 21-char
  screen; labels 20 chars. every aperture is small relative to what
  it opens onto. vastness is produced by restricting view, not by
  enlarging content.
- **consolidation freezes history.** starmap/guide records before the
  consolidated offset are immutable (DENIED); your own recent labels
  are editable. permanence is a function of age and sharing, not of
  importance. anti-vandalism with no moderation system.
- **refusal in fiction.** landing on a giant: IMPOSSIBLE. duplicate
  label: EXTANT. ambiguous guide subject: candidate list and refusal.
  out of range: target simply not offered. the game says no in its
  own voice and offers no workaround.
- **real clock, fictional calendar.** wall-clock seconds since 1984
  drive rotation, storms, epoc. the galaxy ages at the player's rate;
  absence is elapsed time, settled on return (`unfreeze()`).
- **softness as postprocess.** 320×200 indexed palette, per-planet
  64-color ramps, whole-frame dither/smooth passes, fog to horizon
  color, circular visibility cutoff. the look is a filter over cheap
  geometry, applied uniformly to ship, space, and surface — one
  visual language because one framebuffer pipeline.
- **no objectives, no score, no death.** nothing in the state shape
  can represent progress or failure. the only accumulables are
  labels, guide entries, lithium charge, and position. *inference:*
  this is load-bearing, not missing content — the save format itself
  has nowhere to put a win.

## 3. lane map: drill-downs worth substantiating

beyond ship+travel (lane 1) and worlds+systems (lane 2). each lane:
question it answers → rebuild decision it feeds.

1. **flight coefficient math.** exact requested/current coefficient
   regimes for vimana vs fine approach vs orbit sync modes (`nsync`
   1–5), reaction times, lithium cost per regime. → whether our
   direct-control flight keeps coefficient-eased approach as the
   speed governor (oz: approach takes a good minute) and what numbers
   make 17 ly feel like 17 ly.
2. **cabin geometry and stations.** `vehicle()` polygon layout, screen
   positions (`active_screen`, `mslocate` screens), where each menu
   lives, roof/lifter path, glass/depolarize behavior (`glass_bubble`,
   `depolarize` pref). → drifter interior recreation, transparent-
   walls option shape, diegetic settings placement, distinct interior
   types (spec 8.12).
3. **goesnet protocol.** command grammar, comm-file target handoff,
   output rendering, CAST/CAT/WHERE record formats, consolidation
   mechanics. → notebook/guide/board division, sub-etha terminal
   shape, consolidation-freeze for published entries/shrines.
4. **rendering pipeline.** palette ramp construction (`tavola_colori`,
   `shade`), psmooth/dither passes, fog/cutoff, lens flare, globe
   rendering (`globe/glowing_globe/white_globe`), frame rate target.
   → theme system (presentation-only tints), 270p vs dither-softness,
   clean/arcade styles staying one language.
5. **generation math.** hash quality, seed derivation per subsystem,
   plausibility cascade order, orbit damping, albedo→scenario. →
   gen2 alignment to 12 classes/10 types, felisian rarity, habitable
   moons, two-level surface seeding for 2b.
6. **input model.** mouse-look + click targets, double-click reflexes
   (`reflexes()`), cruise keys, visor keys, menu navigation; what is
   port-era (wasd) vs original. → touch layer design, keybind set,
   one-handed verbs, diegetic interaction without a hud panel.
7. **power/lithium economy.** drain table per device, charge cells,
   collector rate, help-request delay formula, emergency-light state.
   → cosmonaut seams: whether lithium scarcity is the free-mode
   pressure and food the cosmonaut one, flare/node costs.
8. **persistence and continuity.** freeze/unfreeze field set,
   elapsed-time reconciliation, surface resume, exit refusal during
   flight. → our save shape, offline/away evolution, death/respawn
   contrast (oz design adds what original refuses).
9. **sound.** `.voc` assets in `res/` (wind variants, thunder, breath,
   tick), where triggered. → synthesized ambience scope for 2d;
   *inference:* sound is sparse and environmental, not musical.
10. **ruins and authored content.** three historic systems, six
    styles, landmark restoration coordinate. → memorials/shrines as
    player-authored analogue; whether remix ships any authored sites.
11. **animal/flora body plans.** fixed polygon models reshaped by seed
    vs our trait soup; bird capture, mammal indifference, invisible
    reptiles. → taxonomy/observation design, critter identity across
    visits, no-death-for-dinner boundary.
12. **port archaeology.** what noctis-iv-lr changed vs original
    (raylib, wasd, frame limiter, buffer overrun note in `main()`).
    → knowing which baseline facts are actually original before
    treating them as law; cross-check against CE/other ports.

## 4. cross-lane tensions with oz's design

baseline vs oz direction (spec §2–4, §8). named as oz calls, not
resolved here. already-decided deviations are marked decided; the
rest are open in spec §4 or newly visible from the source.

- **naming: registry vs personal layer.** baseline: global unique
  labels, first-come owns the name, EXTANT refusal, naming is
  cartography. oz §2.9: no registry, name anything, names never
  auto-resolve. decided deviation. tension that remains: baseline
  naming makes stars *findable* (target lists); oz's layer must
  provide findability without a registry, or accept losing it.
- **guide: guestbook vs notebook.** baseline: 76-char entries keyed
  to labeled subjects, no author/date, file exchange. oz §2.6–2.7:
  freeform notebook, published under author name, board, secret
  entries. decided deviation. open: entry length, consolidation-
  freeze adoption, notebook/guide/board division (§4).
- **communication: instant local vs sub-etha graph.** baseline:
  goesnet is instant, local, no propagation; sharing is out-of-band
  file exchange. oz §2.5: slow broadcast, graph propagation, no
  guaranteed receipt. decided deviation — and note the baseline
  actually has *no* in-fiction inter-pilot channel at all; sub-etha
  is new physics, not a modification.
- **multiplayer presence.** baseline: one pilot; other humans exist
  only as consolidated labels/guide files and a rescue vehicle.
  oz §2.2: shared universe, encounters possible. decided deviation.
  tension: baseline vastness depends on emptiness (keyhole pattern);
  presence density is an oz call (§4 player count).
- **death and identity.** baseline: no death, one continuous pilot,
  save = continuity, exit refused mid-flight. oz §2.6/2.8: death,
  new identity, bodies, shrines. decided deviation. tension:
  baseline persistence reconciles absence; oz death makes absence
  potentially terminal — away-evolution rules for cosmonaut are an
  oz call.
- **survival.** baseline: no hunger/oxygen/health; lithium + waiting
  is the only scarcity; environment is readout. oz §2.3–2.4:
  cosmonaut food loop, no death for dinner, free mode stays free.
  decided deviation, mode-gated. open: food tuning (§4); whether
  lithium pressure also exists in free mode.
- **flight control.** baseline: target + coefficient easing; player
  commands, ship flies. oz: direct control appreciated (8.10),
  travel feel/timing replicated. decided deviation. open: how much
  coefficient-ease governor remains under direct control (lane 1/3.1).
- **landing.** baseline: type-gated (hot/giant/substellar/companion
  IMPOSSIBLE), chosen lat/lon area, physical capsule, walk-back
  return. spec §8: landing anywhere, terrain the only gate. tension
  named in lane 2; oz call whether anywhere-landing survives contact
  with baseline.
- **procedural names.** baseline: UNKNOWN STAR / NAMELESS PLANET
  until labeled. current 2a: generated codes (kean-355). not yet
  ruled; oz call (lane 2). this one cuts at §2.9: codes do naming
  work the player was supposed to do.
- **critters.** baseline: felisian-only, indifferent mammals, bird
  stealth-capture-and-drag, no creature naming. oz: trait soup,
  taxonomy, name any entity, no death for dinner. decided deviation
  in direction; bird capture vs dinner rule spirit is an oz call.
- **interiors/themes.** baseline: one drifter, prefs diegetic,
  depolarize as the transparency-adjacent option. oz 8.11–8.12:
  distinct interior types, transparent walls as option, settings
  diegetic. direction agrees with baseline on diegetic; multiple
  interiors is the deviation. open: what varies (layout/stations)
  vs what is ship-invariant.
- **time.** baseline: real clock, world reconciles absence, sun
  static within a surface session. oz design: sub-etha delay, decay
  rates, body/shrine decay (§4 open). tension: decay on real-clock
  vs game-clock decides whether shrines rot while nobody plays.
- **building.** baseline: nothing buildable; ruins authored, three
  systems. oz: memorials, shrines, repeaters, flares, someday
  minecraft (§4 open). decided in part (memorials/shrines); scope of
  building remains the big open fork.

## 5. what the game is: the holistic read

*inference, from the whole source:* noctis is a machine for being
somewhere far away, alone, in a vehicle that is also a home, a
computer, and a notebook — in a galaxy that is a function, so it
cannot run out, and that is mostly empty, so finding anything is an
event. the player does three things: point the ship at a star and
wait, point the capsule at a planet and wait, walk around and look.
everything else — labels, guide entries, lithium, prefs — is
bookkeeping in service of those three waits. there is no progress
because the save format has no field for it; there is no death
because continuity is the fantasy: you are the same pilot, in the
same ship, reconciled with elapsed time every time you return. other
people exist the way they exist in a guestbook: as names on places
and terse notes, consolidated into a shared map nobody owns and
nobody can revise. the emptiness is not a lack of content. it is the
content, produced mechanically by keyholes: small sensors, small
landing areas, short entries, rare life, long approaches.

for the remix, the holistic warning is structural: oz's additions
(multiplayer, death, taxonomy, survival, building) each add a field
to a save format that currently refuses to represent them. that is
the design work — deciding which refusals to keep. free mode first
(spec §2.4) is exactly the right order: it preserves the baseline
machine intact while the new fields are built beside it.
