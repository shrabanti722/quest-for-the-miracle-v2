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

## 6. Phase 1 notes (foundation, 2 October 2026)

Everything in §2 is in place; the journey runs village → clearing end to end (`npm run build` passes, no console errors). Forest and lake reveals were converted to `Discovery` as a proof (minimal changes); mountain / valley / sky only persist their solved flag through the save (`mountain-summit`, `valley-path`, `sky-constellation`) and still use their v1 hint escalation. The village is a **placeholder**.

### Shared API for world agents (do not edit the shared files; ask in your report)

```ts
// src/core/Discovery.ts — one per reveal; construct inside setup()
new Discovery(this, {
  id: '<world>-<name>',                       // prefix = world (Restart chapter relies on it)
  zone: { x0, x1 } | { x, y, r },             // stillness zone + hint proximity
  verb?: LINES.verbs.listen,                  // Listen | Examine | Sit | Look up | Touch the water | Talk | Continue
  verbAt?: { x, y, r? },                      // prompt / reach (default zone centre)
  name?: 'the chime',                         // accessible route: "Move to the chime"
  stillSeconds?: 3, hint?: string, hintAfter?: 15, showWayAfter?: 20, nearPad?: 260,
  assistAt?: { x, y? },                       // where Show the way walks first
  ready?: () => boolean,                      // gate for stillness/verb (hints + assist ignore it)
  onProgress?: (t: number) => void,           // 0..1 stillness in zone before start
  onStart: (how: 'still' | 'verb' | 'assist') => void | Promise<unknown>,  // visible within ~1 s; resolve = complete
  onComplete?: () => void,
  restore: () => void,                        // instant completed state (called after setup when saved)
});
d.done / d.resolved / d.state; d.noteLoop(); d.assist(); d.start(how)
// The save is written when the reveal STARTS (a begun reveal always counts as done).

// src/core/WorldScene.ts
this.next                                     // getter from data/chapters.ts — never override it
this.warmLight(x, y, { size?: 90, depth?: 60, pulse?: 0.25, intensity?: 1, period?: 4.6 }): WarmLight
  // light.intensity (tween it), light.setPosition(x, y), light.setDepth(d), light.destroy()
this.motif('faint' | 'soft' | 'full', atX?)  // the recurring chime motif, panned toward atX
this.autoWalkTo(x, y?): Promise<boolean>      // true on arrival; false if the player steers away / blocked
this.registerA11y([{ label, run, when? }])    // replaces the default route (discoveries + NPC talk + Continue)
this.defaultA11y(), this.continueAction()     // building blocks for your own list
this.addNpc(x, y, lines, faceLeft?, name?)    // name → "Talk to <name>" in the default route
this.help(), this.pauseGame(), this.resumeGame(), this.restartChapter(), this.nearestReachable(x, y), this.tapMarker(x, y)
this.bandMid(x)

// src/audio/AudioDirector.ts
audio.motif(level, pan?); audio.pause(); audio.resume(); audio.addBed(bus, factory); audio.play(bus, oneShot)
// buses: 'music' | 'ambience' | 'sfx' (shown as Music / Ambience / Cues). Soundscape 'village' added.

// src/ui/Overlay.ts via services.overlay
clue(text, holdMs?) · npcLine(text, holdMs?) · hint(text | null) · showWay(cb | null) · caption(text, ms?)
choice(prompt | null, [{ label, icon?: 'lotus' | 'leaf' | 'retry' | 'way' | 'back', onClick }]) → close()
describe(text) · chapter(name) · setHudVisible(v) · finalLineShow(text) / finalLineHide() · placeholder(text, button)

// src/core/Save.ts
save.checkpoint(world) · save.discover(id) · save.has(id) · save.data { v: 2, chapter, discoveries, finaleSeen, after }
save.setFinaleSeen() · save.setAfter(v?) · save.clearChapter(world) · save.reset() · save.failed

// src/services/meditation.ts
openMeditation(): Promise<'opened' | 'placeholder' | 'failed'> · meditationUrl() · isReturnFromMeditation()
```

Copy: shared UI copy in `src/data/lines.ts` (`LINES`, incl. `LINES.verbs`, invitation and meditation states); world copy in `src/data/text/<world>.ts` (`VILLAGE_TEXT`, `FOREST_TEXT`, …), seeded from the GDD and owned by each world. Chapter names, `to` phrases and screen-reader descriptions are in `src/data/chapters.ts` (shared: ask before changing).

