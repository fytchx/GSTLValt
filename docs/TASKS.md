# TASKS

How to use: tell your AI "Do T14." It follows the workflow in `CLAUDE.md`. Each task says what is wrong, what done looks like, and where to look. Where this file is unsure, the AI should investigate first and report before changing things.

Finished tasks live in `docs/TASKS_DONE.md` (T1 to T13, T20, T22, T24, T29, T30). This file holds only open work.

## ACTIVE QUEUE — in order

One task or batch per request. Stop after each and report.

0. **T35 first:** joystick back as the default (full speed past 10%), pad kept as a settings option. Then T31, T34, and the rest below.
1. **Batch A2 (done, on main):** T25 settings screen (every option must visibly change behaviour or the overlay numbers), then T32 eight-way pad with jump tests. T18 and T21 are superseded by T32 and T26.
2. **T26** live tuning panel.
3. **T31** architecture audit (read only).
4. **Art import T17**, one group per request, in this order:
   - environment: `platformtilesraw`, `dungeintileraw`, `dungeontilesraw`, `dungeontilesraw2`, `dungeonBG`, `testBG`, `ornamentsraw`
   - gear and weapons: `armorraw1`, `basicarmorraw`, `firemageraw`, `firemageraw2`, `testweaponsraw`, then **T33**
   - effects: `attacksraw`, `impactsraw`, `raweffects`, `raweffects2`, `slameffectraw`, `fireraw`, `firespellsraw`, `frostshieldraw`
5. **Batch C:** T14 Pyromancer kit, T27 telemetry export and tuning import, T19 bottom utility zone.
6. **Batch D:** T15 enemy roster (enemy sheets are 12 frames each: `enemygruntraw`, `enemyimpraw`, `enemyskeletonarcherraw`, `enemywizardraw`, `Heavyenemyraw`), T16 cape spring, T23 cue pass, T28 loading screen with warm-up.
7. **Later:** Ward select with the T-shaped 4-cell footprint (`docs/WARDS.md`).

Read the named docs first. Do only the task named.

## Undone (reverted, not lost)

Batch A shipped T25 (settings screen) and T18 (joystick cone jumps, variable height, buffer and coyote time). On the phone the joystick jump felt broken in a way that no setting changed, so both were reverted at the creator's request to keep the batch moving. T20 (on-screen targeting) stayed. The T18 and T25 work is in git history (`a7877e9`, `634cac3`) and their task text above is unchanged, so each can be redone with a device in the loop.
- Reverted: `scripts/settings.gd`, the settings autoload, the scrolling settings screen (the T24 single-row panel is back), joystick radius/deadzone/opacity/mirroring, jump cone, variable jump height, jump buffer and coyote time.
- Kept: on-screen-only targeting, the T30 console redraw fix, and the overlay's `fx / nodes` line.
- Jump is now the pre-T18 path: jump button, Space, or a firm upward push; no cut, no buffer, no coyote time.

## Later (not yet)

- Use the full height of tall phones instead of black bars (arena and console would need to grow).
- Real class-spec armour art (the current PNGs are placeholders).

## Open tasks

### T14. Pyromancer kit
Read `docs/CLASSES.md`. Implement the Pyromancer exactly as written, including Frost Shield as a class-wide ability. Scorch must hit instantly with no projectile.

### T15. Enemy roster
Read `docs/ARENA.md`. Add Bone Archer, Vault Brute, Cinder Imp, one per request. Enemy sheets are 12 frames each in a 4x3 grid.

### T16. Cape spring
Read `docs/ANIMATION.md`. Add the passive follower spring to the cloak sprite.

### T17. Asset import (one sheet type per request)
The creator adds raw generated sheets (PNG preferred) to `assets/raw/` through the GitHub web uploader. For the sheet type named: remove the background (magenta for gear and enemies, black means keep it and use additive blend), cut the parts or frames, align frames to a common foot baseline in fixed-size cells, downscale to game size (the hero is about 65 game px tall; enemies about 56 to 110), pack into atlases, name files like `enemy_grunt_walk_00.png`, and wire them into the game. Enemy sheets are 12 frames in a 4x3 grid (idle or walk, attack, hurt, death). Frames drift in position and scale, so align them. Keep the original raw sheets untouched. Groups and order are in the active queue above; the arena set already cut is listed in `docs/ASSETS.md`.

### T18. Joystick — REVERTED, back in the queue — SUPERSEDED by T32
Read `docs/UI.md`. Build the floating joystick: drag-follow, adjustable deadzone, jump by upward push in a narrow cone with variable height, drop by downward cone, jump buffer and coyote time, jump button off by default with a setting to turn it on. Joystick base radius must be adjustable (the creator wants a smaller default) along with deadzone, opacity and size, saved between sessions. Done when it feels right on a phone and tests cover the thresholds. **T32 replaces this with an 8-way digital pad; do not rebuild the joystick.**

