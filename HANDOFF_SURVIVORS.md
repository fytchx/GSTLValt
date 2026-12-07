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

## Done: chunk 3 (perf pass, 2-axis camera, prison floor)
Perf findings (headless timing, Node):
- Sim is cheap: one step is ~0.02-0.04 ms, snapshots ~0.01 ms, HUD state
  ~0.05 ms. The sim is not the lag.
- HUD React re-renders were already throttled (signature diff every 0.12 s).
- So the cost is canvas drawing (and, on a phone, running `npm run dev`:
  dev-mode React + unminified code + the dev server on the same device).
Fixes applied:
- Only the visible slice of the background is blitted (was the full
  1536px arena every frame; the floor is 1536x1536 in top-down).
- Enemies, projectiles and damage numbers outside the view are skipped.
- Brazier glow is a cached sprite instead of 3 new radial gradients a frame.
- Canvas context is opaque (`alpha: false`), cheaper to composite.
- Perf overlay (Settings > perf overlay) now shows `sim ms` and `draw ms` per
  frame, so we can see which side costs what on the phone.
- For a fair FPS reading on the phone: `npm run build && npm run preview`.

Camera and floor:
- Top-down room is now 1536x1536 (`TOPDOWN_ARENA_W/H`, 48px walls).
- `stepTopDownCamera` follows the player on X and Y, clamped so the view
  never shows past the walls; `clampCameraAxis` centres the room if the view
  is bigger. The renderer writes the visible world size into
  `sim.topDownView` each frame. Auto-target's on-screen check uses both axes.
- Procedural prison floor (stone flags, cracks, damp stains, drain grates,
  brick wall ring) drawn once to an offscreen canvas. Enemies are y-sorted.
- Jump button hidden in top-down; untouched in side-scroll.
- Tap-to-target maps correctly with the Y camera.
- Tests: +4 (camera clamp, camera follow, walls, on-screen both axes).

## Chunk 4 plan: auto-fire for Guardian and Pyromancer
- Add `autoCast` on the sim, on whenever `movementMode === 'topDown'`.
- Each tick, walk the spec's ability slots in priority order; for each one off
  cooldown with resource, pick a target with the existing `targetInRange`
  (nearest on-screen enemy) and call `executeSpell`. Skip toggles/ults for now.
- Facing follows the target when casting so melee cones and charges point the
  right way; cast-time spells cast while moving (no movement lock) in top-down.
- Guardian: auto attack + Shield Slam / Thunder-style AoE on cooldown, Charge
  only when the nearest enemy is beyond melee range. Pyromancer: Fireball at
  nearest, AoE when 3+ enemies within radius.
- Hide the ability slot buttons and ult in top-down; keep cooldown pips as a
  read-only strip.
- Tests: in top-down with no input, enemies take damage within N seconds for
  both specs; no ability fires with no enemies in view; side-scroll still
  requires manual casts (parity test unchanged).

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