### File ownership
- **Shared (Phase 1 / lead only):** `src/core/*`, `src/ui/*`, `src/main.ts`, `src/data/{lines,chapters,worlds}.ts`, `src/services/*`, `src/audio/AudioDirector.ts`, `src/audio/synths/{motif,beds,oneshots,noise}.ts`, `src/art/*`, `tools/gen-art.py`, `tools/shot.mjs`, `public/assets/{traveller,common}/`, `vite.config.ts`, `index.html`.
- **World-owned:** as §4, including `src/data/text/<world>.ts`, `src/audio/synths/<world>.ts`, `tools/art/<world>.py`. If you need a new layout point type, describe it; `src/data/worlds.ts` is shared (scenes may define their own typed point interfaces locally).

### Deviations and notes
- The base scene saves the checkpoint, shows the chapter card and announces the description on entry (`enterWorld`); scenes just override `onEnter()` as before.
- Verb prompts: desktop shows `[E] Verb` near the object; touch shows the large labelled action button. E/Space presses are queued from key-down events (a tap shorter than one frame used to be lost).
- Tap-to-walk projects every tap onto the nearest reachable point (`constrain` + band); the ground marker appears when that point is > 24 px from the tap.
- Pause = `scene.pause()` + `audio.pause()`; Esc/P toggle; the pause button stays visible (dimmed) when a world hides the HUD. Returning from a hidden tab shows "The journey waited for you." + Resume before audio restarts.
- `audio.signature()` is now an alias of the motif; v1's D3 singing-bowl `signatureTone` still exists in `oneshots.ts` but is unused. The forest's periodic faint tone is the motif.
- The forest trailhead NPC was removed (the rumour now belongs to the village).
- Clearing (minimal): after the reveal the invitation uses `overlay.choice` + `openMeditation()`; Stay / return give a warm clearing with "Begin meditation" near the tree. No Skip reveal yet.
- Valley doubles use the traveller textures, so they are now terracotta too (valley agent: tint or restyle them).
- Headless screenshots run Chrome with Metal GPU flags (60 fps); SwiftShader ran at ~16 fps and slowed the simulation.

## 7. Phase 3 integration notes (2 October 2026)

All seven worlds are integrated; the journey plays village → clearing in one continuous run (fresh save, no `?scene=` jumps), with and without reduced motion, with no console errors. A straight scripted run that solves every world and walks on takes **306 s** (village 29 s, forest 45 s, lake 67 s incl. waiting for Show the way, mountain 58 s, valley 38 s, sky 37 s, clearing 33 s to the invitation); real play with exploring, hints and reading will be longer, but probably below the GDD's 15–25 min.

### What changed
- **Fallback layouts** (`data/worlds.ts`): widths, bands, spawns, exits, tints and points mirror each `layout.json`; village / forest / lake / sky / clearing point types + defaults live there and the scenes import them (local copies removed). Mountain (`defaultPoints()`) and valley (`valley/layout.ts`) keep their richer defaults. `?art=0` runs every world.
- **Chapters**: the forest chime "hangs from the low branch of a giant mossy tree"; the sky's `to` is "the plateau", so both the valley's route and `continueAction()` say **Continue to the plateau** (`VALLEY_TEXT.continueOn` removed).
- **Audio**: the forest soundscape no longer plays its own 22–28 s motif (the scene does). The shared `'valley'` soundscape is now built from `synths/valley.ts` (E/A pad + misty wind) and the valley scene uses it, adding only its stream. Every pitched bed / glint / swell that sat in D (with G naturals rubbing against the motif's G♯) moved to E / A: lake pads + glints + settle swell, sky pad + drone + dawn swell + glints (also the clearing's pool glints), mountain pad + ribbon partial, clearing drone and warm pad, forest glimmer + chime stir. Levels unchanged. The clearing's Recognize beat now plays the motif at `'full'` (it was never used).
- **Overlay**: `clue(text, { hold: true })` / `clueHide()` / `clueHeld` (the valley's `HeldLine` moved here; same look, tap or × to dismiss) and `skip(label, onClick)` / `hideSkip()` / `skipVisible` (the clearing's Skip reveal). `choice()` always hides the Skip pill, so it can no longer linger beside the invitation. `LINES.dismiss` added.
- **Accessible route**: `button.pill` overrode `[hidden]`, so actions whose `when()` was false were still focusable (e.g. "Continue to the plateau" before the valley opened) — fixed in CSS. When the focused action disappears or the route is replaced, focus moves to the next action or the Pause button.
- **Camera**: framing offset (`offsetX` / `targetOffsetX`) moved from the clearing's `ClearingRig` into `CameraRig` (ClearingRig removed). Zooms stay ≥ 1: below 1 the view is taller than the 720 px world and the band under the ground layer showed (seen at the mountain summit).
- **Mountain summit**: the reveal widens 1.06 → 1.0 and pans so the seated traveller sits ~400 px from the left with the vista (sun, peak, descending steps) to the right, like board 02; the cloud on the far steps thins at once and parts with the ribbon. Overlooks widen to 1.0 (was 0.96). Reduced motion: no zoom; the pan remains (as in the clearing).
- **Valley steering**: `WalkNet.steer()` — a direct (key / stick) step that the path edge mostly blocks follows the nearby corridor that best matches the input (cos > 0.3 for a new corridor, > 0.1 to keep the current one). Up at the west junction now climbs into the bend; Right goes straight on. Routes and taps unchanged.
- **Copy**: mountain `capExamine` lower-case like every other caption.
- **Continuity**: the forest's stream light breathes like the village brook's (period 3.2 s). Checked the warm light in village (well, brook), forest (stream, beyond the mist), lake (in the water, leading the crossing), mountain (beside the shadow), sky (end star), clearing (within the traveller): same WarmLight object and colours; sizes 34–96 px by role. The motif plays in village, forest, lake, summit, valley, sky and the finale.
- **tools/shot.mjs**: `begin` waits for chapter entry (a clearing restored mid-invitation keeps input locked); new steps `until:<expr>`, `time:<label>`, `walk:<x>:<y>`, `tap:`, `tapsel:<css>`, `tapw:<x>:<y>` (x may be `+dx` from the traveller) and option `--touch`.

