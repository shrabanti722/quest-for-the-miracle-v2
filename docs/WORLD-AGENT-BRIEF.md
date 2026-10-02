# Brief for Phase 2 world agents (shared by all five)

Project: `/Users/shrabantimazumdar/Documents/Sadhguru/quest-for-the-miracle-v2` (Phaser 3 + TS + Vite PWA). v1 at `../quest-for-the-miracle` must not be touched.

## Read first
1. `docs/IMPLEMENTATION-PLAN-v2.md` — whole file, especially §3 visual language, §4 ownership and **§6 Phase 1 notes (the API you must use)**.
2. `docs/GDD-v0.2.md` — your world's sections, plus §2 (systems) and §10 (visual language, sound, accessibility).
3. `docs/DIRECTION-v2.md` — the product owner's intent.
4. Your concept board in `docs/reference/v2/` (Read the PNG and study it closely: palette, light direction, landmarks, the amount of cosmic detail).
5. Your world's current code: scene in `src/scenes/`, art in `tools/art/<world>.py` (shared helpers in `tools/gen-art.py`), text in `src/data/text/<world>.ts`, synths in `src/audio/synths/`.

## Five agents work in this repo at the same time
- Edit **only** the files your prompt lists as yours. Shared files (plan §6 "File ownership": `src/core/*`, `src/ui/*`, `src/main.ts`, `src/data/{lines,chapters,worlds}.ts`, `src/services/*`, `AudioDirector.ts`, shared synths, `tools/gen-art.py`, `tools/shot.mjs`, `public/assets/{traveller,common}`, configs) are read-only for you. If you truly need a shared change, work around it locally (subclass / helper in your own file) and describe the wanted change in your report.
- You may create new files named after your world (e.g. `src/scenes/valley/*.ts`, `src/audio/synths/valley.ts`, `tools/art/valley_*.py`).
- **Do not run `git commit`, `git add`, `git stash`, `git checkout` or anything that changes git state.** The lead commits.
- Regenerate only your worlds: `python3 tools/gen-art.py <world>`.
- `npx tsc --noEmit` checks the whole project: fix errors in your files; ignore transient errors in other agents' files (they are mid-edit), re-check later.
- Use **your own dev server port** (given in your prompt): `source ~/.nvm/nvm.sh && nvm use 22 >/dev/null; npx vite --port <port> --strictPort` in the background. Stop it when done. Screenshots: `node tools/shot.mjs --port <port> --scene <world> --steps "..." --prefix <world>-` (see header of `tools/shot.mjs`). Keep your screenshots in `shots/<world>/` (`--out shots/<world>`).

## Quality bar
- **Art**: get as close to your board's mood as the procedural SVG pipeline allows. Beyond v1's flat look: tonal depth (light from one side, warm rim light on edges, darker framing foreground, atmospheric haze toward the distance), richer detail in the landmarks the board shows, glow where the board glows. Compare your screenshot side by side with the board at least three times and improve each round. Keep the traveller (~46 px) readable against the ground. Keep SVG raster cost sane (blur only on fore/near; measure world load time with `?debug=1`, target < ~1.5 s at Q=1 on this Mac).
- **Cosmic accents**: restrained and exactly where the GDD puts them. Cyan only around clues; warm ivory for the recurring light (`warmLight`).
- **Mechanics**: implement the GDD's written mechanics for your world exactly (triggers, responses, timings, persistence, hints, Show the way, reduced motion, captions, muted-equivalent cues, accessible route). Use `Discovery` for every reveal so save/restore/assist work. No fail states, no punishment, no timers.
- **Feel**: the user loves v1 for being soothing and intriguing, with quiet surprises ("we don't expect the things that happen"). Keep one quiet surprise per world.
- **Copy**: only the GDD's lines plus very short captions; put them in your `src/data/text/<world>.ts`.
- **Verify** by playing: fresh entry, solving it unassisted (stillness and the verb), solving it with Show the way, reload after solving (restored, not replayed), reduced motion, touch-size viewport (e.g. `--size 844x390`), and the exit into the next world. No console errors.

## Final report (under ~500 words)
What you built, how it maps to the GDD, which files you changed, any shared change you need from the lead, known gaps, and the paths of your 3–4 best screenshots.
