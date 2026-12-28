# source study — the user's manual (pilot's-eye view)

source: *the unofficial noctis iv ce r.11.x users manual* by mopedslug (2008),
incorporating ryan j. bury's original noctis iv manual and community notes
(megagun, stargazer, ireclan). https://mooses.nl/nice/docs/USERS%20MANUAL.pdf
— 24 pages, read in full 2026-12-28 at oz's direction; screenshot pages
rendered and viewed (exterior, interior from back-left corner, hud, main
menu, extended menu, interface diagram, ship plan diagram).

this lane is the complement to the code lanes: not how the game is built,
but how a pilot experiences operating it. where manual and source disagree
in emphasis, both are noted; ce-only features are flagged as ce.

## 1. the ship as the pilot understands it

- the stardrifter is both pilot and vessel; you are a felysian, a sentient
  cat-like creature, and the ship is built around that body. quadrupedal
  normally, bipedal "formal approach" in company — the manual explicitly
  ties the ship's layout and computer access height to this posture.
- hull is a square box, community-measured at roughly 5×5×1 m
  (uncanonised). wide, low, flat. exterior screenshot: a slab with a dome
  bump and a window slit, closer to a small house footprint than a cockpit.
- center of the room: the surface capsule, a "net" stretching floor to
  ceiling that contains the pilot and flies out to the planet. with it, the
  fuel orb: big and flashing at a full 120 g of lithium, shrinking as fuel
  burns. fuel state is a physical object in the room, not a gauge — you
  read your tank by looking at the middle of your ship. internal light
  toggle also switches the orb off.
- plan diagram (megagun): main screen + main window across the front wall,
  internal light front-right corner (a t-shaped bulb), small windows along
  the sides, floor/ceiling windows at the capsule, three screens on the
  right wall — goes input, goes output, surface landing. left and rear
  essentially empty. (manual text elsewhere says goes console on the left
  wall; diagram and landing section say right — diagram matches source.)
- interior screenshot (back-left corner, blue-lit): the room reads as a
  dark hall dominated by the capsule dome/bowl pair at center, menu text
  floating on the front glass, big status word ("calibrated") lower right,
  distance readout lower left. blue monochrome wash from the local star /
  display light. spacious because mostly empty and low, not because tall.

## 2. movement: you move yourself, never the ship

the manual's first operating rule: "you only ever directly move
'yourself'. all control of the mark iv is through the on-board computers."

- in the drifter: mouse walks you; right-button hold = look up/down and
  strafe. left click + keyboard operate computers. arrow keys at the main
  screen pitch the ship itself — the one direct ship control.
- goes console activates by proximity: stand in front of it, a lamp lights
  in its upper-left corner. no "use" key; presence is the switch.
- up arrow at center climbs to the roof (cupola, proximity doors back in).
  roof is an observation deck, functionless, and pilots use it anyway.
- on planets: right-button mouse walk, left-button forward, free look
  otherwise, arrow strafe, jump (j), formal approach (s), jetpack (space,
  tap to gain altitude; ce-era manual treats jetpack as normal equipment).
  speed settings 0–9 combine with jetpack for controlled long jumps.

user-perspective lesson: embodiment is the interface. walking to a station
is not travel time between menus; it is the menu system. our direct helm
control is a named deviation oz appreciates — but the manual shows what it
deviates from: a ship you inhabit and petition, not a vehicle you drive.

## 3. main screen menus: gaze, highlight, click

- five top menus on the front glass: flight control drive, onboard
  devices, preferences, disable display, extended (ce). screenshot: text
  directly on the window, space visible through/around it, highlighted row
  boxed, chosen menu flashing/faded, abbreviation ("fcs menu") in the
  lower-right corner so you know where you are without looking back.
- selection is gaze: look at a row, it highlights; left-click chooses.
  choosing opens a horizontal extended list to the right of the main menu
  (diagram: menu options column, four command slots across the top, green
  text area beneath with extra information for the current option).
- under the extended menu: live overview — current targets, galaxy, sun
  class, fuel. status is ambient, under the commands, always.
- hotkeys mirror everything (r remote target, v vimana, l local target,
  s scope lithium, i light, q/w target data, z speed) and the hud top line
  shows the secondary hotkeys for the current menu. expert path is keys;
  learning path is gaze. both are diegetic: keys are printed on the visor.
- "disable display" exists purely to clear the glass for looking. a menu
  item whose function is removing menus is the design in one gesture.
