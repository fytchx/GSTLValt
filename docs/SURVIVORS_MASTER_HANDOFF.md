<!-- Page 1 -->

======================================================================== ======== DREADSPIRE: THE LEY-VAULTS — SURVIVORS MASTER ARCHITECTURE & CHUNK 4 HANDOFF ======================================================================== ======== Repo: github.com/fytchx/GSTLValt (Branch: survivors | main = untouched legacy) Stack: Portrait mobile web game — Vite + React 19 + TypeScript, HTML5 Canvas Theme & Vibe: Dark-fantasy Warcraft / gritty gothic dungeon aesthetic (stone, iron, blood, arcane, frost, fire) with crisp mobile-portrait readability.

PURPOSE OF THIS DOCUMENT This file is the single source of truth for restructuring the `survivors` branch into a modular, scalable foundation and immediately building Chunk 4 (Mage class with 3 starter spell styles, unified 2-of-3 starter picker, 3 synergies per class, shared 4-stat gear with rarity affix rules + Legendary class enhancers, Gold/Talent Essence/Scrap meta-progression, and Class Skill Trees) while preserving the ~0.25 ms pooled-entity performance baseline.

======================================================================== ========

1. CORE GAMEPLAY PHILOSOPHY & RUN LOOP ======================================================================== ========
- FRESH RUNS, PERSISTENT POWER:
- Every run begins fresh at Level 1 with the player's chosen 2 starter abilities and 1 manual movement ability.
- In-run Essence (XP) and run ability levels (Lv. 1 to Lv. 5) reset at the end of every run.
- Gold, Talent Essence, Scrap, Gear items, and Class Skill Tree unlocks persist in versioned localStorage between runs.
- CONTROLS & AUTO-CAST:
- Player moves freely via floating touch joystick or WASD.
- Each class has exactly 1 manual movement ability triggered by the player (dedicated HUD button, Space, Shift, or E) on cooldown.
- All combat abilities auto-cast automatically on cooldown (affected by Haste).
- IN-RUN PROGRESSION (ESSENCE & 1-OF-3 DRAFT):
- Defeated enemies drop Essence gems that magnetize toward the player and grant XP.
- Leveling up pauses the sim and presents a Pick 1 of 3 draft:
1. Unlock a new class combat ability (up to 4 active combat abilities).
2. Upgrade an owned combat ability (up to Lv. 5).
3. Pick/upgrade a run passive (Vitality, Swiftness, Essence Pull, Battle Fury).

<!-- Page 2 -->

- Draft cards clearly badge/flag when selecting them completes a Level-5 Synergy.
- Reaching Lv. 5 on two paired abilities automatically triggers their amplified Synergy evolution.
- PRISON MAP & 10-MINUTE RUN ARC (EXISTING BASELINE):
- 1536x1536 top-down prison arena with smooth 2-axis camera tracking.
- Wave escalation: Chain Thralls (0:00+), Cell Stalkers (1:00+ fast flankers), Ash Hexers (2:00+ ranged telegraphed bolts), periodic Elite champions, and The Warden boss at 10:00 (telegraphed slam, Thrall summons, <35% enrage).
- Defeating The Warden wins the run; Run End screen displays survival time, level, kills, damage dealt, and persistent rewards earned (Gold, Talent Essence, Gear drops).
======================================================================== ========

2. REPO RESTRUCTURE & FILE ARCHITECTURE (`src/survivors/`) ======================================================================== ======== Keep `?legacy` intact and isolated so legacy tests/mode still pass without polluting the survivors codebase. Organize all survivors modules cleanly under `src/survivors/`: src/ ├── survivors/ │ ├── data/

