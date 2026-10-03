# v2.1 changes (product owner, 3 October 2026)

These override the GDD v0.2 and the v2 plan wherever they conflict.

1. **Remove the Village scene entirely** (scene, chapter, art, text, synths, soundscape, save references).
2. **Keep the beginning like the first version (v1)**: the start screen is v1's (title, "A quiet walk. Headphones welcome.", Begin), restyled in the cosmic palette, without the well. The journey starts at v1's **forest trailhead** with the older traveller and v1's lines: "They say the Miracle is beyond the mountain." / "If you find it, you will know."
3. **Less walking.** The distances between points are too long. Compress every world so the walk between moments is short (targets in §B). Keep each world's beats; move them closer together.
4. **No civilization anywhere.** No buildings, houses, towers, castles, villages, windows, lanterns, aqueducts, ruins, arches, bridges, fences, signposts, benches, built stone steps, carved symbols. Replace anything that carries a mechanic with a natural equivalent (e.g. the summit bench → a flat rock; built steps → a natural rocky trail; the valley bridge → stepping stones or a natural rock span; carved stones → plain weathered stones). Small traveller's things that ARE the mechanic may stay: the forest wind chime and the older traveller (a person, not civilization).
5. **The sky is dark blue and purple all the time, with the Milky Way visible and an occasional shooting star**, in every world.
6. **Adjust the theme to match** (palettes, light, UI).
7. **The first world is v1's Forest.** The owner liked v1's forest better: not too many trees, and the tall rounded rock pillars ("the mountains") in the background looked nice. Copy v1's **objects and their relative positions** (from `git show bdb29ac:tools/art/forest.py` and v1's `docs/screenshots/forest-walk.png` / `docs/art-previews/forest.png`), compressed for less walking, but with the new dark-blue cosmic sky. Drop v1's stone lantern (rule 4).
8. **Dark blue sky does not mean night.** The game must match the app's cosmic theme; make the sky dark blue without making it a night scene.

## A. The "cosmic day" look (rules 5, 6, 8)

- **Sky**: deep navy at the top (≈ `#0d1748`–`#141c5e`) through indigo/violet (≈ `#2c2a7c`–`#4a3592`) to a **luminous horizon band** in the world's accent colour (forest: soft peach-gold with a touch of teal; lake: rose-lilac; mountain: peach-gold; valley: pale periwinkle; Silent Sky: the deepest, almost no band; clearing: violet-peach). The horizon band is bright: it is what makes it read as day.
- **Milky Way**: a soft diagonal band of lavender/cyan dust with dense fine stars and faint dark dust lanes, clearly visible but gentle, like the app's cosmic artwork. Sparse stars elsewhere in the upper sky, twinkling at runtime.
- **Shooting stars**: an occasional short, soft streak in the upper sky (random, roughly every 25–60 s), shared by every world. None with reduced motion.
- **Not night**: the land is lit as if by bright, diffuse skylight plus a low warm glow (a sun or bright glow near the horizon is welcome). Ground and foliage stay saturated and mid-to-high in value (fresh greens, blossom pink, warm earth, pale stone), with warm rim light on edges and soft shadows. No moonlit grey-blue wash, no darkened land, no lit windows. Clouds near the horizon are lit warm from below; higher clouds are thin and translucent so the stars show through.
- Cyan stays an accent around clues; warm ivory stays the recurring light.

## B. Walking targets (world width in design px; was → target)

forest 4400 → ~2600 · lake 3200 → ~2200 · mountain 4400 → ~2600 · valley 3300 → ~2500 (keep the loops readable) · sky 3200 → ~2000 · clearing 2800 → ~1800.
Rule of thumb: from any beat to the next should take ≤ ~10–12 s of walking at the traveller's speed (150 px/s).

## C. How to apply the cosmic sky to a world (v2.1 foundation, 3 October 2026)

The forest is the reference world: `tools/art/forest.py` (art), `src/scenes/ForestScene.ts` (scene). Look at it first (`python3 tools/gen-art.py forest`, then `?scene=forest`). Everything below is shared and already in place; a world agent changes only their own world's files (plus their fallback entry in `src/data/worlds.ts`, see 5).

### 1. The sky layer: `cosmic_sky()` in `tools/gen-art.py`

