# The Quest for the Miracle (v2)

A peaceful story-exploration game (PWA) for *Miracle of Mind*. One evening a traveller sees a faint warm light in the village well, but no star in the sky. They follow it beyond the mountains, and at the end they recognise the same light within themselves.

No timers, no combat, no fail state. Every discovery starts by stillness (3 s in the place) **or** a labelled verb (Listen, Examine, Sit, Look up, Touch the water, Continue); hints, **Show the way**, Help and the accessible action route open the same route and the same ending. Progress is saved at every chapter entrance and discovery.

v1 lives in `../quest-for-the-miracle` (https://quest-for-the-miracle.netlify.app) and is not touched by this project.

## The journey

| # | Chapter | What happens (discovery id) | The warm light | The motif |
|---|---|---|---|---|
| 1 | **The Village** | A star in the well, none in the sky; the older traveller's rumour; petals point east. *Examine* the well (`village-well`). | in the well, then in the brook | faint, at the well and the brook |
| 2 | **Forest of Whispers** | Fireflies, flowers and a stream off the trail; a bamboo chime on a giant mossy tree. *Listen* / stand still: seven fireflies trace a shape toward the exit, the mist parts (`forest-chime`). | in the stream, then beyond the mist | faint at the stream, soft at the chime |
| 3 | **Lake of Reflections** | A starfield in the water under a cloudy sky. *Sit* / stand still on the shore: the ripples settle, the stepping stones show (`lake-settle`); *Touch the water* afterwards. | in the water; it leads the crossing | soft, as the water settles |
| 4 | **Mountain of Echoes** | A golden-hour climb past wind ribbons and two overlooks to an empty lookout. *Sit* on the bench / *Examine* the view / stay: the frame widens, a constellation, the ribbon turns toward the valley (`mountain-summit`). | beside the traveller's shadow | soft, at the bench |
| 5 | **Valley of Thoughts** | Doubles walk two looping paths around a split stone with one white flower ("This stone again."). *Sit* beside the quiet figure: the fog thins over a fourth path while the doubles keep walking; "Not every thought is a path." (`valley-path`). | (none: the quiet figure keeps a steady pale light) | faint / soft near the quiet one |
| 6 | **The Silent Sky** | An open plateau. *Look up* / stay at the overlook: a constellation traces the journey, ending at a warm star; the final tree appears on the horizon (`sky-constellation`). Walking past shows a smaller version near the exit. | the end star | faint / soft with the constellation |
| 7 | **The Clearing** | A lone great tree and a pool. *Sit* / stay at the stone (or *Continue*): Settle → Remember → Recognize → Meaning → Invitation (`clearing-light`). **Begin meditation** / **Stay in the clearing**; *Skip reveal* goes straight to the invitation. | within the traveller | soft, then full |

GDD target 15–25 minutes with exploring; a straight scripted run that solves each world and walks on takes about 5 minutes (306 s).

## Stack
Phaser 3 + TypeScript + Vite + vite-plugin-pwa. All art is procedural SVG (`tools/gen-art.py` + one builder per world in `tools/art/<world>.py`, writing `public/assets/<world>/*.svg` and `layout.json`); all audio is procedural Web Audio (`src/audio/`), in E major around the shared chime motif.

## Develop
```bash
source ~/.nvm/nvm.sh && nvm use 22
npm install
npx vite --port 5196 --strictPort      # pick your own port (v1 uses 5180)
npm run build                          # type-check + production build into dist/
npx vite preview --port 5197           # serve dist/ (service worker active)
python3 tools/gen-art.py [world ...]   # regenerate art (village forest lake mountain valley sky clearing traveller common)
```

Dev URL params:

| param | effect |
|---|---|
| `?scene=<world>` | start in that world (village, forest, lake, mountain, valley, sky, clearing) |
| `?fresh=1` | ignore the saved checkpoint (start over) |
| `?solved=a,b` | pretend these discoveries are done, e.g. `solved=forest-chime,lake-settle` |
| `?meditation=<url>` / `?meditation=fail` | meditation destination / force the failure state ("The meditation couldn't open.") |
| `?return=clearing` | back from the meditation: the clearing after the ending, no replay |
| `?debug=1` | debug overlay (fps, stillness, position, zoom, world state) |
| `?art=0` | built-in placeholder art and fallback layouts (`src/data/worlds.ts`) |
| `?tier=low\|mid\|high`, `?q=1\|1.5\|2` | device tier, raster quality |

No meditation URL configured (`window.MIRACLE_CONFIG.meditationUrl` or `?meditation=`) → a clearly labelled placeholder veil, then back to the clearing.

`window.__quest` exposes the game, current scene (`scene()`), save, audio, overlay, the meditation service and `test.choice()` (an ending-style choice wired to the meditation service).

## Code map
- `src/core/` engine + shared v2 systems: `WorldScene` (chapter entry, checkpoint, pause, auto-walk, accessible route, `warmLight`, `motif`), `Discovery` (stillness / verb / Show the way / restore), `Save`, `CameraRig`, `Player`, `Input`, `Particles`, `WarmLight`.
- `src/scenes/<World>Scene.ts` + `src/scenes/<world>/` one scene per chapter.
- `src/data/chapters.ts` journey order, names, screen-reader descriptions; `lines.ts` shared UI copy; `text/<world>.ts` world copy; `worlds.ts` layout loader, point types and fallback layouts.
- `src/ui/Overlay.ts` + `overlay.css` HUD (title card, clue / held clue, hint + Show the way, captions, Skip, pause menu, Resume screen, ending choice, accessible route); `TouchControls.ts`.
- `src/audio/AudioDirector.ts` buses (Music / Ambience / Cues), soundscapes, the motif; `src/audio/synths/` beds and one-shots (one file per world).
- `src/services/meditation.ts` the meditation handoff.

## Screenshots and scripted runs: `tools/shot.mjs`
Drives the system Chrome (headless, playwright-core) against your dev server and saves PNGs to `shots/` (gitignored); prints console errors (exit code 2 if any).
```bash
node tools/shot.mjs --port 5196 --scene forest --steps "walk:3600,key:e,wait:1500,shot:listen,key:p,shot:pause"
node tools/shot.mjs --port 5196 --no-begin --prefix "" --steps "shot:start"
node tools/shot.mjs --port 5196 --prefix run- --steps "walk:520,key:e,wait:6000,walk:2600,until:__quest.scene()?.world==='forest',time:forest"
```
Steps: `right|left|up|down:<ms>`, `key:<k>`, `wait:<ms>`, `shot:<name>`, `walk:<x>[:<y>]`, `click:<x>:<y>`, `text:<button label>`, `bg:<ms>` (tab hidden), `reload[:<query>]`, `begin[:<label>]`, `choice`, `js:<code>`, `log:<expr>`, `until:<expr>` (wait until true), `time:<label>` (seconds since Begin); escape commas in code as `\,`. Options: `--params`, `--keep-save`, `--no-begin`, `--size`, `--scale`, `--reduced`, `--out`, `--prefix`. Full list at the top of the file.

## Docs
- `docs/GDD-v0.2.md` (design), `docs/DIRECTION-v2.md`, concept boards in `docs/reference/v2/`
- `docs/IMPLEMENTATION-PLAN-v2.md` (plan, Phase 1 notes = the shared API, Phase 3 integration notes = status and open issues)
- `docs/WORLD-AGENT-BRIEF.md` (how the worlds were built)
- v1 engine background: `docs/IMPLEMENTATION-PLAN.md`, `docs/ASSET-CONTRACT.md`
