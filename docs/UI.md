# UI

## Screen zones (top to bottom)
1. **Header (reserved):** about 96 game px, empty placeholder for now. Later: Brand (class and spec badge with level), character frame (name, title, Covenant underneath), settings, server time, location and Depth, and The Eye (map and menu hub). Reserve the space now so the camera and arena math never change later.
2. **Arena view:** the combat view. Kept fairly close on purpose.
3. **Bottom utility zone:** joystick, hotbar, resource rows, menu row.

The creator is still choosing between "full height with overlaid controls" and "slim console". The layout task must ask which before starting.

## Movement (decision of 3 Dec: joystick is the default again, pad is an experimental option)
See T35 in `docs/TASKS.md` for the joystick rules (full speed past 10%). The pad section below stays as the later design, and it must allow sliding between regions with one thumb.

## Movement pad (left), experimental
The analog joystick is retired: reaching top speed needs a long pull, and holding top speed while jumping is hard. Use an 8-direction digital pad.
- Fixed pad on the left. Nine large regions in a 3x3 layout (left, right, up, down, four diagonals, small center). The thumb may slide between regions without lifting. Size, opacity and position are settings.
- Digital movement: any left or right region runs at full speed immediately, with near-instant start and stop. Run speed is a setting. Start at 288 px/s (4.5 tiles per second) and test 224 to 384. Common 2D platformers sit around 4 to 6 tiles per second. This is a starting range, not a rule.
- Any up region jumps on press. Holding up keeps full height. Releasing early cuts the jump but never below 60% of full height. The up-left and up-right regions run and jump in one thumb position.
- The down region drops through a ledge.
- Jump buffer and coyote time, about 0.1s each. A separate jump button is optional and feeds the same jump-held input, so it can never cut a jump.
- Light haptic tick when the thumb changes region (setting).
- Combat-info panels that only display can sit under the pad area.

## Hotbar (right)
- 3x3 grid plus one larger Apotheosis button set slightly apart. The most used abilities go near the thumb's resting corner.
- Above the grid: pet hotbars (tappable) only.

## Menu row (bottom)
Litany, Altar (Boons), Crafts, Reliquary, and later others. Each opens a popup over the main screen, in the middle band, leaving the bottom row tappable. In the test build, popups pause combat (tunable).

## Settings (test build)
- Opened by the SETTINGS button at the right of the console row, or the O key.
- One row for now: the performance overlay toggle.
- The overlay sits top-right under the weapon readout and shows FPS, smoothed frame time in ms, draw calls, and `N fx / M nodes` (effects playing now and total scene nodes). It is off by default and never blocks touches.
- The console redraws only when a value it draws changes (health, resource, cast bar, weapon line, buffs), not every frame.

## Character-anchored strip (over the hero)
- Cast bars sit on the character, just below the waistline, not at the top of the screen. Small, semi-transparent, readable at hero size, never covering the feet.
- Omens pips, Heating Up style ramp meters, and any other class ramp-up show in the same strip, under the cast bar. The test kit has none yet, but build the strip so a spec can add pips or a meter.
- Every state has cues: cast start, cast complete, interrupted, ability ready flash, resource full pulse. Sound hooks exist from the start (silent placeholders are fine).

## Targeting rule
A target must be visible on screen to be targeted, even if it is inside range. Use the camera view with a small inset so it is clearly visible. Applies to auto target, tap targeting, Charge and every single-target ability. Area effects still hit by area.

## Combat text
- Every hit and every DoT tick shows its own number.
- Stuns and chills play a short animation, then leave a subtle lasting effect on the character.
- Later: rules for stacking and fading when many ticks overlap.
