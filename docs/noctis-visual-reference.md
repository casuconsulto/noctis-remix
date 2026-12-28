# noctis visual reference — gameplay video frames

2026-12-28. oz supplied a gameplay demo and asked for frames
throughout: https://www.youtube.com/watch?v=NtYfilRaHpc
("Noctis IV CE", Eric Warncke, 22:05, uploaded 2015-09-12).
downloaded with yt-dlp to /tmp only (video not committed),
110 interval frames every 12 s + 12 scene-change frames extracted
to docs/frames/ (interval/scene/key dirs gitignored, contact
sheets + key sheets kept: docs/frames/contact-*.jpg,
docs/frames/keysheet-*.jpg). timestamps below are approximate
(frame n ≈ (n-1)×12 s). the game runs windowed on a windows
desktop in the video; ignore the desktop/taskbar frame.

context: oz's verdict on our current panels — crisp at distance,
works and is visible, but "too clean... feels like something fake
superimposed into it." this doc is the evidence for the panel
material pass: what the original actually looks like in motion,
and the concrete deltas to ours.

## what the frames show

### text is not on a panel. text is on the glass, in the room.

- there is no black rectangle, no bezel, no recessed panel for the
  main display. menu text floats directly over the window and the
  space/planet behind it (f-004 ~0:36, f-015 ~2:48, f-034 ~6:36).
  "UNKNOWN STAR / CLASS S04" spans the full width at the top;
  menu rows (FLIGHT CONTROL / ONBOARD DEVICES / PREFERENCES /
  DISABLE DISPLAY / EXTENDED) sit mid-frame; the selected row is a
  dark translucent bar behind the glyphs, nothing more.
- glyphs are enormous — a menu row is ~1/12 of frame height,
  status word (TRACKING / IGNITION / CHARGING / STANDBY /
  APPROACH / PITCH - R) bottom-right is bigger still. distances
  ("0.00 L.Y. / 0.00 DYAMS") bottom-left, same scale.
- text is uppercase, wide-spaced, soft-edged with visible halation:
  letters bloom into the background, edges are dither, not vector.
  color is not fixed phosphor green — it takes the local tint:
  pink-white near one star (f-004), pale blue (f-006 ~1:00),
  cyan-teal (f-032 ~6:12), lavender (f-091 ~18:00). secondary info
  text is a dimmer/yellower shade of the same family, overlapping
  the planet and each other without apology (f-015, f-016).
- layers overlap constantly: menu over planet over info text over
  stars. legibility comes from size and brightness, not from
  background contrast boxes.

### the whole room is one tint

- interior is monochrome per location: pink-grey (f-001 ~0:00),
  deep blue (f-006), saturated teal (f-032, f-044 ~8:36,
  f-063 ~12:24, f-066 ~13:00), lavender-purple (f-091), pale
  violet (f-071 ~14:00, f-075 ~14:48). walls, floor, ceiling,
  text, and the light itself are all the same hue family; only
  value separates surfaces. star tint is not an accent, it is the
  entire material.
- light pools blow out to white: dome ribs and bowl rim go
  near-white where light hits (f-001, f-009 ~1:36, f-066), wall
  panels near the window wash out (f-057 ~11:12, f-063). contrast
  is extreme — deep shadow next to blown highlight, little
  midtone detail.
- surfaces are faceted and subdivided: depolarized hull reads as a
  grid of large tinted glass panes with dark seams (f-057);
  ordinary walls show broad flat facets at slightly different
  values, no trim, no molding, no panel frames.

### screens are small, dark, and mostly empty

- the right-wall trio reads as small black rectangles inset in the
  tinted wall (f-001, f-044, f-063, f-091), roughly square,
  together spanning maybe a third of the wall. content is tiny
  dim text or nothing; one screen shows a starfield. they do not
  glow, they do not dominate, and at most angles they are just
  dark holes in the wall.
- full-screen modes exist but are still diegetic screens:
  landing map is a teal pixel map filling the view with crosshair
  and "T1 LQ 253:088" readout (f-036 ~7:00, f-094 ~18:36);
  goesnet output is a full-frame dense blue text dump, tiny
  monospace columns (f-070 ~13:48).

### dome, bowl, orb

- capsule dome (top) and bowl (bottom) are ribbed grids — dark
  meridian ribs over bright tinted glass (f-001, f-009, f-066).
  the dome occupies the top of the frame like a ceiling made of
  window; the bowl mirrors it in the floor. between them, the
  fuel orb is a bright white dithered sphere, pixel-noise
  textured, roughly head-to-torso sized in frame, visibly
  sparkling (f-001).
- on the surface the capsule is a ribbed egg/dome sitting on the
  ground (f-082 ~16:12, f-110 ~21:48), dark with pale ribs —
  same grid language as the interior dome.

### window and bulkheads

- the window is not a clean whole-wall opening: it is a
  horizontal slit/trapezoid between thick tinted bulkheads
  (f-006, f-008 ~1:24, f-032, f-053 ~10:24). you see space
  through a slot; above and below it is hull, and the display
  text lives on that hull/glass band. pitch arrows (<- / ->) are
  big glowing glyphs floating at the window edges (f-012 ~2:12,
  f-053, f-071).