- preferences: auto screen sleep (menu deactivates when you look away),
  reverse pitch, menus always onscreen (off = only what you directly look
  at, for pilots "totally confident with the different menus"),
  polarise/depolarise. ce extended adds speedup, temperature units,
  capsule setting, moving sun, mouse look, omega drive, navigational
  pointers, antialiasing, invisible stardrifter, 3d brackets.
- depolarize gets a full in-fiction physics explanation (quartz hull,
  polarized by electric current, depolarizing makes walls translucent).
  the manual treats it as a wonder, not a graphics toggle.

## 4. flight operation, as a pilot does it

1. set remote target: ship goes semi-transparent, an x cursor bound to
   possible targets, left-click steps to nearest, double right-click
   fixes. distance in light years lower-left, "tgt fixed" lower-right.
   targeting is aiming at the sky, not picking from a chart.
2. start vimana flight: click, wait, click again to stop mid-space if you
   want. z shows speed ("space expanding"). arrival is a status word.
3. set local target the same way; click again for fine approach. orbit
   settings (near/far/high-speed chase, drive tracking, fixed-point,
   synchrone) change how the ship holds station — autopilot personalities,
   not manual orbits.
4. deploy surface capsule: ready it at the main screen, walk to the right
   wall screens, arrow-key a landing sector on the planet image (cross
   marker also visible through the main screen), enter, and you are sent
   down. dark = water/night, light = soil; cloud filter (c), environment
   filter (x, felysian planets) as survey tools. sector number shown;
   landing anywhere is normal, reading the map is the skill.

onboard devices beyond flight: starfield amplificator (more targets in
range), local planets finder (count + how many labeled), force radiations
limit (safe distance, can be overridden — "it is not a toy"), internal
light, target/environment data screens, galactic cartography (label/remove
sun and planet labels by typing, show targets in range, set target to
parsis coordinates), emergency functions (reset onboard system, send help
request, scope for lithium, clear status).

## 5. lithium: the one pressure

- fuel is lithium ions, scoped at s06 grey giant stars (about half
  unsuitable — community convention: name them "nofuel-n" so others know),
  tank 120 g, orb in the room shows it.
- running dry is possible by jumping a lot, loitering, or simply not
  playing — the clock runs whether you play or not. help request: another
  drifter arrives after some minutes with a little lithium, even if you
  close the program; manual notes it as a photo opportunity. rescue is
  ambient society, not a fail state.
- ce omega drive removes lithium use entirely; removing it leaves 3 g.
  even the cheat is framed as equipment with consequences.

lesson: one gentle resource, readable as an object, refilled by going
somewhere specific, failure softened by strangers. this is the shape our
cosmonaut food pressure should rhyme with — and "no death for dinner"
already points the same way (scope/gather, never kill).

## 6. hud / visor: the suit is the second computer

- hud screenshot: deep blue field, target name large ("null and void"),
  class code, distance in light years, one-word status ("idle") lower
  right, thin data lines top and bottom, corner leds whose brightness
  ctrl+/− adjusts. most of the frame is empty blue. the hud is mostly
  absence with a few large facts.
- in the drifter: remote/local target, star type, distance, ship status;
  bottom line internal (body) + external environment; top line time +
  menu hotkeys. on planets: compass + sector indicator instead.
- visor options are suit functions with in-fiction causes: radiation
  visor (page up/down, grainier but clearer), supervision (blue-scale),
  vision modes (infrared, plant, ocean, ultracolor), hide debris/grass,
  antifog via acids from a named planet, animal highlighter. light
  scaling in space. advanced data screen (f2), portable goes console
  (f5, cast only), sector map (f10, capsule survey loaded into suit).
- documenting is a first-class verb set: camera (b/m), panorama (n),
  moviemaker (f3). pictures embed location data; sector:position numbers
  sit by the compass. the game expects you to make records.

## 7. goesnet console and the guide, socially

- two screens of the right-wall trio: command prompt + output, dos-like
  modules (st, sl, dl, where, cat, cast, par, rep, dele, inbox, outbox…).
  typing at a wall console is the whole interaction; proximity lamp says
  it's awake.
- starmap/guide are local copies, periodically synced to master copies in
  fenia by outbox/inbox file exchange — in fiction a trip home, in reality
  emailing a zip. naming and notes are community infrastructure with
  etiquette: don't rename others' systems, no real star names, english in
  the guide, sign and date entries (epoc form), note discoverer + date.
- guide writing guidance is literary, not form-filling: survey notes in
  prose, add to others' entries, maturity over censorship. the manual
  spends two pages on how to write well in the guide. that is the game.

