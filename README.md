# The Quest for the Miracle

A peaceful exploration game (PWA) for *Miracle of Mind*: a traveller crosses magical landscapes searching for "the Miracle", and discovers at the end that it was within them all along.

**Play:** https://quest-for-the-miracle.netlify.app

Journey: Forest of Noise → Lake of Reflections → Mountain of Effort → Valley of Doubt → The Silent Sky → The Clearing.
No timers, no combat, no fail state. Stillness is the core mechanic.

## Stack
Phaser 3 + TypeScript + Vite + vite-plugin-pwa. All art is procedural SVG (`tools/gen-art.py`, plus `tools/art/<world>.py`); all audio is procedural Web Audio.

## Develop
```bash
npm install
npm run dev          # http://localhost:5180
npm run build        # type-check + production build into dist/
python3 tools/gen-art.py [world ...]   # regenerate art into public/assets/
```
Dev URL params: `?scene=forest|lake|mountain|valley|sky|clearing`, `?debug=1`.

## Docs
- `docs/GDD-v0.1.md` — game design document
- `docs/IMPLEMENTATION-PLAN.md`, `docs/ASSET-CONTRACT.md`
