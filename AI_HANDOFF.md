# AI HANDOFF — read this first

Any AI (or human) continuing this project: start here. Updated at the end of
every chunk. Last update: perf + art pass, 2026-12-07.

## What this is
Dreadspire: The Ley-Vaults — portrait mobile web survivors-like
(Vite + React 19 + TypeScript, HTML5 canvas). Repo `github.com/fytchx/GSTLValt`,
branch `main` (survivors became the whole game on 2026-12-07; the old ARPG is preserved under the git tag `arpg-final`). The owner edits on an
Android phone with Termux and sometimes in Google AI Studio.

Source of truth for design: `docs/SURVIVORS_MASTER_HANDOFF.md` (owner's master
plan: classes, synergies, gear, currencies, skill trees, chunks 4-7).

## Run / test
```
npm install
npm run dev          # dev server :3000 (slow on phones; use preview to judge perf)
npm run build && npm run preview   # production build on :4173
npx tsc --noEmit     # typecheck
npm test             # survivors, meta and settings tests
```
URL flags: `?debug` shows FPS and
enemy count; in debug, **L** grants a level.
All three checks (tsc, npm test, build) must stay green after every change.

## File map (`src/survivors/`)
- `data/` — pure data, all tuning lives here
  - `classes.ts` Warrior & Mage: HP, defense, speed, movement ability, 3 starters, extra draft abilities
  - `abilities.ts` every auto-cast ability (Lv1-5 via `ABILITY_LEVEL_EFFECTS`) + `MOVEMENT` (Charge, Blink)
  - `synergies.ts` Lv5+Lv5 pairs (`synergyForPair`)
  - `passives.ts` in-run passive draft cards
  - `enemies.ts` enemies, `RUN` constants, `xpToNext`, `spawnRate`
  - `gear.ts` slots, rarities (exact stat counts, salvage, weights), stat ranges, Legendary class enhancers, enhance cost curve, `SHOP` prices
  - `talentTrees.ts` 9-node Skill Tree per class, tier gates
  - `index.ts` re-exports
- `engine/`
  - `sim.ts` the whole simulation: pooled entities, spatial hash, auto-cast by ability `kind`, statuses (chill, freeze, stun, burn, bleed, armor break), synergies by id, draft/reroll, Warden. NOTE: `query()` reuses one array — use `queryCopy()` if you need to call another query while iterating.
  - `statCalc.ts` `computeRunStats(class, ...bonuses)`, `gearBonus`, `talentBonus`, `activeEnhancers`. Haste, Mastery, Crit, Defense, Max HP, move speed, pull, dash CD/range, synergy damage, rerolls all reach the sim.
  - `lootAndCraft.ts` `generateGear` (strict counts), `rollRarity`, `salvageValue`, `enhance`, `runRewards` (Gold/Talent Essence/gear at run end)
  - `persistence.ts` versioned localStorage save (`SaveData`), `migrate`, `loadSave`/`writeSave`, Skill Tree rules `canRankUp`/`pointsSpent`
  - Enhancers live in sim.ts (search `enhancers.has`). Deferred explosions go through `blasts` + `flushBlasts()` so kills never recurse into a query.
- `canvas/renderer.ts` cached offscreen floor/sprites, camera, all VFX
- `ui/` `SurvivorsGame.tsx` (root, owns the save; `buildRunSetup` turns save + pick into run bonuses) -> `CampfireHub.tsx` (wallet, class, 2-of-3 starters, Armory / Skill Tree / buy reroll token) -> `SurvivorsHUD.tsx` (run screen, game loop; calls `onFinish` once to pay out) with `LevelUpModal.tsx` (reroll button), `RunEndModal.tsx` (rewards); overlays `ArmoryOverlay.tsx`, `SkillTreeModal.tsx`; `format.ts`; styles in `survivors.css`
- Tests: `tests/survivors.test.ts` (combat), `tests/survivors_meta.test.ts` (gear, craft, trees, enhancers, rewards, saves)

- `settings.ts` player settings (joystick mode floating/dynamic/fixed, dead zone, size, opacity, full speed, left-handed, quality, effects, damage numbers, shake, vibration, FPS, auto-pause), saved under `dstlv.settings.v1`; `ui/SettingsModal.tsx` (opened from the campfire and the pause menu); `ui/icons/` + `ui/icons.ts` ability icons. Tests: `tests/settings.test.ts`.

The legacy ARPG code was deleted; see tag `arpg-final` if you ever need it.

## Chunk history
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

