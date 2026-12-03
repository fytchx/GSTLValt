# DSTLV — Dreadspire: The Ley-Vaults

A portrait `720x1280` pocket-MMO side-scrolling action RPG running in the browser with Vite, React, TypeScript, and an HTML5 2D Canvas simulation engine.

## Features

- **Portrait `720x1280` Layout**: `65%` scrolling `1536x832` dungeon chamber canvas above a `35%` dark-iron action console (`1x2x3` staircase hotbar, floating movement control, Jump button, Spec/Auto-target controls).
- **T35 Movement & Floating Joystick**:
  - Floating joystick is the default movement control (`control_mode: "joystick"`), snapping to where the thumb lands with drag-follow, a smaller default radius (`84px`), and an `8-way` digital pad preserved in Settings.
  - Linear speed ramp from `0%` to `10%` (`full_speed_at = 0.10`) and full run speed past `10%`, with a `0.015` micro-deadzone.
  - Upward jump cone triggers jumps while preserving horizontal speed and direction; releasing early cuts jump height at a `60%` apex floor.
  - Data-driven run speed formula: `base_run_speed * clamp((1 + sum of bonuses) * (1 - strongest slow), 0.3, 3.0)`.
- **Specs & Combat**:
  - **Guardian** (Warrior): Rage, Heroic Strike, Cleave, Slam, Charge (2-charge pool targeting across ledges).
  - **Fire** (Mage): Mana, Heating Up (3-charge stack), Scorch, Fireball, Fire Blast, Flamestrike ground zone, Arcane Barrier, Combustion.
  - Weapon auto-attacks, Training Dummy, Vault Grunt (ledge hopping/climbing), Ley-Acolyte (ranged Shadow bolts), loot drops/pickups, Bag & Stats (with Tier 1–3 gear looks), Passives, Settings, Performance overlay, and live Tuning panel.

## Controls

- **Touch / Pointer**: Drag in the lower-left (or right, via Settings) movement zone to move/jump/drop; tap `JUMP` for full-apex jumps; tap staircase slots (`1–6`) for abilities.
- **Desktop Keyboard**: `A`/`D` or `Left`/`Right` to move, `W`/`Up`/`Space` to jump, `S`/`Down` to drop through ledges, `1`–`6` for abilities.

## Commands

- `npm run dev` — Start the Vite dev server on `0.0.0.0:3000`
- `npm run build` — Production build
- `npm run lint` — TypeScript type check (`tsc --noEmit`)
- `npm test` — Run T35 movement, joystick, run-speed formula, and simulation tests
