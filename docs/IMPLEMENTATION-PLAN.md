# The Quest for the Miracle — Implementation Plan

Source: `docs/GDD-v0.1.md` (Miracle of Mind, PWA concept). Visual references in `docs/reference/`.
Plan drafted by Fable; per user instruction (2026-09-29) **all design, art and implementation is done by Opus 5.5 agents**, which may revise this plan.

## 1. Decisions

| Decision | Choice | Why |
|---|---|---|
| Engine | **Phaser 3.90.0** + TypeScript + Vite 8 | Mature API, documented PostFX pipelines (water ripple), `load.svg`. Phaser 4 (4.2.1) is a later upgrade candidate once the slice is proven. |
| PWA | `vite-plugin-pwa` (workbox) | Installable, precache core + Forest; later worlds lazy-loaded. |
| Art | **Vector SVG layers, procedurally generated** by `tools/gen-art.py`, rasterized in-browser at a device-tier scale | Resolution independent, tiny downloads, easy to re-tune palettes; painterly "layered silhouette + atmospheric haze" look matches the reference's calm, spacious feel without a 3D pipeline. |
| Character | Small vector traveller, **puppet-style animation in code** (bob, sway, leg swing) over 4 SVG walk poses + idle + sit | Tiny on screen; subtle procedural motion reads better than 8 hand frames. |
| Audio | **Procedural Web Audio** (no audio files in v1): wind/noise beds, bird chirps, water lapping, bell/chime, footsteps, sparse pad drones | Zero download, fully controllable ducking for the stillness mechanic, easy per-world sparseness. Real recorded audio can replace individual synths later. |
| UI | DOM overlay (HTML/CSS) above the canvas for clue cards, hints, settings, touch controls | Accessible, crisp text, trivial to style; canvas stays pure world. |
| World units | 1280×720 "design px". Camera zoom `Q` ∈ {1, 1.5, 2} by device tier; SVGs rasterized at `Q`; wide layers sliced to ≤ `maxTextureSize` | Crisp on desktop, memory-safe on phones. |
| Perspective | Side-on with a shallow walkable band (±40 px vertical), depth-sorted by y | "Shallow 3/4" feel from the GDD with trivial collision. |

## 2. Scope of this build (vertical slice = GDD M1 + M2)

Scenes, in order: **Trailhead (inside Forest scene) → Forest of Noise → Lake of Reflections → Clearing (temporary finale + handoff)**.

Exit criteria (GDD): walk for a minute, stop for three seconds, see the world respond, want to know what else it hides. Stillness must feel discovered, not like a freeze.

Not in this build: Mountain, Valley, Silent Sky, real meditation handoff (a stub emits a `miracle:handoff` event and opens a configurable URL).

## 3. Architecture

```
src/
  main.ts                  Phaser game config, device tier (Q), scene list, PWA registration
  core/
    DeviceTier.ts          picks Q + particle density + reducedMotion from GPU limits / DPR / prefers-reduced-motion
    SvgLayerLoader.ts      loads an SVG, rasterizes at Q, slices into ≤maxTextureSize textures, returns keys
    Parallax.ts            builds layers from layout.json (scrollFactor, depth, tint) and adds fore/near/mist
    Stillness.ts           tracks input+velocity; emits still:start / still:progress(t) / still:end; per-scene thresholds
    Player.ts              puppet traveller: input → velocity, band clamp, walk/idle/sit poses, footstep events
    Input.ts               keyboard (WASD/arrows/E/Space) + touch joystick + tap-to-move + interact button
    CameraRig.ts           lerp follow, look-ahead, vista zoom-out, finale zoom-in
    Particles.ts           petals, fireflies, mist puffs, stars, light orbs (density from DeviceTier, respects reducedMotion)
    WorldScene.ts          base scene: load layout+layers, build parallax, player, camera, stillness, ambience, exits
    Interactables.ts       prompt zones (E / tap), NPC lines, chime, stones
  audio/
    AudioDirector.ts       Web Audio graph: master → music/ambience/sfx buses; unlock on first gesture; ducking API
    synths/                wind.ts, birds.ts, water.ts, bell.ts, footsteps.ts, pad.ts, signatureTone.ts
  ui/
    Overlay.ts             DOM layer: start screen, clue card, hint line, prompt, settings, final CTA, captions
    TouchControls.ts       joystick + interact button (pointer events)
  scenes/
    BootScene.ts           tier detection, font/UI init
    ForestScene.ts         trailhead + sound-trail puzzle
    LakeScene.ts           settle-the-water puzzle (reflection + ripple PostFX)
    ClearingScene.ts       temporary finale: motifs converge, inner glow, CTA, post-handoff warm state
  data/
    worlds.ts              typed loader for public/assets/<world>/layout.json
    lines.ts               NPC lines, clues, hints
public/assets/             generated art (see ASSET-CONTRACT.md)
tools/gen-art.py           art generator (pure python, no deps)
```

