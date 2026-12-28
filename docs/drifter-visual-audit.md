# drifter visual audit

2026-12-28. oz: "the preferences are not diegetic... in noctis it's
an actual console you interact with in universe. the drifter itself
still feels tiny. are you sure you are rebuilding all of the visual
elements from the code lol"

audit of every visual element of the original drifter against ours.
sources: reference source clone (plain-text read, own words, no code
copied), docs/source-study-ship-travel.md, screenshots/manual:

- suhalia nice try writeup + stardrifter screenshots:
  https://www.suhalia.com/nicetry/getting-our-bearings.html
  (viewed: navigating-to-fackharayen.png, arrival-fackharayen.png)
- noctis iv manual (mooses.nl):
  https://mooses.nl/nice/docs/miscdocs/noctis_iv_manual.html
  and https://mooses.nl/nice/docs/USERS%20MANUAL.pdf
  ("inside the stardrifter (from back-left corner)")
- mobygames screenshots (not fetched, listed for reference):
  https://www.mobygames.com/game/7484/noctis/screenshots/dos/

manual facts folded in: ship is a square box ~5×5×1 m
(uncanonised, felysian scale); middle has the fuel orb (big and
flashing at 120 g lithium, shrinks as fuel is used) and the surface
capsule "net" stretching top to bottom; main computer display is
built into the main window, menu on the glass at far left of the
front window, gaze-select + click, shortcut keys on the hud top
rim; hud is the visor computer; goesnet console activates by
standing in front of it, lamp lights; roof via cupola.

what screenshots show that code alone didn't make obvious: the main
display text is enormous — star name, distances, status word fill
the front wall above and below a horizontal window slit; the whole
interior is tinted by the local star (pink near one star, blue near
another); walls are faceted/subdivided, not flat panels; the visor
rim (top shortcut keys, bottom gravity/temp/pressure/pulse) frames
everything.

## table

| element | source | ours (before this pass) | match/gap |
|---|---|---|---|
| room geometry | walk box 6200×5500u, hull ~6450×6150u, square box, no furniture, left/rear empty | 6.2×5.5 walk box at 1000u=1m, hull 7.08×6.15, left/rear empty | match (scale convention ours) |
| room height | hull mesh external binary, height not in code; manual ~1 m box (uncanonised); dome rim 515u above eye plane | ceiling 3.4 m, eye 1.62 | gap: height invented; eye-to-rim matched |
| capsule dome/bowl | domes r1800 h1667 center, upper = roof glass, lower = floor bowl, capsule "net" top-to-bottom (manual) | ribbed dome overhead + floor bowl r1.8, no net | mostly match, net missing |
| fuel orb | center, size/flash = lithium charge, 120 g = big (manual) | absent (hologram points instead) | gap |
| main display | text glyphs in 3d on front plane/window glass, 4 rows × 128 cells, selectors far left, info right, commands bottom; gaze ray selects cell, click executes; text huge in screenshots | dark panel + illegible bar boxes; preferences = DOM panel | **gap — the oz complaint** |
| window | front window with display built into it; horizontal slit in screenshots; space also via dome/depolarize | window band above display (named deviation for helm) | deviation, kept |
| right screens | trio 750×510u, 60u gaps, goesnet terminal/output/landing map, lit frame on active, lamp lights when in range (manual) | trio at source size/pos, bar-box content, no lamp, chart on middle | geometry match, content gap |
| left/rear walls | empty (left screens commented out) | empty | match |
| lights | internal lamp additive fan + flare, brightness 0–63, emergency flicker; interior tinted by local star color, eclipse darkening | fixed light dir, theme ambient, no star tint, no lamp | gap |
| palette | 320×200 indexed, 4 ramps × 64 (vehicle/cosmos/stars/planets), blends stay in ramp; subdivision mosaic faceting | vertex-color themes, flat panels | gap (themes are our deviation) |
| post | double 2×2 box blur every frame, soft haze; frame-decay drive ghosting | 270p nearest upscale, crisp pixels, streak tunnel | gap |
| eye height | eye plane = cam_y 0 reference; screens centered near eye; dome rim +515u; player height not stated in code | eye 1.62 m, screens y1.67, rim +0.52 | match by construction |
| camera fov | dpp=200, view 306×180 → ~75°×48° | fov 1.15 rad = 66° vertical (~97° horiz at 16:9) | **gap — main "tiny" cause: wide fov minifies the room** |
| pitch clamp | ±44.9° | ±77° cabin | gap |
| player scale vs room | walk box 6.2×5.5k u, eye mid-room height, dome r1.8k = 58% of width | same ratios at 1000u=1m | match |
| walk speed | steady ~1818 u/s, decayed velocity, cos(pitch) scaling | 1.82 m/s instant, shift 3.0 | match speed, feel gap |
| text rendering | 32×36 bitmap glyphs as textured quads in 3d, perspective on bulkheads; tiny 3×5 hud font on visor rim | DOM hud text, bar boxes in-world | gap |
| hud/visor | visor computer: top rim shortcut keys + epoc, bottom rim gravity/temp/pressure/pulse, status word, corner diodes | DOM buttons/prompt/status word | partial (status word adopted) |
| settings | all on main display, gaze+click, persisted; no out-of-world menu | DOM preferences panel opened from terminal | **gap — fixed this pass** |
| depolarize | preference toggle, smoked hull + extra subdivision, domes always glass | toggle, alpha 0.34 hull, dome ribs | match-ish |
| roof deck | lifter to roof, dome+hull only, functionless looking place | absent | gap |
| pitch arrows | glowing glyphs at display edges, click pitches ship | absent (direct control deviation) | gap/deviation |

