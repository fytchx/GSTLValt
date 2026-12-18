# AI HANDOFF — read this first

Any AI (or human) continuing this project: start here. Updated at the end of
every batch. Last update: 2026-12-17 08:15 PST (Gemini).

## >>> PICK UP HERE (2026-12-12, Active Tracker) <<<
Start every session like this:
1. Read `docs/GUARDRAILS.md`, `docs/DECISIONS.md`, and this section.
2. Each batch is one small commit on `main`. Run `npx tsc --noEmit`, `npm test`, and `npx vite build`, then hand the owner an incremental git bundle (`<base>..main`) zipped in `artifacts/file_generation/ttl=63d/output/` (never use `/tmp` on Android Termux — always extract to `~`).
3. **100% Data-Driven Rule:** Never hardcode classes, specs, slots, weights, tiers, or special cases in `sim.ts` or UI components.

### Completed (Batches 1–5)
- **Batch 1 (`ab76a1e`, `6b97e93`)**: Wired 50 `@dreadspire_ui` 128×128 icons, grounded Armory heroes, fixed Paladin Armory model (`paladin_camp.webp`).
- **Batch 2 (`117c35c`)**: Core stats (`Armor`, `Armor DR`, `Thorns`, `Weapon Power`, `Crit Damage`, `Element Damage`, `Resist`, `Life on Kill`; retired `Defense %`), 9-slot gear (`helm`, `armor`, `gloves`, `ring1`, `relic`, `ring2`, `weapon`, `offhand`, `boots`), post-total global `statCaps`, Act armor `K`, Smart Class Drops, 6-stat slot affix pools, dual-wield `0.6x` offhand, `LootFilterConfig`, and clean `SAVE_VERSION = 5` reset.
- **Batch 3 (`3a44336`)**: 3×3 Reliquary paperdoll with 2H offhand lock, Ring 1/2 comparison toggle, Bag Auto-Salvage filter, Scrap + Gold (`4×`) Forge overhaul (Salvage, Reroll Values, Reroll One Affix, Enhance `+1..+5`, Attune).
- **Batch 4 (`79c50a4`) & 4b (`b478997`)**: Separated Class Spec Tree from Blood Altar (`AltarTab`), floated `ClassSelectorBar` emblems above Campfire Profile Card, added `Skill Tree` popup (`V2Popover` + `TalentsV2`), replaced old `UiSlot` textures on Manual Class Ability selector with `V2ItemSquare`.
- **Batch 5 (`5d827ea`) & 5b (`24a35d0`)**: Replaced `talentTrees.ts` with authoritative 9 per-spec 3-tier trees (72 nodes), wired `SpecHookSet` + `specTrees` persistence (`3/6/10 Ley Gems`, free tier swaps & respec), rewrote `classes.ts` passives/bursts, floated Campfire class emblems in front of hero models, and fixed elemental icon aliases.
- **Batch 6 (`5145a2d`)**: Sim Lab (`smart`/`facetank` bots, `--geared`, `--tree`, median survival, `--csv`), Act I & Warden tuning, regenerated `classParity.json`.
- **Batch 7 (current commit — Hunter Class Prototype)**:
  - **Data & Gear (`classes.ts`, `abilities.ts`, `synergies.ts`, `specSynergies.ts`, `talentTrees.ts`, `gear.ts`, `balanceConfig.ts`, `statCalc.ts`):** Added `'hunter'` (`maxHp: 210, speed: 140, armorFamily: 'medium'`, `bow` + `quiver`, `Focus` max 5 -> `Eagle's Eye`), `'poison'` `DamageTag` + `poisonDamage` stat, 6 Hunter abilities (`companionHound`, `aimedShot`, `snareTrap`, `multiShot`, `serpentSting`, `explosiveShot`), 3 dashes (`disengage`, `packRush`, `trapRoll`), 5 Hunter Fusions (`packAmbush`, `pinnedPrey`, `alphaPredator`, `venomousVolley`, `explosiveSnare`), 3 Spec Synergies (`syn_predatorpack`, `syn_huntinggrounds`, `syn_ambush`), 24 per-spec talent nodes (`spec_beastmaster`, `spec_marksman`, `spec_trapwright`), and Legendary enhancers (`serpentFang`, `hawkEye`).
  - **Engine & Renderer (`sim.ts`, `renderer.ts`, `CampfireScene.tsx`, `vfx.ts`, `icons.ts`):** Implemented `Pet` AI (60% damage / 50% HP inherit, 10s respawn, utility targeting, `commandPetsSlam`), `Trap` arm/detonate/chain/stun/burn, `poison` DoT + `markTime`, `disengage`/`packRush`/`trapRoll` dashes, canvas rendering for pets & traps, and `HERO_ART_READY` fallback (`warrior`) until dedicated Hunter master art is added.
  - **Tests & Sim Lab (`tests/survivors.test.ts`, `scripts/balance-sim.ts`):** Added unit tests for Hound, Snare Trap, Serpent Sting poison, and Disengage; updated `--class=all` to iterate `CLASS_ORDER`. Verified Sim Lab: Lv 0 `smart` median `5:23` (Win `0%`, Warden `25%`), Lv 10 Rare + Tree Win `100%`, with `Beastmaster` (`10:51`), `Marksman` (`11:05`), and `Trapwright` (`11:00`) all within ~2% parity.

- **Batch 8 (current commit — Full Hunter Art, Sprite Animations & Data-Driven Companions)**:
  - **Static Hero & UI Art:** Added `public/assets/heroes/hunter_{camp,full,bust}.webp`, `companion_{wolf,bear}.webp`, `src/survivors/ui/kit/portrait_hunter.png`, `screens/crest_hunter{,_dim}.png`, `screens/splash_hunter.jpg`, `screens/tree_hunter.jpg`, and `icons/bannerHunter.png`.
  - **Ability, Spec & Dash Icons:** Added 12 custom icons in `src/survivors/ui/icons/` (`spec_beastmaster`, `spec_marksman`, `spec_trapwright`, `companionHound`, `aimedShot`, `snareTrap`, `multiShot`, `serpentSting`, `explosiveShot`, `disengage`, `packRush`, `trapRoll`), removed temporary aliases in `icons.ts`, and added the 6 spell icons to `SPELL_IDS`.
  - **In-Game Animated Sprites (`atlas.png` + `atlasData.ts`):** Cut and packed `hunter` (`idle` 4f, `walk` 6f, `attack` 6f, `cast` 4f, `death` 5f), `wolf` (`walk` 4f, `attack` 4f, `idle`), and `bear` (`walk` 4f, `attack` 4f, `idle`) into `atlas.png` (`1024×2175`, zero existing coordinates changed).
  - **100% Data-Driven Companion Registry (`data/companions.ts`, `classes.ts`, `sim.ts`, `renderer.ts`, `CampfireScene.tsx`):** Added `COMPANIONS` (`wolf`, `bear`), `ClassDefinition.defaultCompanions`, `SimOptions.companionIds`, animated atlas sprite rendering for pets (falling back to ellipse if unloaded), and 4-class arc positioning in `CampfireScene.tsx`.

### Unified Hero Model + Campfire Cards + HUD Fixes (2026-12-17, base `b6a7f2a`)
- **Universal hero scale (`HERO_HEIGHT = 41`, exact Mage reference size):** Measured real standing idle body heights (`warrior: 86, mage: 58, paladin: 60, hunter: 76`) in `art/frames2/pack.json` and repacked `atlas.png`, eliminating the ~40% Warrior/Hunter size drift.
- **Data-driven class architecture:** Added `ClassDefinition.burstVfx` (`data/classes.ts`), replaced hardcoded `drawPaladinBurst` with generic `drawClassBurst` in `renderer.ts`, cleared per-class `POSE_BY_ID` / `POSE_BY_KIND` tables to enforce one 4-state contract (`idle`, `walk`, `attack`, `cast`).
- **Campfire framed class cards:** Saved 5 Style #7 framed cards in `public/assets/cards/{warrior,mage,paladin,hunter,rogue}.webp`; `CampfireShowcase` now shows always-visible cards in the snap-scroll deck (zero phasing in/out).
- **UI bug fixes:** Fixed top HUD timer overlap (`hud.css`) and Settings `ULTRA` preset button clipping (`uiPack.css`).

### Style #7 Hero Sheets Wired + Perf Tweak (2026-12-17, base `673aa39`)
- **Style #7 (Angular Geometric Dark-Fantasy Cartoon)** locked as the game's art direction (`art/masters/style7_{warrior,mage,hunter,rogue}.webp`).
- **Cut & packed into `atlas.png` (`2.08 MB`, Pillow-only `pack.py`):**
  - **Paladin:** new deep-violet & gold inquisitor (`idle`, `cast`, `overhead`). *(Needs 3-frame Movement + Slam strip to finish.)*
  - **Mage:** combined Sheet 1 + Sheet 2 (`idle`, `walk`, `attack`, `cast`, `orb`, `staff`).
  - **Warrior:** combined Sheet 1 + Sheet 2 (`idle`, `walk`, `attack`, `cast`, `slam`).
  - **Hunter:** 9-frame strip with gentle magenta key (`idle`, `walk`, `attack`, `cast`).
- **Rogue staged:** 9-frame strip saved in `art/rogue/frame_0..8.png` ready for Phase 8.
- **Perf tweak:** `imageSmoothingQuality = 'low'` in `renderer.ts` (faster on Mali GPU at `500` zoom).