```python
sky, cosmic = cosmic_sky(
    W=VW,                  # the sky layer is fixed (scrollFactor 0): keep 1280
    accent='lake',         # a COSMIC_ACCENTS key (forest, lake, mountain, valley, sky, clearing) or a dict like one
    horizon=455,           # y where your far land meets the sky (the band is brightest here)
    band=300,              # height of the luminous band above the horizon (default: the accent's 'height')
    sun=(1010, 410, 24),   # optional low sun / glow (x, y, r), at or just above the horizon; or None
    milky={'x0': -60, 'y0': 250, 'x1': 1340, 'y1': -20, 'width': 200, 'strength': 1.2},  # True / False / dict
    clouds={'high': [(cx, cy, w), ...], 'low': [(cx, cy, w, h), ...]},                    # True / False / dict
    stars=1.0,             # density of the sparse stars outside the Milky Way
    seed='lake-sky',       # deterministic output
    twinklers=36)          # how many of the brightest stars twinkle at runtime
out['sky'] = sky
layout['cosmic'] = cosmic  # write_world() copies it into layout.json; the runtime reads it
```

What it paints (no filters; ~90 KB; rasterizes in ~30 ms): the shared top `COSMIC_TOP` (navy `#0d1748` → `#141c5e` → indigo `#2c2a7c` → violet `#4a3592`), then the world's band from the violet down to the horizon, a soft second tint on the side away from the sun, a soft diagonal Milky Way (faint halo, lavender veil, cyan edge, pinkish-ivory core, short broken dust lanes, dense fine stars in clumps), sparse stars fading out above the band, the low sun's glow spreading along the horizon, thin translucent high wisps, low cloud banks lit warm from below, and luminous air on the horizon line. `cosmic` = `{horizon, band, stars: [[x, y, r], ...], milky: [x0, y0, x1, y1]}`.

Recommended accents (`COSMIC_ACCENTS`, band colours from the violet down to the horizon):

| world | band (top → horizon) | glow (sun, cloud undersides) | second tint | default band |
|---|---|---|---|---|
| forest | `#6c4b9e #b27aa6 #e9a98e #ffd49e #fff0cc` soft peach-gold | `#ffd9a2` | teal `#8fe2cf` | 230 (forest uses 310) |
| lake | `#6a4aa0 #a676b8 #da9cc6 #f5c3d6 #ffe6ec` rose-lilac | `#ffcadb` | `#b6b0f2` | 220 |
| mountain | `#6e4a9a #bd7a9c #f0a98a #ffcf96 #fff0cf` peach-gold | `#ffd59c` | `#f6b4c4` | 240 |
| valley | `#4f4aa8 #7779c6 #a3ace6 #c9d3f6 #eef0ff` pale periwinkle | `#e2e6ff` | `#a8d8f0` | 210 |
| sky (Silent Sky) | `#3c3088 #4c3a92 #5e489c #7a5ea8 #9c80b8` deepest, almost no band | `#d2b2dc` | `#6e7cc8` | 140 |
| clearing | `#6a3f9a #a66aa8 #df9aa2 #ffc79c #fff0d8` violet-peach | `#ffd3a8` | `#c8a4f0` | 230 |

Placing it (learned on the forest):
- **Make the band visible.** Tall land (pillars, peaks, big trees) hides the lower sky. Set `horizon` to your far ridge and raise `band` until the bright part shows between the land shapes (forest: horizon 452, band 310). The band is what makes it day.
- **Route the Milky Way through open sky**, usually the top ~250 px (forest: from (−60, 250) to (1340, −20), width 200, strength 1.2). It sits behind every land layer.
- Low clouds only just above the horizon; high wisps few and thin. A sun is optional; half-hidden by the far land is good.
- No sunbeams across the starry sky: light shafts start under the canopies (forest: y ≥ 280).
- Don't add a second painted star field, a blur filter or a dark overlay on the sky.

### 2. The land: cosmic day, not night