### T19. Bottom utility zone
Read `docs/UI.md` and `docs/GLOSSARY.md`. Ask the creator which layout to use (full height with overlaid controls, or slim console) before starting. Then build the 3x3 hotbar plus Apotheosis, the Omens and pet row, the menu row with popup shells, and the empty reserved header. Use the glossary names in player-facing text only.

### T21. Movement responsiveness and feel — SUPERSEDED by T32 and T26
Creator's description: it feels like average consumer internet while playing like a pro at a LAN party. The hero responds slower than the player's input. Treat this as a responsiveness problem first and gravity second.
1. Measure: a debug readout of input-to-motion delay (touch event to the first change in hero velocity) next to frame time.
2. Remove delay: near-instant start and stop (high acceleration and braking, no smoothing), jump begins on the press or threshold crossing with no wind-up, no smoothing on the joystick, and check the physics tick rate, input handling, and frame pacing settings for Android. Report what you found.
3. Then expose gravity, jump speed, fall speed multiplier, air control, and ledge assist (a small nudge up onto a ledge corner the hero just misses) as `@export` values, with three presets in settings (snappy, default, floaty).
Done when the creator can switch presets on the phone, every ledge tier is reachable with a small margin, there is no multi-jump, and the hero stops and starts as fast as the thumb moves. **T32 covers the input half; T26 exposes the tuning values. Do not run this on its own.**

### T23. Cue pass
Add visual and sound cues for the common combat moments: cast start and finish, interrupt, hit and crit, low health, stun and chill apply. Use CC0 sounds only, one at a time, and note the source file license in `docs/ASSETS.md`.

### T25. Settings foundation — DONE (on main since af5ac47)
One settings screen, data-driven so new options are one line each, saved between sessions. Sections: Controls (run speed, pad size, pad opacity, pad side, jump button on or off, haptics), Interface (damage number density), Performance (FPS cap 30 or 60, effects quality, particle cap), and Developer (performance overlay toggle). Do not build editors or console commands in this task.
- **Result:** `scripts/settings.gd` holds one `OPTIONS` table (id, section, label, type, range/choices, default); the panel builds every row from it, saves to `user://settings.cfg` and emits `changed`. Each option has a live consumer: run speed drives the hero, pad size/opacity/side place the pad, the jump button shows or hides, haptics ticks the pad, density gates damage numbers, FPS cap sets `Engine.max_fps`, effects quality and particle cap drive the VFX pool, and the overlay toggle shows the panel. UI scale was left out: the HUD is one drawn surface, so a scale setting would have no consumer and be another switch that does nothing.

### T26. Live tuning panel — DONE (on main since af5ac47)
A developer panel, hidden behind a Developer setting, for changing numbers on the phone while playing. Build a small tunables registry: each entry has an id, label, group, min, max, step and default, and points at an existing `@export` or data value. The panel lists groups (Movement, Combat, Enemies, Performance) with a slider per entry. Changes apply live and last for the session only. Buttons: Reset all, Copy tuning (copies the changed values as JSON to the clipboard), Paste tuning (reads JSON from the clipboard, shows a diff, then applies). First entries: run speed, jump speed, gravity, jump cut minimum, pad size, ability cooldowns and costs, enemy reaction time and move speed. Add a few quick actions: spawn enemy, god mode, set level, teleport to a spawn marker. Not an editor, no saving to files. When the creator likes the numbers, a normal task commits them to `data/`.
- **Result:** `scripts/tuning.gd` is the registry; each entry holds get/set callables onto the live value and captures its default when the panel binds in `main.gd`. Settings gains `set_runtime` so a tuned pad size never overwrites the saved setting. `scripts/ui/tuning_panel.gd` is the scrolling panel (TUNE button, or K), with Copy, Paste (preview lists every change, then Apply), Reset all, Spawn enemy, Teleport and God mode. Ability cooldowns and costs are read from `SpecCatalog` on every touch and re-registered on spec switch. Set level was not built: there is no levelling system in the build yet, so the action would have had nothing to set.

### T27. Telemetry export and tuning import (needs T25 and T14 done)
Purpose: let the creator hand real numbers to an AI, and apply tuning changes without waiting for an APK build. Lives in the Developer section of settings. Uses the clipboard so no storage permission is needed.
- **Copy report:** one button copies a compact text report (under 4 KB, summary first, optional raw log): build commit, device and Android version, renderer; FPS average, 1% low, minimum, frame time p95 and p99, worst spike with what was happening, peak draw calls, enemies and VFX alive; combat summary: damage dealt and taken per ability and source, DPS, time to kill per enemy, resource gained and spent, casts started, completed and interrupted, idle time on cooldowns, deaths with cause, and behavior flags (hop loops, enemy stuck over 3s, failed Charge). Plus the last 60 seconds as a short event log.
- **Paste tuning:** reads a small JSON from the clipboard. Only whitelisted keys (ability costs, cooldowns, cast times, enemy reaction time, movement presets). Show a diff first, then apply for this session only. Unknown keys are ignored and no code is ever run. A reset button restores the shipped values. A "copy current tuning" button exports the live values.
- Not in scope: charts, graphs, or saving tuning to the repo. When the creator likes the numbers, a normal task commits them to `data/`.

