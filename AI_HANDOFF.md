# AI HANDOFF — read this first

Any AI (or human) continuing this project: start here. Updated at the end of
every chunk. Last update: chunk 5a (acts + elites), 2026-12-07.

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
  - `acts.ts` — Act definitions: waves, timeline (elites, boss, random events), elites, affixes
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

### Chunk 5a: Act structure + Elite Champions (DONE)
- `data/acts.ts` (new): `ActDefinition` schema for Acts 1-5 (`waves`, `timeline`, `elites`, `affixPool`, `floor`), `AFFIXES`, `ELITE_RULES`, `waveAt()`. Act 1 `ACTS.prison` is live.
- Act 1 timeline (10:00): waves shift every 2:30 (The Cells, The Yard, The Pits, The Deep Block: spawn mix + spawn multiplier). Elites: Jailer Krag at 2:30 (thrall body), Vex the Iron-Bound at 5:00 (stalker body), Pyre-Keeper Vane at 7:30 (hexer body, still shoots). Warden at 10:00 (`type: 'boss'`); killing him wins.
- Elites roll one affix: Hasted (+45% speed), Molten (telegraphed fire burst around itself), Juggernaut (+80% HP, no knockback, extra CC resist), Vampiric (heals 8% max HP on hit, +15% damage). All elites: stun 40%, slow 60%, freeze becomes chill, knockback 25%.
- Per-enemy CC fields now live on `Enemy` (`stunMul`, `slowMul`, `kbMul`, `dmgMul`, `elite`, `eliteId`, `affix`). Bosses keep 0.3 stun / 0.5 slow / no knockback.
- Elite kill: XP gem, +15 Gold, +3 Talent Essence (`sim.talentFound`), and a Gear Chest pickup (`sim.chests`, walk over it -> `sim.chestsFound`). `runRewards` opens each chest into one Uncommon+ item and adds `talentFound`.
- Sim API: `sim.act`, `sim.wave`, `sim.elitesAlive`, `sim.banners` (HUD shifts them off: ELITE INCOMING / boss / GEAR CHEST), `sim.firedEvents`, `spawnElite(def, affix?)`, `dropChest(x, y)`, `onRandomEvent(kind, handler)`.
- Renderer: elite aura ellipse, bigger body (`radiusMul`), nameplate + HP bar, chest sprite (`pickups/chest` from the atlas) with glow. HUD: banner `.sv-elite-banner`, buzz on elite. Timer reads `sim.act.duration`.
- Tests: `tests/acts.test.ts` (11). `npm test` = 53 PASS. The Haste test now disables wave spawns so a level-up can't pause it.

### Dev menu (DONE)
- `ui/DevMenu.tsx`. `DEV_MENU = true` shows a dashed **Dev** button on the campfire and in the pause menu. Set it false (or `import.meta.env.DEV`) before release.
- Built entirely from data registries, so future content shows up automatically: currencies (`data/currencies.ts` CURRENCIES, new file: add a currency there + a SaveData field), gear (CLASSES x GEAR_SLOTS x RARITIES, enhancement up to MAX_PLUS), talents (TALENT_TREES, max/reset per class), abilities (class starters + extras), passives (PASSIVES), enemies (ENEMIES), elites + affixes (act.elites, AFFIXES), time jumps (act.timeline).
- Campfire tabs: Currency (−/+/0/max each), Gear (class, slot, rarity, +N, add 1 / add a set, clear unequipped), Talents, Save (reset records, wipe with double tap).
- In-run tabs: Run (god mode, heal, kill all, run Gold/TE, drop chest, timeline jumps, +30 s), Build (+1/5/10 levels with auto-pick toggle, any ability to max, passives +1), Spawn (any enemy x1/10/50, bosses, elites with chosen affix).
- Sim dev API: `devGod`, `devJumpTo`, `devKillAll`, `devHeal`, `devMaxAbilities`, `devAddLevels(n, autoPick)`, `devApply(type, id)`, `devSpawn(kind, n)`.

## NEXT TASKS (in order)

### 5b: Infinite seamless map (not started)
Goal: replace the 1536x1536 walled room with an endless floor. Keep the sim under 0.5 ms per step.
1. `data/enemies.ts` RUN: remove `arenaW/arenaH/wall` use from movement. In `sim.ts` delete clamping in `clampX/clampY` (make them identity or remove), the enemy position clamp in the enemy step (`e.x = Math.min(RUN.arenaW - RUN.wall ...)`), the shot out-of-bounds test (use distance from player > 900 instead), and the `spawnPoint()` clamp. Player starts at (0,0).
2. Spatial hash: the grid is a fixed array over the room (`CELL`, `GRID_W/H`, `cells`, `usedCells`, query + inlined separation walk). Make it player-relative: grid origin = `floor(px/CELL) - GRID_W/2` each step (GRID_W = GRID_H = 32 covers 2048 px), and treat enemies outside the window as unbucketed (they are far away and only need to walk toward the player).
3. Recycling: each step (or every 0.25 s), any non-boss, non-elite enemy farther than ~900 px from the player is teleported to a fresh `spawnPoint()` ring position (keeps HP). Gems farther than ~1000 px merge into the nearest gem kept or are dropped (keep the 220 cap). Chests never recycle.
4. Renderer: drop the pre-baked floor canvas (`buildFloor`). Draw the visible tiles each frame from `ATLAS.floor` (16 64px tiles), picking a tile with a hash of (tileX, tileY), e.g. `((tx * 73856093) ^ (ty * 19349663)) >>> 0) % n`, weighting tile 0 to ~70% so it stays calm. Better: cache a 3x3 chunk ring of 512px offscreen canvases keyed by chunk coords and rebuild only the new row/column when the camera crosses a chunk. Remove `clampAxis` camera clamping.
5. Tests: entities far beyond 1536 still collide and get hit; recycling keeps `enemies.length` stable; a 10-minute headless run in one direction keeps step time < 0.5 ms and no array grows unbounded.