|│ │|├── classes.ts|# Warrior & Mage definitions, base stats, starter pools|
|---|---|---|
|│ │|├── abilities.ts|# Auto-cast abilities (Lv.1-5 scaling) + Charge & Blink|
|│ │|├── synergies.ts|# Lv.5 + Lv.5 synergy pairs & amplified behaviors|
|│ │|├── passives.ts|# In-run 1-of-3 passive cards|
|│ │|├── gear.ts|# 4 slots, 4 shared stats, rarity rules (1-5 stats), Legendary Class|
|Enhancers|||
|│ │|├── talentTrees.ts|# Persistent Warrior & Mage Class Skill Tree nodes|
|│ │ │ ├── engine/|└── enemies.ts|# Chain Thrall, Cell Stalker, Ash Hexer, Elites, The Warden|
|│ │|├── sim.ts|# Pooled entities, spatial grid, auto-cast, synergies, waves, drops|
|│ │ bonuses|├── statCalc.ts|# Aggregates base class stats + equipped gear + Class Skill Tree|
|│ │ Enhance (Gold + Scrap)|├── lootAndCraft.ts|# Gear generator (strict rarity stat counts), Salvage -> Scrap,|
|│ │ Inventory, Equipped, Trees) │ ├── canvas/ │ │|└── persistence.ts └── SurvivorsCanvas.tsx # Offscreen-cached floor/sprites, camera, VFX for Warrior &|# Versioned localStorage save/load (Gold, Talent Essence, Scrap,|

<!-- Page 3 -->

Mage │ └── ui/

|│|├── CampfireHub.tsx|# Campfire hero select (Warrior / Mage), 2-of-3 starter picker,|
|---|---|---|
|nav to Armory & Skill Tree|||
|│ Scrap, Enhance (+0..+5), Gold Cache|├── ArmoryOverlay.tsx|# Clean 4-slot gear equip, stat comparison deltas, Salvage ->|
|│|├── SkillTreeModal.tsx|# Per-class Skill Tree spending Talent Essence|
|│ 4 active ability icons)|├── SurvivorsHUD.tsx|# Minimal portrait HUD (HP, XP bar, timer, Charge/Blink button,|
|│ reroll option|├── LevelUpModal.tsx|# Pause-on-level-up 1-of-3 draft cards with synergy badges &|
|│|└── RunEndModal.tsx|# Run summary + Gold, Talent Essence & Gear rewards earned|

======================================================================== ========

3. UNIFIED CLASS SYSTEM: WARRIOR & MAGE ======================================================================== ======== RULE: Every class has:
- 1 Manual Movement Ability (player-cast on cooldown).
- 3 Starter Abilities: Before starting a run, instead of rigid specs, the player chooses 2 of the class's 3 starter abilities. Any pair of starters maps to one of the class's 3 core Level-5 synergies.
- Extra Draft Abilities: Additional non-starter abilities appear in the 1-of-3 in-run level-up pool (max 4 active combat abilities carried, Lv. 5 max each).
- 3 Core Level-5 Synergies (Lv. 5 + Lv. 5) per class. -------------------------------------------------------------------------------- CLASS 1: WARRIOR (Iron & Blood) --------------------------------------------------------------------------------
- Base Run Stats: Max HP 240, Armor/Defense 18%, Move Speed 135, Dash CD 5.0s
- Manual Movement Ability:
- CHARGE (5.0s CD): 230px dash in movement direction; player is invulnerable during dash, damages and stuns all enemies passed through.
- 3 Starter Abilities (Player picks 2 before run):
1. HEROIC STRIKE: Heavy auto-cast melee smash on nearest target/cluster; high single-target + small splash damage.
2. CLEAVE: Wide frontal arc slash hitting all enemies in front of the Warrior with light knockback.
3. THUNDER CLAP: Radial shockwave around the Warrior dealing AoE damage and applying Slow.
- Extra In-Run Draft Abilities:
- THROWING AXES: Piercing ranged axes thrown toward nearby foes.

<!-- Page 4 -->