our design deliberately inverts the registry (personal naming, never
auto-resolve, notebook-first) — manual confirms what we're inverting: a
single shared namespace maintained by etiquette and consolidation. the
findability problem the holistic lane flagged is real precisely because
the original solved it socially.

## 8. measurement and lore as interface

- epocs/triads (dexter = 1 s, medius ≈ 16.5 min, sinister ≈ 275 h, epoc
  ≈ 31.5 years), parsis coordinates, dyams, bal.ms masses, pulse in pps,
  gravity in fgs. units are flavor you operate in, displayed under
  galactic cartography with position and pitch bearing.
- star classes s00–s11 and planet types 1–11 are taught as fieldcraft:
  where life is plausible, which giants to scope, which planets are
  boring and why (icy = ignore, quartz = bright and neat, thin-atmosphere
  color schemes best in the galaxy). exploration guide chapters grade
  planet types by worth-it-ness visible from space. rarity and judgment
  are learned, not marked.

## 9. what the screenshots show, collected

- exterior: flat slab, dome bump, slit window, grey-blue, alone in black.
- interior: dark blue hall, capsule dome/bowl center, menu text on glass,
  huge status word, sparse readouts, soft blur, everything slightly
  glowing. scale feel comes from emptiness + low ceiling + center object
  you walk around, not from size alone.
- hud: blue void, few large words, corner leds, thin rim lines.
- menus: white/cyan text on glass, boxed highlight, flashing chosen item,
  corner abbreviation, extended list to the right, green info area.
- palette overall: deep blues, cyan text, green info, amber/white
  highlights; interior tint follows local light. nothing is a panel with
  a border; text floats on glass and in the visor.

## 10. lessons vs our current 2a — named gaps and deviations

matches already: station room layout (main display front, trio right,
empty left/rear), gaze+click console with preferences in-world, depolarize
as option default off, status word, drive phase vocabulary, source fov,
2.25× small-house scale (oz deviation), direct helm control (oz deviation,
appreciated), 3d chart (deviation from aim-at-sky), verb buttons/keybinds
(deviation, touch-driven).

gaps the manual makes visible, in rough order of pilot-feel impact:

1. **fuel orb + capsule net**: center object is currently dome/bowl; the
   orb that shrinks with lithium and the net stretching floor-to-ceiling
   are the room's heart and its fuel gauge. missing entirely.
2. **menu on glass**: our console is a text plane; original text floats on
   the window with space behind it, highlight boxed, chosen flashing,
   corner abbreviation, extended list right, info area under. shape is
   close, presentation is not yet glass.
3. **hud as visor**: our status word + prompt approximate it; original is
   large sparse facts (target, class, distance, status) with rim lines
   and hotkeys for current menu. no visor frame/leds.
4. **proximity activation**: goes lamp lights when you stand there; ours
   needs e/tap. presence-as-switch is a feel worth stealing.
5. **aim-at-sky targeting**: chart is our deviation; manual shows target
   fixing as looking at stars with the ship semi-transparent. hybrid
   possible later (chart for planning, sky for fixing).
6. **landing sector screen**: right-wall planet map, arrow to sector,
   filters, enter to descend — 2b should build this station, not a button.
7. **roof/cupola**: observation deck, functionless, beloved. not built.
8. **internal light + star-tinted interior**: t-bulb front-right, light
   toggle kills orb too, cabin floods with starlight on approach.
9. **documenting verbs**: camera/panorama/moviemaker with embedded
   location; our notebook/guide (2c) is the heir, photo verb unplanned.
10. **units as flavor**: epoc clock, parsis, dyams, fg gravity on
    readouts. cheap, high identity.
11. **softness**: box-blur haze and frame-decay drive trails vs our crisp
    pixels and streak tunnel (already in audit; manual screenshots
    confirm the glow).
12. **help request / rescue**: ambient stranger refuel; rhymes with
    sub-etha and shrines. cosmonaut-era, note only.

deviations to keep, named: direct control, touch verbs, chart, extra
interiors, personal naming over registry, notebook over guestbook guide,
2.25× scale. each breaks mechanism, keeps contract — per oz's rule.

## citation

mopedslug, *the unofficial noctis iv ce r.11.x users manual* (2008),
after ryan j. bury's noctis iv manual; megagun ship/menu diagrams;
ireclan & megagun exploration guide; stargazer galaxy notes.
https://mooses.nl/nice/docs/USERS%20MANUAL.pdf — paraphrased throughout,
short quoted phrases only.