### Stillness (signature mechanic)
- `Stillness` samples every frame: `moving = |vx|+|vy| > 2 || inputActive`. `stillFor` accumulates when not moving; resets on movement.
- Emits `still:progress(t)` where `t = clamp(stillFor / threshold, 0, 1)`; `still:start` when `stillFor > 0.35 s`; `still:reached` at threshold; `still:end` on movement.
- Never announced. Worlds map `t` to visuals/audio: petal speed ×(1−0.7t), ambience gain ×(1−0.6t), hidden lights alpha=t, fog alpha (1−t·0.5), reflection sharpness = t.
- Hint escalation timer per puzzle zone: world cue (0 s) → stronger world cue (12 s) → one line of text (25 s, e.g. "Let the water settle."). Timer resets when the player leaves the zone.

### Puzzles in the slice
1. **Forest — sound trail.** Ambient noise is dense (birds, rustle). Two false glimmer clusters (fireflies) off-path. When still ≥ 2 s: ambience ducks, a faint bell becomes audible, panned toward the wind chime near the exit; light orbs briefly trace the way. Ring the chime (interact) → tone travels as an expanding light ring, mist at the exit parts, clue card: *"Some things are heard only when everything else becomes quiet."*
2. **Lake — settle the water.** Path ends at the shore. `disturbance` rises with movement near water (ripples spawn at feet), decays when still. The reflection layer (flipped sky/mid layers under a ripple PostFX) sharpens as disturbance → 0. After ≥ 4 s still in the shore zone: star-lights appear *in the reflection* forming a line, then stepping stones surface with a glow → cross. Clue: *"What you seek becomes visible when you stop chasing it."*
3. **Clearing — stop searching (temporary finale).** No objective, nothing to interact with. Keep moving → world waits. Still ≥ 5 s → petals, orbs, stars, mist drift **inward** toward the player, the signature tone (first heard faintly in the Forest) plays fully, a warm glow grows inside the character, HUD fades to *"The Miracle was never somewhere else."* then *"Experience it."* (CTA). After the stub handoff, return in warmer light; free wander; one "Return" option.

### Audio design (procedural)
- Buses: music / ambience / sfx with independent gains (settings UI).
- Forest: wind (bandpassed noise, slow LFO), leaf rustle (tied to movement), random bird chirps (frequency sweeps), faint signature tone every ~25 s at −24 dB (only audible when ducked).
- Lake: water lapping (lowpassed noise, slow AM), sparse pad (two detuned sines, lowpass, 20 s chord cycle), no birds.
- Clearing: near-silence, a single sustained pad note, signature tone full on reveal.
- Footsteps: filtered noise bursts, material per zone (grass / dirt / stone), rate from speed.
- Starts only after the start-screen tap (mobile autoplay policy). Captions in the DOM overlay for meaningful cues ("a faint bell, to the east").

### Performance budget
- 60 fps on a modern phone at Q=1: ≤ 8 layer textures per world, ≤ 300 live particles, one PostFX pipeline (lake only).
- Layer memory (Forest, Q=1) ≈ 55 MB VRAM; Q=2 desktop ≈ 220 MB — acceptable.
- Preload the next world's SVGs when the player passes 75 % of the current width.
- `prefers-reduced-motion` → parallax factor eased toward 1, particles ×0.3, no camera zoom tweens.

## 4. Milestones & agent hand-offs

| # | Work | Owner | Done when |
|---|---|---|---|
| A | Scaffold: Vite+TS+Phaser, device tier, SVG layer loader with slicing, parallax from `layout.json`, player + input (kb + touch), camera rig, stillness system, procedural audio director + synths, DOM overlay, three scenes wired with **placeholder layers** if art missing, PWA plugin | Opus agent (engine) | `npm run dev` walks a traveller through Forest→Lake→Clearing with placeholders; stillness events fire; audio ducks |
| B | Art: generator + Forest/Lake/Clearing layers, character poses, common particles, `layout.json` per world | Opus agent (art) | SVGs render in browser, palettes match references |
| C | Integration + puzzles: real layers, water reflection + ripple PostFX, sound trail, stepping stones, finale convergence, clue cards, hints | Opus agent (integration) | Full slice playable; GDD success criterion met by self-play in browser |
| D | Polish + verification: mobile controls, loading screen, reduced-motion, captions, PWA install, Lighthouse | Opus agent (polish) | Stable on desktop Chrome and iPhone Safari |