- BATTLE SHOUT: Periodic warcry aura pulse damaging/weakening nearby foes and briefly boosting Warrior Haste & damage.
- REND: Sweeping blood wave that inflicts a stacking Bleed DoT.
- Warrior Level-5 Synergies (Lv. 5 + Lv. 5):
1. HEROIC STRIKE + CLEAVE -> SWEEPING STRIKES Every cast unleashes a massive crimson crescent wave with extended reach and bonus execute damage against low-HP enemies.
2. CLEAVE + THUNDER CLAP -> SEISMIC SHATTER Cleave hits detonate slowed enemies, triggering secondary earth shockwaves through dense packs.
3. HEROIC STRIKE + THUNDER CLAP -> COLOSSUS SMASH Thunderous overhead slam that fractures enemy armor (+damage taken) and stuns elites in a wide radius. (Bonus cross-draft synergy preserved from Chunk 3: THUNDER CLAP + THROWING AXES -> THUNDERSTRUCK AXES)
-------------------------------------------------------------------------------- CLASS 2: MAGE (Arcane, Fire & Frost) --------------------------------------------------------------------------------

- Base Run Stats: Max HP 180, Armor/Defense 8%, Move Speed 142, Dash CD 4.5s
- Manual Movement Ability:
- BLINK (4.5s CD): 190px instant phase warp in movement direction; grants brief invulnerability frames and leaves an arcane/frost afterimage at origin that chills/damages nearby foes.
- 3 Starter Spell Styles (Player picks 2 before run):
1. FIREBALL: Auto-fired blazing projectile that explodes on impact, dealing AoE splash damage and applying Burn DoT.
2. FROST NOVA: Radial frost burst centered on the Mage that damages enemies, applies Chill (slow), and briefly freezes targets at higher ranks.
3. ARCANE ORB: Slow-moving piercing arcane sphere that travels through packs, continuously zapping nearby enemies along its trajectory.
- Extra In-Run Draft Abilities:
- CHAIN LIGHTNING: High-speed arc bolt that jumps between up to 3-6 nearby enemies.
- PYRE TRAIL: Drops burning ground patches behind the Mage as they move, damaging and slowing pursuing packs.
- ICE LANCE: Fast piercing frost shard that prioritizes chilled/frozen foes for bonus critical damage.
- Mage Level-5 Synergies (Lv. 5 + Lv. 5):
1. FIREBALL + FROST NOVA -> THERMAL SHOCK Fireballs hitting chilled or frozen enemies trigger violent steam/frostfire shatter explosions in a wide radius.
2. FIREBALL + ARCANE ORB -> ARCANE METEOR

<!-- Page 5 -->

Arcane Orbs call down blazing meteors onto nearby enemies as they travel, leaving scorched craters.

3. FROST NOVA + ARCANE ORB -> GLACIAL SINGULARITY Arcane Orbs exert a gravitational pull that drags chilled enemies inward before detonating in a freezing nova.
======================================================================== ========

4. SHARED STATS, GEAR RARITY (1-5 STATS + LEGENDARY ENHANCER) & CRAFTING ======================================================================== ========
- 4 UNIVERSAL GEAR STATS (used by every class):
1. HASTE (%): Reduces auto-cast ability cooldowns and speeds up DoT/orb ticks.
2. MASTERY (%): Amplifies Synergy damage/effects, status potency (Burn, Chill, Bleed, Stun duration), and class trait scaling.
3. CRIT (%): Increases Critical Strike chance (with base 1.75x crit multiplier; overflow/high Crit also nudges crit damage).
4. DEFENSE (%): Reduces incoming damage via armor mitigation and boosts survivability. (Secondary stats that can also roll on high-tier items or talent nodes: Max HP, Move Speed %, Essence Pull Radius %.)
- 4 GEAR SLOTS:
- Weapon, Armor, Relic, Ring
- STRICT RARITY STAT-COUNT RULE (Enforced in lootAndCraft.ts + unit tested):
- Common: 1 rolled stat | Salvage yield: 5 Scrap
- Uncommon: 2 rolled stats | Salvage yield: 12 Scrap
- Rare: 3 rolled stats | Salvage yield: 25 Scrap
- Epic: 4 rolled stats | Salvage yield: 50 Scrap
- Legendary: 5 rolled stats + 1 CLASS ENHANCER | Salvage yield: 100 Scrap
- LEGENDARY CLASS ENHANCERS (Examples to include in data/gear.ts):
- Warrior Enhancers:
- "Juggernaut's Wake": Charge leaves a burning fissure that damages & slows.
- "Executioner's Oath": Killing an enemy with a Synergy refunds 0.5s of Charge cooldown.
- "Iron Bastion": Taking damage triggers an automatic mini-Thunder Clap (3s internal CD).
- Mage Enhancers:
- "Rimeblink": Blink triggers a free mini-Frost Nova at your destination.
- "Cinderheart": Enemies dying while Burning explode for 35% of their Max HP as fire splash.

