# ARCH_AUDIT (T31)

Read-only architecture audit of the migrated Vite + React + TypeScript codebase against every rule in `docs/ARCHITECTURE.md`. No game code was modified.

## Top 5 Problems

1. **No unified damage/effect pipeline (Rule 2 — blocks co-op):** Player abilities, ranged auto-attacks, Flamestrike ground zones, and enemy attacks mutate `hp` and `absorb` through separate paths without `{ sourceId, targetId, abilityId, amount, school, flags }`.
2. **Unseeded `Math.random()` across combat, loot, and camera shake (Rule 6 — blocks co-op):** `rollRange`, `rollHit`, `rollGear`, `rollGold`, and `spawnLootForEnemy` draw from `Math.random`, making fights and loot non-deterministic across runs and impossible to sync via shared seeds.
3. **Hardcoded `switch (ability.id)` and special-case IDs instead of reusable effect blocks (Rule 5 — blocks co-op):** `resolveAbility`, `tryActivate`, and `dealAbilityDamage` branch on literal ability IDs rather than generic data-driven effect descriptors.
4. **Flattened single-player state & unqueued UI mutations (Rules 7 & 10 — blocks co-op):** Player physics, stats, inventory, and buffs sit directly on `GameSimulation` instead of a `PlayerState` entity, and HUD/keyboard handlers call `tryActivate`, `cycleSpec`, and `equipItem` outside the fixed tick loop without target-carrying intents.
5. **Variable frame delta stepping & full-HUD 60 Hz React re-renders (Rules 8 & 12 — blocks co-op / annoying):** `BattleHUD` steps the simulation using variable `requestAnimationFrame` delta time and calls `setHud(getHudState())` every frame instead of fixed-tick simulation steps and dirty-state HUD updates.

---

## Rule-by-Rule Findings

### Rule 1 — Simulation apart from presentation
- **Pass (mostly):** `GameSimulation` (`src/engine/simulation.ts`) has zero DOM or React dependencies and runs headless in `tests/t35.test.ts`.
- **Violation 1a — `src/engine/simulation.ts:2,48,846,856,868,1083,1155,1157,1282,1620,1640,1711,1714,2120`:** Simulation directly imports `cueBus` and `UITokens`/`schoolColor`/`vfxSchoolColor`, triggering Web Audio cues and baking presentation hex colors into damage numbers, zones, and projectiles.
  - **Severity:** `annoying`
  - **Proposed small fix task:** Emit typed simulation events (`{ kind: 'cue' | 'vfx' | 'popup', ... }`) queued on `GameSimulation` and consumed by `BattleHUD`/`ArenaCanvas` and `cueBus`.
- **Violation 1b — `src/engine/simulation.ts:2251-2294`:** `GameSimulation.tuningEntries()` directly reads and mutates UI control presentation settings (`full_speed_at`, `joystick_radius`, `pad_size`) via `this.settings` and `onSettingsRuntimeChange`.
  - **Severity:** `annoying`
  - **Proposed small fix task:** Move UI control tuning entries into a UI-layer settings adapter alongside `TuningPanel` while keeping `GameSimulation` focused on physics/combat constants.

### Rule 2 — One damage pipeline
- **Violation 2a — `src/engine/simulation.ts:1144-1186`:** `dealAbilityDamage` -> `damageEnemy` carries no `sourceId`, `abilityId`, or `flags` metadata, and `dealAbilityDamage` (`line 1152`) hardcodes heavy hit-stop for `'slam'` and `'fireball'`.
  - **Severity:** `blocks co-op`
  - **Proposed small fix task:** Introduce `DamageEvent { sourceId, targetId, abilityId, amount, school, flags }` and route all damage/heal/absorb resolution through `applyCombatEvent(event)`.
- **Violation 2b — `src/engine/simulation.ts:2055-2058` & `2080-2084`:** Ranged auto-attack projectiles (`stepProjectiles`) and Flamestrike ground zones (`stepZones`) call `damageEnemy` directly without an `abilityId` or `sourceId`; ground zone ticks also bypass `onDamageDealt(dealt)` and crit rolling.
  - **Severity:** `blocks co-op`
  - **Proposed small fix task:** Store `sourceId` and `abilityId` on `InternalProjectile` and `InternalZone` and dispatch their hits through `applyCombatEvent`.
- **Violation 2c — `src/engine/simulation.ts:1232-1267`:** `damagePlayer` is an entirely separate pipeline from `damageEnemy`, taking only `(amount, school)` with inline absorb handling (`lines 1244-1249`) and no `sourceId`/`abilityId`/telemetry hook.
  - **Severity:** `blocks co-op`
  - **Proposed small fix task:** Merge player and enemy damage/absorb/death handling into one target-agnostic `applyCombatEvent` path so T27 telemetry and future server authority hook one place.

