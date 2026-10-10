# The Quest for the Miracle (v2)

A peaceful story-exploration game (PWA) for *Miracle of Mind*. At a forest trailhead an older traveller says the Miracle is beyond the mountain. On the way a faint warm light keeps appearing (in a stream, beyond the mist, in the lake, beside the traveller's shadow), and at the end they recognise the same light within themselves. Every world sits under the same deep-blue cosmic sky (Milky Way, an occasional shooting star) over a lit, colourful land: cosmic day, not night (`docs/CHANGES-v2.1.md`).

**v2.2** (`docs/CHANGES-v2.2.md`, in progress): every world's main moment is a **Revelation** (Hush → a slow Unfold → the tune once at its peak → Wonder → the words fading in alone → Release; `src/core/Revelation.ts`, how to use it: §D); the tune is a soft low flute heard only at those six peaks; the older traveller meets the traveller in every world but the clearing; no decorative captions. The table below still describes v2.1 for the worlds not yet converted (forest and lake are).

No timers, no combat, no fail state. Every discovery starts by stillness (3 s in the place) **or** a labelled verb (Listen, Examine, Sit, Look up, Touch the water, Continue); hints, **Show the way**, Help and the accessible action route open the same route and the same ending. Progress is saved at every chapter entrance and discovery.

v1 lives in `../quest-for-the-miracle` (https://quest-for-the-miracle.netlify.app) and is not touched by this project.

## The journey

| # | Chapter | What happens (discovery id) | The warm light | The recurring tune |
|---|---|---|---|---|
| 1 | **Forest of Whispers** | v1's forest (rock pillars, blossom trees, bonsai pines). At the trailhead the older traveller: "They say the Miracle is beyond the mountain." / "If you find it, you will know." Gold glimmers; a brook beside the path; a bamboo chime on an old pine's low branch. *Listen* / stand still: seven fireflies trace a shape toward the exit, the mist parts (`forest-chime`). | in the brook, then beyond the mist | soft at the older traveller's words about the Miracle, faint at the first glimpse in the brook, soft at the chime |
| 2 | **Lake of Reflections** | A wide, still lake under a rose-lilac horizon; a deeper starfield in the water than in the sky. *Sit* / stand still on the shore by the standing rock: the ripples settle, broad stepping stones rise (`lake-settle`); *Touch the water* afterwards. Glowing flowers mark the far bank. | in the water; it leads the crossing | faint at the first glimpse in the water, soft as the water settles |
| 3 | **Mountain of Echoes** | A rocky trail in warm low light past windswept pines and drifting petals, two overlooks over a sea of clouds, to a quiet summit. *Sit* on the flat rock / *Examine* the view / stay: the frame widens, a small constellation, the petals turn toward the valley (`mountain-summit`). | beside the traveller's shadow | faint at the first glimpse of the light above the summit, soft beside the shadow |
| 4 | **Valley of Thoughts** | A daylight meadow: translucent pale-blue doubles walk two looping paths around a split stone with one white flower ("This stone again."). *Sit* beside the quiet figure: the mist thins over a fourth path (rock ledges, stepping stones over the stream) while the doubles keep walking; "Not every thought is a path." (`valley-path`). | (none: the quiet figure keeps a steady pale light) | faint / soft near the quiet one |
| 5 | **The Silent Sky** | An open plateau under the richest Milky Way. *Look up* / stay at the overlook: a constellation traces the journey, ending at a warm star; the final tree appears on the horizon (`sky-constellation`). Walking past shows a smaller version near the exit; the small overlooks bring a shooting star. | the end star | soft at the warm star (faint in the walk-past version) |
| 6 | **The Clearing** | A lit meadow, a lone great tree and a pool. *Sit* / stay at the flat stone (or *Continue*): Settle → Remember → Recognize (small lights gather to the traveller) → the light of awakening (a radiant bloom: halo, slow god-rays, rings of light, the veins flaring gold into the crown, a brief warm wash, settling into a lasting glow) → Meaning → Invitation (`clearing-light`). **Begin meditation** / **Stay in the clearing**; *Skip reveal* goes straight to the invitation. | within the traveller | full, at the awakening (a single soft tone at Settle) |

There is no village and nothing built anywhere (v2.1): the only made thing is the forest's bamboo wind chime (the mechanic), and the only people are the older traveller at the trailhead and the traveller's own translucent doubles in the valley.

### The v2.1 look (`docs/CHANGES-v2.1.md`)
- **Cosmic day**: every sky is deep navy → indigo → violet with the Milky Way and sparse twinkling stars, down to a bright horizon band in the world's accent (forest peach-gold, lake rose-lilac, mountain peach-gold, valley pale periwinkle, Silent Sky the deepest, clearing violet-peach). The land is lit, saturated and mid-to-high in value (warm light from a low sun on one side, cool lavender shade), never a night scene.
- **Shooting stars**: a short soft streak every ~25–60 s in the open upper sky of every world (`core/CosmicSky.ts`), never over the chapter title or the pause button; none with reduced motion.
- **Shorter walks**: forest 2600, lake 2200, mountain 2600, valley 2500, Silent Sky 2000, clearing 1800 px (each beat ≤ ~10–12 s of walking from the next).
- **Theme**: the UI palette and the veil are the same deep blue with a luminous horizon; ivory text, cyan only around clues, warm ivory for the recurring light.

GDD target 15–25 minutes with exploring. v2.1 compresses every world (`docs/CHANGES-v2.1.md` §B): a straight scripted run that solves every world and walks on now reaches the invitation in **194 s** (forest 32 s with both of the older traveller's lines, lake 25, mountain 45, valley 42 with one loop, Silent Sky 24, clearing 25; about 37 s of it are screenshot pauses; v2 with the village took 306 s). Real play with reading, hints and exploring takes longer.

## Stack
Phaser 3 + TypeScript + Vite + vite-plugin-pwa. All art is procedural SVG (`tools/gen-art.py` + one builder per world in `tools/art/<world>.py`, writing `public/assets/<world>/*.svg` and `layout.json`; every sky comes from the shared `cosmic_sky()`, `docs/CHANGES-v2.1.md` §C); all audio is procedural Web Audio (`src/audio/`), in G major / E minor around the recurring tune (v2.2: G4 → D5 → B4 on a soft bansuri-like flute, `src/audio/synths/motif.ts`). The tune plays only at the peak of each world's Revelation (`r.peak()`, six times in the journey): never two within 6 s, the beds dip under it with a low swell, never captioned, silent with Cues at 0; `?debug=1` logs every revelation phase and `__quest.audio.motifLog` keeps every tune request.

## Develop
```bash
source ~/.nvm/nvm.sh && nvm use 22
npm install
npx vite --port 5196 --strictPort      # pick your own port (v1 uses 5180)
npm run build                          # type-check + production build into dist/
npx vite preview --port 5197           # serve dist/ (service worker active)
python3 tools/gen-art.py [world ...]   # regenerate art (forest lake mountain valley sky clearing traveller common)
```

Dev URL params:

| param | effect |
|---|---|
| `?scene=<world>` | start in that world (forest, lake, mountain, valley, sky, clearing) |
| `?fresh=1` | ignore the saved checkpoint (start over) |
| `?solved=a,b` | pretend these discoveries are done, e.g. `solved=forest-chime,lake-settle` |
| `?meditation=<url>` / `?meditation=fail` / `?meditation=none` | override the meditation destination / force the failure state ("The meditation couldn't open.") / show the placeholder |
| `?return=clearing` | back from the meditation: the clearing after the ending, no replay |
| `?debug=1` | debug overlay (fps, stillness, position, zoom, world state) |
| `?art=0` | built-in placeholder art and fallback layouts (`src/data/worlds.ts`) |
| `?tier=low\|mid\|high`, `?q=1\|1.5\|2` | device tier, raster quality |

**Begin meditation** opens https://uat-miracleofmind.sadhguru.org/meditation/?autoplay=1 in the same tab (`MEDITATION_URL` in `src/services/meditation.ts`; a host can override it with `window.MIRACLE_CONFIG.meditationUrl`). If it can't be reached: "The meditation couldn't open." with Try again / Stay in the clearing.

`window.__quest` exposes the game, current scene (`scene()`), save, audio, overlay, the meditation service and `test.choice()` (an ending-style choice wired to the meditation service).

## Code map
- `src/core/` engine + shared v2 systems: `WorldScene` (chapter entry, checkpoint, pause, auto-walk, accessible route, `warmLight`, `revelation`, `addNpc` (the older traveller), `cosmic`), `Revelation` (v2.2: the five-phase main moment, anticipation while still), `CosmicSky` (v2.1: star twinkle + occasional shooting stars over every sky), `Discovery` (stillness / verb / Show the way / restore), `Save`, `CameraRig`, `Player`, `Input`, `Particles`, `WarmLight`.
- `src/scenes/<World>Scene.ts` + `src/scenes/<world>/` one scene per chapter.
- `src/data/chapters.ts` journey order, names, screen-reader descriptions; `lines.ts` shared UI copy; `text/<world>.ts` world copy; `worlds.ts` layout loader, point types and fallback layouts.
- `src/ui/Overlay.ts` + `overlay.css` HUD (title card, revelation words `reveal()`, hush, clue / held clue, NPC line, hint + Show the way, captions, Skip, pause menu, Resume screen, ending choice, accessible route); `TouchControls.ts`.
- `src/audio/AudioDirector.ts` buses (Music / Ambience / Cues), soundscapes, the revelation hush stage and pad, the recurring tune (rate limit, bed ducking, log); `src/audio/synths/` beds and one-shots (one file per world).
- `src/services/meditation.ts` the meditation handoff.

## Screenshots and scripted runs: `tools/shot.mjs`
Drives the system Chrome (headless, playwright-core) against your dev server and saves PNGs to `shots/` (gitignored); prints console errors (exit code 2 if any).
```bash
node tools/shot.mjs --port 5196 --scene forest --steps "walk:3600,key:e,wait:1500,shot:listen,key:p,shot:pause"
node tools/shot.mjs --port 5196 --no-begin --prefix "" --steps "shot:start"
node tools/shot.mjs --port 5196 --prefix run- --steps "walk:2000,wait:9000,walk:2560,until:__quest.scene()?.world==='lake',time:lake"
```
Steps: `right|left|up|down:<ms>`, `key:<k>`, `wait:<ms>`, `shot:<name>`, `walk:<x>[:<y>]`, `click:<x>:<y>`, `text:<button label>`, `bg:<ms>` (tab hidden), `reload[:<query>]`, `begin[:<label>]`, `choice`, `js:<code>`, `log:<expr>`, `until:<expr>` (wait until true), `time:<label>` (seconds since Begin); escape commas in code as `\,`. Options: `--params`, `--keep-save`, `--no-begin`, `--size`, `--scale`, `--reduced`, `--out`, `--prefix`. Full list at the top of the file.

## Docs
- `docs/CHANGES-v2.1.md` (the product owner's v2.1 changes; they override the GDD and the plan; §C = how to apply the cosmic sky to a world)
- `docs/GDD-v0.2.md` (design), `docs/DIRECTION-v2.md`, concept boards in `docs/reference/v2/`
- `docs/IMPLEMENTATION-PLAN-v2.md` (plan, Phase 1 notes = the shared API, Phase 3 integration notes = status and open issues)
- `docs/WORLD-AGENT-BRIEF.md` (how the worlds were built)
- v1 engine background: `docs/IMPLEMENTATION-PLAN.md`, `docs/ASSET-CONTRACT.md`
