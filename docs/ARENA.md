# ARENA (test build)

## Size
- 24 x 13 tiles at 64 px = **1536 x 832**. Two screens wide, exactly the height of the combat viewport.
- Camera scrolls horizontally only, follows the player with a small look-ahead, and clamps to the walls. Shroud on the far edges is optional.
- Reachability limits: hero jump apex is about 144 px, enemy hop is 160 px. Keep tier spacing at 128 px (2 tiles) or less and same-tier gaps at 96 px or less.

## Starting layout (tune on the phone)
- Ground: full width, top at y=768.
- Tier 1 (top y=640): ledges at x 128 to 384, 640 to 896, 1152 to 1408.
- Tier 2 (top y=512): ledges at x 320 to 576, 960 to 1216.
- Tier 3 (top y=384): one ledge at x 640 to 896, a ranged perch.
- All ledges are one-way. Ledge width 192 to 320 px.
- 8 spawn markers: 5 on the ground, 3 on ledges. Cap 12 living enemies.

## Enemy roster (each one tests something)
1. **Vault Grunt** (exists): melee chaser.
2. **Ley-Acolyte** (exists): ranged caster, interruptible cast.
3. **Bone Archer** (new): stands on ledges, long telegraph then slow arrow. Tests Charge to a ledge target.
4. **Vault Brute** (new): slow, high HP, big telegraphed overhead slam. Tests Slam and telegraph readability.
5. **Cinder Imp** (new): small, fast, low HP, arrives in groups of 4. Tests Cleave and Blast Wave.
Training Dummy stays. Add enemies one at a time. Each needs a test.
