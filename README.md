# The Quest for the Miracle (v2)

A peaceful story-exploration game (PWA) for *Miracle of Mind*. One evening a traveller sees a faint warm light in the village well, but no star in the sky. They follow it beyond the mountains, and at the end they recognise the same light within themselves.

Journey: **The Village → Forest of Whispers → Lake of Reflections → Mountain of Echoes → Valley of Thoughts → The Silent Sky → The Clearing**.
No timers, no combat, no fail state. Discoveries start by stillness **or** a labelled verb (Listen, Examine, Sit, Look up, Touch the water, Continue); hints and **Show the way** open the same route.

v1 lives in `../quest-for-the-miracle` (https://quest-for-the-miracle.netlify.app) and is not touched by this project.

## Stack
Phaser 3 + TypeScript + Vite + vite-plugin-pwa. All art is procedural SVG (`tools/gen-art.py` + one builder per world in `tools/art/<world>.py`); all audio is procedural Web Audio.

## Develop
```bash
source ~/.nvm/nvm.sh && nvm use 22
npm install
npx vite --port 5190 --strictPort      # each agent uses its own port (v1 uses 5180)
npm run build                          # type-check + production build into dist/
python3 tools/gen-art.py [world ...]   # regenerate art (village forest lake mountain valley sky clearing traveller common)
```

Dev URL params:

| param | effect |
|---|---|
| `?scene=<world>` | start in that world (village, forest, lake, mountain, valley, sky, clearing) |
| `?fresh=1` | ignore the saved checkpoint (start over) |
| `?solved=a,b` | pretend these discoveries are done, e.g. `solved=forest-chime,lake-settle` |
| `?meditation=<url>` / `?meditation=fail` | meditation destination / force the failure state |
| `?return=clearing` | back from the meditation: the clearing, after the ending, no replay |
| `?debug=1`, `?art=0`, `?tier=low\|mid\|high`, `?q=1\|1.5\|2` | debug overlay, placeholder art, device tier, raster quality |

`window.__quest` exposes the game, current scene, save, audio, overlay and `test.choice()` (an ending-style choice wired to the meditation service).

## Screenshots: `tools/shot.mjs`
Drives the system Chrome (headless, playwright-core) against your dev server and saves PNGs to `shots/` (gitignored); prints console errors (exit code 2 if any).
```bash
node tools/shot.mjs --port 5190 --scene forest --steps "walk:3330,key:e,wait:1500,shot:listen,key:p,shot:pause"
node tools/shot.mjs --port 5190 --no-begin --prefix "" --steps "shot:start"
```
Steps: `right|left|up|down:<ms>`, `key:<k>`, `wait:<ms>`, `shot:<name>`, `walk:<x>`, `click:<x>:<y>`, `text:<button label>`, `bg:<ms>` (tab hidden), `reload[:<query>]`, `begin[:<label>]`, `choice`, `js:<code>`, `log:<expr>` (escape commas in code as `\,`). Options: `--params`, `--keep-save`, `--no-begin`, `--size`, `--scale`, `--reduced`, `--out`, `--prefix`. Full list at the top of the file.

## Docs
- `docs/GDD-v0.2.md` (design), `docs/DIRECTION-v2.md`, concept boards in `docs/reference/v2/`
- `docs/IMPLEMENTATION-PLAN-v2.md` (plan + **Phase 1 notes: the shared API for world agents**)
- v1 engine background: `docs/IMPLEMENTATION-PLAN.md`, `docs/ASSET-CONTRACT.md`