<!-- Page 6 -->

- "Ley-Conduit": Every 4th auto-cast spell fires twice at 70% effectiveness.
- GEAR ENHANCEMENT (+0 to +5):
- Players spend Gold + Scrap in the Armory to enhance any gear item from +0 up to +5 (e.g., +10% to rolled stat values per enhancement rank).
- Example cost curve:
- +1: 50 Gold + 10 Scrap
- +2: 120 Gold + 25 Scrap
- +3: 250 Gold + 50 Scrap
- +4: 450 Gold + 90 Scrap
- +5: 800 Gold + 150 Scrap
======================================================================== ========

5. PERSISTENT CURRENCIES, GOLD SINKS & CLASS SKILL TREES ======================================================================== ========
- CURRENCIES:
1. ESSENCE (In-Run Only): Collected during runs for XP and 1-of-3 drafts.
2. GOLD (Persistent): Dropped by enemies/chests and awarded at run end. Used for:
- Enhancing gear (paired with Scrap).
- Purchasing Armory Caches (random gear roll at Campfire merchant).
- Buying Run Reroll Tokens (reroll 1-of-3 level-up choices during a run).
3. TALENT ESSENCE (Persistent): Dropped by Elites, The Warden, and awarded on run completion. Spent exclusively in Class Skill Trees.
4. SCRAP (Persistent): Obtained by salvaging gear in the Armory. Used with Gold to enhance gear.
- CLASS SKILL TREES (`src/survivors/data/talentTrees.ts`):
- Separate persistent tree per class (Warrior Tree & Mage Tree), 9 nodes each arranged in 3 tiers (3 ranks per minor node, 1 rank for keystones):
- Warrior Tree Nodes:
- Tier 1: Brutal Might (+Damage), Iron Skin (+Defense), Swift Stride (+Move Speed)
- Tier 2: Relentless Tempo (+Haste), Magnetic Will (+Essence Pull), Warlord's Vigor (+Max
HP)

- Tier 3: Crimson Mastery (+Mastery), Unstoppable Charge (-Charge CD & wider stun), Keystone: Avatar of Dreadspire (+15% Synergy damage & start runs with +1 Reroll)
- Mage Tree Nodes:
- Tier 1: Arcane Acuity (+Damage), Mana Ward (+Defense), Ley-Step (+Move Speed)
- Tier 2: Quickening (+Haste), Aether Pull (+Essence Pull), Spellweave Vitality (+Max HP)
- Tier 3: Elemental Mastery (+Mastery), Phase Shift (-Blink CD & +25% Blink distance), Keystone: Archmage of the Vault (+15% Synergy damage & start runs with +1 Reroll)

<!-- Page 7 -->

======================================================================== ========

