# CLASSES (test build)

Scope of the test build: exactly these two kits. Existing abilities that are not listed here are disabled on the hotbar, not deleted.
Numbers marked (tunable) are starting guesses. Put them in `data/specs.json`, and list every number you chose in your final message. Keep the existing global cooldown.

## Auto attack layering (both classes)
- Auto attacks are a low-priority animation layer. It plays while auto attack is toggled on and a target is in range.
- Any ability animation takes priority. While it plays, the auto attack animation is hidden, then resumes when it ends.
- Each auto hit has a clear impact (hit spark, damage number) but a subtle swing.

## Guardian Warrior (resource: Rage 0 to 100)
- **Auto attack:** one-hand sword swing. Each hit generates Rage.
- **Heroic Strike:** 1.25s cooldown, single target, generates Rage. Uses the shared `slash_quick` animation with a red effect.
- **Cleave:** 2.5s cooldown, hits up to 3 targets in melee range, spends Rage.
- **Slam:** 2s cooldown, 1.25s cast, heavy single target hit, spends Rage. Must stand still while casting (assumption, tunable flag).
- **Charge:** 2 charges, 5s recharge per charge, costs Rage.
  - Needs a living target in range. If none, show "No target" and spend nothing.
  - Picks the closest valid target in range.
  - The player must end up standing on the same platform as the target, beside it, on the side they came from. If the spot is blocked by a ledge edge or wall, use the nearest valid standing spot on that platform.
  - This ledge landing is the first thing to get right and test. Add tests for ground target, target on a ledge, and target on a higher ledge.
- Hotbar order: Heroic Strike, Cleave, Slam, Charge.

## Pyromancer Mage (resource: Mana)
- **Auto attack:** fires a charge of light from the top of the staff. Generates Mana.
- **Fireball:** 1.1s cast, cannot be cast while moving, costs Mana. Projectile.
- **Blast Wave:** 0.5s cast, area around the caster. Knocks all targets away (about 160 px, tunable) and applies a slowing daze (about 30% for 3s, tunable). 5s cooldown, costs Mana. Knockback must respect walls. Must stand still (assumption, tunable flag).
- **Scorch:** NOT instant. Short 0.75s cast with a visible cast bar, can be cast while moving. Low damage, generates Mana. No projectile: it hits the target the moment the cast finishes.
- **Blazing Trail:** toggle. Large movement speed increase (about +60%, tunable) while draining HP slowly (about 1.5% max HP per second, tunable). Turns itself off below 15% HP (tunable). Flame trail visual only.
- **Frost Shield:** class-wide, so every mage spec gets it. 15s cooldown, no cost. Absorbs damage (about 30% of max HP, tunable), lasts 8s (tunable). Visible ice bubble that shrinks or cracks as it absorbs.
- Hotbar order: Scorch, Fireball, Blast Wave, Blazing Trail, Frost Shield.

## Data shape
Split abilities into `class` (shared by all specs of that class, such as Frost Shield) and `spec` lists, so a future second mage spec reuses class abilities.