- looking along the wall, the room reads as a long low hall with
  the window slot running its length; the far end is a small dark
  screen rectangle (f-006, f-084 ~16:36).

### visor rim

- thick brown/gold frame around everything, corner lights,
  top rim: "EPOC 6012 · 1000.176.xxx" plus hotkey hints
  (6>SET REMOTE 7>START VIMA 8>SET LOCAL 9>DEPLOY SUR...),
  bottom rim: "GRAVITY 1.000 FG · TEMPERATURE +61.7°F ·
  PRESSURE 1.000 ATM · PULSE 117 PPS". small caps bitmap font,
  tinted with the room. the rim is chunky — a helmet, not a
  hairline.

### flight, surface

- planets fill the window, mottled/dithered surface, star flare
  with long radial spikes, ring as a dotted line (f-002/f-003
  contact-1, f-034, f-072 ~14:12 purple planet). drive/approach
  is text phases + ghosting, no streak tunnel.
- surface: noisy dithered terrain, grey-teal, heavy texture
  grain, low horizon, dark sky (f-080 ~15:48, f-095 ~18:48,
  f-101 ~20:00). critters are dark low-poly shapes inside a
  wireframe selection box (f-106 ~21:00, f-109/f-110). nothing
  is clean; the grain is the material.

### overall softness

- every edge is soft: 320×200 indexed palette, dither blends,
  whole-frame blur, video compression on top. there are no crisp
  lines anywhere in 22 minutes. color count per frame is tiny —
  one hue family plus black plus white.

## deltas vs our current build

ours now (2026-12-28): wide landscape panels recessed into walls
with molding frames, p4 phosphor green (#4dff73-ish) on pure
black, BigBlueTerm crisp at native render, subtle crt shader,
whole-wall front window with display relocated to left wall,
trio wide panels right wall, grey-blue walls, star tint as
ambient accent, orb warm orange in a faint net, ceiling 2.72 m,
decoration stripped.

| element | video | ours | delta to close |
|---|---|---|---|
| main display | text on glass over space, no panel, full-width, huge | black panel on side wall, contained | remove the black rectangle for main display; text floats on window band, full width, 2-3× larger |
| text color | local tint (pink/blue/teal/lavender), halation bloom | fixed p4 green, crisp | text color = star tint family; soft bloom/halation into background; uppercase, wide tracking |
| selection | dark translucent bar behind glyphs | boxed highlight on black | translucent dark bar, no border box |
| room tint | whole room one hue, saturated, blown highlights | grey-blue + tint accent | tint is the material: walls/floor/text one family, value-only separation, highlights blow to white |
| trio screens | small dark near-square holes, dim tiny content | wide glowing panels 3.49×1.40 m | shrink trio, darken, content dim/small; they are not the show |
| window | horizontal slot between thick bulkheads, text on the band | whole-wall open window, nothing on it | slot window with bulkhead bands above/below carrying display text (oz call: whole-wall was his direction; video says slot — reconcile) |
| dome/bowl | ribbed grid, bright glass, dark ribs, frame-filling | faint glass cap + flattened bowl, rim ring | ribs back, darker and denser; dome/bowl glass tinted bright; they should read as structure |
| orb | white dithered sparkling sphere, center, big | warm orange smooth sphere, smaller, high | white/pale, noise-dither texture, sparkle, lower/central |
| visor rim | thick tinted frame, epoc+hotkeys top, gravity/temp/pressure/pulse bottom | rim text lines only, frame removed | chunky tinted rim returns with epoc + readouts |
| status/distances | huge, bottom corners, tinted | prompt/status small hud text | status word + ly/dyams huge in-world corners |
| softness | dither + blur everywhere, tiny palette | native crisp, crt subtle | palette-ramp quantization + dither + slight whole-frame softness as a render mode; crisp text was oz-approved for readability — softness must not re-break it |
| planet/flight | mottled dither planet fills window, spiked flare, ghosting | flat-shaded planet, streak tunnel | dither/mottle planet shading, flare spikes, frame-decay drive |
| surface | grainy dither terrain, wireframe-box critters | not built yet (2b) | grain is the material; critter selection wireframe box |

## material pass, concrete

1. main display: kill the panel. text plane = window band,
   transparent background, glyphs tinted by star, halation via
   blurred copy behind glyphs, selection = translucent bar.
   trio keeps small dark screens; goesnet/landing full-screen
   modes stay diegetic screens.
2. tint system: one hue family per star class drives wall/floor/
   ceiling/text/rim; saturation up; highlight rolloff to white.
   p4 green becomes one tint among many (the green-star case),
   not the house color. BigBlueTerm stays, uppercase + tracking.
3. dome/bowl ribs return as dark meridian grid over tinted
   glass; orb white dither-noise sphere.
4. visor rim chunky again: epoc, hotkeys, gravity/temp/pressure/
   pulse, corner lights, tinted.
5. optional softness mode: palette quantization + dither +
   box blur, default subtle; readability gate is oz eyeball.

open reconciliation for oz: whole-wall window (his 2026-12-28
direction, shipped) vs slot window with display band (video).
the text-on-glass look needs the band; a whole-wall window with
floating text is the hybrid if he wants both.