### T28. Loading screen with warm-up
Show a loading screen at startup and, behind it, spawn each visual effect and sound once off screen so the first cast in a fight does not hitch. Report the load time.

### T31. Architecture audit (read-only, do first)
Read `docs/ARCHITECTURE.md`. Do not change game code. Check the current code against each rule and write `docs/ARCH_AUDIT.md`: for every violation give the file and line, a severity (blocks co-op, annoying, fine), and a proposed small fix task. Also fix the design bible if present: armor sets are 4 pieces (helm, chest, legs, cloak), not 5; use the terms Aspect and Aspect Points from `docs/GLOSSARY.md`. Done when the audit is pushed and the final message lists the top 5 problems.

### T32. Eight-way movement pad — DONE (on main since af5ac47)
Replace the analog joystick with the 8-way digital pad spec in `docs/UI.md`: a 3x3 grid, the eight outer cells are full-speed directions, a small neutral middle, sliding between cells without lifting. Movement starts and stops at full speed. The up cell jumps on press and holding it keeps the full height; letting go early cuts the rise but never below 60% of a full jump. The down cell drops through a ledge. 0.10 s jump buffer and 0.10 s coyote time. The separate jump button is optional and feeds the same jump-held input, so it can never cut a jump. Pad size, opacity and side come from settings; a light haptic tick fires when the thumb changes cell.
- **Result:** new `scripts/ui/movement_pad.gd` (touch, drag and mouse) replaces the joystick in the console; the player reads movement, jump and drop from it as intents and keeps the keyboard path. The jump cut caps upward speed at `jump_velocity * sqrt(0.6)`, so a release never drops the apex below 60%, and a held button covers a released pad. Tests cover the grid mapping, instant full speed and stop, held jump height, the release floor, button-held no-cut, jump buffer, coyote time and drop-through.

### T34. Flaky test hunt (do right after T31)
On 3 Dec the Build for `af5ac47` failed in "Behaviour tests" on attempt 1 and passed on attempt 2 with no code change, while the suite passes locally every time. Some test depends on real timing. Run the suite at least 30 times under different conditions (CPU load, `taskset`, different frame rates) to find which checks fail intermittently. Make them deterministic: step the simulation explicitly and never depend on wall-clock time or real frame timing. Do not loosen a check to make it pass. Report which tests were flaky and why. Done when 30 consecutive runs pass under load.

### T35. Joystick back, full speed past 10% (do first)
Creator feedback after testing the pad: it registers one press at a time, so changing direction means lifting the thumb. Bring back the floating joystick as the default and keep the pad as an option in settings (Controls: Joystick or Pad, saved). Do not spend time improving the pad now.
Joystick rules:
- Floating: appears where the thumb lands, drag-follow, base radius adjustable with a smaller default than before.
- Speed: 0 to 10% of the radius ramps linearly from 0 to full speed. Past 10%, move at full speed. The 10% is a tunable (`full_speed_at`, default 0.10). Use only a tiny absolute deadzone to stop jitter.
- Run speed formula, data driven: speed = base_run_speed x clamp((1 + sum of speed bonuses) x (1 - strongest slow), 0.3, 3.0). Bonuses add together (class passives, buffs such as Blazing Trail at +60%, gear). Slows do not stack: only the strongest applies. Base run speed stays the existing setting.
- Jump: pushing up past the threshold inside a cone jumps. Horizontal direction is kept when pushing up diagonally. Pushing up while running must never reduce horizontal speed or flip direction. Holding up keeps full height, releasing early cuts it but never below 60% (the T30 jump tests stay green).
- Tests: stick at 45 degrees up-right gives full speed and a jump together; pushing up while running at full speed keeps horizontal speed unchanged in the air; a 5% pull gives about half speed; an 11% pull gives full speed; the speed formula with a +60% bonus and a 30% slow; the jump button still gives full apex.
Later, not now: make the pad accept sliding between regions with one thumb.

## Batches
One build to test per batch. Each task is committed separately so one can be reverted.
- **Batch A2, controls and settings:** T25, then T32. T32 replaces T18 (the joystick is retired). Both built, tested and committed; waiting on the push.
- **Batch B, Guardian slice:** T12, T13, T22 (all done).
- **Batch C, Pyromancer and tuning:** T14, T27, T19.
- **Batch D, world and polish:** T15, T16, T23, T28, then T17 as art arrives.