### Perf & Style Direction Update (2026-12-17, base `faaecbc`)
- **Single direct canvas + `QUALITY_DPR` restored** (`renderer.ts`, `SurvivorsHUD.tsx`): removed `pix`/`glowBuf` double buffers and full-screen 2.53M px additive blit that stalled the Galaxy A15. Kept all Phase 1 structural wins (fixed-cell foot pivots, recovered `hunter`/`wolf`/`bear`, Pillow-only `pack.py`, uniform `0.5` `FLOOR_SCALE`, unified foot-y sort, pet follow offset, no pickup/chest bob or `squashY`).
- **Zero-GC y-sort pool:** replaced per-frame `{ fy, kind, idx }` allocations and `Array.sort` with a reused `drawPool` + insertion sort.
- **Style 2B + outline kept:** removed `image-rendering: pixelated` on `.sv-canvas`, enabled `imageSmoothingEnabled = true` / `imageSmoothingQuality = 'high'` for crisp Emberhilt / Halls of Torment / VS style; kept the current hero outline; lowered fog/ley blob counts on `medium` (`2 fog / 1 ley`) and `high` (`4 fog / 2 ley`).
- **App-switch / native stability:** added `ResizeObserver`, `visibilitychange`, `pageshow`, and `0×0` guards + hidden-tab draw skip in `SurvivorsHUD.tsx`. Native target: Capacitor (Android + iOS).

### Phases 1 & 2 Complete (2026-12-17, base `b60da7b`)
- **Decisions logged (`docs/DECISIONS.md`):** Recorded approved recommendations from `docs/master/08_OWNER_DECISIONS.md`.
- **Phase 1 — Render Foundation:**
  - `scripts/art/pack.py`: ported to Pillow-only (no numpy); recovered `hunter`, `wolf`, and `bear` source frames from `atlas.png` into `art/frames2/` & `pack.json`; re-padded all trimmed frames (Mage, Paladin, enemies, elites, NPCs, landmarks, pickups) into fixed cells with bottom-center foot pivots; emitted `cells`/`pivots` metadata in `atlasData.ts`.
  - `src/survivors/canvas/atlas.ts`: fixed-cell sheet scaling (stopped per-frame height normalizing), foot-pivot alignment, removed dead `drawHeld`.
  - `src/survivors/canvas/renderer.ts`: fixed 270 px-wide virtual buffer (`WORLD_TO_PX = 0.625`) with whole-number upscale `k = max(1, floor(devW / 270))`, separate half/quarter-res additive `glowBuf` for fog/ley glow/player aura/lights, integer virtual-px camera rounding & shake (capped at 3 vpx), removed bob/squash tweens (`squashY`, pickup/chest/trader bob), uniform `0.5` `FLOOR_SCALE`, unified y-sorted draw list (enemies, pets, hero), added `hunter: 44` to `ART_HEIGHT`, read pet height from `COMPANIONS`, removed duplicate `ATLAS_REF`, 1 vpx class-colored hero rim.
  - `src/survivors/ui/SurvivorsHUD.tsx` & `survivors.css`: dropped `QUALITY_DPR` cap on world canvas backing store (full device DPR); added `image-rendering: pixelated; image-rendering: crisp-edges;` to `.sv-canvas`.
  - `src/survivors/engine/sim.ts`: improved pet idle follow offset (`-faceX * 30`, `+8`, min 22u from hero).
- **Phase 2 — Correctness Fixes (`tests/phase2Fixes.test.ts`, 11 tests):**
  - Endless now keeps spawning enemies/elites after the Warden dies (`wardenSpawned && warden?.alive`).
  - `migrate()` preserves v5+ saves (`r.version < 5` guard instead of `< SAVE_VERSION`).
  - 4 shared abilities (`soulHarvest`, `chainFrost`, `cinderRing`, `spireBolt`) now unlock via secret seals (`firstMartyr`, `sunkenCell`, `ashenPenance`, `blindJailer`) with `secretsFound` passed into `AltarContext`.
  - Added 4-step `ABILITY_LEVEL_EFFECTS` for all 6 Paladin abilities per `03_CLASSES.md` §6.4 (`classParity.json` regenerated; only Paladin `purgingFlame` changed 5033 -> 5048).
  - Fixed 4 Hunter talent deltas (`heavy_draw`, `snipers_patience`, `wider_snare`, `fast_arming`) and renamed `Hunter's Mark` -> `Quarry Mark` and `Lone Wolf` -> `Solitary Draw`.
  - Fixed Snare Trap arm time (0.6 s default instead of `duration` 2.0 s, including the cast caller in `sim.ts`).
  - Enemy damage scaling per 08 #40: flat in Act 1, `×(1 + 0.06 × min past act duration)` in Endless; removed dead `dmgScalePerMinute: 0.16` from `enemies.ts` and `balanceConfig.ts`.
  - Fixed Ley-Storm banner text (only promises 2x XP, not Gold).
  - Soul-Echo no longer spawns on run 1 when `lastEcho` is absent.
  - End-of-run loot (`runRewards`) now uses `sim.rng.lootRng` instead of `Math.random`.
  - Pet stats updated to 75% HP inherit, 12 s respawn, and 320u hard leash; Hunter `role` set to `'ranged'`.
- **Checks:** `npx tsc --noEmit`, `npm test` (including `phase2Fixes.test.ts` + `classParity.test.ts`), and `npx vite build` all green.
- **What's Next (after owner phone check):** Phase 3 — master 64-color palette, `pixelize.py`, `artlint.py`, contact-sheet script, and the Warrior identity pilot.

### MASTER SPEC (owner, 2026-12-17), read first
`docs/master/` is now the source of truth (index in `00_INDEX.md`, roadmap in `07_ROADMAP.md`, open calls in `08_OWNER_DECISIONS.md`). It supersedes the Hunter-polish queue below. Goal: master and lock in the look and identity of what exists, no redo.

### Roles (owner, 2026-12-17)
- **Gemini = art, end to end**: sprites, animation strips, icons, UI frames and VFX. It cuts and packs them (Pillow-only scripts + manifests) and wires them into the game (atlas/pack, ATLAS_REF/ART_HEIGHT, pose maps, icon ids, CSS skins). It changes no gameplay, balance, save or system logic. After each drop it sends a contact sheet + bundle and STOPS.
- **Hark = everything else**: gameplay, systems, UI behaviour/layout logic, balance, saves, tests, and review of Gemini's wiring.
- The owner pulls bundles from both. Gemini: always `git fetch && git reset --hard origin/main` before starting.
- **Delivery (both AIs):** hand over ONE file, a git bundle of `origin/main..main` (a .bundle, or a .zip with the .bundle inside). The owner downloads it and types `dsync` in Termux, which runs `scripts/dsync.sh`: it picks the newest .bundle/.zip in Downloads, pulls it into main, pushes, and files it away. Never ask the owner to run other git commands.

### What's Left (owner order, 2026-12-17)
1. **Polish Hunter.** Gemini: Hunter animation set to `docs/CLASS_ANIM_SPEC.md` (ranged bow attack), plus Wolf/Bear walk/attack/hit/death on the same 96px cell rules, and missing level-up card icons. Gemini also wires these in (new frames, icons, arrow sprite). Hark: companion offset/y-sort (the wolf currently draws on top of the hero), class outline thickness, empty-icon fallback.
2. **Rogue class.** Hark: kit, specs, talents and code (medium armor, 1H dagger + tome, dual-wield 2nd dagger at Spec 3, shares the `poison` tag). Gemini: Rogue master/camp/bust art and the full animation set to spec from day one.
3. **Polish all classes.** Gemini: Mage and Paladin redo like the Warrior (8ec4419), then a Warrior check against the spec. Hark: wiring and pose maps.
4. **Gameplay + content expansion** (Acts 2+, Warden phases, Altar Tree, secrets).

## What this is
Dreadspire: The Ley-Vaults — portrait mobile web survivors-like
(Vite + React 19 + TypeScript, HTML5 canvas). Repo `github.com/fytchx/GSTLValt`,
branch `main` (survivors became the whole game on 2026-12-07; the old ARPG is preserved under the git tag `arpg-final`). The owner edits on an
Android phone with Termux and sometimes in Google AI Studio.

Source of truth for design: `docs/CLASS_ITEM_ECONOMY_SPEC.md` (owner-adopted
structure for classes, abilities, procs and gear; see "Spec build" below for
where the code deliberately differs). Older plan: `docs/SURVIVORS_MASTER_HANDOFF.md`.

> Read docs/GUARDRAILS.md before changing anything.

**Owner decisions live in `docs/DECISIONS.md`. Read it before design work, and log new choices there.**

## Start here (5 minutes)
1. `npm install`, then `npm run dev` (or `npx vite build && npx vite preview --port 4173`).
2. Every change must pass: `npx tsc --noEmit`, `npm test`, `npm run build`. One small commit per chunk.
3. Read, in order: `docs/GUARDRAILS.md`, `docs/DECISIONS.md` (owner rules win), then the "Latest" sections below.
4. Map: tuning/content in `src/survivors/data/`, simulation in `engine/sim.ts`, saves in `engine/persistence.ts`, canvas in `canvas/`, menus in `ui/` (CampfireHub.tsx = hub, V2.tsx + uiV2.css = UI pack v2 primitives), audio in `audio/`.

### Rules that bite
- Save shape changes: bump nothing unless needed, but always extend `migrate()` in persistence.ts and add a test.
- `tests/fixtures/classParity.json` is a golden replay. Intentional gameplay changes: `npm run golden`, and say so in the commit. Otherwise parity must hold.
- Seeded content: adding to a seeded pool (mutators, events) changes what seeds pick, which needs the golden regenerated.
- Menus show master art only (public/assets/heroes), never tiny sprites. Menus fit one phone screen with no scrolling.
- Sounds stay soft/sampled. No synth beeps (sfx.ts SAMPLE_MAP).
- Pixel icons: 32x32, max 16 colours, no AA. Glow FX art on pure black, additive.
- `DEV_MENU` in ui/DevMenu.tsx must be false before a release.
- Nothing has been browser-tested by Hark; the owner checks on an Android phone.