### 5c: Gold UI kit + readability (PARTLY DONE: steps 3 and 4 done in the readability pass: outlined bigger counters, a second HUD row with wave name, Talent Essence and chests, brighter Warden/Molten telegraphs with a dark+color rim. Remaining: steps 1-2, the ui.jpg frames)
1. `art/source/ui.jpg` (gold-and-iron UI sheet). Extend `scripts/art/extract.py` (it cuts magenta/green backgrounds into sprites) to cut: a panel frame (for 9-slice), a small button frame, a bar frame (HP/XP), and a corner ornament. Save as `src/survivors/ui/art/*.png` (PNG with alpha).
2. Apply with CSS `border-image: url(...) <slice> fill / <width> stretch` on `.sv-modal`, `.sv-btn`, `.sv-hud-top`, `.sv-hp`, `.sv-xp`, chips, the level-up cards, CampfireHub panels, RunEndModal, ArmoryOverlay, SkillTreeModal. Keep a plain CSS fallback.
3. Readability: HUD counters (Gold, timer, kills, level) at least 15px, bold, cream `#f4e4c1` with a 2px dark outline (`text-shadow` in 4 directions), on a dark translucent plate. Add Talent Essence + chest counters to the HUD row (`sim.talentFound`, `sim.chestsFound`). Check that nothing overlaps on a 360x780 portrait screen.
4. Telegraphs: in `renderer.ts` the 'slam' fx (Warden + Molten) is drawn first. Make it a brighter fill (`#ff3b3b` at 0.25-0.45), a thick solid outer rim (3px, 0.95 alpha) plus the shrinking inner ring, so it reads over the dark floor. Hexer bolt windup: same treatment.

### Chunk 6: Random mid-run events (Mimic, Dark Trader)
- Add timeline entries of `type: 'random'` to `ACTS.prison.timeline` (e.g. `{ at: 200, type: 'random', kind: 'mimic', chance: 0.6 }`, `{ at: 380, type: 'random', kind: 'darkTrader', chance: 0.5 }`). Keep the timeline sorted by `at`.
- Register handlers in the SurvivorsSim constructor (or a new `engine/events.ts`) with `sim.onRandomEvent('mimic', handler)`. Mimic: spawn a fake chest near the player; when touched it becomes an elite-like enemy (use `spawnElite` with a new EliteDef) that drops `dropChest()` x2. Dark Trader: a stationary NPC; touching it pauses the run (`state = 'trader'`) and the HUD shows 3 offers paid with run Gold (heal, reroll token, random Lv up).
Then chunk 7: ascension tier after the Warden + balance of drop/stat curves.

### Art needed from the owner (none needed for 5a)
- 5c: `ui.jpg` is enough. A clean flat panel and a button on a solid magenta background (no perspective) would cut more cleanly.
- Elites (optional, now they reuse their base sprites, scaled + aura): one 4-frame walk sheet each for Jailer Krag, Vex the Iron-Bound, Pyre-Keeper Vane.
- Chunk 6: Mimic (closed chest pose + 4-frame open/bite walk), Dark Trader NPC (idle 2-4 frames), a small coin/offer card frame.
- Nice to have: an opened-chest sprite, a Talent Essence pickup sprite, affix icons (Hasted, Molten, Juggernaut, Vampiric), a skull/crown elite marker.

## Known issues / notes
- Upgrading on device: `cp -r` never deletes moved files. When a chunk moves/deletes files, give the owner an explicit `rm -f` list (chunk 4a: src/survivors/{data.ts,sim.ts,render.ts,survivors.css,SurvivorsGame.tsx}). Imports use `../data/index` so a stale data.ts cannot shadow the folder.
- Not yet play-tested in a real browser by the AI (no headless browser in the build sandbox); renderer is smoke-tested with a mock canvas. Owner tests on Android Chrome.
- Economy (first guess, tune in data/gear.ts + lootAndCraft.runRewards): a 3-minute run pays roughly 100 Gold and 1-3 Talent Essence.
- Balance (bot runs): standing still dies around 2:30; kiting bots reach 3-6 min. Humans do better. Tune in `data/`.
- Perf: worst case 260 unkillable foes + full Lv5 kit: ~0.1 ms (Warrior) / ~0.27 ms (Mage) per sim step headless.