6. ROADMAP (CHUNKS 4 THROUGH 7) ======================================================================== ========
- CHUNK 4 (IMMEDIATE NEXT BUILD — Foundation, Mage & Meta Schema):
- Refactor existing Warrior survivors files into `src/survivors/` layout.
- Add Mage with Blink + 3 starter spell styles (Fireball, Frost Nova, Arcane Orb), 3 extra draft spells (Chain Lightning, Pyre Trail, Ice Lance), and 3 Level-5 Mage synergies (Thermal Shock, Arcane Meteor, Glacial Singularity).
- Add Warrior's 3rd starter (Thunder Clap) + 2-of-3 starter picker on CampfireHub for both Warrior and Mage, plus Warrior's 3rd core synergy (Seismic Shatter & Colossus Smash).
- Implement `statCalc.ts`, `lootAndCraft.ts`, `persistence.ts`, `ArmoryOverlay.tsx`, and `SkillTreeModal.tsx` with Gold, Talent Essence, Scrap, 4-slot gear (strict 1-5 rarity stats + Legendary Class Enhancer), Salvage, Enhancement, and Class Skill Trees.
- CHUNK 5 (In-Run Elite Champions, Chest Drops & Draft Rerolls):
- Spawn named Elite Prison Champions every 2 minutes that drop Gear Chests and Talent Essence clusters; wire Gold Reroll Tokens into LevelUpModal.
- CHUNK 6 (Visual Juice, Telegraphs & Audio/Hitstop Polish):
- Distinct visual effects for all 6+ synergies, crisp enemy telegraph rings, damage numbers toggle, and mobile portrait layout polish.
- CHUNK 7 (Second Map / Endless Tier & Balance Tuning):
- Add difficulty/ascension tier after defeating The Warden and tune stat/drop curves across Warrior and Mage.
======================================================================== ========

7. COPY-PASTE PROMPT FOR HARK AI (START CHUNK 4) ======================================================================== ======== --- BEGIN PROMPT --- # DREADSPIRE SURVIVORS — CHUNK 4: REPO ARCHITECTURE, MAGE (3 SPELL STYLES), GEAR RARITY & META LOOP ## CONTEXT & RULES
- **Repo:** `github.com/fytchx/GSTLValt` on branch `survivors` (`main` untouched; keep `?legacy` working).
- **Stack:** Portrait mobile web game — Vite + React 19 + TypeScript, canvas simulation with pooled entities and spatial grid.

<!-- Page 8 -->

- **Performance Guardrail:** Preserve the lean ~0.25–0.5 ms simulation step, offscreen sprite caching, and capped DPR so Android Chrome runs completely lag-free. ## TASK 1: RESTRUCTURE INTO `src/survivors/` Organize the survivors codebase into clean, modular files:
- `src/survivors/data/`: `classes.ts`, `abilities.ts`, `synergies.ts`, `passives.ts`, `gear.ts`, `talentTrees.ts`, `enemies.ts`
- `src/survivors/engine/`: `sim.ts`, `statCalc.ts`, `lootAndCraft.ts`, `persistence.ts`
- `src/survivors/canvas/`: `SurvivorsCanvas.tsx`
- `src/survivors/ui/`: `CampfireHub.tsx`, `ArmoryOverlay.tsx`, `SkillTreeModal.tsx`, `SurvivorsHUD.tsx`, `LevelUpModal.tsx`, `RunEndModal.tsx` ## TASK 2: UNIFIED CLASS SYSTEM — WARRIOR & MAGE (2-OF-3 STARTERS + 3 SYNERGIES) Every class has **1 manual movement ability** (player-triggered on cooldown; all combat abilities auto-cast), **3 starter abilities** (player selects **2 of 3** on the Campfire screen before starting a run), extra non-starter abilities in the **1-of-3 level-up draft** (max 4 active abilities carried, Lv. 5 max each), and **3 Level-5 Synergies (Lv. 5 + Lv. 5)**.
1. **Warrior:**
- **Movement:** `Charge` (existing 230px invulnerable dash + stun, 5s CD).
- **3 Starters (Pick 2):** `Heroic Strike`, `Cleave`, `Thunder Clap`.
- **Extra Draft Abilities:** `Throwing Axes`, `Battle Shout` (periodic aura pulse + temporary
damage/haste), `Rend` (bleed wave).

- **Synergies (Lv. 5 + Lv. 5):**
- `Heroic Strike + Cleave -> Sweeping Strikes` (existing)
- `Cleave + Thunder Clap -> Seismic Shatter` (cleaves detonate slowed foes in shockwaves)
- `Heroic Strike + Thunder Clap -> Colossus Smash` (heavy shockwave slam that fractures
armor & stuns)

