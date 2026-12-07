# Survivors rebuild (Warrior first)

The game now opens straight into a fresh, lean Survivors core in
`src/survivors/`. The old ARPG is still in the repo, untouched and dormant:
open `?legacy` to load it (it is lazy-loaded, so it costs nothing otherwise).

## What's in
- **Title (campfire)** -> Warrior card -> Begin Run. Mage shown as coming soon.
- **Movement:** drag anywhere for a floating stick, or WASD / arrows.
  Smooth 2-axis camera clamped to a 1536x1536 prison room.
- **Charge (manual):** the round button, or Space / Shift / E. 5 s cooldown,
  230 px dash in your move direction (facing if standing still), you are
  untouchable while dashing, and every enemy you pass through takes 24 damage
  and is stunned 0.6 s.
- **Auto-cast:** Heroic Strike (nearest foe) and Cleave (front arc) fire on
  their own. Unlockable by level-up: Thunder Clap (nova + slow) and Throwing
  Axes (piercing projectile). Up to 4 abilities, each to Lv5.
- **Essence:** enemies drop Essence; it flies to you inside the pickup radius
  and gives XP. Bigger enemies drop purple Essence worth more.
- **Level-up:** the game pauses and offers 3 random picks: unlock a new
  ability, upgrade one, or a passive (Vitality, Swiftness, Essence Pull,
  Battle Fury). Keys 1/2/3 work too. Cards hint when a pick completes a
  synergy pair.
- **Synergies (Lv5 + Lv5):**
  - Heroic Strike + Cleave -> **Sweeping Strikes**: every Heroic Strike also
    cleaves around its target and strikes 25% faster.
  - Thunder Clap + Throwing Axes -> **Thunderstruck Axes**: axes burst into a
    small Thunder Clap on every hit.
- **The Prison:** Chain Thrall (slow swarmer), Cell Stalker (fast, from 1:00),
  Ash Hexer (ranged, from 2:00; its bolt shows a ring and a line before it
  flies). Spawns ramp each minute. At 10:00 the Warden arrives: telegraphed
  ground slam at your position, calls Thralls, enrages under 35% HP (faster,
  shorter telegraph, slam releases a ring of bolts). Kill him to win.
- **End screen:** time, level, kills, damage, Run Again / Campfire. Every run
  starts fresh.

## Removed from the active game
Gear, loot drops, Bag/inventory, Item Forge, crafting, talents, passives tree,
6-slot spell grid, staircase hotbar, target frame, benchmark/tuning panels,
side-scroll jumping. All still in `src/components` and `src/engine` for later,
just not loaded.

## Performance
- Sim is plain TS with pooled entity arrays (swap-compact, no per-frame
  allocation), a spatial hash grid for hits and separation, and a hard cap of
  260 enemies / 220 gems (extra Essence merges into existing gems).
  Headless: ~0.25 ms per step with 260 enemies on screen.
- Renderer pre-draws the floor, every enemy, its white hit-flash, the
  Warrior and the gems once into offscreen canvases, then only blits. No
  shadowBlur, no per-frame gradients. Only the visible floor slice is drawn;
  offscreen things are skipped.
- Canvas is opaque and its resolution is capped at 1.5x device pixels.
- React never renders during play: bars, timer, cooldowns are written
  straight to the DOM; React only re-renders on level-up, pause, death, win.
- Fixed 60 Hz sim step with a capped catch-up, so a slow frame can't spiral.
- Old ARPG code is code-split out of the main bundle.
- `?debug` shows FPS and enemy count; in debug, L grants a level (handy for
  testing synergies).

## Tuning
Every number is in `src/survivors/data.ts` (abilities, per-level upgrades,
synergies, enemies, Charge, run length, XP curve). Spawn ramp is
`spawnRate()` in `src/survivors/sim.ts`.

## Tests
`tests/survivors.test.ts` (11 checks): starting kit, auto-cast kills with no
input, no casts with nothing in reach, 2-axis movement and walls, Charge and
its cooldown, Essence/level-up pause with 3 picks, unlock/upgrade caps,
Sweeping Strikes unlock, synergy data sanity, Warden spawn + win, steady-state
speed and caps.