- **Values mid to high, colours saturated**: fresh greens (forest `gr_m #4ea866`, `gr_l #8ecf74`, `leaf_m #3e9473`), blossom pink (`bl_m #ea8cc0`, `bl_l #ffb9d3`), warm earth paths (`#e6c6a0`, `#f8e6c4`), pale stone.
- **Two light sources**: the warm horizon / low sun on one side (keep `sun=1`, right, like the forest) and the deep-blue sky above. Lit planes take the band's warm colour (forest pillars: `rock_m #f2bca6`, caps `#ffe4cc`); shade sides take the sky's cool lavender-violet (`rock_d #8f80c4`, `rock_dd #7166b0`).
- **Warm rim light** on sun-side edges: `trunk_l #d08a62`; a thin `#ffd9a8` rim on hero trunks.
- **Shadows cool and soft**: violet-blue (`#2e2a62`–`#3d3a8a`) at 0.25–0.35 alpha. Never grey, never black.
- **Atmospheric perspective toward light**: far layers mix toward a luminous haze of the band's lower colours (forest `F_HAZE #fde2cc`, far pillars `#f2d2d6`): far ~0.55–0.7, mid ~0.3–0.4, near ~0.1. Mist is that haze (luminous) with `vband` alpha ≤ 0.6, never grey.
- **Water mirrors the sky**: a thin luminous line at the far edge, then lilac → deep blue with a few star dots (forest `f_brook`).
- Avoid: dark silhouettes against the sky, moonlit grey-blue land, darkened washes, lit windows, lanterns or anything built (rule 4), stars below the band, heavy blur.

### 3. The runtime cosmic sky (`src/core/CosmicSky.ts`)

Every `WorldScene` already has it (created after the layers, drawn between the sky layer and the far layer at depth 2):
- **Twinkle**: the stars in `layout.cosmic.stars` breathe gently (static with reduced motion). No `cosmic` in layout.json (old skies) → no twinkle.
- **Shooting stars**: a short soft streak every 25–60 s (first after 10–30 s), in the upper sky (sky-layer x 470–1160, y 26–170, so never over the chapter title or the pause button), only along paths where the sky is open at that moment (a coarse skyline of the land layers, ~10 ms once). None with reduced motion. Silent, no caption.

```ts
// per scene (all optional; `false` opts out)
protected override cosmic: CosmicOpts = {
  twinkle: 1,              // 0..1 (0 = off)
  shootingStars: true,
  every: [25, 60],         // seconds between random ones
  first: [10, 30],         // seconds before the first
  area: { x0: 470, x1: 1160, y0: 26, y1: 170 },   // sky-layer px (= screen px at the base zoom)
  depth: 2,
  tint: 0xf4f6ff,
};
this.cosmicSky?.shootingStar({ x?, y?, dir?: 1 | -1, len?, dur? }): boolean  // now (false: reduced motion / one crossing / no open sky)
this.cosmicSky?.defer(seconds)          // postpone the next random one
this.cosmicSky?.skyOpen(x, y): boolean  // is the sky open at this sky-layer point?
this.cosmicSky?.landTop(x): number      // the land's top at a sky-layer x right now (down to y 480; the lake's sun glitter uses it)
this.cosmicSky?.shown / .recent         // shooting stars shown so far / their last paths (checks)
```
A scene with its own shooting stars calls `this.cosmicSky?.defer(20)` when it shows one (SkyScene does). If a scene twinkles the same painted stars itself, set `twinkle: 0`.

### 4. Light and theme defaults

- `this.wash` is now an **airglow** (`engine:airglow`): nothing over the upper sky, a soft lift over the horizon and the land, tinted `layout.tint.ambient`, alpha **0.2**. `this.vignette` is tinted `layout.tint.shadow`, alpha **0.2**. Use a warm ivory from your band for `tint.ambient` (forest `#ffe9d2`) and a cool violet for `tint.shadow` (forest `#2e2a62`). Don't push the vignette past ~0.25 or tint it near black; revisit the old `wash` / `vignette` overrides in your scene (lake 0.12 / 0.4, valley 0.12 / 0.42, sky 0.06 / 0.3, clearing 0.22 / 0.26) and any `setBackgroundColor` (default now `#141c5e`).
- UI palette (overlay.css `:root`): `--navy #0d1748`, `--navy-2 #141c5e`, `--indigo #2c2a7c`, `--violet #4a3592`, `--horizon #ffd9a2`; the veil is deep blue with a luminous horizon; ivory text, cyan only around clues, warm ivory for the recurring light (unchanged).
- `?debug=1` shows `load N ms` (layout + layer rasterization). Forest: ~90 ms at Q 1, ~190 ms at Q 2 (the old 4400 px forest: ~350 ms at Q 2).

