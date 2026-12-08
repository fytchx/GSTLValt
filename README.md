# Dreadspire: The Ley-Vaults

A portrait, mobile-first dark-fantasy survivors-like (Vite + React 19 + TypeScript, canvas renderer).
Move with the joystick, abilities auto-cast, level up and draft 1 of 3, hold the Prison for 10:00, then beat the Warden.
Gold, Talent Essence, Scrap, gear, skill trees and reroll tokens carry between runs.

## Run it
```
npm install
npm run dev        # http://localhost:3000
npm test           # sim + meta tests
npm run build && npx vite preview --port 4173
```
Add `?debug` to the URL for an FPS counter (L grants a level).

## Where things are
- `src/survivors/data/` all tuning: abilities, enemies, synergies, gear, talents.
- `src/survivors/engine/` the simulation (no DOM).
- `src/survivors/canvas/` renderer + sprite atlas (`canvas/art/`).
- `src/survivors/ui/` React screens: campfire, HUD, level-up, armory, skill trees, settings.
- `art/source/` original concept sheets; `scripts/art/` turns them into the atlas.
- `AI_HANDOFF.md` current state + exact next task. `docs/SURVIVORS_MASTER_HANDOFF.md` design source of truth.

The original side-scrolling ARPG is preserved in git under the tag `arpg-final`.
