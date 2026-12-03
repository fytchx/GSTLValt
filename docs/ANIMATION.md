# ANIMATION

All animation is procedural (bone rotation offsets), no art per attack. Build it as templates, not per-spell animation.

## Three separate things
1. Motion: a shared template.
2. Look: color, trail, impact effect.
3. Numbers: damage and timing (already in data).
Each ability in `data/specs.json` gets `anim` (template id), `anim_speed` (multiplier), `fx_color` (hex), `fx_style` (trail or impact id).

## Templates for the test build
- `slash_quick`: upright one-hand swing.
- `slash_wide`: wider swing (Cleave).
- `slam_overhead`: windup lifts the weapon while the cast bar fills, short hold at the top, fast slam on release. Damage lands at the bottom, with a small shake.
- `cast_point`: fast flick toward the target (Scorch, instant style spells).
- `cast_raise`: weapon raised, held during the cast (Fireball, Blast Wave windup).
- `dash`: lean forward (Charge).
- `shoot`: exists.
Each template defines an impact time (fraction of its length) so damage lands on the hit frame.

## Rules
- Upper body and legs are independent layers. Casting while moving keeps the legs running.
- Weapon art is drawn upright with the grip at the bottom. Every weapon has a rest pose in data: held angle, one or two handed. Templates are offsets from the rest pose, so one template works for sword, staff and anything else.
- Priority: ability animation over auto attack animation.
- Cape: passive follower. It hangs from the torso and gets a small damped spring that lags behind movement and settles. No per-attack cape animation. Cloak draws behind the body.
- No effect may delay gameplay timing.