### Next tasks (Progression v3 section 8, in this order)
1. Passives to 12+ in `data/passives.ts` (lifesteal, +1 projectile, +AoE size, chilled shatter, kill-streak ramp, low-HP vow). Hook them in `hurtEnemy` / `killEnemy` in sim.ts, the same way the enhancers there do.
2. Shared Vault abilities 4 -> 8 in `data/abilities.ts`: Chain Frost, Soul Harvest, Spire Bolt, Cinder Ring. Then 6 new cross-tag synergies in `data/synergies.ts`.
3. Landmarks in `data/runEvents.ts` (+ leyCrystalVein that pays 1 Ley Gem, soulBrazier, forgottenArmory) and mid-run events (+ cursedObelisk, wanderingPriest, leyStormSurge). Regenerate the golden.
4. v2 screens: Altar Seals as a 4-wide `frame_medallion` grid (AltarTab.tsx), LevelUpModal on `frame_card_tall_<rarity>`, Pause, RunEndModal with the Descent Score breakdown (RunRewards.score), a Class XP bar, Ley Gems and gear earned.
Tuning numbers everywhere are first guesses; keep them in data files, not inline.

## Latest (2026-12-11 — Spec rework, Spec Synergy, VFX batch 1, Hark)
- SAVE_VERSION 4. A spec = passive + the starter spell (spec.startingAbilityId); no separate starter picker. Spec 1 open at Lv 0, spec 2 Lv 5, spec 3 Lv 15, Spec Synergy Lv 25 (`synergyUnlocked`). Altar `altarSpecRank` 1/2/3 grants spec 2 / spec 3 / Synergy to every class (Altar Tree node to wire in step 4). Manuals: base dash always + one more at Lv 5/10/15.
- `activeSpecIds(save, class, picks)` (persistence): last pick, or last two with Synergy. RunPick.specIds -> SimOptions.specIds. Legacy `specId` path kept for tests/golden.
- data/specSynergies.ts: 9 synergies as data rules (trigger -> nova/cast/buff/cdr). Sim: `specs[]`, `specSynergy`, `synTrigger`, `synBuffs` (feed burstStat). Design source docs/SPEC_SYNERGIES.md (Gemini).
- Sentinel passive: getting hit cuts Judgment cd 0.25s (onHurtCdr). Vault Arsenal node (id starter_slots) is now +4% Multi-Cast/rank.
- In-run ability "synergies" are now called Fusions in the UI (code ids unchanged: data/synergies.ts, sim.synergies).
- Campfire: START at the top, specs with an i-tab info panel (bonus + starter), Synergy box, Records & Stats popup.
- VFX batch 1 (Gemini): canvas/art/vfx2.png + vfxData2.ts override 16 CC0 clips by name (canvas/vfx.ts clipFor). Next batches: the other 30 clips; SFX from the Sonniss GDC bundle.

## Latest (2026-12-11 — Natural Arena Floor)
- **Floor art & packer (`scripts/art/cut_floor.py`, `public/assets/arena/floor/`):**
  - 3 seamless 1024×1024 `.webp` base ground textures (`floor_base_earth`, `floor_base_stone`, `floor_base_ash`).
  - `floor_atlas.png` + `floor_atlas.json`: 36 sprites (12 decals, 6 stone islands, 18 scatter props), magenta-keyed with edge colour decontamination (and brightness-to-alpha for `decal_ley_1`).
  - 5 atmosphere sprites (`fog_blob_1..3`, `shadow_blob_1`, `ley_glow_1`) cut on fixed 3×2 grid cells with brightness-to-alpha and smooth cell-edge fades.
- **How the floor is built now (`src/survivors/canvas/floorAssets.ts`, `src/survivors/canvas/renderer.ts`, `src/survivors/ui/SurvivorsHUD.tsx`):**
  - `FloorArt` loads the base textures, floor atlas (pre-muting pale props ~30% at load), and atmosphere sprites, falling back cleanly to legacy `atlas.floorTiles` if anything fails to load.
  - `buildFloorChunk()` bakes each 512×512 chunk once: (1) world-continuous seeded 2D value noise (`hash2d` fBm on a 33×33 mask upscaled smoothly) splats earth, stone, and ash with zero chunk seams; (2) 1–3 non-overlapping stone islands (scale 0.8–1.2, random rotation); (3) 6–12 soft-edged decals (scale 0.6–1.4, random tint/alpha, additive `decal_ley_1`); (4) 20–40 rotated props clustered around islands and chunk edges (skulls capped at <=1/chunk, pale props darkened); (5) rare braziers + `prop_candle_stub_1` + `island_ritual_circle` push to `chunk.lights`/`FLOOR_LIGHTS`.
  - `Renderer.draw()` renders slow-drifting additive `fog_blob_*` and `ley_glow_1` (plus subtle `shadow_blob_1` on High) over the floor and under entities, scaled by Graphics quality (`off` on `low`).

