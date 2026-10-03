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