### Rule 3 — Stable ids
- **Violation 3a — `src/engine/simulation.ts:130,418,478,541,1768,1824,1845`:** Enemy entities lack a stable `archetypeId` (`training_dummy`, `vault_grunt`, `ley_acolyte`), relying instead on `kind: 'dummy' | 'melee' | 'ranged'` and runtime `uid('grunt')` counters.
  - **Severity:** `annoying`
  - **Proposed small fix task:** Add `archetypeId` (`training_dummy`, `vault_grunt`, `ley_acolyte`, etc.) to enemy templates and snapshot payloads.
- **Violation 3b — `src/data/catalog.ts:43-50`, `data/specs.json:46-47,242` & `src/engine/loot.ts:100`:** `data/specs.json` mixes `"spec_abilities"`/`"class_abilities"` (`guardian`) and `"abilities"` (`fire`); `rollGear` mixes a random 3-digit integer into `item.id` instead of separating stable `template_id` from `instance_id`.
  - **Severity:** `annoying`
  - **Proposed small fix task:** Normalize all specs in `data/specs.json` to `class_abilities` + `spec_abilities` (part of T14) and split loot `templateId` vs `instanceId`.

### Rule 4 — Data driven
- **Violation 4a — `src/engine/simulation.ts:416-597` & `72-90`:** Enemy stats (`makeDummy`, `makeMelee`, `makeRanged`) and chamber geometry (`PLATFORMS`, `SPAWN_MARKERS`) are hardcoded TypeScript literals instead of JSON files in `data/`.
  - **Severity:** `annoying` (becomes `blocks co-op` once encounter data must match across clients)
  - **Proposed small fix task:** Extract `data/enemies.json` and `data/chambers/vestibule.json` (ahead of T15 enemy roster).
- **Violation 4b — `src/engine/simulation.ts:698-705,1241-1243` & `src/engine/loot.ts:39-62`:** Buff stat changes (`battle_shout` `+8` STR / `+30` HP, `combustion` `+20%` haste/crit, `iron_fortress` `0.6x` incoming damage) and loot prefixes/stat tables are hardcoded in TypeScript, ignoring values already declared in `data/specs.json`.
  - **Severity:** `annoying`
  - **Proposed small fix task:** Read buff modifiers directly from `data/specs.json` effect parameters and move loot affix tables into `data/loot_tables.json`.

### Rule 5 — Effect building blocks
- **Violation 5a — `src/engine/simulation.ts:892-989`:** `resolveAbility` switches on 14 hardcoded `ability.id` strings (`heroic_strike`, `cleave`, `slam`, `charge`, `scorch`, `fireball`, `fire_blast`, `flamestrike`, etc.).
  - **Severity:** `blocks co-op`
  - **Proposed small fix task:** Add an `effects: EffectDef[]` array to ability definitions (`deal_damage`, `apply_buff`, `dash_to_target`, `spawn_zone`, `absorb_shield`, `modify_charges`, `interrupt_cast`) and replace the `switch (ability.id)` with an effect interpreter.
- **Violation 5b — `src/engine/simulation.ts:806` & `1152`:** `tryActivate` special-cases `ability.id === 'fireball' && this.charges > 0` for instant cast override, and `dealAbilityDamage` special-cases `'slam'`/`'fireball'` for heavy camera shake.
  - **Severity:** `annoying`
  - **Proposed small fix task:** Replace ID checks with data flags on `AbilityData` (`consumes_aspect_charges_for_instant`, `heavy_impact`).

### Rule 6 — Seeded randomness
- **Violation 6a — `src/engine/combatMath.ts:23,68`, `src/engine/loot.ts:92,140`, `src/engine/simulation.ts:1147,1176,1202,1207-1208,1215-1222,1335-1336,1349,1704,1774,1899,1914,2083,2171-2173`:** Simulation combat hits, crits, enemy damage rolls, ground zone ticks, and loot generation all default to unseeded `Math.random()`.
  - **Severity:** `blocks co-op`
  - **Proposed small fix task:** Implement a deterministic `SeededRng` class (`mulberry32` or `xorshift32`) owned by `GameSimulation` (`worldRng` for combat/loot, separate cosmetic RNG for camera shake/popup scatter) as part of T34.

### Rule 7 — No gameplay state in globals
- **Pass (globals):** `cueBus` (`src/engine/cueBus.ts:118`) is purely an audio output service; gameplay state lives inside `GameSimulation` instances.
- **Violation 7a — `src/engine/simulation.ts:269-341`:** Player combat, physics, stats, inventory, and buff fields (`px`, `py`, `hp`, `resource`, `equipped`, `bag`, `cooldowns`, `pAnim`) live as flat properties on `GameSimulation` rather than inside a `PlayerState` object keyed by `playerId`.
  - **Severity:** `blocks co-op`
  - **Proposed small fix task:** Extract `PlayerState` into a standalone record inside `simulation.players: Map<string, PlayerState>` so a second player can join without rewriting combat or HUD selectors.