### 5. Layout and walking

- Compress to the §B width; every beat ≤ ~10–12 s of walking (150 px/s) from the next. Forest (2600): spawn 150 → older traveller 470 → brook light 1150 → chime 2140 → exit 2510.
- Mirror `layout.json` (width, spawn, exit, tint, points) in your world's fallback in `src/data/worlds.ts` (`?art=0` uses it). The forest's point type shows the pattern.

### 6. Foundation changes in v2.1 (for reference)

- The Village is gone: `JOURNEY` starts at the forest (`JOURNEY[0]`); a saved chapter `'village'` continues at the forest and `village-*` discoveries are dropped (`core/Save.ts`). The first-move hint shows in the first chapter.
- Start screen = v1's (title, "A quiet walk. Headphones welcome.", Begin; Continue / Begin anew with a save) as a translucent cosmic sky with a soft Milky Way over the live trailhead.
- The forest begins with v1's older traveller (`FOREST_TEXT.npc`), who greets the traveller as they come near and says the second line if they stay; Talk repeats.
- Known gaps for the world agents: the lake and valley art still contain villages / castles / an aqueduct (rule 4), and their skies, widths and light overrides are the old ones.

## v2.1 integration notes (3 October 2026)

All six worlds are integrated; the journey plays forest → clearing in one continuous run (fresh save, no `?scene=` jumps) with no console errors.

### Fixes
- **Fallback layouts** (`src/data/worlds.ts`) mirror every `layout.json` (width, band, spawn, exit, tint, points): lake 2200 / exit 2060 (shore 360–690, six stones 800–1500, standing rock 480, landing 1690, `sunX` 860), mountain 2600 / 2520, valley 2500 / 2410, Silent Sky 2000 / 1900 (overlook 960, small overlooks 520 / 1420, horizon 448), clearing 1800 (tree 700, seat 822, pool 1210); every tint is the world's warm ivory over `#2e2a62`. `LakePoints.farLantern` is gone: `farMarker?: Pt | null` (the far bank's glowing flowers, {1745, 556}) is typed and read directly by the lake (also dropped from `tools/art/lake.py` / `layout.json`). `?art=0` plays the whole journey.
- **Chapter copy** (`src/data/chapters.ts`): every screen-reader description describes the v2.1 look and nothing built (no ribbons, lookout, cloudy dusk, golden light or night sky). No civilization words are left in the player-facing strings of `src/data/` and `src/scenes/` (the only hit, "footsteps", is not built steps).
- **Overlay**: the hint's soft dark backdrop (`#hint-wrap::before`) was always painted, a smudge at bottom centre in every world; it now shows only while the hint line or Show the way is up and fades with them. NPC lines sit above the Talk prompt (they overlapped at the trailhead). `clue(text, { hold: true, high: true })` places a held line in the upper sky. A chapter's clue line no longer carries over into the next chapter (`overlay.clueClear()` when a world ends: the forest's line was still showing over the lake's title after walking straight on).
- **Lake**: the hint timer starts at the shore (`nearPad` 40: from x 320; the spawn at 140 was inside the old 260 px radius). The sun glitter on the water fades with the sun as it sinks behind the far-bank rise at the end of the walk (`CosmicSky.landTop(x)`, the land's top at a sky point, now read down to y 480).
- **Valley**: the doubles read on the daylight meadow (a deeper blue halo under the dotted outline, a stronger glow and aura, body alpha 0.68–1.0 instead of 0.62–0.98, distance fading from 0.78 instead of 0.62) and stay translucent; the quiet figure's light on the rock is a normal-blend pale-blue pool under the additive core (it vanished on the bright stone); "Not every thought is a path." is held in the upper sky so the opened path (ledges, lower path, stepping stones) stays in view, also on 844×390 touch (the Phase 3 issue of the first tap only dismissing the line is gone).
- **Shooting stars**: counted in a 3-minute idle run per world (`cosmicSky.shown`, `cosmicSky.recent`): forest 5, lake 4, mountain 5, valley 5, Silent Sky 4, all inside x 470–1160, y 26–170 (clear of the title and the pause button). The clearing had **none**: the great tree's canopy covers the whole default area, so no path was ever open. The clearing now uses the open sky beside the canopy (`area` x 60–1200, y 110–222, below the title and the pause button even at the ending's 1.12 zoom): 1 in 3 minutes at the trailhead (left of the canopy), 3 in 3 minutes at the tree (right of it), and one crossed the sky during the invitation in the final run. Reduced motion: none (`shootingStar()` refuses; 0 in a 75 s reduced-motion idle run on the mountain).
- **Clearing art**: two haze bands started at full strength and drew hard straight lines across the shore and through the near cypresses and groves; they ramp in now. The trail ended in a visible straight edge before the tree; it now ends where its fade reaches zero.
- **PWA**: the icons were precached twice (`includeAssets` and the glob): 41 → 36 entries, 2084 → 1983 KiB.