- Keep `Thunder Clap + Throwing Axes -> Thunderstruck Axes` active as well.
2. **Mage (New — Unlock & Playable):**
- **Movement:** `Blink` (190px instant phase warp in movement direction, brief invulnerability,
arcane/frost afterimage at origin that damages/chills, 4.5s CD).

- **3 Starter Spell Styles (Pick 2):**
- `Fireball`: Auto-fired explosive fire projectile that splashes & applies Burn DoT.
- `Frost Nova`: Radial frost burst around the Mage that damages & applies Chill/Slow.
- `Arcane Orb`: Slow-moving piercing arcane sphere that zaps nearby enemies as it travels.
- **Extra Draft Abilities:** `Chain Lightning` (bounces between foes), `Pyre Trail` (burning
ground wake while moving), `Ice Lance` (fast shard prioritizing chilled foes for bonus crit damage).

- **3 Mage Synergies (Lv. 5 + Lv. 5):**
- `Fireball + Frost Nova -> Thermal Shock` (Fireballs hitting chilled foes trigger frostfire

<!-- Page 9 -->

shatter explosions)

- `Fireball + Arcane Orb -> Arcane Meteor` (Arcane Orbs rain blazing meteors along their
path)

- `Frost Nova + Arcane Orb -> Glacial Singularity` (Arcane Orbs pull chilled foes inward and
burst with frost damage)

## TASK 3: SHARED STATS, GEAR RARITY (1–5 STATS + LEGENDARY ENHANCER) & META-PROGRESSION

- **Shared Core Stats:** `Haste`, `Mastery`, `Crit`, `Defense` (plus `Max HP`, `Move Speed`, `Dash Cooldown`).
- **4 Gear Slots:** `weapon`, `armor`, `relic`, `ring`.
- **Strict Rarity Stat-Count Rule:**
- `Common`: 1 stat (salvages for 5 Scrap)
- `Uncommon`: 2 stats (salvages for 12 Scrap)
- `Rare`: 3 stats (salvages for 25 Scrap)
- `Epic`: 4 stats (salvages for 50 Scrap)
- `Legendary`: 5 stats + **1 Class Enhancer** (unique class perk, e.g., Warrior: *"Charge
leaves a burning fissure"*; Mage: *"Blink triggers a free Frost Nova"*; salvages for 100 Scrap)

- **Currencies & Persistence (`localStorage`):**
- `Essence`: In-run XP only (resets each run).
- `Gold`: Dropped in runs & awarded at run end; used with `Scrap` to enhance gear (`+0` to
`+5`), buy Armory Caches at camp, and buy run draft Reroll Tokens.

- `Talent Essence`: Earned from elites/Warden/run completion; spent in **Class Skill Trees**
(`Warrior` & `Mage` trees with permanent stat/class nodes).

- `Scrap`: Gained by salvaging gear in the Armory.
- **Campfire & Between-Run UI:**
- Update `CampfireHub.tsx` with Warrior & Mage selection, the **2-of-3 Starter Ability picker**,
and clean buttons to open **Armory** (`ArmoryOverlay.tsx` — equip 4 slots, compare stat deltas, Salvage -> Scrap, Enhance with Gold + Scrap, buy Armory Cache) and **Skill Tree** (`SkillTreeModal.tsx` — spend Talent Essence).

- Update `RunEndModal.tsx` to grant and display persistent Gold, Talent Essence, and Gear
drops earned from the run.

## TASK 4: TESTS, BUILD & HANDOFF

- Add unit tests covering:
- Warrior & Mage 2-of-3 starter selection and all Level-5 synergies
- Gear generator enforcing exact stat counts per rarity (`1, 2, 3, 4, 5 + classEnhancer`)
- Salvage -> Scrap, Gold + Scrap gear enhancement (`+0` to `+5`), and Class Skill Tree stat
aggregation in `statCalc.ts`

- Ensure `tsc` typecheck, all unit tests, and `npm run build` pass cleanly.
- Return a complete updated zip ready to push from Termux, plus a summary of changes, test/build results, and next-step notes for Chunk 5.

<!-- Page 10 -->

--- END PROMPT --- ======================================================================== ========