### Rule 8 — Simulation time
- **Violation 8a — `src/components/BattleHUD.tsx:95-121` & `src/engine/simulation.ts:1376-1403`:** `BattleHUD` feeds raw variable `requestAnimationFrame` delta (`rawDt`, or `frameAccum` at `30 FPS`) directly into `sim.step(dt)` rather than stepping fixed `1/60s` (`FIXED_DT`) ticks via an accumulator. Physics, jump apex, and AI timing vary slightly with display refresh rate.
  - **Severity:** `blocks co-op`
  - **Proposed small fix task:** Add a `FIXED_DT = 1 / 60` tick accumulator inside `BattleHUD` / `GameSimulation` with a `tick` integer counter, keeping `hitStopLeft` deterministic in simulation ticks (T34).

### Rule 9 — Versioned saves
- **Violation 9a — `src/engine/settings.ts:4,184-212`:** Settings persist cleanly in `localStorage` (`dstlv_settings_v1`), **but** player progression (equipped gear, bag items, gold, active Aspect/spec, Ward progress) has no versioned save payload (`save_version`, migration steps) and resets on refresh.
  - **Severity:** `fine`
  - **Proposed small fix task:** Add `src/engine/saveState.ts` with `{ save_version: 1, specId, gold, equipped, bag }` serialization separate from settings before Stage 2.

### Rule 10 — Input becomes intent
- **Violation 10a — `src/components/BattleHUD.tsx:77-84,144-153,453-478,697-708`:** Movement uses `InputState` (`controlAxisX`, `jumpPressed`), **but** ability activation (`tryActivate(slot)`), spec cycling (`cycleSpec`), auto-target toggle, and equipping items mutate simulation immediately on DOM/keyboard event callbacks outside fixed ticks, and ability activations omit an explicit `targetId`.
  - **Severity:** `blocks co-op`
  - **Proposed small fix task:** Add `PlayerIntent` union (`{ type: 'move' | 'activate_ability' | 'cycle_spec' | 'equip_item', playerId, targetId?, ... }`), queue UI actions into `sim.enqueueIntent(...)`, and drain the queue at the top of each fixed simulation tick.

### Rule 11 — Roles are tools
- **Violation 11a — `src/data/catalog.ts:40` & `data/specs.json:47-354`:** Role is stored at the spec level (`"role": "Tank" | "Ranged DPS"`), while individual abilities lack tool tags (`"tools": ["interrupt", "absorb", "cleave", "mobility", "crowd_control"]`), and Guardian's `"interrupt"` sits in `disabled_abilities` (`data/specs.json:155`).
  - **Severity:** `fine`
  - **Proposed small fix task:** Add `tools: string[]` to `AbilityData` and `data/specs.json` when normalizing ability schemas for T14/Stage 2.

### Rule 12 — Performance
- **Violation 12a — `src/components/BattleHUD.tsx:107` & `src/engine/simulation.ts:2450-2528`:** `BattleHUD` calls `setHud(safeSimRef.current.getHudState())` on **every** animation frame (`60 Hz`), allocating fresh arrays/objects and re-rendering the entire React HUD tree even when HP, resource, cooldowns, and buffs have not changed (contrary to `docs/UI.md:34`).
  - **Severity:** `annoying`
  - **Proposed small fix task:** Add a `hudDirty` / quantized state signature check (or throttled/diffed HUD store) so React only re-renders when displayed values actually change.
- **Violation 12b — `src/engine/simulation.ts:1309,1331,1723,2145,2530-2651` & `src/canvas/ArenaCanvas.tsx:75,356,375-452`:** Simulation allocates and `splice()`s short-lived projectiles, VFX bursts, and damage numbers instead of pooling, `getRenderSnapshot()` rebuilds new arrays every frame, `ArenaCanvas` redraws static stone geometry/grid lines every frame, and `ctx.filter = brightness(...)` (`line 75`) can stall GPU canvas paths on mobile.
  - **Severity:** `annoying`
  - **Proposed small fix task:** Cache the static vault backdrop/grid onto an offscreen canvas (`ArenaCanvas`), swap `ctx.filter` for additive flash fills, and pool VFX/damage number slots during T17/T28.

### Rule 13 — No networking code before Stage 3
- **Pass:** No networking, WebSocket, or multiplayer transport code exists in `src/`.

---

## Design Doc Checks (`docs/DESIGN.md`)

- **Armor sets:** Verified `docs/DESIGN.md:120` already defines **4 visible armor slots** (`Helm`, `Chest`, `Legs`, `Cloak`), not 5.
- **Glossary alignment:** Updated `docs/DESIGN.md` class/resource references (`lines 92-106`) to use **Aspect** and **Aspect Points** alongside existing spec terminology per `docs/GLOSSARY.md`.