### Verified
Continuous run (stillness in forest / valley / clearing, verbs in village / mountain / sky, Show the way at the lake); reload mid-journey → Continue (chapter + solved discoveries restored); Exit to title → Continue; Restart chapter (confirm; only that chapter's discovery forgotten); background → "The journey waited for you." → Resume (audio paused until then); reduced-motion run of the whole journey; 844×390 touch (tap-to-walk + labelled action button) through village → forest, valley → sky and the clearing to Stay; `?meditation=fail` (Try again / Stay), the placeholder (Return to the clearing → warm clearing, no replay), `?return=clearing`; keyboard-only accessible route through valley → sky; `npm run build`; production preview: the service worker activates, precache 42 entries / 1.9 MB, no errors; `dist/` 6.7 MB (JS 1.43 MB, 397 kB gzip).

### Open issues
- A focused, unhurried play may still come in under the GDD's 15–25 minutes; worth timing with first-time players (GDD §12, 7 October).
- The mountain's lower half is a painted cloud sea (art), so the summit is still a ledge above cloud rather than the board's terraced cliff; reframing helps, an art pass would do more.
- After a chapter transition keyboard focus lands on the Pause button (not on the first action of the new route); acceptable, but screen-reader users may want the new chapter's first action.
- The held valley line is dismissed by any tap on it; on small touch screens it sits over the lower path, so the first tap after the reveal may only dismiss it.
- `.claude/launch.json` still points at port 5180 (v1's).

## 8. v2.1 (3 October 2026)

`docs/CHANGES-v2.1.md` overrides this plan where they conflict (no village, v1's beginning and forest, cosmic-day sky in every world, compressed worlds, no civilization). Foundation done: the Village removed (save migration), v1's start screen in the cosmic palette, the shared cosmic sky (`cosmic_sky()` in `tools/gen-art.py`, `src/core/CosmicSky.ts`, airglow light defaults) and the forest rebuilt from v1 at 2600 px as the reference world. How to apply it to the other worlds: `docs/CHANGES-v2.1.md` §C.

Integration (3 October 2026): all six worlds integrated and checked end to end; fixes, timings, checks and open issues in `docs/CHANGES-v2.1.md` ("v2.1 integration notes").

## 9. v2.2 (3 October 2026)

`docs/CHANGES-v2.2.md` overrides this plan where they conflict. Foundation done: `core/Revelation.ts` (every world's main moment: Hush → Unfold → the tune at the peak → Wonder → Words → Release, with the anticipation while still), `overlay.reveal()` (the words), the tune as a soft low flute played only through `r.peak()` (`WorldScene.motif()`, `audio.tone()` and `audio.signature()` removed, with every other tune call), decorative captions removed, the older traveller in every world but the clearing (`WorldScene.addNpc(x, y, lines, { pose })`, seated sprite `common/npc-sit.svg`). The forest and the lake are the reference revelations. How to apply it to a world: `docs/CHANGES-v2.2.md` §D. The §6 API list above still holds except `motif` (gone) and `addNpc` (now `addNpc(x, y, lines, opts?)`).