## Latest (2026-12-09 — Progression v3 phase 2, Hark)
- Class tree (data/talentTrees.ts): 6 nodes per class, row 1 shared core (starter_slots max 2, vault_tempo), row 2 four class nodes; costs Gold + Ley Gems per rank (nextRankCost). persistence: rankUpTalent / refundTalents (full refund); v1/v2 ranks refund as Ley Gems on migrate (LEGACY_TALENT_COST). TalentsV2 redrawn (Vault Core / Class Path rows).
- New StatBonus fields: physical/bleed/fire/frost/radiant damage (RunStats.tagDamage by ability tag), burnDuration (fire abilities' duration), chillSlow (chill duration), aoeRadius (aoe-tagged radius), killHeal, healingReceived, regenPct. All 1x at zero, so parity holds.
- Forge (ArmoryOverlay forge mode): per line Reroll Value (REROLL_VALUE_COST by rarity, roll bar) and Reroll Affix (60 Gold + 15 Scrap); Legendary Reroll Enchant (2 Ley Gems); Enhance; Salvage shows Scrap/Gems.
- Campfire: class card (Lv, XP bar, per-class records, 8 computed stats, loadout strip with locks). No gear on the Campfire; the loadout sheet is Starters / Manual / Spec / Seed.
- Fix pass after phone screenshots: SFX has no synth fallback for sampled sounds (beeps were the 'arcade' sounds; clang uses crit sample; failed loads retry); armory --slot shrinks with dvh so the bag fits; class card grids can't overflow; START uses the master pack button (btn_start_master.png); talents are one row per node with a direct buy button (no popover).
- Phase 3 (section 8) progress: DONE Endless Descent (SimOptions.endless, ENDLESS tuning in sim.ts, unlocks after the first Warden kill), daily quests (data/dailyQuests.ts, save.daily, Merchant claims), 8 new enhancers (14 total), 3 pickups (leyGemShard, magnetOrb, frenzyTonic), 3 mutators (volatileCorpses, swarmingTide, gildedVaults; golden regenerated on purpose).
- Phase 3 TODO: 12+ passives, 4 shared abilities (Chain Frost, Soul Harvest, Spire Bolt, Cinder Ring), 6 synergies, 3 landmarks (leyCrystalVein, soulBrazier, forgottenArmory), 3 events (cursedObelisk, wanderingPriest, leyStormSurge), v2 screens (Seals medallion grid, LevelUpModal, Pause, RunEndModal with score breakdown).

## Latest (2026-12-09 — Progression v3 phase 1, Hark)
- SAVE_VERSION 3 (persistence.ts migrate: leyEmbers + talentEssence -> leyGems, requiredLevel backfilled, classRecords).
- data/altar.ts: xpForNextClassLevel / classXpProgress / classLevelForXp (Level 0 based). lootAndCraft.ts: descentScore, runLeyGems, RunSummary, salvageValue -> {scrap, leyGems}, meetsLevel. persistence.ts: classLevel, starterSlotsFor (1 + talents.starter_slots), syncProgressionUnlocks (CLASS_UNLOCK_MILESTONES in classes.ts), canEquip, recordClassRun.
- sim.ts: Ascendance gone; leyGemsFound + mimicsKilled; gem rolls use rng.gemRng (own stream, parity golden unchanged). 1..3 starters.
- SurvivorsGame.sanitizePick enforces loadout rules; gear over the class level is ignored in runs and blocked in the Armory (Req. Lv badge).
- Talent nodes temporarily cost Ley Gems (same numbers) until the phase 2 Gold+Gem tree. SkillTreeModal deleted.
- NEXT: phase 2 = spec sections 5-7, phase 3 = section 8 (see docs/DECISIONS.md 12-09 Progression v3).

## Latest (2026-12-09 — Master hero art in menus + clean title, Hark)
- `scripts/art/cut_masters.py`: keys art/masters/master_<id>.png -> public/assets/heroes/<id>_full.webp (640 tall) + <id>_bust.webp (160 sq). Bust crops in BUST table.
- Campfire = CampfireShowcase (CampfireScene.tsx): one hero at a time, full master art with idle breathe (.v2-hero-art), bust chips + swipe to switch, tap hero for loadout. Armory doll uses the full master art behind the slots. HeroPortrait uses busts.
- Title: record card, wallet and big button removed; glowing "Tap to Descend" + best line, round settings icon. Logo double image fixed: crackle.webp is a second wordmark with different letterforms, so the overlay was dropped; the crackle is now a brief glow on the wordmark, switched off from JS.
- Sub-tabs get a dark backing strip so they read over the forge art.

## Latest (2026-12-09 — UI pack v2, no-scroll hub, Hark)
- Gemini UI pack v2 imported: `public/assets/ui-v2/` (backdrops as webp, frames quantized PNG). Re-import any new drop with `python3 scripts/art/import_ui_v2.py <unzipped dir>`; it regenerates `ui/uiV2.gen.ts` (paths + 9-slice insets) and `ui/uiV2.gen.css` (`.v2-<name>` classes, border-image at 0.36 design scale).
- `ui/V2.tsx`: V2Frame, V2Button, V2IconButton, V2Tabs, V2Pager + usePaged, V2Sheet, V2Popover, V2ItemSquare, V2SkullSlot. Layout CSS: `ui/uiV2.css` (loaded last).
- Hub = top bar | body (overflow hidden) | 4-station dock (Campfire, Armory, Altar, Merchant). Painted backdrop per station. Settings = bottom sheet from the gear.
- Campfire: heroes flank the painted fire (CampfireScene `v2`), nameplate, kit row, START. Full loadout moved into a bottom sheet.
- Armory Gear = Reliquary (skull slots: helm/armor/gloves/boots left, ring/relic right, weapon/offhand plinths), power line -> stats popover, paged 6x3 bag, sort Rarity/Slot, inspect popover. Forge = item over the anvil, stat rows with reforge, Enhance/Salvage, paged 6x2 bag.
- Altar: Talents (ui/TalentsV2.tsx) fits one screen, node popover. Ascendance = 3 tall cards. Seals still scrolls inside its window (next: medallion grid).
- Not yet v2: Seals, in-run draft/pause/results, title. SkillTreeModal is now unused by the hub.

## Latest (2026-12-09 — Master asset pack in-run, Hark)
- Owner's master pack lives in `art/pack/` (keyed RGBA strips + `manifest.json`; heroes, enemies, Warden 2x, elites, Dark Trader, Vault Mimic, altar shrine, portal, prison tiles/props, pickups, UI icons, title VFX).
- `scripts/art/extract_pack.py` cuts strips by manifest cells, puts weapon heads that spilled into the next cell back (STRAY_FIX), drops broken frames (DROP), re-centres frames on the legs, writes `art/frames2/` + `pack.json`. Then `scripts/art/pack.py` builds the atlas. Rebuild: `pip install numpy pillow scipy && python3 scripts/art/extract_pack.py && python3 scripts/art/pack.py`.
- Renderer: heroes play idle / 6-frame walk / attack strip across the cast flash / charge / death strip; weapon overlays retired (WEAPON_HOLDERS empty). Enemies: 6-frame walk, windup, attack strip, hit pose on flash, animated death corpses. Elites draw their own bodies via `EliteDef.sprite` (krag, vex, vane, mimic). Dark Trader is a sprite. Floor = 4 pack tiles (grate rare), props = 5 pack props, crates use the pack crate, gear chest uses the pack chest.
- Old `art/v2`, `extract_v2.py` and their frames are deleted; notes below about them are history.
- Pass 2 (same day): per-ability hero poses (renderer POSE_BY_ID / POSE_BY_KIND, ASC_POSE for Bladestorm whirl; sim.castPose is render-only), magenta despill + gold shield glow in extract_pack.py, living title (ui/LivingTitle.tsx, public/assets/title/*.webp, no auto-advance), class banners (icons.ts classBanner), gold start button (.ui-btn-start-art), damage-tag chips on draft cards (TAG_ICON), pack proc icons for power-ups, altar shrine sprite on landmarks and the Altar tab, heroes sit (rest strip) around the campfire, Armory nav uses the anvil.
- Menu rebuild (12-09): CampfireHub tabs hero/armory/altar/merchant/settings with SubTabs; ArmoryOverlay mode gear|forge; MerchantTab.tsx; Ascendance list inline in CampfireHub; settings = top-bar gear. 8 gear slots, SAVE_VERSION 2, save.leyEmbers, REFORGE_COST {leyEmbers:1}, LEY_EMBER_SOURCES in data/currencies.ts. See docs/DECISIONS.md.
- Waiting on systems (icons already in ui/icons): leyEmber (reforge currency), slotGloves/slotOffhand (8 slots), questScroll/rewardChest/statusDone (dailies), stationMerchant (Merchant tab), hub portal sprite (hub start), trader vanish strip.
- (Superseded) Not wired yet: extra strips (paladin slam/overhead/shield cast/rest, warrior whirl/slam/guard/dash/march, mage orb/staff/surge/rest, warden roar, trader vanish, altar, portal, new pickups). They're in the atlas for per-ability poses and the hub.
- Known art issues: paladin and warrior idle are one frame (the other cells were broken); Vane walks on 4 frames; the paladin shield still shows a cross instead of the spire.

## Latest (2026-12-09 — One UI skin + audit, Hark)
- `public/assets/ui-pack` is now the ONLY UI skin. Old kit frames (`ui/kit/*.png`), `public/assets/ui-gothic`, `cut_ui.py`, and `hollow_frames.py` were removed. kit.css and survivors.css sv-* rules now point at ui-pack.
- `scripts/art/defringe_pack.py` cleans the magenta halo from pack cutouts; run it on every new pack drop. Icons are downscaled to 128 px.
- Hero art reboot: `art/masters/` (paladin, warrior, mage masters, weapons baked in); `art/heroes/paladin/` round-1 strips (uncut). Outlines, trails and glows stay in code.
- Full audit and priorities: `docs/AUDIT_2026-12-09.md`.

## Latest (2026-12-08 — Seeded Runs Spec, Chunk 3 Complete)
- **Chunk 3 (`docs/SEEDED_RUNS_TACTICAL_AI_SPEC.md`):**
  - **Seeded Floor Mutators (`src/survivors/data/runEvents.ts`, `sim.ts`, `SurvivorsHUD.tsx`):** Rolled at descent start via `eventRng` (`Surcharged Ley-Veins`, `Iron Tithe`, `Blood-Haze`), displayed via opening banner and Pause menu.
  - **Interactive Arena Landmarks (`sim.ts`, `renderer.ts`):** 2–3 seeded landmarks spawn per run (`Blood Shrine`, `Cursed Anvil`, `Shattered Reliquary`) with world pedestals and off-screen pointers.
  - **Choice-Based Mini-Boss Reliquary Chests (`ReliquaryModal.tsx`, `sim.ts`, `SurvivorsHUD.tsx`):** Picking up a non-Mimic Gear Chest opens a 3-card Reliquary modal (*Empowerment*, *Awakening*, *Spoils*).
  - **Soul-Echo Ghost Encounters (`persistence.ts`, `SurvivorsGame.tsx`, `sim.ts`, `renderer.ts`):** Saves the player's last run snapshot (`lastEcho`) and spawns a spectral cyan Soul-Echo past minute 3 (`180s`) that drops `+1 Gear Chest`, `+2 TE`, and `+30 Gold`.
  - **NEXT:** Wait for Android Chrome test feedback on Chunk 3 before implementing **Chunk 4** (Micro Hit-Stop, Ascending XP Audio Pitch Ramp, Off-Screen Edge Chevrons & Final Tuning).

## Latest (2026-12-08 — Seeded Runs Spec, Chunk 2 Complete)
- **Chunk 2 (`docs/SEEDED_RUNS_TACTICAL_AI_SPEC.md`):**
  - **Wretched Thrall (`sim.ts`):** Added soft Boids inverse-square separation inside the inline spatial grid walk so swarms fan into navigable crescents instead of stacking tightly.
  - **Vault Stalker (`sim.ts`, `renderer.ts`):** Added player velocity tracking (`pvx`, `pvy`), predictive intercept (`player + v * 0.45s`), and a `0.45s` crimson claw-line telegraph (`telegraph` SFX + `'line'` FX) before a high-speed lunge (`aiTime`).
  - **Concordat Hexer (`sim.ts`, `renderer.ts`):** Added `240px` lateral orbit ring, `< 120px` backpedal, and a `0.85s` purple floor rune telegraph (`'slam'` FX + `telegraph` SFX) at the player's position when within `300px`.
  - **Seeded Formation Waves (`sim.ts`):** Every `75s` (while Warden is not spawned), `spawnRng` triggers either a **Breach Ring** (14 Thralls with an illuminated `70°` escape gap) or a **Stalker Phalanx** (5-Stalker V-wedge).
  - **NEXT:** Wait for Android Chrome test feedback on Chunk 2 before implementing **Chunk 3** (Floor Mutators, Interactive Landmarks, Choice-Based Mini-Boss Chests, Iron Mimics, and Soul-Echoes).

## Latest (2026-12-08 — Seeded Runs Spec, Chunk 1 Complete)
- **Chunk 1 (`docs/SEEDED_RUNS_TACTICAL_AI_SPEC.md`):**
  - **Deterministic Seeded PRNG (`src/survivors/engine/rng.ts`):** Mulberry32 split into 5 independent sub-streams (`spawnRng`, `eventRng`, `lootRng`, `draftRng`, `combatRng`) + readable 6-char seed codes (e.g. `LEY-94K`).
  - **Centralized Balance Config (`src/survivors/data/balanceConfig.ts`):** Extracted `xpToNextBalanced` (`Base + (L-1)*Step + floor((L-1)^1.15)`), `spawnRateBalanced`, class scalars, and drop weights.
  - **Draft Controls (`sim.ts`, `LevelUpModal.tsx`):** Added `Banish` (2 charges per run, permanently excludes an ability from `draftRng` for the run) and `Pin` (1 active slot, freezes an offered card in Slot 1 across rerolls).
  - **Seed UI (`CampfireHub.tsx`, `SurvivorsHUD.tsx`, `RunEndModal.tsx`):** Optional manual seed input on the Descent setup screen + subtle `Seed: <CODE>` readout on Pause and Run-End screens.
  - **NEXT:** Wait for Android Chrome test feedback on Chunk 1 before implementing **Chunk 2** (Clever, Telegraphed Enemy AI Steering & Formation Waves).

## Latest (2026-12-08 late night)
- **Spec-Tied Movement/Utility Abilities, Weapon Overlays & Floor/Trail Polish:**
  - `sim.ts` (`stepAbilities`): Trail spells (`kind === 'trail'`, `hallowedGround`, `pyreTrail`) no longer trigger `castFlash`, stopping the pouncing/bobbing animation while walking.
  - `renderer.ts` (`buildFloor`, `WEAPON_HOLDERS`, `setWeapon`): Shrunk oversized skull floor prop (`prop_1`) to `0.38x`; added weapon overlay hand anchors for `paladin` and `mage` with class defaults (`w6` hammer / `w1` mace / `w2` axe).
  - `data/abilities.ts` + `data/classes.ts` + `data/vfx.ts` + `engine/sim.ts` + `ui/icons.ts` + `ui/SurvivorsHUD.tsx`: Added 9 spec-tied movement/utility abilities (`sim.move` resolves `spec.dashId` when a spec is picked, parity-safe when none):
    - Paladin: `vindicationSprint` (+65% Move Speed 2s), `sentinelBarrier` (1-hit absorb + `onBlock`), `inquisitionBlind` (150px AoE 1s stun on non-bosses).
    - Mage: `pyromancyToggle` (toggleable +45% Move Speed, drains 3.5% max HP/s down to 1 HP), `arcanistBlink` (190px teleport + 1.5s invuln), `cryomancyIceBlock` (3s invuln + root).
    - Warrior: `armsCharge` (230px dash + 1s stun), `furyEnrage` (4s +45% AS / +25% dmg / +20% MS / +25% dmg taken), `protectionBulwark` (Shield Wall: 4s +50% Defense + knockback pulse).

- **VFX & Spell Polish + Class-Colored Character Outline:**
  - `canvas/atlas.ts` + `canvas/renderer.ts`: Added cached solid-color silhouette tinting (`Atlas.drawOutline`) and a super-thin (`0.8` world px) class-colored outline (`sim.cls.color`) behind the active player sprite.
  - `engine/sim.ts` + `canvas/renderer.ts` + `data/vfx.ts` + `canvas/lighting.ts`:
    - `pyreTrail` (`pyre`) and `hallowedGround` (`hallowed`) now emit their sprite VFX (`fire/ground-flames`, `holy/purify`) and render as layered glowing ground rings/pools instead of flat circles (including `leySnare` and `fissure`).
    - `chainLightning` and `orb` zaps now always draw jagged multi-segment lightning bolts (`bolt`) alongside `static-burst` on every jump (unthrottled).
    - Paladin `judgment` now glows and zaps in holy gold (`#ffd873` / `#fff2c2`) instead of arcane purple, and emits `holy-explosion` on cast. Paladin Charge dash streak also uses gold (`#ffd27a`).
    - Synergy effects (`sweepingStrikes`, `colossusSmash`, `seismicShatter`, `wrathOfTheSpire`) clear `curSrc` so they render dedicated synergy arcs/novas instead of replaying the parent melee clip; `dash` and `blink` motion trails now draw underneath their sprite clips.

## Previous (2026-12-08 night, Hark)
- Sprite VFX on every spell + Charge/Blink: PVFX Foundry pack (CC0, art/vfx/ keeps only used sheets + LICENSE) -> `scripts/art/pack_vfx.py /path/to/pvfx` -> canvas/art/vfx.png + vfxData.ts. Mapping per ability in `data/vfx.ts` (cast/flight/hit/end, fit/scale/speed/rot/add). Sim tags casts + shots with `curSrc` and queues `vfxEvents`; `canvas/vfx.ts` VfxPlayer plays them. Old shape FX still draw underneath.
- NEXT: docs/TARGETING_AGITATION_SPEC.md (owner's spec: utility targeting by targetIntent + hidden Ley-Agitation director), then spec Chunks 5-7.

## Run / test
```
npm install
npm run dev          # dev server :3000 (slow on phones; use preview to judge perf)
npm run build && npm run preview   # production build on :4173
npx tsc --noEmit     # typecheck
npm test             # all tests incl. class registry + gameplay parity
npm run golden       # ONLY after an intended gameplay change: rewrites tests/fixtures/classParity.json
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
- `canvas/floorAssets.ts` async loader for natural floor bases, `floor_atlas.png/.json`, pale-prop muting, and atmosphere sprites
- `canvas/renderer.ts` cached offscreen floor chunks (noise-splatted bases, islands, decals, props), drifting fog/ley glow, camera, all VFX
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

## Chunk notes (5b onward; history, not a to-do list. The current to-do list is "NEXT" at the bottom)

### 5b: Infinite map (DONE)
- No walls. `sim.clampX/clampY` are identity (hook for obstacles later). Camera follows the player with no clamp.
- Floor: the baked 1536 px floor (64 px atlas tiles, 24x24, seamless) repeats forever; renderer blits only the visible part of each copy (1-4 drawImage). Wall ring/braziers off (`DRAW_ROOM_WALLS = false`).
- Spatial grid is a wrapping 32x32 window (`cell & 31`), so it works at any coordinate with no allocation.
- Enemies farther than `RECYCLE_DIST` (820) from the player (not bosses) are moved back onto the spawn ring. Projectiles die past the same distance. Gems already cap at 220.
- Test: `infinite map` in tests/acts.test.ts.
- Not done: floor variety per act (later: ActDefinition.floor), props/obstacles.

### 5c: Gold UI kit + readability (PARTLY DONE: steps 3 and 4 done in the readability pass: outlined bigger counters, a second HUD row with wave name, Talent Essence and chests, brighter Warden/Molten telegraphs with a dark+color rim. Remaining: steps 1-2, the ui.jpg frames)
1. `art/source/ui.jpg` (gold-and-iron UI sheet). Extend `scripts/art/extract.py` (it cuts magenta/green backgrounds into sprites) to cut: a panel frame (for 9-slice), a small button frame, a bar frame (HP/XP), and a corner ornament. Save as `src/survivors/ui/art/*.png` (PNG with alpha).
2. Apply with CSS `border-image: url(...) <slice> fill / <width> stretch` on `.sv-modal`, `.sv-btn`, `.sv-hud-top`, `.sv-hp`, `.sv-xp`, chips, the level-up cards, CampfireHub panels, RunEndModal, ArmoryOverlay, SkillTreeModal. Keep a plain CSS fallback.
3. Readability: HUD counters (Gold, timer, kills, level) at least 15px, bold, cream `#f4e4c1` with a 2px dark outline (`text-shadow` in 4 directions), on a dark translucent plate. Add Talent Essence + chest counters to the HUD row (`sim.talentFound`, `sim.chestsFound`). Check that nothing overlaps on a 360x780 portrait screen.
4. Telegraphs: in `renderer.ts` the 'slam' fx (Warden + Molten) is drawn first. Make it a brighter fill (`#ff3b3b` at 0.25-0.45), a thick solid outer rim (3px, 0.95 alpha) plus the shrinking inner ring, so it reads over the dark floor. Hexer bolt windup: same treatment.

### Chunk 6: Random mid-run events (Mimic, Dark Trader) (DONE)
- Add timeline entries of `type: 'random'` to `ACTS.prison.timeline` (e.g. `{ at: 200, type: 'random', kind: 'mimic', chance: 0.6 }`, `{ at: 380, type: 'random', kind: 'darkTrader', chance: 0.5 }`). Keep the timeline sorted by `at`.
- Register handlers in the SurvivorsSim constructor (or a new `engine/events.ts`) with `sim.onRandomEvent('mimic', handler)`. Mimic: spawn a fake chest near the player; when touched it becomes an elite-like enemy (use `spawnElite` with a new EliteDef) that drops `dropChest()` x2. Dark Trader: a stationary NPC; touching it pauses the run (`state = 'trader'`) and the HUD shows 3 offers paid with run Gold (heal, reroll token, random Lv up).
### Chunk 7: Elite Lesson Kits & The Warden Overhaul (DONE)
- Elites have signature telegraphed mechanics on top of their rolled affix (`kitCd`/`kitTele`/`kitMode` on `Enemy` so they never collide with `molten`):
  - `2:30` Jailer Krag: Heavy Iron Slam (`1.0s` telegraph, `78px` AoE).
  - `5:00` Vex the Iron-Bound: Line-Dash lunge (`0.85s` `'line'` telegraph, high-speed dash).
  - `7:30` Pyre-Keeper Vane: 8-bolt radial Pyre Volley (`0.95s` telegraph).
- The Warden (`3400` HP) rotates 3 distinct patterns + `<35%` Enrage:
  - Pattern 0: Earthshatter Slam (`105px`) + delayed outer shockwave ring (`105–185px`).
  - Pattern 1: Chain-Pull (`0.9s` `'line'` telegraph, yanks player in unless dashing/invuln) + close sweep.
  - Pattern 2: 12-bolt (16 enraged) Prison Volley + Thrall/Stalker summons.
- See `docs/ROADMAP.md` for Chunks 8–10 (Brutal pacing/economy, Expanded toolkits & dash upgrades, Readability/SFX/UI tightening).

### Art needed from the owner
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

### Chunk 8: The Blood Altar, Hidden Class Progression & Shared Vault Abilities (DONE)
- `data/abilities.ts` + `data/classes.ts`: 4 Shared Vault Abilities usable by all classes (`boneVolley`, `ironAegis`, `bloodLeech`, `leySnare`). Fresh saves start with 2 starters + 1 extra per class + 2 shared abilities (`boneVolley`, `ironAegis`).
- `data/altar.ts` + `engine/persistence.ts`: Hidden `classXp` (`classLevelForXp`) + run milestones + `ALTAR_SEALS` (dark gothic lore + sealed class/shared spells). Players can either discover secrets organically in-run (`checkAltarDiscoveries`) or pay Gold/Scrap/TE offerings at the Altar (`offerAtAltar`).
- `engine/lootAndCraft.ts` + `ArmoryOverlay.tsx`: Added `reforgeStat` (`60 Gold + 15 Scrap`) to reroll a stat line on gear.
- `ui/AltarTab.tsx` + `CampfireHub.tsx`: Added **Altar** tab in Campfire Hub and sealed-starter display on the Hero tab.

### Chunk 9: Level-up cadence, Attack Speed vs Haste, Multi-Cast, 6 gear slots (DONE)
- Level-up cadence (`sim.ts`, search `draftLevel % 4`): Lv 2, 6, 10... offer a class-weighted ability draft; the 3 levels between offer rarity-rolled stat cards (`buildStatChoices`).
- New stats: **Attack Speed** (faster strikes and shots, multiplies the cast rate; Battle Shout adds +25%) is separate from **Haste** (cooldowns). **Multi-Cast** = chance an ability fires twice (not trails), capped 85% in-run, 75% from gear.
- Gear has 6 slots: weapon, helm, armor, boots, relic, ring (`data/gear.ts`, names per slot). Old saves load: `migrate()` fills new slots with null.

### UI passes (DONE, 3 stacked passes)
- **Pixel-RPG overhaul (01e2eb4):** stepped pixel panels (`ui/OrnateUI.tsx`), 6-slot paper-doll Armory, live stats in Pause, off-screen pointers for chests / Dark Trader / elites (renderer), rarity glows on cards.
- **Gothic UI v1 + v2 (4d0e3f1, 510f9d9):** `scripts/art/slice_gothic_ui.py` slices gothic frame and icon art into `public/assets/ui-gothic/` and `public/assets/ui-icons/`; new stat icons in `ui/icons/`; fixed XP/HP bars; forged menu buttons. Styles for all three passes live in `ui/survivors.css`, later passes override earlier ones (many `!important`). When restyling, edit the LAST rule for a selector.
- `ui/TitleScreen.tsx`, `ui/AltarTab.tsx`, `ui/TraderModal.tsx` are new screens.

### Chunk 10: Sound + Run 1 pacing (DONE)
- `audio/sfx.ts`: procedural Web Audio sound effects (no files). `unlockAudio()` on first tap, `playSfx(kind)` from the sim/HUD. Volume controls in Settings (`settings.ts`, `SettingsModal.tsx`).
- Pacing/economy nudges in `data/enemies.ts` and `engine/lootAndCraft.ts` so Run 1 hits a wall around 2:30-4:00 but still pays.

### Cleanup pass (DONE, 2026-12-08)
- Stopped tracking `node_modules/` (2,455 files), `.aistudio/` and Python `__pycache__/`; all three are in `.gitignore` now. Run `npm install` after cloning.
- **Sprite outlines:** `scripts/art/pack.py` bakes a 1 px dark outline (`OUTLINE`, `OUTLINE_RGBA`) around every sprite frame so characters pop on the dark floor. `atlasData.ts` exports `OUTLINE`; `Atlas.draw` scales by the inner height, so on-screen sizes did not change. Set `OUTLINE = 0` and re-run `python3 scripts/art/pack.py` to turn it off. Needs `pip install numpy pillow`.
- Legacy ARPG files removed again (251 files: `src/{canvas,components,data,engine,theme,types}`, root `assets/` and `data/`, old docs and tests, old `public/assets`). The 2026-12-07 cleanup never reached GitHub because copying a zip over a clone doesn't delete files. Kept: `public/assets/arena/dungeon_bg.png` (title screen) and `docs/ROADMAP.md` (current). Nothing in the game imported them.
- `survivors.css`: removed 57 declarations that a later rule for the same selector always overrode. No visual change.

### Art v2 import (DONE, 2026-12-08)
- New Flow sheets (PoE-meets-pixel) live in `art/v2/*.jpg`: warrior/mage/paladin walk + poses (+ charge/death), thrall, stalker, hexer, warden, floor (12 tiles), props (14).
- `scripts/art/extract_v2.py` cuts them: magenta key, blob split (fixed column split for touching sprites, `split` for merged blobs), speck removal, and ONE px scale per character so every sheet's standing frame is `REF[char]` art px tall (poses and walks line up). Writes `art/frames/<char>_<anim>_<k>.png` + `art/frames/v2.json`.
- `scripts/art/pack.py` now packs v2 characters, floor tiles and props (pickups still from v1). `atlasData.ts` gains `props` and `ref`.
- `Atlas.draw(..., sheet)` draws every frame of a character at `h / ATLAS.ref[sheet]` px, so crouch/slam frames are shorter than walk frames instead of stretched.
- Anims per character: walk x4, windup, attack, plus warrior/paladin cleave x2, spin, shout, charge, death x2; mage cast, hit, death x2; enemies death frames. Renderer uses walk/windup/attack, and the `charge` frame while dashing. Death, cleave, spin, shout frames are packed but not used yet.
- Floor: seeded weighted tile pick (74% plain, 16% detailed, 10% rough, random mirror) + ~45 props on the 1536 px repeating floor, kept 40 px off the wrap edge, then a 38% dark gloom tint.
- Paladin art is packed (`paladin`, ART_HEIGHT 47) but there is no Paladin class yet.
- Rebuild: `pip install numpy pillow scipy && python3 scripts/art/extract_v2.py && python3 scripts/art/pack.py`.

### Icon pass (DONE, 2026-12-08)
- 8 Flow icon sheets in `art/icons/*.jpg` (warrior, mage, shared+synergies, paladin = full-bleed spell squares; stats, currency, slots, menu = symbols on magenta). `scripts/art/cut_icons.py` cuts them into `src/survivors/ui/icons/<id>.png` (spell 96 px, small 64 px with alpha). The id list per sheet is at the top of the script.
- `ui/icons.ts` now finds every png in that folder with `import.meta.glob`, so a new `<id>.png` needs no code. `ALIAS` maps old names (passive `greed` -> `pull`, old UiGlyph names like `heart_plus`, `nav_settings`).
- Fixed: the 2026-12-08 cleanup deleted `public/assets/ui-icons/`, which `UiGlyph` still used (broken images on Hero stats, nav bar, empty gear slots). `UiGlyph` now reads `ui/icons` via `iconFor`.
- `CurrencyIcon` uses the new currency icons (SVGs removed). Gear stat rolls show their stat icon in the Armory detail and Run End rewards.
- Paladin icons (`zealotStrike` ... `wrathOfTheSpire`) are placeholder names for abilities that don't exist yet. Spare icons ready for later: `xp`, `chest`, `potion`, `key`, `eliteSkull`, `elite`, `boss`, `pause`, `trader`, `locked`, `slotEmpty`, `slotLocked`.
- Not done: the round spiked frame from the UI kit around spell icons (UI style lock chunk).

### UI kit layer (DONE, 2026-12-08)
- Flow UI kit sheets in `art/ui/` (frames, ornaments, controls, buttons + class portraits). `scripts/art/cut_ui.py` keys magenta and writes `src/survivors/ui/kit/*.png` at half size (names listed in the script).
- `ui/kit.css` (imported after `survivors.css`) restyles with border-image 9-slices: panels, plates (cards, pause rows, class tabs, items, altar cards), header plaque + skull crest, divider, buttons (dark / gold primary / grey disabled / danger tint), framed icon boxes, HUD chips in the round spiked ring, empty slots, HP bar (horned frame + red fill) and XP bar (thin frame + blue fill).
- `HeroPortrait` (OrnateUI) shows the painted portrait in the kit portrait frame on the Hero tab; falls back to the sprite.
- Not browser-checked here: slice numbers may need nudging on device. Unused kit pieces ready: gargoyle, chain, corner, tabs, toggles, slider, close, rarity slots, paladin winged bars (`wing*`).
- Older passes in `survivors.css` still exist underneath; kit.css overrides them with !important.

### Sample SFX (DONE, 2026-12-08)
- Owner asked for an old-school Diablo feel instead of arcade bleeps. `audio/samples/*.mp3` (17 files, ~190 KB) are cut from his free horror SFX pack; `audio/samples/SOURCES.md` lists each source and how it was processed.
- `audio/sfx.ts`: `SAMPLE_MAP` picks a random file per sound with per-sound gain and pitch jitter; samples load on first unlock; the old synth plays only until a sample has decoded. New kind `ui`: a dull click on every button / card / tab / nav (document pointerdown listener in `SurvivorsGame`).
- Music: owner is choosing tracks. No music player yet.

### Lighting + particles (DONE, 2026-12-08)
- `canvas/lighting.ts` (`Lighting`): screen-space darkness sprite with a clear pool around the hero; additive glows for braziers (flicker; positions recorded in `FLOOR_LIGHTS` when `buildFloor` places prop index `BRAZIER_PROP = 8`, repeated with the floor), the hero's faint warm light and every projectile (`SHOT_GLOW` colours in renderer.ts); one pooled typed-array particle system: brazier embers, drifting dust, hit sparks (enemy `flash` just set), death embers (`sim.killPos`, x/y pairs the renderer drains each frame, capped at 60 kills).
- Drawn before nameplates / health bars / damage numbers so those stay readable. Off on Quality = Low; Effects = Reduced keeps a lighter darkness and drops particles.
- Tuning: darkness strength in `darkSprite(0.8)`, clear radius in its colour stops, brazier glow radius 120.

### Main menu (DONE, 2026-12-08)
- `scripts/art/cut_menu.py`: `art/menu/` key art -> `ui/kit/menu_keyart.jpg` (title background), portal -> `menu_portal.jpg` (screen-blended pulsing ring behind Enter Campfire), wordmark (lime keyed + despilled) -> `menu_wordmark.png` (Run End victory). The emblem sheet isn't used: the key art already carries it.
- TitleScreen: logo text and campfire sprites removed (the key art is the scene); record panel + Enter button sit in the lower half.

### Death frames (DONE, 2026-12-08)
- Renderer corpse pool (80): `sim.killPos` now holds (x, footY, flip) triples + `sim.killKind`; renderer drains both each frame, draws death frame 1 then 2 at walk scale, fades out at 1.2-1.8 s, and spawns death embers. Hero shows its last death frame when `sim.state === 'dead'`.

### Paladin (DONE, 2026-12-08: first playable version)
- `ClassId` gains `paladin` (crimson zealot, 260 HP, 20% Def, speed 128, Charge). Abilities reuse existing kinds: Zealot's Strike (strike), Purging Flame (cone), Judgment (orb), Hallowed Ground (trail), Blessed Banner (shout), Brand of Faith (cone + bleed stacks, shares Rend's code path).
- Synergies (sim.ts): Sanctified Shield (Zealot+Purging: holy burst splash + heal 2 HP per foe hit), Martyr's Vow (Purging+Judgment: +15% damage, +35% below half HP, in hurtEnemy), Wrath of the Spire (Zealot+Judgment: pillar of light stuns + damages around the target).
- Talent tree via `shared()`. No Blood Altar secrets or Legendary enhancers yet, so the whole kit is unlocked from the start (`INITIAL_CLASS_ABILITIES.paladin`).
- HUD: `.sv-cls-paladin` swaps in the winged bars. Class tabs share one row for 3 classes.
- All numbers are first guesses; Judgment uses the violet orb visuals until it gets its own FX.

### Fix pass 2 (DONE, 2026-12-08 evening)
- Kit frames had solid centres covering bar fills and spell icons: `scripts/art/hollow_frames.py` clears the dark interior of iconFrame, portraitFrame, hp/xp frames and winged frames (run after cut_ui.py).
- SFX softer: all samples low-passed with gentle attacks and lower gains; new cast sounds by ability kind (`CAST_SFX` in sim.ts: swing, fire, nova, arcane) plus `boom` on explosions, `crate`, `power`. Sample list in audio/samples/SOURCES.md is partly outdated (hit/crit/xp now from Cabinet_shut, Car_door_shutting, Tap_reverb; fire = Gas Stove_lighting; boom = Car_door_shutting slowed; nova = Spray; crate = Drawer_close_2; power = Harmonized Tone).
- Music: `audio/music.ts` streams `music/distant.mp3` (menus) and `music/glow.mp3` (runs) via <audio>, crossfades, Music toggle + volume in Settings.
- Crates + power-ups: `data/crates.ts` (all tuning), sim `crates`, `powerUps`, `stepCrates`, `smashCrate`, `applyPowerUp(id)`; area FX (pushFx) and friendly shots or walking into a crate smash it. Power-ups: Healing Draught, Soul Lure, Fervor (+40% AS/Haste 10s), Wrath Sigil (smite + stun nearby), Gold Cache. The crate prop (index 12) is no longer baked into the floor.
- Effects less cartoony: ability FX + glowing shots drawn additive; novas are soft luminous ground rings (`Lighting.ring`); elite/player auras are glows not filled ellipses; status rings thinner; hit flash is a 40-50% white overlay instead of a full white silhouette.
- `art/v2/warrior_walk_empty.jpg`: the correct empty-handed warrior walk (owner's note). Swap it in WITH weapon overlays (poses sheet 78457 is also empty-handed).

### Screens pass + weapon overlays (DONE, 2026-12-08 night)
- Flow screen sheets in art/screens/*.jpg -> `scripts/art/cut_screens.py` -> ui/kit/screens/* (crests, doll, slot frames + 8 slot silhouettes, bag cell/back, tooltip, stat plaque, compare arrows, talent node frames + connectors, tree backdrops, class splashes) and ui/icons/tal_<class>_<node>.png (27 talent icons; mapping in TALENT_ICON_ORDER). `ui/screenArt.ts` kit()/kitBg() helpers; `ui/screens.css` layer after kit.css.
- Hero tab: class crests row (`ClassCrests`, shared with Armory + Talents), swipeable splash showcase with stats, starter abilities as icon tiles + description line, sticky Begin Run dock.
- Armory: paper doll backdrop with 6 slot squares (rarity glow, silhouettes when empty), total gear stat plaque, item tooltip with compare arrows, 5-column bag grid. The old right-column overflow is gone.
- Talents: nodes as round frames with icons on the class backdrop, chain links between tiers (lit when the tier is open), tap -> detail box -> Learn.
- Weapon overlays: warrior walk now from art/v2/warrior_walk_empty.jpg; 8 weapons from art/v2/weapons.jpg packed as atlas frames weapon/w0..w7. renderer `WEAPON_HOLDERS` (hand anchor art px, grip fraction), swing on cast (raise behind, slam through), levelled on Charge, `setWeapon(name)` hashes the equipped weapon's name to a sprite (RunSetup.weaponName). Anchors need live tuning on device. Paladin/mage still have baked weapons.

## Spec build: Class, Item & Economy Evolution (docs/CLASS_ITEM_ECONOMY_SPEC.md)
Seven chunks, one commit each. Rules that hold for every chunk:
- **No class names in engine code.** Anything class-specific is data in `data/classes.ts` (`ClassDefinition`). `tests/classRegistry.test.ts` fails if a class entry is incomplete or ids collide.
- **Parity guard.** `tests/classParity.test.ts` runs 9 seeded 90s runs and compares to `tests/fixtures/classParity.json`. A refactor must keep it identical. For an intended gameplay change, run `npm run golden` and commit the fixture in the same commit.
- **Id namespaces.** Abilities, synergies, specs (`spec_*`) and Ascendances (`asc_*`) never share an id. The spec reuses `seismicShatter` and `wrathOfTheSpire` as ability/Ascendance names but they are SYNERGY ids already: use `asc_*` / new ability ids instead.
- **Only primary casts** feed resources, procs and `everyNth`. Multi-Cast copies, burst extra casts and proc casts never trigger procs (no chains).

### Chunk 1 (DONE, 0e67450 + 6528c47): ClassDefinition schema
`data/classes.ts`: `DamageTag` + `DAMAGE_TAGS`, `StatBonuses = Partial<StatBonus>`, `ClassResourceConfig`, `SpecDefinition`, `AscendanceDefinition` (has a required `charge` fill rule), `DashDefinition`, `ClassDefinition` (affinityTags, dash, starters, extras, initialUnlocks, resource, specs[], color/resourceColor/auraColor). `signatureAbilities(cls)`. `CLASS_ORDER` derives from the registry. Old `ClassDef` / `INITIAL_CLASS_ABILITIES` kept as deprecated aliases. Renderer aura colour comes from data. Deleted the orphaned root prototype (`src/survivors/{SurvivorsGame.tsx,data.ts,sim.ts,render.ts,survivors.css}`).

### Chunk 2 (DONE, 7f60f26): tags, two-pool draft, 5 slots
`AbilityDef` now has `pool: 'class'|'neutral'`, `classId`, `tags`. `SHARED_ABILITIES` derives from `pool === 'neutral'` (add a neutral ability and every class can draft it). Draft weights in `sim.buildChoices`: class 60 / neutral 20 (integers keep the seeded shuffle exact), x`TAG_DRAFT_WEIGHT` (1.35) when the ability shares a tag with `sim.buildTags()` = drafted abilities + `SimOptions.tagBias` (feed equipped gear tags here in chunk 7). `MAX_ABILITIES = 5`; HUD chips shrink to 40px at 5 (`kit.css`). `ELITE_RULES.essenceMul = 1.15` on elite XP.

### Chunk 3 (DONE, afa27eb): class resources
Generic engine in `sim.ts` ("class resource" section): `gainResource('cast'|'hurt'|'block', abilityDef)`, `onBlock()` (no block mechanic yet: call it when shields/absorbs land in chunk 4), `fireBurst`, `applyNextCast`, `castProxy(id, scale)` (casts an unowned ability at a scale; ground abilities drop at the feet). `burstStat(key)` feeds haste/attackSpeed/multicast/crit/moveSpeed. `sim.resourceCaps` counts fills (Ascendance can charge from it). Config differs from the spec on purpose: `gains[]` (several triggers, `every`, `tag`, `speedType`) instead of one `gainTrigger`. Fury: melee cast +8, hurt +12, cap 100 -> Bloodrage 4s +25% AS/MS + next cast resets its cd. Ley-Charges: every 3rd spell cast +1, cap 4 -> next cast x3 + 50% cd refund. Zeal: every 4th cast +1, block +1, cap 5 -> next cast +1 copy + Hallowed Ground at 60%. HUD: thin resource bar under HP (`.sv-res`), glows during a burst. Fury gains per melee CAST, not per enemy hit (tune later if it feels slow).

### Chunk 4 (DONE): specs + Ascendance (all 3 classes)
- Data: 3 specs per class in `data/classes.ts` (`spec_*`, Ascendances `asc_*`). Passives built ONLY from generic `passiveHooks`: statBonuses, onCrit (icd + scale), onKillHealPct, dotTickRateMult, defenseToDamageRatio, execute, statusDamage, everyNthCast, onHurt. `blockCdrSeconds` is data only (no block mechanic yet).
- Simplified vs spec (no new ability kinds yet): Arms crit -> Rend proc; Fury throws throwingAxe every 4th melee cast; Protection thorns = Thunder Clap 60%; Pyromancy crit -> Fireball 50%; Cryomancy +20% vs chilled; Arcanist +15% Multi-Cast; Vindication crit -> Judgment; Sentinel starts with Judgment (sanctifiedShield ability does not exist) +15% Defense; Inquisition DoTs x1.35, 0.5% heal per kill. Ascendances = timed statBonuses and/or a pulse ability via castProxy. All charge from 120 kills (tune; `charge.source` also accepts resourceCaps/time).
- Engine (`sim.ts`): `SimOptions.specId`; `spec`, `ascCharge`, `ascTime`, `ascendanceReady`, `activateAscendance()`, `stepAscendance`; `burstStat` now sums resource burst + Ascendance (also used for `damage` and `defense`, defense capped 0.9). `inProc` flag stops procs chaining. No spec = exact old behaviour (parity fixture unchanged).
- UI: Hero tab "Specialization" row (tap again to clear; sealed if the spec's ability isn't unlocked; locks its starter). `RunPick.specId` saved with the last setup. HUD: round Ascendance button left of Dash, fills with charge, pulses when ready, drains while active. NOT checked on a phone yet: check it doesn't overlap the ability chips.
- Later: real signature abilities (arcaneMeteor, sanctifiedShield, glacialSingularity, bladestorm spin), per-spec Altar upgrades.

### Chunk 5 (TODO): neutral Ley-Spells
Existing neutrals: boneVolley, ironAegis, bloodLeech, leySnare. Spec moves `pyreTrail` (Mage) to neutral and `ironAegis` to Paladin: owner has not decided; ask before moving. Add soulSiphon, thornCarapace, hexWard, astralOrbit as new kinds. Max-rank mutation picks the build's dominant tag with a FIXED tie-break order (DAMAGE_TAGS order) so seeded runs stay deterministic. Spec's table uses `dash`, `haste`, `defense`, `crit` as tags: those are not DamageTags; key those mutations off stats or the trigger instead.

### Chunk 6 (TODO): item proc engine
`ItemProcDefinition` on GearItem. Use `tagFilter?: DamageTag[]` (spec items say "melee or radiant") and add `'onHurt'` to `ProcTrigger` (Aegis of the Penitent uses it). Dispatcher in sim with per-item `icd` (min 0.2s), seeded `this.rand()` for `chance`, never `Math.random`. Proc casts go through castProxy and are flagged so they cannot trigger procs.

### Chunk 7 (TODO): gear tags + reforging
Keep the code's 5 rarities (Uncommon exists; salvage 5/12/25/50/100), not the spec's 4. Add `eliteSkull` to `data/currencies.ts` + SaveData (spec calls it existing; it is not). Tag affixes on GearItem; pass equipped tags to `SimOptions.tagBias`. Merge "Reforge Tag" into the existing Armory reforge (`reforgeStat` in lootAndCraft.ts) as a second mode; cost 25 Scrap + 50 Gold, escalating. Tier +1..+5 reuses existing enhancement. Decide: class-locked Legendary ENHANCERS (data/gear.ts) vs class-agnostic gear: keep them as the class layer unless the owner says otherwise. Decide gloves/offhand slots (art exists in ui/kit/screens) BEFORE adding affixes: changing slots later breaks saves.

## NEXT (in order)
0. Weapon overlay sprites from the weapons sheet (gear-driven look), Paladin altar secrets + enhancers + own FX for Judgment, merge the older survivors.css passes into kit.css (style lock cleanup), music player once tracks are chosen.
1. Playtest on the phone: outlines, new pacing, audio on ability spam. Tune numbers in `data/`.
2. Merge the three UI passes in `survivors.css` into one set of rules per selector and drop the `!important`s (needs visual checks on device).
3. Split `engine/sim.ts` (2,100+ lines): move random events (Mimic, Trader), elite kits and Warden patterns into `engine/events.ts`, `engine/elites.ts`, `engine/warden.ts`. Pure move, tests must stay green.
4. Per-act floors and props (`ActDefinition.floor`).
5. `public/assets/aistudio/` and `public/assets/gear/` are unreferenced AI Studio leftovers; delete them if nothing new needs them.
6. Set `DEV_MENU = false` before any release.

- Known test issue (found 2026-12-11, already on 6e187f3): the "vfx: casts and projectile hits" test in tests/acts.test.ts fails because frostNova:cast never fires in 400 steps. It sits after the exit-code check, so npm test still exits 0. Fix the test order and the cast condition.

- 2026-12-11: DEV is gated by ?dev=1 (localStorage dstlv_dev). PWA: public/manifest.webmanifest, public/sw.js (pass-through), icon-192/512. __BUILD_ID__ and __BUILD_DATE__ are defined in vite.config.ts and shown in Settings. Bottom-only scroll uses .v2-bottom-scroll and .v2-tlist.

- 2026-12-11 floor tuning: objects are placed in world space per chunk (chunkObjects, cached) and each chunk draws its neighbours' objects too, so there is no edge clipping. FLOOR_SCALE (island 0.30-0.42, decal 0.26-0.42, prop 0.36-0.50) and FLOOR_GLOOM 0.36 (constant) live in renderer.ts. Islands appear only on stone regions; decals and props are themed by region (earth/stone/ash); props come in clusters. Each base texture squeezes into one 512 chunk.

## 2026-12-11 Acts plan step 1 (Hark)
- data/setPieces.ts (9 Act 1 set pieces) + engine/worldLayout.ts (seeded 750u cells, rings inner<900 middle<1900 outer). Set pieces are baked into floor chunks (renderer chunkObjects; random islands/clusters avoid their footprint).
- data/discovery.ts + sim.stepDiscovery/spawnDiscovery: luck meter, pity, tiers, off-screen spawn preferring set-piece landmarkSlots ahead of the hero. Own RNG stream rng.discoveryRng (golden unchanged). Landmark.seen controls the pointer vs the edge tell.
- Art: art/discovery/*.jpg -> scripts/art/cut_discovery.py -> public/assets/arena/discovery (atlas webp + json, tell_*.png). canvas/floorAssets.ts DiscoveryArt. Landmarks, crates and set-piece props use it.
- Floor seam fix: splat mask sampled at texel centres (no more faint chunk squares).
- NEXT: step 2 (satchel + Crimson Trail, Whispering Grate, Brazier of the Penitent). Gemini art batch 2 prompt sent (art/discovery2, cut_discovery2.py).
- Solid props (12-11): SetPiecePart.solid marks big upright set-piece props (gallows, braziers) as colliders; sim.collideSolids pushes hero + non-boss enemies out (enemies slide around). Random floor props are never solid.

## POLISH LIST (after the build steps)
- Floating flames: light-pool flames with no stand (torch/candle glow drawn without a holder prop). Give each a brazier or sconce, or drop the flame sprite and keep only the glow.
- Chunk seam still faint on device (vertical and horizontal lines, 2026-12-11 screenshots), even after the texel-centre mask fix. Check the base-texture edges and the lighting/fog chunk edges.

## 2026-12-11 Acts plan step 2 (Hark): satchel + 3 Act 1 secrets
- data/secrets.ts (SECRETS, SECRET_TUNING, KAEL_ELITE). sim: satchel, stepSecrets, trail, grates/grateLock, braziers/kindled, claimSatchel(). Layout uses seed hashes (no RNG draws), so the golden is unchanged.
- Crimson Trail: footprints from the middle ring (~1150u) to a Sacrifice Ring in the outer ring (~2150u). Step in, then slay 25 inside within 25 s (Blood Hound waves); a failure re-arms after 30 s.
- Whispering Grate (Oubliette Grate set piece, blue glow): stand still on it 4 s. Fence lockdown r210 with 2 hexers + 15 thralls; break when all die (60 s safety).
- Brazier of the Penitent (Gallows Yard): touch the lit candle to get KINDLED for 18 s, touch all 4 braziers, and Pyre-Apostate Kael (elite) rises.
- Save: altarPoints, secretsFound (migrate defaults), claimSatchel() in persistence, claimed in SurvivorsGame only on a survived run. HUD satchel chip (discovery2 satchel_0..2). RunEnd shows the satchel as claimed or lost.
- NEXT: step 3 (Warden phases + arena boundary; art in discovery2 wfx_* + beam/wedge/ring PNGs).

## 2026-12-11 HUD pack wired (Hark)
- Gemini HUD pack cherry-picked (public/assets/hud + hud_manifest.json, scripts/art/cut_hud.py; preview moved to art/hud). ui/hud.css (imported last in SurvivorsGame) overrides the run HUD: 9-slice HP/XP/resource frames with fills inset to the measured alpha windows (all scale off --h), level badge, timer band, stat plates with the pack's icons, pause button art, joystick base/knob, ability chips in ring slots.
- Not yet used: frame_boss/boss_skull (step 3 Warden bar), ring_satchel, ring_slot_hi, frame_panel/frame_card (in-run modals), glow_* (level-up/low HP).

## 2026-12-11 Campfire hero carousel (Hark)
- ui/CampfireScene.tsx CampfireShowcase is now a scroll-snap carousel driven by CLASS_ORDER: centred hero (full art), neighbours scaled/dimmed and peeking, a bust strip that scrolls, and tapping the centred hero opens the loadout. Full art loads only within ART_RANGE=1 of the centre. Role filters (ClassDefinition.role: melee/ranged/caster) + the "All Heroes" grid sheet show once the roster is > FILTER_MIN (5).
- CSS is in uiV2.css (.v2-car-*); stand-in styling until the Gemini menu pack (public/assets/menu: card_class, thumb_frame, chip_filter, arrows, badges) lands.

## 2026-12-11 Menu pack wired (Hark)
- Cherry-picked Gemini "art: menu pack + spec emblems" (public/assets/menu/*, menu_manifest.json, ui/icons/spec_*.png, art/menu sheets).
- ui/menu.css (imported after uiV2.css): carousel heroes sit in card_class / card_class_hi frames with the class name in the bottom slot; bust strip + All Heroes grid use thumb_frame/_hi; filter chips chip_filter/_on; nameplate arrows arrow_left/right; Campfire dock uses tab_bar + tab_btn/_on.
- Armory spec picker is now a vertical list of spec_btn/_on/_locked (9-slice drawn on ::before so state slices can differ) with the spec_* emblem in the socket.
- Unused so far: node_*/link_* (Altar Tree, step 4), btn_menu/_down (title), badge_*, card_class_locked/thumb_frame_locked (no class ownership yet).
- TODO perf: menu PNGs total ~2.5 MB (spec_btn ~250 KB each); convert to webp if load time hurts on the A15.

## 2026-12-11 One-window Campfire (Hark, per Zane)
- Hero tab is one window: top bar ~10% (--v2-top clamp 46-70px), hero zone (carousel + nameplate + XP) and loadout zone split the middle 50/50, dock ~10%. The Loadout sheet is gone: starters, manual ability, specs, records/stats and seed scroll inside .mn-camp-kit, START pinned under it. Styles in ui/menu.css (.mn-camp-*).
- Carousel heroes are frameless; it loads /assets/heroes/<id>_camp.webp (Gemini poses, prompt sent) and falls back to <id>_full.webp on error.
- Spec buttons back to the old 3-across size; background = icons/specart_<spec>.webp when present (Gemini), else the spec_* emblem beside the name. iconFor now also globs icons/*.webp.

- 2026-12-11: Gemini campfire poses (<id>_camp.webp) + specart_* landed; paladin shield now slung on back. Small green-ish speck in the paladin hammer embers (key artefact), polish later.