### Checks
- **One continuous run** (fresh save, 1280×720; `tools/shot.mjs` driving the game: walk, the verb, walk on): start screen → forest trailhead (both of the older traveller's lines) → Listen at the chime → lake Sit, settle, crossing → mountain, Sit on the flat rock → valley, one loop ("This stone again."), Sit → Silent Sky, Look up → clearing, Sit, the ending → Stay in the clearing. Time from Begin to each chapter: lake 33 s, mountain 58 s, valley 104 s, sky 145 s, clearing 169 s, invitation **194 s**, Stay 201 s (per world: forest 32, lake 25, mountain 45, valley 42, sky 24, clearing 25; ~37 s are screenshot pauses, ~4.4 s per veil). All six discoveries saved, `finaleSeen`, `after`. No console errors.
- Reload mid-journey (lake, after the settle) → the start screen offers "Continue / Lake of Reflections" → the lake with the stones up and the exit open. An old save with `chapter: 'village'` and `village-well` → "Continue / Forest of Whispers" → the forest (`village-well` dropped, `forest-chime` kept, exit open).
- Reduced-motion journey: the same route, 189 s to the invitation, no shooting stars, no errors. `?art=0` journey (placeholder art, fallback layouts) with the same coordinates: 196 s to the invitation, no errors.
- 844×390 touch (tap-to-walk, the labelled action button): forest trailhead → Listen → the lake; valley entry → hub → east turn → back (loop) → Sit → the opened path, stepping stones → the plateau; clearing → Sit → the invitation → Stay. The held valley line sits in the sky above the opened path.
- `?meditation=fail`: "The meditation couldn’t open." with Try again (fails again, same choice) and Stay in the clearing (warm clearing, saved `after`). `?return=clearing`: the warm clearing, traveller at the stone, no replay, no choice.
- `npm run build` passes; `vite preview`: the service worker activates and controls the page after a reload, precache **36 entries / 1983 KiB** (forest, traveller, common, shell), later worlds land in the `quest-worlds` runtime cache; `dist/` 6.0 MB, JS 1.43 MB (399 kB gzip). No errors.

### Remaining issues
- **Mountain climb** (art): the trail's regular rock ledges, each with a rounded riser and a rock under its front edge, still read a little like a terraced stone stair from a distance (`tools/art/mountain.py`, ledges). A looser, less regular rhythm (fewer, uneven rises, more grass over the risers) would read more clearly as a natural rocky trail.
- **Forest chime ribbon**: after the chime rings, a pale cloth ribbon tied under it streams toward the exit (the visual direction cue). It is part of the chime (allowed by rule 4), but the owner asked for "no ribbons" on the mountain; worth a quick yes / no.
- The clearing's shooting stars are rarer than elsewhere (1–3 in 3 minutes, beside the canopy) because the great tree fills most of the upper sky.
- Valley and forest pillars have narrow vertical crevices; at small size a few could be read as slit windows (same style as the forest reference).
- Timing: the straight run is ~2.6 min of play without the screenshot pauses; real play will be longer but probably below the GDD's 15–25 minutes (time it with first-time players).
- From Phase 3, still open: after a chapter transition keyboard focus lands on the Pause button, not on the new chapter's first action.
