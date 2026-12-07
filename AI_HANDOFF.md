# AI HANDOFF — read this first

Any AI (or human) continuing this project: start here. Updated at the end of
every chunk. Last update: chunk 4a, 2026-12-07.

## What this is
Dreadspire: The Ley-Vaults — portrait mobile web survivors-like
(Vite + React 19 + TypeScript, HTML5 canvas). Repo `github.com/fytchx/GSTLValt`,
branch `survivors` (`main` = untouched legacy ARPG). The owner edits on an
Android phone with Termux and sometimes in Google AI Studio.

Source of truth for design: `docs/SURVIVORS_MASTER_HANDOFF.md` (owner's master
plan: classes, synergies, gear, currencies, skill trees, chunks 4-7).

## Run / test
```
npm install
npm run dev          # dev server :3000 (slow on phones; use preview to judge perf)
npm run build && npm run preview   # production build on :4173
npx tsc --noEmit     # typecheck
npm test             # all tests (legacy + tests/survivors.test.ts)
```
URL flags: `?legacy` opens the old ARPG (lazy-loaded). `?debug` shows FPS and
enemy count; in debug, **L** grants a level.
All three checks (tsc, npm test, build) must stay green after every change.

## File map (`src/survivors/`)
- `data/` — pure data, all tuning lives here
  - `classes.ts` Warrior & Mage: HP, defense, speed, movement ability, 3 starters, extra draft abilities
  - `abilities.ts` every auto-cast ability (Lv1-5 via `ABILITY_LEVEL_EFFECTS`) + `MOVEMENT` (Charge, Blink)
  - `synergies.ts` Lv5+Lv5 pairs (`synergyForPair`)
  - `passives.ts` in-run passive draft cards
  - `enemies.ts` enemies, `RUN` constants, `xpToNext`, `spawnRate`
  - `index.ts` re-exports
- `engine/`
  - `sim.ts` the whole simulation: pooled entities, spatial hash, auto-cast by ability `kind`, statuses (chill, freeze, stun, burn, bleed, armor break), synergies by id, draft/reroll, Warden. NOTE: `query()` reuses one array — use `queryCopy()` if you need to call another query while iterating.
  - `statCalc.ts` `computeRunStats(class, ...bonuses)` — the hook for gear + talent trees (chunk 4b). Haste, Mastery, Crit, Defense are already honoured by the sim.
- `canvas/renderer.ts` cached offscreen floor/sprites, camera, all VFX
- `ui/` `SurvivorsGame.tsx` (root) -> `CampfireHub.tsx` (class + 2-of-3 starters, remembers last pick in localStorage) -> `SurvivorsHUD.tsx` (run screen, game loop) with `LevelUpModal.tsx`, `RunEndModal.tsx`; styles in `survivors.css`
- Tests: `tests/survivors.test.ts`

Legacy ARPG code (`src/components`, `src/engine`, `src/canvas`) is dormant; do
not delete it (legacy tests still run).

## Chunk history (branch `survivors`)
- 1-3: movement extraction, top-down mode, camera/perf passes in the legacy engine (superseded).
- Rebuild (2c1cc69): fresh lean survivors core, Warrior only.
- **4a (this chunk):** restructure into data/engine/canvas/ui; Mage playable
  (Blink; Fireball, Frost Nova, Arcane Orb; drafts Chain Lightning, Pyre Trail,
  Ice Lance); Warrior gets Thunder Clap as 3rd starter + drafts Battle Shout and
  Rend; 2-of-3 starter picker; all synergies: Sweeping Strikes, Seismic
  Shatter, Colossus Smash, Thunderstruck Axes, Thermal Shock, Arcane Meteor,
  Glacial Singularity; Warrior 240 HP/18% def, Mage 180 HP/8% def; draft
  always offers a synergy-completing pick and badges it; reroll plumbing
  (0 tokens until 4b); statCalc with Haste/Mastery/Crit/Defense.

## NEXT TASK: chunk 4b (meta-progression)
From the master plan, not started yet:
1. `data/gear.ts`: slots weapon/armor/relic/ring; stats Haste, Mastery, Crit, Defense (+ Max HP, Move Speed, Pull on high tiers); rarities Common..Legendary with EXACT stat counts 1/2/3/4/5(+1 class enhancer); salvage 5/12/25/50/100 Scrap; enhancer list (Juggernaut's Wake, Executioner's Oath, Iron Bastion, Rimeblink, Cinderheart, Ley-Conduit).
2. `data/talentTrees.ts`: 9 nodes per class in 3 tiers (3 ranks minor, 1 rank keystone) per the master plan.
3. `engine/lootAndCraft.ts` (generator, salvage, enhance +0..+5 with Gold+Scrap cost curve 50/10, 120/25, 250/50, 450/90, 800/150), `engine/persistence.ts` (versioned localStorage: gold, talentEssence, scrap, inventory, equipped per class, trees, reroll tokens).
4. Feed gear + tree bonuses into `computeRunStats` via `SimOptions.bonuses`; implement legendary enhancer behaviours in sim.ts.
5. UI: `ArmoryOverlay.tsx`, `SkillTreeModal.tsx`, buttons on CampfireHub; `RunEndModal` grants/displays Gold, Talent Essence, gear drops; Gold reroll tokens.
6. Tests: exact stat counts per rarity, salvage, enhance costs, tree aggregation in statCalc, save/load round-trip.
Then chunk 5 (elite champions every 2 min, gear chests), 6 (VFX/telegraph polish), 7 (ascension tier + balance).

## Known issues / notes
- Not yet play-tested in a real browser by the AI (no headless browser in the build sandbox); renderer is smoke-tested with a mock canvas. Owner tests on Android Chrome.
- Balance (bot runs): standing still dies around 2:30; kiting bots reach 3-6 min. Humans do better. Tune in `data/`.
- Perf: worst case 260 unkillable foes + full Lv5 kit: ~0.1 ms (Warrior) / ~0.27 ms (Mage) per sim step headless.