- **4b:** meta-progression. Gear (4 slots, Common..Legendary with exactly 1-5 stats, secondary stats Rare+ only, 6 Legendary class enhancers all implemented), Armory (equip per class, compare deltas, enhance +1..+5 with Gold+Scrap, salvage, 150-Gold Armory Cache = Uncommon+), Skill Trees (9 nodes, tier gates 3/6 points, refund button), Gold found in runs (thrall 12%, stalker 20%, hexer 45%) + end-of-run payout, Talent Essence (1 per 2 min + level/6 + 5 for Warden), gear drops (1 at 1:00, +1 per 3:00, +2 on a win with a guaranteed Rare+), reroll tokens (60 Gold, max 5) + keystone free reroll. Save key `dreadspire.survivors.save` v1. Runs still start fresh in-run; only Gold, Talent Essence, Scrap, gear, trees and tokens persist.

- **Perf pass (3d6c278):** sim steps by the real frame time in <=1/60 s pieces (no 90/120 Hz judder), camera follow is frame-rate independent, enemy grid is a flat array (no Map), separation walks the grid inline (calling query() boxed 3 floats per enemy per step), no Math.hypot in hot code, HUD bars only write the DOM when they change. ~6x less garbage per step, avg step 0.149 -> 0.085 ms headless.
- **Art pass:** Zane's Google Flow sheets live in `art/source/*.jpg`. `python3 scripts/art/extract.py && python3 scripts/art/pack.py` keys out the background, cuts frames, sizes them, cleans JPEG noise and writes `src/survivors/canvas/art/atlas.png` + `atlasData.ts` (generated; don't hand-edit). `canvas/atlas.ts` loads it and pre-builds mirrored + white (hit-flash) copies. Renderer uses the atlas when loaded (player walk/attack pose via `sim.castFlash`, enemy walk cycles facing the player, Warden/Hexer attack poses, gem pickups, painted floor tiles darkened so characters pop) and falls back to the old procedural shapes until then. To add art: drop a sheet in art/source, add it to `SHEETS` in extract.py and `ANIMS` in pack.py, re-run both. Not yet used: the FX sheet (fx.jpg, white on green) and UI kit (ui.jpg).

- **Fix pass:** phone fit (`100dvh`, safe-area padding, menus/modals scroll with `touch-action: pan-y`; no more desktop-mode workaround). Ability effects and projectiles now come from Zane's FX sheet (`art/source/fx.jpg` -> `canvas/art/fx.png`, white shapes tinted per colour once in `FxAtlas`). Damage numbers are pre-drawn outlined digits (no per-frame fillText). Status rings drawn as one batched path per status (a Frost Nova used to cost 100+ strokes per frame).

- **Main + settings pass:** legacy ARPG removed (code, ~15 MB assets, old docs/tests, `?legacy`), ability icons kept (64px). Settings menu: joystick floating/dynamic/fixed, dead zone (default 6%, was ~11%), size, opacity, always-full-speed, left-handed (dash + chips swap sides), graphics quality, reduced effects, damage numbers, screen shake (new, on player hit), vibration, FPS, auto-pause on app switch.

## NEXT TASK: chunk 5 (elites, chests)
1. `data/enemies.ts`: named Elite Prison Champions (e.g. 3 kinds with an affix each) spawning every 2:00; boss-like CC resistance (`boss: true` style flag or an `elite` flag).
2. Elites drop a Gear Chest (pickup in-run; contents granted at run end via `runRewards`) and a Talent Essence cluster (add `talentFound` to the sim like `goldFound`).
3. Renderer: elite crown/aura, chest sprite; HUD: elite incoming banner.
4. Tests: elites spawn on the 2-minute cadence, drop chest + TE, rewards include them.
Then chunk 6 (use art/source/fx.jpg for slashes/novas/projectiles and ui.jpg for 9-slice HUD frames, telegraph polish, damage-number toggle, layout polish), 7 (ascension tier after the Warden + balance of drop/stat curves).

## Known issues / notes
- Upgrading on device: `cp -r` never deletes moved files. When a chunk moves/deletes files, give the owner an explicit `rm -f` list (chunk 4a: src/survivors/{data.ts,sim.ts,render.ts,survivors.css,SurvivorsGame.tsx}). Imports use `../data/index` so a stale data.ts cannot shadow the folder.
- Not yet play-tested in a real browser by the AI (no headless browser in the build sandbox); renderer is smoke-tested with a mock canvas. Owner tests on Android Chrome.
- Economy (first guess, tune in data/gear.ts + lootAndCraft.runRewards): a 3-minute run pays roughly 100 Gold and 1-3 Talent Essence.
- Balance (bot runs): standing still dies around 2:30; kiting bots reach 3-6 min. Humans do better. Tune in `data/`.
- Perf: worst case 260 unkillable foes + full Lv5 kit: ~0.1 ms (Warrior) / ~0.27 ms (Mage) per sim step headless.