## fixes this pass

1. fov: 66° → 48.7° vertical (0.85 rad), portrait widening capped
   lower. this is the scale-feel fix the audit numbers dictate:
   room geometry already matched; the camera was minifying it.
2. diegetic preferences console: main display becomes a real
   in-world text plane (canvas texture), readable status text by
   default; preferences rendered on the display itself, gaze row +
   click/e, tap row on touch, arrow keys + enter. DOM panel demoted
   to fallback behind the settings button.
3. cabin pitch clamp toward source ±45°.

## remaining gaps (honest)

fuel orb, capsule net, star-tinted interior, subdivision mosaic,
box-blur softness, frame-decay drive, visor rim, roof deck, goesnet
screen content/lamp, walk velocity decay. each is a named gap, not
a silent one; none blocks the console/scale fix.

## scale deviation, oz-directed 2026-12-28

source dimensions + source fov still felt tiny to oz: "the size it
is right now feels like it's simply a small room in a house, not a
whole spaceship" / "granted the drifter isn't massive. but like, if
anything it would probably be closer to the size of a small house
rather than just a single room."

named deviation: drifter geometry scaled 2.25x, layout/proportions
kept, eye height stays human 1.62 m so the ship grows around the
pilot. hull ~15.9 x 13.8 m, ceiling 7.65 m, capsule bowl/dome
r 4.05 m, main display 12.4 x 3.8 m, right screens 1.69 x 1.15 m.
walk speed 2.4 m/s (shift 3.96) so crossing the ship (~13.8 m)
takes ~6 s, ~3.5 s hurrying — traversing, not a slog. station
interaction points stay at human height; console gaze reach
extended so rows are usable from across the room. other interiors
unchanged. oz eyeball is the gate on whether 2.25x lands at
small-house; source math no longer is.

## manual-gap pass, 2026-12-28 (oz said yes)

implemented from docs/source-study-manual.md gaps 1-4, 8 + visor
touches: fuel orb center room (size/flash = lithium, 120 g tank,
drive burns, free under 5 ly) inside a capsule net floor-to-ceiling
(walk around it); menu-on-glass presentation (text floats, boxed
highlight, chosen row flashes, info area under commands, corner
"fcs menu"/"prefs" abbreviation); proximity activation (chart
screen lamp lights + "awake" prompt when you stand there, e/tap
still works, all interiors); internal light preference + i key
(dims cabin, kills orb); star-tinted cabin ambient by current
star class; visor rim (hotkey hints top, lithium/status bottom,
corner leds).

still gaps: aim-at-sky targeting, landing sector station (2b),
roof/cupola, documenting camera verb, units flavor, box-blur
softness, frame-decay drive, lithium refuel/rescue (orb can empty;
drive still allowed at 0 g so no softlock until refuel exists),
goesnet screen content. deviations kept named: direct control,
chart, touch verbs, extra interiors, 2.25x scale.