## 5. Risks
- **SVG rasterization time on phones** for 4096-px-wide layers with blur filters → keep blur only on `fore`, use haze tints for distance; measure on a real phone in D.
- **WebGL texture limits** → loader slices wide layers; Q tier picks from `renderer.getMaxTextureSize()`.
- **Stillness misread as a freeze** → world must respond within 0.5 s of stopping (petals slow first), and text hint arrives only after 25 s.
- **Procedural audio sounding cheap** → keep everything quiet, low-passed and slow; treat silence as content (GDD).

## 6. Engine build notes (milestones A + C, 2026-09-29)

Implemented as planned, with these deliberate deviations:

- **Parallax is applied manually, not with `setScrollFactor`.** Every object keeps scrollFactor 1; each layer container sits at `x = D·(1 − scrollFactor)` where `D` is the left edge of the 1280-wide design window. The camera zoom is `Q·z` (Q = raster quality, z = framing zoom). Phaser applies zoom about the camera centre, which misplaces scrollFactor≠1 objects; the manual approach keeps every layer aligned at any zoom. Framing zoom `z` is **1.06 by default, 1.0 for vistas** (stillness ≥ 3 s, chime, lake reveal) and 1.38 for the finale — z never drops below 1, so layer edges are never revealed.
- **SVG tiling** uses the viewBox trick (`core/SvgLayerLoader.ts`): each tile is the same SVG with its root `viewBox` narrowed; tiles are ≤ min(maxTextureSize, 4096) px wide and drawn into canvases (`textures.addCanvas`).
- **Particles** are a small custom sprite system (`core/Particles.ts`), not Phaser emitters, because every mote must slow with stillness and, in the finale, drift inward to the traveller.
- **Reduced motion**: particle counts ×0.3 and speed ×0.6, no camera look-ahead, no vista/finale zoom tweens, slower camera. Parallax factors are *not* eased toward 1 (that would require stretching layers and reveals edges); revisit in milestone D if testers ask.
- **Lake crossing**: stepping stones are spaced wider than the traveller's stride, so the traveller visibly *hops* stone to stone (visual y offset) and settles onto the nearest stone if stopped mid-hop.
- **Forest chime** is dim and has no prompt until the bell has been heard (stillness ≥ 2 s past the trailhead); otherwise the puzzle could be solved without ever being still.
- **Handoff stub**: CTA dispatches `window` event `miracle:handoff`; if `window.MIRACLE_CONFIG.handoffUrl` (or `?handoff=`) is set it navigates there, otherwise it shows a stub veil and returns to the clearing in warm light. "Return" dispatches a cancelable `miracle:return`, then reloads to the start screen (or `MIRACLE_CONFIG.returnUrl`).
- **Node**: Vite 8 wants Node ≥ 20.19 (`.nvmrc` = 22). It runs on 20.17 with a warning, but install with Node 22 so rolldown's native binding is fetched.

### Running

```
nvm use 22 && npm install
npm run dev          # http://localhost:5180 (or: npm run dev -- --port 5180)
npm run typecheck
npm run build && npm run preview   # production build + service worker, port 5181
```

Dev URL params: `?scene=lake|clearing` jump to a world, `?scene=clearing&warm=1` post-handoff clearing, `?debug=1` overlay (fps, stillness timer, position, zoom, motes, lake disturbance), `?art=0` force procedural placeholder art, `?tier=low|mid|high`, `?q=1|1.5|2`. `window.__quest` exposes the game, current scene, audio director and an asset report (svg vs placeholder per file).

## 7. Review notes (2026-09-29)
- Fixed: `loadSprite` dropped the SVG viewBox, so every sprite (traveller, NPC, chime, stones, particles) rendered at 1/(Q·oversample) size in the top-left of its texture — tiny and floating above its shadow. Viewbox is now restored.
- Load time measured in headless Chrome: ~0.6 s per world at Q=1, ~1.1 s at Q=2.
- Dev preview: the parent `Sadhguru/.claude/launch.json` now has a `quest` entry (port 5180).
- Fresh gameplay screenshots in `docs/screenshots/`.
- Next: M3 art lock (texture/variation pass), then Mountain, Valley, Silent Sky; real meditation handoff URL.
