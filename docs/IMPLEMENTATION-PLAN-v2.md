# Quest for the Miracle v2: implementation plan

Sources of truth, in order: `docs/GDD-v0.2.md` (written mechanics govern), `docs/DIRECTION-v2.md` (product owner's intent), concept boards `docs/reference/v2/board-0{1,2,3}-*.png` (mood, palette, landmarks, UI look). v1 docs (`GDD-v0.1.md`, `IMPLEMENTATION-PLAN.md`, `ASSET-CONTRACT.md`) describe the engine we build on.

This folder started as a copy of v1 (`../quest-for-the-miracle`, commit ba1487f). v1 is untouched and stays live.

## 1. What changes from v1

| Area | v1 | v2 |
|---|---|---|
| Story | Search for "the Miracle"; NPC rumours | **The missing star**: a warm light in the village well with no star overhead. It reappears in every world (stream, fireflies, lake, beside the shadow, inside the traveller). |
| Journey | forest → lake → mountain → valley → sky → clearing | **village** → forest → lake → mountain → valley → sky → clearing |
| Names | Forest of Noise, Mountain of Effort, Valley of Doubt | Forest of **Whispers**, Mountain of **Echoes**, Valley of **Thoughts** (+ The Village) |
| Look | Flat pastel vector, lavender everywhere | Board palettes per world (§3): earthy painterly worlds, cosmic accents grow toward the end. Richer shading, warm light, cyan clue accents, deep blue starfields in water and sky. |
| Traveller | Blue hooded cloak | **Terracotta cloak, cream scarf, dark hair, brown satchel** (boards). Same rig and frames. |
| Interaction | Hidden stillness + "E" prompts | Stillness **or** an explicit labelled verb: **Listen / Examine / Sit / Look up / Touch the water / Continue**. Labelled touch button. |
| Reveals | Tied to continuous stillness | `Discovery`: 3 s still in the zone **or** the verb starts it; a visible response within ~1 s; once started it completes and stays (save). |
| Help | Text hint at 25 s | Hint line after ~15 s near an unresolved landmark; **Show the way** after a repeated loop or a Help request; assisted route = same reveal, same ending. |
| Save | none | Checkpoint at each world entrance and each completed discovery (localStorage). Continue from start screen. |
| UI | Settings ✺ | Chapter title card (top left, serif, ornament), round **pause** button (top right), pause menu (Resume, Music / Ambience / Cues, Captions, Reduce motion, Help, Restart chapter (confirm), Exit), ivory serif captions with ornament, pill buttons for the ending. Resume screen after returning from background. |
| Ending | "Experience it." CTA | Beats Settle → Remember → Recognize → Meaning → Invitation; **Begin meditation** / **Stay in the clearing**; failure state "The meditation couldn't open." (Try again / Stay in the clearing); return restores the clearing without replaying the reveal. |
| Accessibility | captions, reduced motion | + screen-reader scene descriptions and an accessible action route per chapter (e.g. "Move to the chime", "Listen", "Continue to the lake"); no colour-only or sound-only cues. |

Non-goals (GDD §11): new character animation sets, 3D, social features, account badges, inventing a meditation script.

## 2. Architecture (additions to the v1 engine)

Phase 1 (foundation) owns all shared files. Phase 2 world agents own only their world's files (§4) and must not edit shared files; if they need a shared change they describe it in their report.

- `src/core/GameState.ts`: `WorldKey` adds `'village'`; journey order + display names live in `src/data/chapters.ts`.
- `src/core/Save.ts`: `save.checkpoint(world)`, `save.discover(id)`, `save.has(id)`, `save.data` (`{ v: 2, chapter, discoveries, finaleSeen, after }`), `save.clearChapter(world)`, `save.reset()`. Storage failures never throw; they set `save.failed` and the UI mentions it only when relevant.
- `src/core/Discovery.ts`: one per reveal. `new Discovery(scene, { id, zone: {x0,x1} | {x,y,r}, verb, stillSeconds = 3, hint, onStart, onComplete, restore })`.
  - Starts on `stillSeconds` of stillness inside the zone, or when the verb's zone is activated, or via `assist()` (Show the way).
  - `onStart` must give a physical response within ~1 s; `onComplete` makes the route permanent; `save.discover(id)`.
  - If the save already has `id`, `restore()` puts the world in its completed state instantly on scene start (no replay).
  - Hint: after ~15 s in proximity while unresolved → `overlay.hint(hint)`; later, and after any `noteLoop()`, the **Show the way** button appears; pressing it (or Help in the pause menu) calls `assist()`.
  - Reduced motion: scenes use short dissolves to the completed state.
- `src/core/WorldScene.ts`: chapter title card on entry; checkpoint on entry; pause/resume; `autoWalkTo(x, y?)` (used by the accessible route and stepping stones); `registerA11y(actions)`; `warmLight(x, y, opts)` = the recurring ivory light (soft halo + slow pulse); `motif()` = the recurring chime motif; tap marker for unreachable taps.
- `src/ui/Overlay.ts` + `overlay.css`: v2 HUD (§1 UI row), styled after the boards: ivory serif text (`Cormorant Garamond`) with a soft dark shadow, thin rule with a small diamond ornament, round outlined icon buttons, outlined pill buttons. `overlay.choice([...])` for the ending buttons. `overlay.describe(text)` for screen-reader scene descriptions.
- `src/audio/AudioDirector.ts`: soundscape `'village'`; `audio.motif(level: 'faint' | 'soft' | 'full', pan?)` = one short original chime motif reused in the forest, lake, summit and finale; buses Music / Ambience / Cues; `pause()` / `resume()`.
- `src/services/meditation.ts`: `openMeditation()` reads `window.MIRACLE_CONFIG.meditationUrl` or `?meditation=`; returns ok/failed. No URL configured → clearly labelled placeholder veil ("The meditation would begin here.") with "Return to the clearing". `?return=clearing` (or event `miracle:return`) restores the clearing after the reveal.
- `src/data/lines.ts`: shared UI copy. World copy lives in `src/data/text/<world>.ts` (owned by the world agent).
- Art: `tools/gen-art.py` keeps shared helpers, traveller and common sprites; every world's builder lives in `tools/art/<world>.py` (forest, lake, clearing are moved there in Phase 1; village is new). `python3 tools/gen-art.py <world>` regenerates one world.
- Verification: `tools/shot.mjs` (playwright-core driving the system Chrome) loads `?scene=<world>`, sends a scripted key sequence, and saves screenshots. Each agent uses its own dev-server port.

Dev params kept from v1: `?scene=`, `?debug=1`, `?art=0`, `?tier=`, `?q=`; new: `?fresh=1` (ignore save), `?solved=<id,id>` (pretend discoveries are done), `?meditation=<url>`, `?return=clearing`.

## 3. Visual language (GDD §10 + boards)

- Painterly, layered side-on scenes: foreground framing, ground, middle distance, sky. More tonal depth than v1: light from one side, warm rim light, atmospheric haze, rich darks in the foreground framing.
- Palettes: **Village** dusk amber and slate blue, warm windows. **Forest** warm earth, sage and moss green, blossom pink, golden shafts. **Lake** dusk lilac and peach sky with clouds, water a deep blue starfield. **Mountain** pale peach / golden hour, cloud sea, snow peak. **Valley** mist blue and slate, evening. **Silent Sky** midnight blue, stars, a warm horizon. **Clearing** violet-peach dusk sky, meadow, lone tree.
- Accents: **cyan** (`#7fe6ff`-ish glow) only around clues (fireflies, mineral threads, doubles, tree veins). **Warm ivory** (`#fff1cf`) belongs to the recurring light. Never a full-screen star texture on every chapter; stars belong to the lake reflection, a few constellations, the Silent Sky and the end.
- Landmarks from the boards: village well; hanging wind chime with a paper slip, stone cairns, stream; lake stepping stones, carved stone with a crescent; summit stone bench, cyan-veined rocks; valley split standing stone with one white flower, signpost, small stone bridge; overlook rocks; lone great tree with a pool.
- The traveller stays small (~46 px) but readable.

## 4. Work split

| Phase | Agent | Owns |
|---|---|---|
| 1 | Foundation | everything shared: §2 systems, HUD, traveller re-skin, split of art builders, chapters/lines, `tools/shot.mjs`, placeholder village scene so the journey runs end to end |
| 2 | Village + Forest | `src/scenes/{Village,Forest}Scene.ts`, `tools/art/{village,forest}.py`, `src/data/text/{village,forest}.ts`, `src/audio/synths/{village,forest}.ts`, `public/assets/{village,forest}/` |
| 2 | Lake | `LakeScene.ts`, `tools/art/lake.py`, `text/lake.ts`, `synths/lake.ts`, `public/assets/lake/` |
| 2 | Mountain | `MountainScene.ts`, `tools/art/mountain.py`, `text/mountain.ts`, `synths/mountain.ts`, `public/assets/mountain/` |
| 2 | Valley | `ValleyScene.ts`, `tools/art/valley.py`, `text/valley.ts`, `synths/valley.ts`, `public/assets/valley/` |
| 2 | Sky + Clearing | `{Sky,Clearing}Scene.ts`, `tools/art/{sky,clearing}.py`, `text/{sky,clearing}.ts`, `synths/{sky,clearing}.ts`, `public/assets/{sky,clearing}/` |
| 3 | Integration (lead) | full playthrough, cross-world continuity (the light, the motif), acceptance checks (GDD §12), build, docs |

## 5. Acceptance (GDD §12)

- Movement and interaction understood in the opening minute; every mandatory route discoverable without sound and without precise timing.
- Lake crossing stays visible after discovery. Valley loops keep progress; the quiet figure can be found without a loop.
- After the valley reveal the doubles keep moving and the exit stays open.
- Hints, Show the way, captions, reduced motion and the accessible route all reach the same story and ending; no focus traps.
- Pause, reload and background/resume restore a valid checkpoint; failed save and unavailable meditation are handled.
- The final light recalls earlier moments without a long explanation.
