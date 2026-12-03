# ASSETS TO GATHER

Style block for every image prompt: dark gothic fantasy game asset, hand-inked look, thick clean dark outlines, flat painterly shading with 3 tone steps, top-left lighting, desaturated, no text, no watermark, no cast shadows, crisp silhouette readable at small size, side view facing right.
Gear and enemies: flat solid magenta background, PNG. Effects: pure black background (additive blend, no cutout). Edit from one master sheet, never regenerate.

| Group | Items | Size |
|---|---|---|
| Hero gear | Guardian set and Pyromancer set: helm (whole head), chest with shoulders, legs (both legs in one image), cloak | 128x128 each |
| Weapons | Ironroot sword, shield, Ember staff, drawn upright, grip at bottom | 128x256 |
| Enemies | Grunt, Acolyte, Bone Archer, Cinder Imp | 128x128 each |
| Enemy | Vault Brute | 192x192 |
| Arena | floor tile, wall/pillar tile (tileable), ledge left cap, middle, right cap | 64x64, ledge 64x32 |
| Backdrop | one dark vault image | 720x832 |
| Props | brazier, banner, 3 crack decals | 128x128 |
| Effects | fire (glow, ring, streak, spark, wisp, smoke, embers), red slash arc, shockwave ring, ice shield bubble and crack, dust puff, ground crack | 256x256 each |
| Icons | 9 ability icons (4 Guardian, 5 Mage) | 128x128 |

Order: Guardian and Pyromancer gear, weapons, effects kit, then enemies, then arena tiles. Test each on the phone before making the next group.

# Uploaded raw sheets (Dec 2026)

28 JPG concept sheets arrived on the branch `Idkwhatimdoingrawassets` and now sit untouched in `assets/raw/`. They are the master sheets, not game assets: every one needs cutting, and only the arena set is cut so far.

## What is usable now: the arena set

Cut from four sheets with `scripts/tools/extract_sheet.gd`, which keys out the flat magenta, feathers the edge so no pink halo survives, and saves each separate piece as its own transparent PNG.

Run it again on any sheet: `godot --headless --script scripts/tools/extract_sheet.gd -- assets/raw/<sheet>.jpg <out_dir> <prefix>`

`assets/arena/` is named by role, not by sheet row:

- `background/arena_backdrop.jpg` — 1376x768 vault backdrop, torch-lit arches over a stone parapet. The one finished arena image.
- `tiles/` — full-bleed stone: `wall_brick_plain`, `wall_brick_b`, `floor_flagstone` (tileable), `ground_slab_wall` (slab cap over bricks), `ground_cap_wide` / `_b` / `_strip` (2-tile ledge caps), `ground_cap_broken` / `_b` (chipped caps), `ground_cobble_top`, `ground_edge_brick`.
- `ledges/` — one-way platform set: `ledge_cap` (cap over wall), `ledge_cap_narrow` / `_b` (thin caps), `ledge_bracket_left` / `_mid` / `_right` (bracket trio, join cleanly), `balustrade_crest`.
- `walls/` — 29 wall pieces: pillars, pilasters, arcade columns and trim, arch parts, doors, window grille, cracked and vine walls, panels, cornice and fringe strips.
- `props/` — `brazier_fire` (lit brazier), `banner_wall`, 5 crack decals, 3 corbels, 2 sconces, 2 rubble strips.

Not yet sized for the game: pieces are ~256 px from a 1024 sheet, so the arena should show them at roughly 0.25 scale to match the 64 px tile grid in `docs/ARENA.md`. Nothing is wired into a scene yet.

## Held back, and why

- `enemyassetsraw*.jpg`, `enemygruntraw`, `enemyimpraw`, `enemyskeletonarcherraw`, `enemywizardraw`, `Heavyenemyraw` — enemies are posed on the magenta but not on an even grid, several rows of different sizes. They need a hand-cut animation strip (idle, walk, attack, hurt, die) per enemy; an automatic cut would give slices that drift between frames.
- `basicarmorraw`, `armorraw1`, `firemageraw`, `firemageraw2`, `testweaponsraw` — hero gear sheets are spot-illustrated at odd angles on magenta. Same reason: cut by hand, one piece at a time, at 128 px.
- `attacksraw`, `impactsraw`, `raweffects`, `raweffects2`, `slameffectraw`, `fireraw`, `firespellsraw`, `frostshieldraw` — white or fire on pure black, which the magenta key would eat. They need black-to-alpha keying and belong to the effects pass (T23), not the arena.
- `UIelementsraw1` — a full 9-slice UI skin on a dark plate background; cutting it is the UI pass, and the HUD is drawn in code today.
- `dungeonBG.jpg` and `testBG.jpg` — 832x1376 and 768x1376 portrait variants of the backdrop. Kept as alternates; the landscape one is the one that tiles across the 1536 px arena.
