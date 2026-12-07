# Survivors pivot: handoff notes

Direction (decided 2026-12-07): turn Dreadspire into a portrait, top-down
survivors-like (Vampire Survivors style). Abilities AUTO-FIRE.

## Done on branch `survivors` (chunk 1, zero gameplay change)
- `src/engine/world.ts`: chamber geometry (GROUND_Y, walls, PLATFORMS, spawn
  markers, body half-widths). `simulation.ts` re-exports these, so existing
  imports still work.
- `src/engine/movement/sideScroll.ts`: the whole side-scroll movement model as
  plain functions: player physics (gravity, jump buffer/coyote, jump-cut,
  drop-through), `moveBody`, `surfaceYUnder`, and enemy pathing (walk,
  patrol, chase, hop, ledge picking). `simulation.ts` now only delegates to it.
- `tests/movement_parity.test.ts`: 40-second scripted run hashed against a
  fixed value. Proves the extraction changed nothing. It is part of `npm test`.
  When you INTEND to change side-scroll behavior, update `EXPECTED`.
- simulation.ts: 4,580 -> 4,346 lines.

## Done: chunk 2 (top-down movement, behind a switch)
- `src/engine/movement/topDown.ts`: free 2D player movement (stick or WASD,
  no gravity, jump/drop swallowed), arena bounds `TOPDOWN_BOUNDS`, charge
  dashes toward their landing point, enemies steer straight at the player in
  2D (ranged ones hold keepMin..keepMax), O(n^2) separation so swarms don't
  stack, `chargeLandingTopDown`.
- `GameSimulation.movementMode` ('sideScroll' default | 'topDown') and
  `setMovementMode()`. In topDown every enemy aggroes immediately
  (`thinkEnemyTopDown`). Side-scroll code path untouched (parity test passes).
- InputState gained `controlAxisY` and `keyboardUp`. BattleHUD feeds the
  joystick's full 2D vector in topDown (full speed past full_speed_at).
- Try it: open the game with `?mode=topdown`, or press V to toggle.
- `tests/topdown.test.ts`: 5 checks (diagonal move, bounds, W key, enemies
  converge without stacking, switching back).
- Not yet: camera only follows X and the art is still side-view (chunk 3).

## Checks (all must stay green)
    npx tsc --noEmit
    npm test          # 5 suites
    npx vite build

## Next chunks (one at a time, commit after each)
3. Camera: follow player on both axes in `stepCamera`; ArenaCanvas draws a
   tiled top-down floor instead of the side-view background and ledges.
4. Auto-fire: each equipped ability casts itself on cooldown at the nearest
   enemy (reuse `targetInRange` / `executeSpell`); remove manual slot taps
   from the HUD in topDown mode.
5. Swarm spawning: ring spawns just off-screen, rising rate over time;
   spatial grid for hit checks and object pooling for enemies/projectiles.
6. XP gems + level-up choice screen (pick 1 of 3 ability/stat upgrades),
   reusing existing pickups and the loot/stat pipeline.
7. Flip default to topDown, retire jump/drop controls and side-view art.

Known leftovers: Godot `res://` paths in data/gear_sets.json (remapped in
src/data/catalog.ts); Godot-era docs in docs/ are stale.
