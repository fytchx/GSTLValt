# 01 · ART BIBLE: Dreadspire: The Ley-Vaults

> Master spec, part 1. Status: **draft for owner review**, written 2026-12-17 from the repo at `main` (794c809).
> Scope: the look, render rules, scale, palette, animation, FX grammar, asset audit and pipeline.
> Supersedes the frame rules in `docs/CLASS_ANIM_SPEC.md` (its file and pipeline layout stays) and extends `docs/CLASS_KIT.md` §2 and §4.
> Owner goals (Zane, 2026-12-17): lock in the look, **don't redo existing work**, bright saturated colour with strong outlines, fewest frames that still read on a Galaxy A15 (portrait, installed PWA, full screen), real pixel art (not "low-res"), no warp or shrink, and a layered "Divine Storm class" flourish for every class with original designs.
> Style anchor: the 2026-12-11 Gemini pixel generations (`@dreadspire_gothic_pixel`). Look references: Emberhilt (chunky bright heroes), Vampire Survivors (readable swarms, few frames), Halls of Torment (gothic dark floor, crisp sprites, strong silhouettes).

Legend: **OWNER DECIDES:** marks a call for Zane, with a recommendation. `file:line` refers to the repo as read on 2026-12-17.

---

## 0. Diagnosis: why the art looks low-res and why sprites warp and shrink

I checked each of these in the code and the files. The ones marked **new** were not in the brief.

| # | Finding | Where | Effect on screen |
|---|---|---|---|
| D1 | The world scale is `zoom = min(cssW,cssH) / 430` and changes with the device. All drawing goes through `setTransform(zoom*dpr)` | `renderer.ts:935`, `:953-958`, `snap()` `:2249` | 1 art pixel lands on a fractional number of device pixels (about 1.7 on the A15), so nearest-neighbour makes pixel columns 1 or 2 px wide at random. This "crunch" is what makes it read as low-res. |
| D2 | Sprites are drawn at `ART_HEIGHT[sheet]` world px over `ref` art px (warrior 44/64 = 0.69, mage 44/63, paladin 47/61, hunter has no entry and falls back to 44) | `renderer.ts:2269`, `atlas.ts draw()` | Every sheet ends up with its own pixel size, so heroes, enemies and props never share one pixel grid. |
| D3 | Two different `ref` tables: the renderer's `ATLAS_REF` (mage 56, paladin 60) against `atlasData.ref` (mage 63, paladin 61) **(new)** | `renderer.ts:2266` vs `atlasData.ts` | The (now retired) weapon overlay and the body drew at different scales. It is dead code but still a trap. |
| D4 | Calls without a `sheet` argument scale **per frame** (`h / (r[3]-2)`): gems, gear chests **(new)** | `renderer.ts:1202`, `:1275`, `atlas.ts:100` | Each frame is squeezed to the same height, so a frame with a raised arm shrinks the body. That is the shrink. |
| D5 | Frames are **trimmed** to their bbox and centred on `x - w/2` (bbox centre, not a pivot). That covers mage, paladin and all enemies, elites and NPCs (per-frame sizes vary from 33 to 109 px wide) | `extract_pack.py` (trim and re-centre), `atlas.ts:104` | When the weapon swings out, the bbox widens and the body slides sideways. That is the warp. Only warrior (98×98), hunter (88), wolf (80) and bear (88) are fixed cells. |
| D6 | The source frames are **not pixel art**: warrior frame 1,390 colours, paladin 2,293, thrall 1,344, hunter 1,651 (the target is 16). Run-length is about 1.0 px, so these are soft AI renders downscaled into a 96 px cell | `art/frames2/*`, atlas | Muddy, noisy and low contrast even at a perfect scale. The anchor style survives as design, not as pixels. |
| D7 | The game canvas backing store is capped by quality: `QUALITY_DPR` low 1, **medium 1.5 (default)**, high 2, against an A15 DPR of about 2.8. `.sv-canvas` has **no `image-rendering: pixelated`** **(new)** | `SurvivorsHUD.tsx:124-129`, `settings.ts:55`, `survivors.css:1401` | The browser upscales the whole frame about 1.9× **bilinearly**, so everything is blurred after the crunch. Blur plus crunch together is the "low-res" look. |
| D8 | `imageSmoothingEnabled = true` is switched on mid-frame for fog, ley glow, the altar, gear chests, pickup icons and the discovery/secret layer | `renderer.ts:1032`, `:1242`, `:1297`, `:1322`, `:1843` | Some sprites are blurred and some are crisp in the same frame. |
| D9 | Float positions everywhere: the camera lerp `camX += (tx-camX)*k`, shake `sin(t*97)*hurt*14`, entity x/y, `bob = sin(t*4)*2` | `renderer.ts:943-951`, `:1268`, `:1314`, `:1337` | Sub-pixel shimmer and edge crawl while moving. |
| D10 | Hero outline drawn as 4 copies at **0.8 world px** offsets | `renderer.ts:2188`, `atlas.ts drawOutline` | A sub-pixel, half-blurred rim instead of a crisp 1 px line. |
| D11 | Tween deformations: the VFX `squashY 0.78`, pet `ph * pt.scale`, elite `ART_HEIGHT * radiusMul`, VFX `fit` scaling clamped to 0.3 to 3× | `renderer.ts:1160`, `:1976`, `:1452`, `:1998`; `vfx.ts scaleFor` | Arbitrary non-integer resampling of pixel art. |
| D12 | Floor decals and props are drawn at **0.26 to 0.5×** scale (`FLOOR_SCALE`) **(new)** | `renderer.ts:163`, `:284-299` | Downscaled mush on the floor, the largest surface on screen. |
| D13 | Free rotation of pixel VFX and smears (`rot: true`) | `data/vfx.ts`, `vfx.ts frame()` | Rotated nearest-neighbour shreds the pixels. |
| D14 | Text drawn with vector fonts on the canvas: damage digits in `bold 22px system-ui` (pre-rendered, then scaled), nameplates in `700 9px Cinzel`, the trader price in sans-serif **(new)** | `renderer.ts:2307`, `:1710` | Anti-aliased vector text over pixel art. |
| D15 | **Hunter, wolf and bear frames exist only inside `atlas.png`** (Batch 8 packed them straight in). They are not in `art/frames2/pack.json` and have no source strips **(new, P0)** | `atlas.png`, `pack.json` | Re-running `pack.py` would delete the Hunter and both pets. |
| D16 | `pack.py` and `outline()` import **numpy**, which breaks the Pillow-only rule **(new)** | `scripts/art/pack.py:7` | Pipeline drift. Port it to Pillow. |
| D17 | Companion height is defined twice: `companions.ts height` (44/58) and a hard-coded `petKey === 'bear' ? 58 : 44` in the renderer **(new)** | `renderer.ts:1452` | The data file is ignored. |
| D18 | The shadow is a vector ellipse with an AA edge, scaled per entity radius | `renderer.ts:2328`, `:2002` | A soft blob under crisp sprites. |

**Root cause in one line:** the art is not native pixel art, it is drawn at no fixed pixel size, through a blurred canvas, from trimmed frames with no pivot. The fix is mostly code and pipeline. Most existing designs survive as **Polish** (pixelize and re-cut), not Rebuild.

---

## 1. Look pillars

1. **One pixel grid.** 1 art pixel = 1 virtual pixel = an integer number of device pixels. Nothing is ever drawn at another scale or a sub-pixel position. The only exception is soft additive glow.
2. **Heroes are the brightest thing on the floor.** Value and saturation run floor (darkest, desaturated) < enemies (mid, muted, one tell colour) < heroes (saturated class palette and rim) < FX (hottest, additive). A hero in a swarm of 200 must be findable in 0.2 s.
3. **Silhouette first, 16 colours.** Every sprite reads as a black silhouette at 1×. A 1 px dark outline is mandatory, plus ≤16 colours, top-left light and 3 to 4 tone ramps. No AA, no noise, no single-pixel speckle.
4. **Few frames, big FX.** Bodies animate on minimal key poses (2 to 4 frames). The motion, impact and drama come from smears, ground decals, particles and glow. FX do the heavy lifting.
5. **Class reads as colour plus shape.** Each class owns one hue family, one shape language and one signature motif, repeated across the body palette, rim, projectiles, decals and icons.
6. **Gothic dark, lit in pools.** The floor stays low-key (Halls of Torment), and light comes from braziers, the hero aura and spells. Bright colour is earned by light, never by a flat bright floor.

### Do / Don't
| Do | Don't |
|---|---|
| Author each size you need (16/32/48/64/96) | Scale a sprite at runtime (`ART_HEIGHT`, `radiusMul`, `pt.scale`, `fit`) |
| Use a fixed cell with the feet pivot at the same pixel every frame | Trim frames or centre on the bbox |
| Make motion with key poses, smears and FX | Use bob, squash or stretch tweens on sprites |
| Bake the 1 px outline offline; draw the class rim at an integer offset | Use sub-pixel outline copies (0.8 px) |
| Snap rotations to authored directions (8 dirs, using lossless 90° turns and flips) | Freely rotate pixel art (`rot: true`) |
| Give additive glow its own soft layer | Toggle `imageSmoothingEnabled` mid-frame |
| Use a bitmap pixel font for in-world numbers | Draw system-ui or Cinzel vector text on the canvas |
| Shade with hue shift (cool purple shadows, warm highlights) | Make pillow shading or noise texture from AI renders |
| Original silhouettes and sigils (Dreadspire spire, ley veins, chains) | Copy WoW icons, Divine Storm hammers or class crests |
| Keep 2 to 4 px of air between the weapon and the body in idle and walk | Let weapons spill into the next cell |

---

## 2. Render rules

### 2.1 One fixed internal resolution (virtual pixels)

**Recommendation: a 270 px-wide virtual buffer, height fills the screen, integer upscale only.**

| Device (portrait) | Device px wide | Integer k | Virtual W × H | Notes |
|---|---|---|---|---|
| **Galaxy A15 (target)** | 1080 × 2340 | **4** | **270 × 585** | Exact: 1080 / 270 = 4, with zero letterbox |
| Most 1080p Android phones | 1080 | 4 | 270 × (H/4) | Same as the target |
| 720p budget Android | 720 | 2 | 320 × (H/2) | Clamped to 320, with 40 px bars at each side (CSS ~13 px) |
| 1440p flagships | 1440 | 5 | 288 × (H/5) | |
| iPhone 13 to 15 | 1170 / 1179 | 4 | 292 / 294 × … | |
| iPhone Pro Max / Plus | 1284 / 1290 | 4 | 320 × … | Clamped to 320 |

Rule: `k = max(1, floor(deviceW / 270))`, `virtualW = clamp(floor(deviceW / k), 270, 320)`, `virtualH = floor(deviceH / k)`. Any leftover device pixels (< k on height, or the clamp remainder on width) are black bars, centred.

Why 270 and not 320×568 or 360:
- **The A15 maps exactly at 4×** (1080 = 4 × 270), and so do most Android phones. 320 would need 3.375×, which is not an integer.
- **It matches the existing art with a clean 2:1 reduction.** The current hero cells are 96 px with a body about 64 px tall. Halved, that is a 48 px cell with a 32 px body, which is 11.9% of screen width (today the hero is about 44 / 430 = 10.2%). The current anchor art has an effective pixel size of about 2 source px (run-length 3.5 in `art/anim/warrior/walk.png`), so a 2:1 box downsample and quantize recovers real pixels instead of inventing them.
- **The view stays the same in world terms.** The sim is untouched: `WORLD_TO_PX = 0.625` (5/8), so 270 virtual px = **432 world units** across, the same as today's 430. Arena, radii and speeds don't change.
- 360 wide (3×) would put the hero at 24 to 32 px, and would need either a 3:2 non-integer reduction of the art or bodies at 64 px (too big for swarms).
- The VS / Emberhilt chunk size: at 4 device px per art px (about 1.4 CSS px), outlines are visible on a 6.5" phone and 16-colour shading reads cleanly.

**OWNER DECIDES:** 270 wide (chunky, 4× on the A15, art reduced 2:1) **vs** 360 wide (finer, 3×, needs art regenerated at a 24 to 28 px body). **Recommendation: 270.**

### 2.2 Frame composition (per frame)
1. **Pixel buffer** `pix` (offscreen canvas, `virtualW × virtualH`, `imageSmoothingEnabled = false` for its whole life). Draw the floor, decals, shadows, sprites, opaque VFX, the bitmap text and the darkness here, all at integer coordinates.
2. **Glow buffer** `glow` (offscreen, `virtualW/2 × virtualH/2`, smoothing on). Holds additive soft light only: light sprites, fog, ley glow, the aura, spell bloom.
3. **Present** to the visible canvas (backing = **full device px**, `cssW*DPR`, no quality cap): `drawImage(pix)` scaled ×k with smoothing **off**, then `globalCompositeOperation='lighter'`, `drawImage(glow)` scaled ×2k with smoothing **on**. Two full-screen blits per frame. The pixel buffer is 158k px against 719k px today at 1.5 DPR, so this is cheaper than now.
4. The DOM HUD sits above the canvas and is never drawn into it.

### 2.3 Positions and camera
- Sim positions stay float in world units. **Convert at draw time only:** `sx = round(x*0.625) - camPx`, where `camPx = round(camX*0.625)` is computed **once per frame** (so the player never jitters against the camera).
- The camera follow lerp stays (feel), and is rounded at draw time. Camera clamp works in world units as today.
- Screen shake works in **integer virtual px** only (1 to 3 px, 2 to 4 frames, a random sign per frame). Hurt shake today is up to 14 world px of sine, so cap it at 3 virtual px. Big moves: 2 px for 120 ms. Showcase: 3 px for 160 ms.
- Sprite draw: `drawImage(atlas, cellX, cellY, cw, ch, sx - pivotX, sy - pivotY, cw, ch)`, 1:1 with no width or height scaling, ever. Flip by choosing the pre-mirrored atlas (as today), not by a negative scale on the context.
- Lossless transforms only: 0/90/180/270° and the flips. Everything else uses authored directions (§5.4).

### 2.4 Smoothing policy
| Layer | Smoothing | Allowed resample |
|---|---|---|
| Sprites, tiles, decals, props, pickups, projectiles, opaque VFX, text | **off** | none (1:1) |
| Additive "hot core" VFX frames | off | integer ×1 or ×2 only (×2 for big spells, by design) |
| Glow buffer (light sprites, fog, bloom, aura, soft rings) | **on** | any |
| Darkness / vignette | on (drawn into the glow-res mask, multiplied in `pix`) or 4-step dithered bands | any |
| Present blit of `pix` | **off** | integer ×k |
| HUD (DOM) | `image-rendering: pixelated` on every pixel image; sizes in integer multiples of `k/DPR` CSS px | integer only |

### 2.5 DPR, canvas size, letterbox, safe area
- Backing store = `round(cssW*DPR) × round(cssH*DPR)`, with no `QUALITY_DPR` cap. Quality now controls particle counts, glow-buffer resolution (½ or ¼) and fog layers, **not** DPR.
- `.sv-canvas { image-rendering: pixelated; }` as a belt-and-braces measure.
- Integer fit per §2.1, with the remainder as black bars. The A15 has none.
- **Safe area:** the world draws under the status bar and gesture bar (full bleed). The **camera centres the player in the safe rect**, not the full screen: offset by `(insetTop - insetBottom)/2` in virtual px. The HUD DOM respects `env(safe-area-inset-*)` (AUDIT §3 P1).
- Resize or orientation change rebuilds `pix` and `glow`. Portrait only. Landscape shows a "rotate" card (already the case for the PWA manifest; verify).

**OWNER DECIDES:** status bar area: draw the world under it (immersive, recommended) or a black band.

### 2.6 Code change checklist (do not implement here)
Renderer and canvas
- [ ] `canvas/renderer.ts draw()` `:931-960`: replace `zoom = short/430` and `setTransform(zoom*dpr)` with the `pix` buffer, `WORLD_TO_PX = 0.625`, `camPx` rounding and the present step (§2.2). Same in `snap()` `:2246`.
- [ ] `renderer.ts` add a `toPx(x)` / `toPy(y)` helper and route **every** `drawImage` and `fillRect` through it (floor chunk blit `:1010`, entities, bars, telegraphs).
- [ ] `renderer.ts:2266-2274`: delete `ATLAS_REF` and `ART_HEIGHT`. Size comes from the cell. Elites without their own sheet use a size-tier variant, not `radiusMul` (`:1698`, `:1998`).
- [ ] `renderer.ts:1032`, `:1242-1244`, `:1297-1299`, `:1322-1324`, `:1843/:1915`: remove the smoothing toggles. Move fog, ley glow, auras and brazier glow to the `glow` buffer. Altar, chests and pickup icons draw crisp at 1:1.
- [ ] `renderer.ts:943-951`: shake in integer virtual px, capped at 3.
- [ ] `renderer.ts:1268`, `:1314`, `:1337`: bob becomes integer 0/1 px steps (or a 2-frame idle), not a sine.
- [ ] `renderer.ts:1452`: pet height from the cell. Delete the `58 : 44` and `* pt.scale`. Stampede beasts use a size-tier sheet.
- [ ] `renderer.ts:1160`, `:1976`: drop `squashY`. Ground clips are authored in top-down perspective.
- [ ] `renderer.ts:2182-2193`: hero outline becomes a 1 px class-rim silhouette at integer offsets (or baked, §4.1); remove the 0.8 thickness.
- [ ] `renderer.ts:1497`: dash afterimages at integer offsets (round each ghost).
- [ ] `renderer.ts:2307 digitSprite`: replace with a bitmap pixel font sheet (5×7 digits; crits in gold with a 2 px outline), drawn 1:1 in `pix`.
- [ ] `renderer.ts:1700-1715`, `:1380`: nameplates and trader text use the bitmap font (or DOM labels).
- [ ] `renderer.ts:2328 shadowSprite`: pixel ellipse sprites in 3 sizes (12×4, 20×6, 32×8, alpha 40%, no AA).
- [ ] `renderer.ts:163 FLOOR_SCALE`: decals and props drawn 1:1 from pre-sized art (the pixelize step makes the sizes offline).
- [ ] `renderer.ts:1689 L.drawDarkness`: runs in virtual px into the mask, no DPR.
- [ ] `renderer.ts:731-858`: procedural fallback sprites (`enemySprite`, `playerSprite`, `gemSprite`) only as the art-not-loaded fallback; draw them at 1:1.
- [ ] `canvas/atlas.ts draw()`: new signature `draw(ctx, frameId, sx, sy, flip, variant)` that blits 1:1 at `pivot`. Delete the `h`, `ref` and `OUTLINE*px` maths and `drawHeld` (dead).
- [ ] `atlas.ts drawOutline`: integer 1 px, or remove if the rim is baked.
- [ ] `canvas/vfx.ts scaleFor()` and `frame()`: integer scale only (1 or 2). `fit` picks the nearest authored size tier (S/M/L/XL, §3). Rotation snaps to 8 directions with authored frames.
- [ ] `canvas/lighting.ts`: glow sprites and particles draw into `glow`. Spark and ember particles are 1×1 or 2×2 px squares in `pix` at integer positions.
- [ ] `ui/SurvivorsHUD.tsx:123-130`: canvas backing = device px. Remove `QUALITY_DPR` from sizing and keep quality for FX density.
- [ ] `settings.ts:55`: repurpose `QUALITY_DPR` as `QUALITY_FX` (glow-res divisor, particle cap).
- [ ] `ui/survivors.css:1401 .sv-canvas`: add `image-rendering: pixelated`.

Data
- [ ] `data/vfx.ts`: replace `scale` and `fit` floats with `size: 'S'|'M'|'L'|'XL'` and `layer` fields. `rot: true` becomes `dirs: 8`.
- [ ] `data/companions.ts`: `height` becomes `cell` and `pivot`. Remove the duplicate in the renderer.
- [ ] `data/acts.ts` elites: `radiusMul` stays for collision only, never for drawing.

Pipeline
- [ ] `scripts/art/pack.py`: port to Pillow only. Pack **fixed cells, no trim**. Write `atlasData.ts` with `{cell:[w,h], pivot:[x,y], frames:[[x,y]...], fps, durMs}` per anim.
- [ ] `scripts/art/extract_pack.py`: retire for any sheet re-cut to fixed cells (its trim and re-centre is the warp source).
- [ ] New `scripts/art/pixelize.py` and `scripts/art/lint_art.py` (§8).
- [ ] **P0:** recover the Hunter, wolf and bear frames out of `atlas.png` into `art/anim/hunter|wolf|bear/*.png` and `pack.json` before anything re-packs.

Tests
- [ ] `tests/art.test.ts`: every atlas frame of a sheet has the same cell; pivots are defined; no sheet is missing a required pose (§5.6); `ABILITY_VFX` clips exist.

---

## 3. Scale and grid

**Pixel density rule:** 1 art px = 1 virtual px = **k device px** (k = 4 on the A15, about 1.42 CSS px). 1 virtual px = 1.6 world units. **Every size below is authored. Nothing is scaled at runtime** (VFX may use ×2, §2.4).

### 3.1 Sprite sizes per entity class
| Class | Cell (w×h) | Body height | Pivot (feet) | Source today → how it gets there |
|---|---|---|---|---|
| Hero (5 classes) | **48 × 48** | 30 to 32 | (24, 46) | 96 cell, body 64 → 2:1 pixelize |
| Hero wide poses (attack, slam, death, dash) | **64 × 48** | 30 to 32 | (24, 46): same body position, extra room on the facing side | 96 cell → crop 128×96 then 2:1 |
| Companion: wolf | 48 × 32 | 18 to 20 | (24, 30) | 80 cell → re-cut to 96×64 then 2:1 |
| Companion: bear | 48 × 48 | 26 to 28 | (24, 46) | 88 cell → re-cut to 96 then 2:1 |
| Small enemy (stalker, swarm fodder) | **32 × 32** | 20 to 22 | (16, 30) | trimmed about 60 px → fixed 64 then 2:1 |
| Medium enemy (thrall, hexer) | **48 × 48** | 26 to 28 | (24, 46) | trimmed about 62 → fixed 96 then 2:1 |
| Large enemy (future brutes) | 64 × 64 | 36 to 40 | (32, 62) | new |
| Elite (krag, vex, vane, mimic) | **64 × 64** | 36 to 42 | (32, 62) | trimmed about 65 to 77 px → fixed 128 then 2:1 |
| Boss (Warden) | **128 × 128** | 64 to 72 | (64, 124) | trimmed up to 177×129 → fixed 256 then 2:1 |
| NPC: Dark Trader | 48 × 48 | 30 | (24, 46) | 2:1 |
| Altar, portal (landmarks) | 64 × 64 | 48 to 56 | (32, 62) | 2:1 |
| Props: small (bones, crate, urn) | 16×16 / 16×24 | n/a | bottom centre | floor_atlas decals → pixelize to size |
| Props: medium (brazier, statue, grate) | 32×32 / 32×48 | n/a | bottom centre | as above |
| Floor tile | **32 × 32** (the base texture repeats at 1 texel = 1 vpx) | n/a | n/a | floor_base webp 1024, pixelize 2:1 → 512 |
| Projectiles | 8×8 (needle/bolt), **16×16** (axe, arrow, orb), 24×24 (fireball, meteor head) | n/a | centre | fx.png shapes and vfx2 flights |
| Pickups | gem S 8×8, gem L 12×12, gold/scrap 12×12, potion/ember/essence 16×16, chest 24×24, skull 16×16 | n/a | bottom centre | 17 to 26 px trimmed → fixed cells |
| Shadows | 12×4, 20×6, 32×8, 48×12 | n/a | centre | new (code-drawn pixel ellipse) |
| VFX tiers | S 32², M 64², L 96², XL 128² (the XL hot core may draw ×2 = 256²) | n/a | centre or feet | vfx2 clips → pixelize per tier |
| Ground decals (FX) | 64², 96², 128² (ellipse, 2:1 top-down) | n/a | centre | new |
| Icons (DOM) | **32×32** standard, **16×16** tiny (status, inline), ability frame 36×36 incl. a 2 px border | n/a | n/a | 96/128 px painted → Rebuild |
| Portraits / bust (DOM) | 64×64 (thumb) and 96×96 (card) | n/a | n/a | 160 px LANCZOS → Rebuild from the 2:1 master |
| Menu showcase hero (DOM) | 96×128 shown ×3 or ×4 | n/a | n/a | 640 px LANCZOS → Polish |

Relative read (body px): stalker 21 < thrall 27 ≈ wolf < hero 32 < elite 40 < warden 68. Today's ART_HEIGHT ratios are kept within ±10%.

### 3.2 Grid rules
- Cell sizes are multiples of 16 (32, 48 and 64 cells for characters; 8 is allowed for projectiles and pickups).
- The pivot pixel is fixed per sheet and identical in every frame. The body's hip centre column = pivot x ±1 in every frame.
- The weapon stays inside its cell. Wide poses use the 64-wide cell variant, never a bigger scale.
- No frame shares pixels with its neighbour. Each cell has 1 px of transparent padding on all sides (the outline lives inside it).

---

## 4. Outline and colour

### 4.1 Outline rule
| Entity | Inner outline (baked) | Outer rim (runtime or baked) |
|---|---|---|
| Heroes | 1 px **#140C18** (the existing `OUTLINE_RGBA`), 8-neighbour, on every frame | **1 px class rim** (the class signature light colour) on the **top and outward-facing edges only** (selective outline: light from the top-left); full rim during the burst showcase |
| Companions | 1 px #140C18 | 1 px rim in the owner's class colour at 60% (marks them as friendly) |
| Normal enemies | 1 px #140C18 | none |
| Elites | 1 px #140C18 | **1 px elite colour** full rim (from `acts.ts color`) plus a 2-frame shimmer every 1.5 s |
| Boss | 1 px #140C18 plus 1 px inner highlight on the top edges | none (size and the HP bar carry it) |
| Pickups / projectiles | 1 px #140C18 (projectiles: a dark outline on the leading edge only) | none |
| VFX (additive) | **no outline** | n/a |

Inner lines (selout): use the darkest ramp tone of the adjacent material, never pure black inside the silhouette.

**OWNER DECIDES:** class rim on heroes **always on** (recommended, it shows class identity in swarms) **vs** only during bursts.

### 4.2 Shading
- Light from the **top-left** for everything. Cast shadows go below-right; the floor shadow sprite sits at the pivot.
- Per material: **3 tones + 1 highlight** (shadow, base, light, spec). Metal may use 4 + spec. Skin uses 3.
- Hue shift: shadows move toward purple/blue (−20 to −30° hue, +10% sat), highlights toward yellow (+10 to +15° hue).
- No dithering on characters. Dithering is allowed (2×2 checker) on large props, floor and decals only.
- Contrast: the hero body uses the full value range (outline 6% to spec 95%). Enemies are capped at 80% value except their tell colour.

### 4.3 Master palette
- **Master palette: 64 colours** (`art/palette/dreadspire64.gpl` and `.png`, Missing). It is made of 12 hue ramps × 4 to 5 tones plus 4 neutrals. Every sprite's colours must be in the master.
- **Per sprite: ≤16 colours** including the outline (heroes may use 16; enemies aim for 12). Icons ≤16. Big FX clips ≤16 per clip.
- Neutrals: `#140C18` outline, `#2A2236` deep shade, `#5A5266` stone, `#A49CB0` light stone, `#F4F0E8` bone white.

### 4.4 Per-class signature palettes
Each class: one **signature hue** (rim, FX core, UI accent), a 4-tone body ramp, a metal/cloth secondary and one **contrast accent**. The hex values below are the proposal for the master palette.

| Class | Signature (rim / FX) | Body ramp dark → light | Secondary | Accent | Shape language | Motif |
|---|---|---|---|---|---|---|
| **Warrior** | Rage Red `#FF3B30` | `#4A0C12` `#9A1620` `#E0302E` `#FF8A6B` | Iron `#2E3442` `#5E6A80` `#A8B6CC` | Ember `#FFB03B` | Heavy wedges, chevrons, jagged cracks | Crossed axes; cracked-earth sigil |
| **Paladin** | Radiant Gold `#FFD23F` | `#6A3E08` `#C08A14` `#FFD23F` `#FFF4B8` | Tabard crimson `#7A1426` `#C8283C`; silver `#C9D2E0` | White `#FFFFFF` | Circles, sunbursts, kite-shield shapes | The spire-in-sun seal; bells |
| **Mage** | Ley Blue `#3D8BFF` | `#101E5C` `#1F4FC8` `#3D8BFF` `#A6D4FF` | Robe navy `#1A1430` `#3A2C6A` | Spec: fire `#FF7A1A`, frost `#7FE8FF`, arcane `#C26BFF` | Hexagons, orbiting dots, thin rings | Ley-vein glyph circle; floating tome |
| **Hunter** | Wild Green `#3EE86A` | `#0D3B1C` `#1F8A3A` `#3EE86A` `#BAFF9C` | Leather `#4A2A14` `#8A5430` `#C88A50` | Amber `#FFB52E` | Arrowheads, feathers, crosshair ticks | Hunter's-mark reticle; spirit falcon |
| **Rogue** (planned) | Venom Teal `#19E6C1` | `#063B38` `#0E8F80` `#19E6C1` `#A6FFF0` | Shadow plum `#1E1028` `#4A2460` `#7A3C96` | Bone `#F4F0E8` | Thin slashes, crescents, X-crosses | Crossed daggers over an open tome; dripping venom |

Notes
- The Paladin data colour today is red (`classes.ts:436 #d8433a`) and the Warrior's is tan (`#c8a46a`). This bible makes **Warrior red / Paladin gold**. Paladin red survives as the tabard.
- Hunter green (hue about 135°) vs Rogue teal (about 170°): they are told apart by hue plus shape (arrowheads vs crescents). Poison is shared: Hunter poison uses `#64E66C`, Rogue venom uses teal.
- Never use pure `#FF00FF` or anything within ΔE 25 of it in art: it is the key colour.

**OWNER DECIDES:** class colours: Warrior red / Paladin gold (recommended, it updates `classes.ts color` and `auraColor`) **vs** keep the current data colours.
**OWNER DECIDES:** Rogue signature: Venom Teal (recommended) **vs** shadow violet (clashes with the Mage arcane spec) **vs** crimson (clashes with the Warrior).

### 4.5 Enemy palette by faction and act
Enemies are **muted, mid-value bodies with one saturated tell colour** (eyes, weapon glow, cast hand), so heroes stay the brightest thing on screen.

| Act / faction | Body ramp | Tell colour | Members |
|---|---|---|---|
| **Act I: Prison of Chains** (in game) | Grey-green flesh `#2C3328` `#525C48` `#8A8F7A`; rust iron `#3A2418` `#6E4428` `#A8683A` | per type ↓ | |
| Chain Thrall | flesh plus rust chains | Rust-ember eyes `#FF8A3D` | thrall |
| Cell Stalker | bruised red-grey `#3A1E22` `#7A3A3A` `#B5564A` | Blood eyes and claws `#FF4040` | stalker |
| Ash Hexer | ash grey robe `#2A2630` `#5A5266` | Hex violet hand and bolt `#B06CFF` | hexer |
| Elites (Act I) | base body plus their accent | Elite colour rim: Krag `#E0A040`, Vex `#7FB3D5`, Vane `#FF7A2E`, Mimic `#D48CFF` | krag, vex, vane, mimic |
| Boss: The Warden | iron black `#16141C` `#3A3848` `#6A6A80` | Warden red core `#FF3030` plus the chain-glow of the act tell | warden |
| Act II (concept, ACTS_CONCEPT) | Drowned stone teal-grey `#1E2A2E` `#3E5A5E` | Sickly cyan `#5EF0FF` (avoid the hero teal: use ΔE > 20 from the Rogue) | future |
| Act III (concept) | Bone and ash `#3A3430` `#8A7E70` | Ley-corruption magenta-red `#FF2E6A` | future |

Rule: an enemy's tell colour must never equal a class signature hex (±15° hue) unless the enemy is a mirror of that class.

### 4.6 Hit flash and status tints
| Event | Treatment | Duration |
|---|---|---|
| Hit (enemy) | **Full white silhouette** (existing white atlas) at 100%, not 50% | 2 frames (≈ 50 ms), then normal |
| Crit hit | White, then 1 frame of signature-colour silhouette, plus the crit spark VFX S | 3 frames |
| Hurt (player) | White 1 frame, then class rim flashes red `#FF3B30` and the hit pose, with integer shake | 1 + 4 frames |
| Freeze / root | Silhouette overlay `#7FE8FF` at 55%, plus 1 px ice outline `#E8FBFF`, plus 2 ice-crystal particles; animation **paused** | while active |
| Burn | Alternate frames: overlay `#FF7A1A` at 35%, plus 1 to 2 rising 1 px embers | while active |
| Poison | Overlay `#64E66C` at 30% (Rogue venom `#19E6C1`), plus a 1 px drip every 0.4 s | while active |
| Bleed | No tint; red 1 px drip particles `#E0302E` plus a blood decal on death | while active |
| Stun | Pixel stars (3, 3×3 px) orbiting above the head, 4-frame loop | while active |
| Slow / snare | Ley chains: 16×8 overlay at the feet `#8F7CFF` | while active |
| Shield / barrier | Hex-cell bubble outline (Paladin gold, Iron Aegis steel), 2-frame shimmer, **drawn in pixels**, not a vector ellipse | while active |
| Elite enrage | Rim switches to `#FF3030`, with a 2 px pulse every 0.5 s | while active |
Policy: tints are **source-in silhouette overlays from palette colours**, cached per colour (as `Atlas.tint` does today). There are never multiply or hue filters. Status priority if several apply: freeze > stun > burn > poison > slow.

---

## 5. Animation

### 5.1 Principles
- **Fixed cell, fixed pivot, no per-frame normalize, no trim.** Body height is identical across idle, walk, attack and cast. Crouch and death frames may be shorter, but they are drawn at the same pixel scale, so they are genuinely lower, not shrunk.
- **Key poses only.** Every pose has a readable silhouette on its own. Inbetweens are replaced by smears (on-body motion lines drawn in the frame, 1 to 2 frames) and FX.
- **Smear and FX do the heavy lifting:** the contact frame carries a smear arc baked into the sprite (the class signature colour at 2 to 3 tones), and the FX layer adds the slash and impact. The body itself moves 2 to 4 key poses.
- **Holds beat frames:** per-frame durations (ms) instead of a flat fps, with anticipation held longer, the contact frame short and recovery long.
- **No tweens on sprites:** no sine bob, squash, stretch, lean-rotate or scale-pop. Allowed: integer 1 px offsets on 2-frame idles, integer knockback (2 to 4 px over 3 frames), dash ghosts at integer offsets.

### 5.2 Frame budget per pose (heroes)
| Pose | Frames | Timing (ms per frame) | Loop | Notes |
|---|---|---|---|---|
| idle | **2** (4 allowed in menus) | 400, 400 | yes | Breath: chest and weapon move 1 px |
| walk | **4** | 120 × 4 (≈ 8 fps) | yes | contact, pass, contact, pass (mirror the legs) |
| attack (melee) | **3** | 90 anticipation · **60 contact (smear)** · 150 recover | no | Contact frame = hit frame (`release: 1`) |
| shoot (ranged: Hunter, Mage bolt) | **3** | 100 draw/aim · 60 release · 140 recoil | no | Release spawns the projectile |
| cast (buff, shout, nova) | **3** | 100 gather · 120 release (hands up, glow) · 160 settle | no | |
| slam (ground AoE) | **3** | 110 raise · 60 impact · 170 recover | no | Can be the same art as an overhead attack |
| dash / charge | **2** | 60 launch-stretch pose · hold until done · 100 land | no | Plus 2 integer ghosts and the dash FX |
| hit | **1** | 150 | no | Plus the white flash |
| death | **4** | 100, 100, 140, hold | no | Ends on the ground; the last frame holds 1.2 s, then a 4-step dither fade |
| signature (optional, per class) | 3 to 4 | per design | no | Burst pose: one strong hero frame held under the showcase |
| rest (Campfire, DOM) | 4 | 250 | yes | Menu only |

Fps reference: walk 8, attack and cast about 11 to 14 effective, idle 2.5. Enemies the same unless noted.

### 5.3 Reusing the existing strips (Polish, not redraw)
The Warrior set (`art/anim/warrior`, 6/6/4/4/4/2/6/6 frames) already meets the fixed-cell rule. Make the new budget by **selection**, then pixelize 2:1:

| Pose | From (frames) | Keep indices |
|---|---|---|
| idle | 4 | 0, 2 |
| walk | 6 | 0, 2, 3, 5 |
| attack | 6 | 1 (wind), 3 (contact), 5 (recover) |
| cast | 4 | 0, 2, 3 |
| slam | 6 | 1, 3, 5 |
| dash / charge | 4 | 1, 3 |
| hit | 2 | 0 |
| death | 6 | 0, 2, 4, 5 |
If a kept frame lacks a smear, add a 2 to 3 px smear arc by hand (Aseprite) on the contact frame. Same recipe for the Hunter, wolf and bear (88/80 fixed cells), once recovered from the atlas.

### 5.4 Direction policy
- **Side view facing right, plus a mirror for left** (as today). There are no up/down body directions: in top-down survivors, aim reads from projectiles and smears, not from the body.
- The body flips when the aim x sign changes, with **hysteresis** (only flip when |aimX| > 0.2) to stop flicker.
- **Projectiles and directional VFX: 8 directions** made from 2 authored frames (0° and 45°) plus lossless 90° turns and flips. Use 16 directions (author 0, 22.5, 45, 67.5) only for long thin shots (arrows, lances, bolts) where 45° steps look off.
**OWNER DECIDES:** 8 directions for all directional VFX (recommended, fewest frames) **vs** 16 for arrows and lances.

### 5.5 Weapon handling
- The weapon is **baked into every hero frame** (current master pack). `WEAPON_HOLDERS` and `drawHeld` are retired: delete them.
- Weapon swaps from gear are **not** drawn on the sprite. Rarity shows as a 1 px weapon-glint pixel and the rarity colour on the smear (common grey, rare blue, epic purple, legendary orange) via a palette swap of 2 smear indices.
- Weapon silhouettes per class (original): Warrior a double-bit war axe; Paladin a flanged mace and kite shield; Mage a ley-crystal staff; Hunter a recurve bow and quiver; Rogue twin daggers and a chained tome at the hip.
**OWNER DECIDES:** show the equipped weapon on the sprite (costs a full re-draw per weapon type) **vs** baked class weapon plus rarity glint (recommended).

### 5.6 POSE MATRIX (required poses × frames)
`-` = not needed. Bold = missing today. Cells are the target budget; today's counts are in brackets where they differ.

| Entity | Cell | idle | walk | attack/shoot | cast | slam | dash | hit | death | extra |
|---|---|---|---|---|---|---|---|---|---|---|
| Warrior | 48 (64 wide) | 2 [4] | 4 [6] | 3 [6] | 3 [4] | 3 [6] | 2 [4 + charge 4] | 1 [2] | 4 [6] | sig 3 (**Bloodrage roar**) |
| Mage | 48 | 2 [4] | 4 [6] | 3 shoot (staff) [6 + staff 4] | 3 [4] | - | 2 (**blink pose**) | **1** | 4 [5] | orb 3 [4]; sig 3 (**Ley-Surge**) |
| Paladin | 48 (64 wide) | 2 [**1**] | 4 [6] | 3 [6] | 3 [4] | 3 [6] (overhead 4) | 2 [charge 4] | **1** | 4 [5] | sig 3 (**Zealotry**) |
| Hunter | 48 | 2 [4] | 4 [6] | 3 shoot [6] | 3 [4] | - | 2 (**disengage leap**) | **1** | 4 [5] | trap-throw 3 (**missing**); sig 3 (**Eagle's Eye**) |
| Rogue (planned) | 48 | **2** | **4** | **3** stab, **3** throw | **3** | - | **2** (shadowstep) | **1** | **4** | dual-wield variant at Spec 3; sig **3** |
| Wolf (companion) | 48×32 | 2 [1] | 4 | 3 bite [4] | - | - | 2 lunge (**missing**) | **1** | **3** | howl 2 (Pack Rush, optional) |
| Bear (companion) | 48 | 2 [1] | 4 | 3 swipe [4] | - | 3 paw-slam (**missing**) | - | **1** | **3** | |
| Chain Thrall (medium) | 48 | - | 4 [6] | 3 [4] | - | - | - | 1 [2] | 4 [5] | |
| Cell Stalker (small) | 32 | - | 4 [6] | 3 lunge [4] | - | - | - | 1 [2] | 3 [5] | |
| Ash Hexer (medium, ranged) | 48 | - | 4 [6] | 3 cast-throw [4] | - | - | - | 1 [2] | 4 [5] | tell glow: 1 overlay frame |
| Jailer Krag (elite) | 64 | - | 4 [6] | 4 (2 windup tell + strike + recover) [5] | - | - | - | **1** | 5 | |
| Vex the Iron-Bound (elite) | 64 | - | 4 [6] | 4 [5] | - | - | - | **1** | 5 | |
| Pyre-Keeper Vane (elite) | 64 | - | 4 [4] | 4 [5] | - | - | - | **1** | 5 | flame-hand overlay 2 (**missing**) |
| Vault Mimic (elite) | 64 | 2 closed-chest (**missing**) | 4 [6] | 4 [4] | - | - | - | 1 [2] | 5 | reveal 3 (**missing**) |
| The Warden (boss) | 128 | 2 (**missing**) | 4 [6] | 4 [4] | - | 4 slam-windup [windup 4] | - | 1 [2] | 6 | roar 3 [4]; phase-shift 3 (**missing**, Act 1 step 3) |
| Dark Trader (NPC) | 48 | 4 | - | - | - | - | - | - | - | vanish 4 [4]; offer gesture 2 (optional) |
| Altar (landmark) | 64 | 4 | - | - | - | - | - | - | - | awake 4 [4] |
| Portal (landmark) | 64 | 6 | - | - | - | - | - | - | - | open 3 / close 3 (**missing**) |
| Brazier (prop) | 32×48 | 4 flame loop (**missing**: flames are glow only today) | | | | | | | | lit / unlit |
| Wall torch (prop) | 16×32 | 4 flame (**missing**, AUDIT §2 P2) | | | | | | | | |
| Breakables: crate, urn, cage | 16 to 32 | 1 | - | - | - | - | - | 1 (crack) | 3 (shatter) | |
| Gear chest | 24 | 1 closed, 1 open [have] | | | | | | | | 3 open (**missing**) |
| Pickups (gem S/L, gold, scrap, potion, ember, essence, skull) | 8 to 16 | 1 each, plus a shared 2-frame glint | | | | | | | | |

Totals at the target budget: hero about 24 to 27 frames (vs 36 to 42 today); medium enemy 12; small enemy 11; elite 14; boss 30.

---

## 6. FX grammar

### 6.1 Layer stack (bottom → top)
| # | Layer | Buffer | Blend | Content | Rules |
|---|---|---|---|---|---|
| L1 | **Ground decal** | pix | normal (or additive for light decals) | Rings, sigils, cracks, scorch, floor tint | Top-down 2:1 ellipses; authored per size tier; under every entity |
| L2 | **Floor tint** | glow | additive, soft | A wide soft wash of the signature colour under an effect | ≤ 35% alpha; fades within 400 ms |
| L3 | **Body** | pix | normal | Hero, enemy and pose frames, including the baked smear | 1:1, pivot |
| L4 | **Overlay** | pix | additive (hot core) / normal | Slashes, impact stars, the shield bubble, the burst pillar core, orbiting props | Pixel-crisp, ≤16 colours, ×1 or ×2 |
| L5 | **Particles** | pix | additive | 1×1 to 3×3 px sparks, embers, runes (5×5 glyph sprites), motes | Integer positions; ≤ 420 pooled (as lighting.ts) |
| L6 | **Glow** | glow | additive, soft | Bloom behind L4, light pillar haze, aura | The only soft element; ≤ 60% alpha |
| L7 | **Screen** | present | n/a | Integer shake, 1-frame white or colour flash (≤ 20% alpha full screen), hit-stop | Shake ≤ 3 vpx; flash only for T3; hit-stop 40 ms on crit and elite kill (optional) |

### 6.2 Effect tiers (how many layers an effect gets)
| Tier | Used by | Layers | Length | Size |
|---|---|---|---|---|
| T0 Basic | Auto-hits, projectile impacts, pickups | L4 (+ L5 sparks) | 150 to 250 ms | S |
| T1 Ability | Class and neutral abilities, movement | L1 or L2, L4, L5, L6 | 250 to 450 ms | M or L |
| T2 Fusion / spec synergy | `synergies.ts`, `specSynergies.ts` | L1, L2, L4, L5, L6 (+ L7 shake 1 px) | 450 to 700 ms | L or XL |
| T3 **Showcase** | Resource bursts (Bloodrage, Ley-Surge, Zealotry, Eagle's Eye, Rogue burst) | **all 7**, plus the full hero rim and the sig pose | 900 to 1200 ms | XL |

### 6.3 Timing beats (every T1+ effect)
| Beat | Time | What happens |
|---|---|---|
| Anticipation | 0 to 80 ms | Pose frame 1, a small gather glow (L6) and 2 to 4 inward particles |
| **Impact** | 80 to 140 ms | Contact frame with the smear, the brightest L4 frame (white core), shake, flash (T3), damage numbers spawn |
| Peak | 140 to 300 ms | Decal at full size, particles burst outward, glow max |
| Decay | 300 ms to the end | The decal fades with a 4-step dither (not alpha), glow fades, particles drift and rise |
Rule: the brightest frame of any FX lines up with the damage tick (the sim `release` frame).

### 6.4 Additive glow policy
- Additive (`lighter`) VFX are authored **on pure black** with a **white-hot core → signature colour → dark tail** (3 to 4 tones). Pure black = invisible.
- Every additive clip ships as **two parts**: `*_core` (pixel, ≤16 colours, pix L4) and `*_glow` (soft, any colours, glow L6; often a generic tinted radial blob from `lighting.ts glowSprite`).
- Cap: no more than 3 T1 glows and 1 T3 overlapping per 100 vpx radius, so swarms don't white out (the throttle exists, `VFX_THROTTLE 0.12`).
- Reduced FX setting: drop L2, L6 and L7 and halve L5. L1, L3 and L4 always stay (gameplay readability).
- Opaque VFX (`add: false`: axe smear, blood slash, bone spear, metal clang) stay normal-blend pixel art with a dark outline.

### 6.5 Per-class FX identity
| Class | Colour (core → edge) | Shape language | Signature motif (always present in T1+) | Particle |
|---|---|---|---|---|
| Warrior | White → Ember `#FFB03B` → Rage Red `#FF3B30` → `#4A0C12` | Heavy wedges, ground cracks, chevron shockwaves | **Cracked-earth sigil** (6 jagged spokes) under impacts | Square embers, rock chips (2×2 grey) |
| Paladin | White → `#FFF4B8` → Gold `#FFD23F` → `#C08A14` | Perfect circles, sunburst rays, kite-shield shards | **Spire-in-sun seal** (circle, 8 rays, spire glyph) | Diamond sparkles (3×3 +), bell-tone rings |
| Mage | White → spec core (fire `#FF7A1A` / frost `#7FE8FF` / arcane `#C26BFF`) → Ley Blue `#3D8BFF` | Hexagons, thin rings, orbiting dots, lightning zigzags | **Ley-vein glyph circle** (hex ring with 6 node dots) | Star motes (plus), frost flakes, cinders by spec |
| Hunter | White → `#BAFF9C` → Wild Green `#3EE86A` → Amber `#FFB52E` tips | Arrowheads, wind streaks, tick marks | **Hunter's-mark reticle** (broken circle, 4 ticks) on targets | Leaf flecks (2×1), feather wisps |
| Rogue | White → `#A6FFF0` → Venom Teal `#19E6C1` → Plum `#4A2460` (darkening, with smoke drawn normal-blend dark) | Thin crescents, X-cuts, smoke curls | **Crossed daggers over an open tome** rune; venom drips | Teal drops, black smoke puffs (normal blend) |

### 6.6 Ability → FX recipe map (every ability in `abilities.ts`, plus movement, Fusions and Spec Synergies)
Codes: **D** ground decal (L1), **T** floor tint (L2), **B** body pose, **O** overlay (L4), **P** particles (L5), **G** glow (L6), **S** screen (L7). `f` = frames. Current clip = the `data/vfx.ts` entry (all of these are in `vfx2.png` batch 2 today). Tag: K keep the clip as is after pixelize; P polish (pixelize plus new layers); N new art.

#### Warrior
| Ability (kind) | Current clip | Recipe | Frames | Tier | Tag |
|---|---|---|---|---|---|
| heroicStrike (strike) | melee/axe-smear | B attack · O axe-smear red arc (opaque, 8 dirs) · P 4 embers · D small crack sigil 32 | O 4f, D 3f | T1 | P |
| cleave (cone) | melee/greatsword-sweep | B attack · O wide 120° crescent smear `#D9DBE6` → red edge · P rock chips · G red sweep haze | O 4f | T1 | P |
| thunderClap (nova) | lightning/thunderclap | B slam · D crack sigil 96 · O blue-white shock ring `#73CCFF` · P 6 zig sparks · G cyan flash · S 1 px | D 4f, O 5f | T1 | P |
| throwingAxe (axe) | impacts/metal-clang (hit) | Projectile: 16² axe, 4-frame spin (lossless 90° turns = only 1 drawn frame) · hit O clang star S | proj 1f, hit 3f | T0 | N (axe sprite) |
| battleShout (shout) | impacts/shockwave-ring | B cast · O 3 chevron rings outward `#E0A040` · T amber · P rising chevrons | O 5f | T1 | P |
| rend (cone) | shadow/blood-slash | B attack · O blood X-slash (opaque) · P red drips · D blood decal | O 4f | T1 | K |
| charge / armsCharge (move) | movement/air-dash-burst | B dash 2f · 2 ghosts · O burst at start (8 dirs) · D dust skid 3f at end · S 1 px on hit | O 4f | T1 | P |
| furyEnrage | impacts/shockwave-ring | B cast · O red ring · rim → red pulse for 4 s · P embers rising for the duration | O 5f, loop P | T1 | P |
| protectionBulwark | impacts/block-guard (+ metal-clang hit) | B cast · O steel hex shield wall front arc · G steel · hit O clang S | O 4f loop 2f | T1 | P |

#### Mage
| Ability | Current clip | Recipe | Frames | Tier | Tag |
|---|---|---|---|---|---|
| fireball (fireball) | projectiles/fireball-flight + fire/fireball-impact | Proj 24² 3f loop, 8 dirs, with a trailing 2×2 cinder P · hit O burst M · D scorch 64 · G orange | proj 3f, hit 5f | T1 | P |
| frostNova (nova) | ice/frost-nova | B cast · D frost hex-ring 96 · O ice-spike ring · P flakes · freeze status on targets | D 4f, O 5f | T1 | P |
| arcaneOrb (orb) | arcane/arcane-orb-projectile + arcane-bolt-impact | Proj 16² orb with 3 orbiting dots, 4f · hit O hex pop S · G violet | proj 4f, hit 4f | T1 | P |
| chainLightning (chain) | lightning/static-burst | Bolt segments drawn as **pixel zigzag lines** (code, 1 px plus a 1 px glow) · per-hop O spark S · G pale blue | O 3f | T1 | P (code bolt N) |
| pyreTrail (trail) | fire/ground-flames | D flame patches 32², 4f loop · P cinders · G orange low | D 4f loop | T1 | P |
| iceLance (lance) | projectiles/ice-shard-flight + ice-shard-impact | Proj 16² lance (16 dirs) · hit O shatter S · P shards | proj 1f, hit 4f | T1 | P |
| blink / arcanistBlink (move) | arcane/blink-out → teleport-in | O out-implode M at the start, in-burst M at the end · D glyph circle 64 at the end · P motes trail between | 4f + 4f | T1 | P |
| pyromancyToggle | fire/fireball-impact | B cast · O fire ring S at the feet · rim → orange while Pyro Rush is on | 4f | T1 | P |
| cryomancyIceBlock | ice/freeze-encase | O ice block **48² over the hero** (pixel, opaque, 2f shimmer) · D frost ring · break: shatter 4f | 3f + loop 2f + 4f | T1 | P |

#### Paladin
| Ability | Current clip | Recipe | Frames | Tier | Tag |
|---|---|---|---|---|---|
| zealotStrike (strike) | melee/sword-combo | B attack · O gold crescent smear (8 dirs) · P diamond sparkles · D mini sun-seal 32 | O 4f | T1 | P |
| purgingFlame (cone) | fire/fire-breath | B cast · O cone of holy fire (gold core, orange edge) 8 dirs · T gold · P cinders | O 5f | T1 | P |
| judgment (orb) | holy-lance-flight + holy-smite + holy-explosion | Proj 16² hammer-sigil (not a WoW hammer: a spire-glyph lozenge) · hit O smite pillar S · cast O burst M · G gold | proj 2f, hit 4f | T1 | P |
| hallowedGround (trail) | holy/sanctuary | D sun-seal 96 slowly rotating (4f loop) · T gold · P rising diamonds | D 4f loop | T1 | P |
| blessedBanner (shout) | holy/holy-nova | B cast · O **banner prop 16×32** planted (new, 2f flutter) · D seal ring · G gold | O 2f loop, D 4f | T1 | P + N (banner) |
| brandOfFaith (cone) | fire/fire-breath | B attack · O short crimson-gold flame cone · D brand mark (spire glyph) on target 2 s | O 4f | T1 | P |
| vindicationSprint (move) | movement/air-dash-burst | B walk at 1.5× cadence · ghosts · P gold motes at the feet · O start burst | 4f | T1 | P |
| sentinelBarrier | holy/shield-bubble | O gold hex-cell bubble around the hero (pixel, 2f shimmer) · G gold | loop 2f | T1 | P |
| inquisitionBlind | holy/holy-nova | B cast · O white radial flash ring L · S flash 15% · blinded enemies: an "eye" 5×5 rune overhead | O 4f | T1 | P |

#### Hunter
| Ability | Current clip | Recipe | Frames | Tier | Tag |
|---|---|---|---|---|---|
| companionHound (summon) | shadow/blood-slash (wrong theme) | Summon: D green reticle 32 + P leaf burst at the spawn · bite hit O claw-mark S (opaque) | D 3f, O 3f | T1 | **N** |
| aimedShot (lance) | ice-shard-flight (wrong theme) + metal-clang | B shoot · proj **arrow 16² (16 dirs)**, with a green streak trail 3 px · hit O green impact S · reticle D on the target | proj 1f, hit 3f | T1 | **N** |
| snareTrap (trap) | impacts/ground-slam | Trap sprite 16² (armed / closed 2f) · trigger: O jaws snap S plus ley-rope `#E6B84C` 3f · D dust | 2f + 3f | T1 | **N** |
| multiShot (volley) | ice-shard-flight | 3 to 5 arrows (shared arrow sprite) · fan G at the muzzle · small hits | 1f | T0 | N (reuse arrow) |
| serpentSting (lance) | ice-shard-flight + blood-slash | Arrow tinted poison `#64E66C` · hit O poison puff S · poison status | 1f + 3f | T1 | N |
| explosiveShot (fireball) | fireball-flight + fireball-impact | Arrow with an ember tip · hit O amber blast M · D scorch · S 1 px | 1f + 5f | T1 | P |
| disengage (move) | movement/air-dash-burst | B dash (backward leap 2f) · O wind gust with leaves 4f at the start | 4f | T1 | P |
| packRush | impacts/shockwave-ring | O green howl ring · rim pulse on the pets · P leaves | 5f | T1 | P |
| trapRoll (move) | movement/air-dash-burst | B dash · drops a snareTrap sprite · dust D | 4f | T1 | P |

#### Neutral (Ley-Spells; coloured by element, not class)
| Ability | Current clip | Recipe | Frames | Tier | Tag |
|---|---|---|---|---|---|
| boneVolley (volley) | bone-spear-flight / impact (opaque) | Proj 16² bone spear (16 dirs) · hit bone-chip P | 1f + 3f | T0 | K |
| ironAegis (aegis) | holy/shield-bubble | Steel `#A8B5C8` hex bubble (shares the Paladin bubble with a palette swap) | loop 2f | T1 | P |
| bloodLeech (leech) | shadow/soul-drain | Red beads (3×3) travel enemy → hero along a curve (code) · O drain swirl S at the hero | 4f | T1 | P |
| leySnare (snare) | arcane/magic-circle | D violet ley circle 96 · O chains rising 3f · slow status | 4f | T1 | P |
| chainFrost (chain) | ice/frost-nova (small) | Pixel zigzag in frost colours (same code bolt as chainLightning) · hop O frost pop S | 3f | T1 | P |
| soulHarvest (leech) | shadow/blood-slash | D violet soul ring · P soul wisps → hero · G violet | 4f | T1 | P (wisps N) |
| spireBolt (lance) | holy-lance-flight / holy-smite | Gold lance 16² (16 dirs) · smite S | 1f + 4f | T1 | P |
| cinderRing (nova) | fire/fireball-impact | D ember ring 96 rotating · P cinders | 4f loop | T1 | P (ring N) |

#### Fusions (`synergies.ts`) and Spec Synergies (`specSynergies.ts`): **no entries in `ABILITY_VFX` for Fusions today (Missing)**
T2 recipe template: **D** (the class motif decal at L size) + **T** (blend of both parent colours) + **O** (parent A's overlay re-coloured + parent B's particle) + **G** + **S 1 px**. One new decal per class is shared by all its Fusions; the colour comes from the Fusion's `color`.

| Fusion / synergy | Class | Recipe (beyond the template) | Tag |
|---|---|---|---|
| sweepingStrikes | Warrior | Double crescent (cleave smear ×2 mirrored) | N |
| seismicShatter | Warrior | Crack sigil L + 3 delayed rock-spike columns (16×24, 3f) | N |
| colossusSmash | Warrior | Giant axe silhouette 32×48 drops (3f) onto the crack sigil, S 2 px | N |
| thunderAxes | Warrior | Axe projectile with a blue zigzag aura and a small thunder ring on hit | N |
| ironTempest | Warrior | Steel whirl ring around the hero (8f loop, uses rotation of a 64² authored ring) | N |
| bloodHarvest | Warrior | Blood X + violet wisps returning | N |
| thermalShock | Mage | Fire and frost hex rings interlocking, pink `#FF9EE0` core | N |
| arcaneMeteor | Mage | Glyph circle D appears 400 ms early (telegraph), then a 24² meteor drops (3f), burst L | N |
| glacialSingularity | Mage | Frost vortex O 64² (4f loop), particles spiral in | N |
| permafrostArc | Mage | Zigzag bolt with frost crystals at each hop | N |
| voidSingularity | Mage | Dark violet vortex (normal-blend dark centre and additive rim) | N |
| sanctifiedShield | Paladin | Gold bubble flashes, then 8 ray sparks out | N |
| martyrsVow | Paladin | Crimson-gold flame pillar on the hero 32×64 | N |
| wrathOfTheSpire | Paladin | 3 light pillars stab down around the target (16×64, 3f each, staggered 80 ms) | N |
| solarJudgment | Paladin | Judgment lozenge splits into 4 on hit | N |
| hallowedPyre | Paladin | Sun-seal plus an ember ring overlay | N |
| packAmbush / alphaPredator | Hunter | Spirit-falcon silhouette (16², 4f flap) dives onto the target, reticle D | N |
| pinnedPrey | Hunter | Arrow pins the target: a 16² arrow-in-ground decal plus a rope ring | N |
| venomousVolley | Hunter | Arrow fan with poison puffs | N |
| explosiveSnare | Hunter | Trap jaws, then an amber blast M | N |
| syn_bloodletting / syn_ironexec / syn_tempest | Warrior specs | blood-nova / shockwave / ground-slam (existing) + the class decal | P |
| syn_thermal / syn_cinder / syn_prism | Mage specs | flame-ring / fireball-impact / frost-nova (existing) + glyph circle | P |
| syn_bastion / syn_verdict / syn_pyre | Paladin specs | holy-nova / holy-explosion / flame-ring (existing) + sun-seal | P |
| syn_predatorpack / syn_huntinggrounds / syn_ambush | Hunter specs | shockwave / ground-slam / blood-nova (existing) + reticle | P |

### 6.7 T3 showcase recipes (the "Divine Storm" layer, original per class)
Each showcase follows one 1,000 ms script so they feel like a family. Every layer is required. Sizes are virtual px.

| Beat (ms) | Layer | Common rule |
|---|---|---|
| 0 to 120 | B sig pose frame 1 · G gather · P 8 particles inward · hero full rim on | Anticipation |
| 120 | S flash 20% in the signature colour · S shake 3 px for 160 ms · hit-stop 40 ms (optional) | Impact |
| 120 to 600 | D ground ring XL (128², 4f, then hold) · T floor tint 160 px radius · O orbiting props (3 to 4, around the hero at radius 28 to 36, 12 positions per revolution = authored as 1 sprite at 12 positions, no rotation) · O **light pillar** (24×96 core, 3f, pixel) + G haze · P rising runes (5×5 glyphs, 6 to 10, rising 1 px per frame) · P sparkles | Peak |
| 600 to 1,000 | D dither-fades in 4 steps · props fly outward and pop (2f) · runes fade · G fades | Decay |

| Class | Burst (data) | Ground ring + floor tint | Orbiting props | Light pillar | Rising runes | Sparkles | Glow | Sig pose |
|---|---|---|---|---|---|---|---|---|
| **Warrior** | Bloodrage | **War-Scar Sigil**: 128² jagged ring with 6 crack spokes, lava-red veins pulse; tint red | 3 **spectral war-axes** (16², red-white) circling, blades out | **Rage column**: red-orange heat pillar with a white core, heat-shimmer edge rows (alternating 1 px offset) | Blood chevrons ▲ | Square embers | Red-orange | Axe raised overhead, roaring |
| **Paladin** | Zealotry | **Sunspire Seal**: 128² gold circle with 12 rays and the spire glyph centre, slow 4-step rotation via 4 frames; tint gold | 4 **kite-shield shards** (12×16, gold rim, white face) | **Dawn pillar**: white-gold beam from above with two bell-ring pulses (rings expand up the pillar) | Gold sun-runes ☉-style glyphs (original 5×5) | White diamonds | Gold-white | Mace held to the sky, shield forward |
| **Mage** | Ley-Surge | **Ley Nexus**: 3 concentric hex glyph rings in the active spec colour (fire / frost / arcane), counter-rotating by frame swap; tint blue | 3 **ley crystals** (8×16) plus 1 floating tome (16²) | **Ley conduit**: blue beam rising **from** the ground, with lightning zigzags crawling up | Hex glyphs (6 designs) | Star motes in the spec colour | Blue + spec | Staff planted, robe flaring |
| **Hunter** | Eagle's Eye | **Hunter's Mark**: 128² reticle ring with 4 rotating tick marks and an amber centre; tint green | 2 **spirit falcons** (16², 4f flap) circling, plus 4 feathers | **Updraft**: green wind column with leaves spiralling up (no solid core: streak rows) | Arrowhead chevrons | Leaf flecks, amber glints | Green-amber | Bow drawn skyward |
| **Rogue** | (burst TBD in the class kit) | **Veil Sigil**: crossed-daggers rune over an open-tome circle, teal; tint plum dark (normal-blend darken 25%, then a teal rim) | 4 **spinning daggers** (12², 4 rotations = lossless 90° turns) | **Smoke spire**: dark plum smoke column (normal blend) with a teal additive edge and core flicker | Torn tome pages (6×6) fluttering up | Teal venom drops | Teal | Crouched, daggers crossed, tome open floating |

Extra for every class: **the burst also tints that class's next cast** (the rim stays full and the next cast's FX gets one tier up, T1 → T2 layers), so the payoff is visible.

**OWNER DECIDES:** showcase on **bursts** (recommended: about every 20 to 40 s, the earned moment) **vs** also on every Fusion proc (risk of visual noise in late swarms).
**OWNER DECIDES:** hit-stop (40 ms freeze on crit, elite kill and burst impact): yes (recommended, it adds weight) / no.

---

## 7. Asset audit (current files → Keep / Polish / Rebuild / Missing)
Colour counts were measured on 2026-12-17. "Pixelize" = the §8 offline step (integer downsample, quantize ≤16, hard alpha, outline).

### 7.1 In-run sprites (`src/survivors/canvas/art/`, `art/`)
| Asset family | Path | Tag | Reason |
|---|---|---|---|
| Warrior anim set (9 strips, fixed 96 cell) | `art/anim/warrior`, atlas | **Polish** | Fixed cell and pivot are right; select the frames down to budget (§5.3), pixelize 2:1 (1,390 → ≤16 colours), brighten to the red palette |
| Mage strips (trimmed, old pack) | `art/frames2/mage_*`, atlas | **Rebuild** | Trimmed, variable bbox (the warp source); 1 cast duplicates charge; already queued in CLASS_ANIM_SPEC order |
| Paladin strips (trimmed, idle 1 frame) | `art/frames2/paladin_*` | **Rebuild** | Trimmed, 1-frame idle, 2,293 colours; queued |
| Hunter set (88 cell) | atlas only | **Polish (P0: recover the source)** | Fixed cell is good; **no source outside atlas.png**; missing hit and dash |
| Wolf / bear (80/88 cells) | atlas only | **Polish (P0: recover the source)** | Same; idle is 1 frame; no hit or death |
| Thrall / stalker / hexer | `art/frames2`, `art/pack/enemies` | **Polish** | Designs fit; re-cut from the pack sources into fixed cells (32/48), pixelize, muted palette with a tell colour |
| Warden | `art/frames2/warden_*` | **Polish** | Re-cut into a 256 cell, then 2:1 to 128; add idle and phase-shift |
| Elites krag / vex / vane / mimic | `art/frames2`, `art/pack/elites|npcs` | **Polish** | Re-cut into fixed 128, then 64; add hit frames (krag, vex, vane) |
| Dark Trader, altar, portal | `art/frames2` | **Polish** | Fixed cells and pixelize; the trader still has a vector fallback |
| Pickups (atlas, 17 to 26 px trimmed) | `art/frames2/pickup_*`, `art/frames/pickups_*` | **Polish** | Fixed 8/12/16/24 cells; a gem is drawn with per-frame normalize today |
| Floor tiles (4 × 32 doubled to 64) | atlas `floor` | **Polish** | Draw 1:1 at 32; fix the seam rim (AUDIT §3) |
| Atlas props (5) | atlas `props` | **Polish** | Doubled with NEAREST in pack.py; repack 1:1 |
| `fx.png` white shapes (2 colours) | `canvas/art/fx.png` | **Keep** | Already flat and tinted at runtime; snap the shapes to the 8-dir rule |
| `vfx.png` CC0 PVFX clips (46) | `canvas/art/vfx.png` | **Rebuild → retire** | Every used clip is overridden by vfx2; 6 unused leftovers (purify, flamethrower, holy-lance-impact, rune-trap, ground-crack-warn, necro-summon-circle); delete once confirmed |
| `vfx2.png` Gemini batch 1 + 2 (40 clips) | `canvas/art/vfx2.png` | **Polish** | AUDIT "VFX batch 2" is **done**, but the clips are soft renders (222k colours): split each into a pixel `core` (≤16) and a soft `glow`, author size tiers, 8-dir |
| Telegraphs (aoe-circle, line, donut) | vfx2 | **Polish** | Pixel ring edge (2 px) plus a dither fill; red `#FF3030` |
| Status overlays (freeze, burn, poison, stun, slow, bubble) | n/a | **Missing** | Drawn as vector ellipses today (`renderer.ts:2198-2236`) |
| Projectile sprites (axe, arrow, dagger, lozenge, bone spear) at 8/16 dirs | n/a | **Missing** | Arrows reuse ice shards; the axe uses fx shapes |
| Class decals and showcase sets (5 × ring, props, pillar, runes) | n/a | **Missing** | §6.7 |
| Bitmap damage font | n/a | **Missing** | system-ui today |
| Pixel shadows (4 sizes) | n/a | **Missing** | Vector ellipse today |
| Rogue (everything) | n/a | **Missing** | Class planned (DECISIONS 2026-12-17) |

### 7.2 Arena and world (`public/assets/arena/`)
| Asset | Tag | Reason |
|---|---|---|
| `floor/floor_base_{ash,earth,stone}.webp` (1024², 661 to 817 colours) | **Polish** | Near-pixel already; pixelize 2:1 to 512 and quantize to the act palette; draw 1 texel = 1 vpx |
| `floor/floor_atlas.png` decals and islands (167k colours, drawn at 0.26 to 0.5×) | **Polish** | Offline resize to the drawn size with the pixelize step; never scale at runtime |
| `floor/fog_blob_*`, `ley_glow_1`, `shadow_blob_1` | **Keep** | Soft glow layer: allowed to be smooth |
| `discovery/` and `discovery2/` atlases (tells, slam ring, wedge, beam, sites, Warden fx; 120 to 180k colours) | **Polish** | Pixelize the sprites; tell auras move to the glow layer |
| `dungeon_bg.png` (1536×768) | **Keep / check** | Referenced only in survivors.css; verify whether it is used |

### 7.3 Menus, HUD and UI (DOM)
| Asset | Tag | Reason |
|---|---|---|
| `heroes/*_full|bust|camp.webp`, `companion_*` | **Polish** | `cut_masters.py` resizes with **LANCZOS** to 640/160 px (blur). Re-export from the 2:1 pixel master at integer ×N |
| `hud/` (29, 128 to 634 px, 6 to 9k colours) | **Rebuild** | Painted-res "pixel look"; AUDIT Run HUD pixel set (9-slice 16/24 px corners) |
| `menu/` (29) | **Polish** | Anchor pack (2026-12-11); re-quantize and draw at integer CSS sizes |
| `ui-pixel/` (13) | **Polish** | Closest to the target; quantize; the backdrops are fine as is |
| `ui-pack/` (~85), `ui-v2/` (~57) | **Rebuild → retire** | Painted; AUDIT R9/R10 |
| `title/` (painted, 11) | **Rebuild → retire** | Unused (AUDIT §1) |
| `title-pixel/` (3) | **Polish** | Logo 61k colours; quantize |
| `gear-px/` (44 × 64 px, 3k colours) | **Polish** | Pixelize 2:1 to **32×32**, ≤16 colours; gloves and offhand **Missing** (16) |
| `src/survivors/ui/icons/` (160, 96/128 px painted) | **Rebuild** | AUDIT R3 to R7; new 32×32 / 16×16 set from the class palettes |
| Hunter icons (12, Batch 8) | **Polish** | Recent; pixelize to 32 |
| `ui/kit/` portraits, crests, splash, tree | **Polish** | Re-export at integer scale from the pixel masters |
| `art/masters/master_*.png` (1024², 40k colours) | **Keep** | Design reference only, never shipped; add `hunter` and `rogue` masters (**Missing**) |

---

## 8. Production pipeline

### 8.1 Flow
```
prompt (Gemini, @dreadspire_gothic_pixel + class master + palette card + grid template)
  → raw strip PNG on #FF00FF (heroes, enemies) or pure #000000 (additive VFX)   art/source/<id>/<anim>_raw.png
  → cut       scripts/art/cut_anim.py      fixed cells, hard-key magenta, NO trim  art/anim/<id>/<anim>.png
  → pixelize  scripts/art/pixelize.py      integer box-downsample ÷N (N=2 for 96→48), quantize to palette ≤16 (no dither),
                                            alpha → 0/255, 1 px #140C18 outline, despeckle (lone pixels)
  → (optional hand pass in Aseprite: smears, pivot fixes, frame selection)
  → lint      scripts/art/lint_art.py      rules in §8.4; fails loudly
  → pack      scripts/art/pack.py          Pillow only, fixed cells, writes atlas.png + atlasData.ts (cells, pivots, durations)
  → wire      data (POSE map, ABILITY_VFX size/layer/dirs), no renderer maths
  → check     contact sheet + in-game capture on the A15 at 1:1 → owner review
```

### 8.2 Prompt rules (Gemini)
- Always attach: the class master, the **palette card** (16 swatches with hex), and a **grid template** image (N cells of 96×96 with a magenta background, a red baseline at y=92 and a centre line at x=48).
- Ask for "pixel art, 2× chunky pixels (each art pixel = 2×2), max 16 colours from the attached palette, 1 px dark outline, no anti-aliasing, no gradients, no noise, character faces right, feet on the red line, hips on the centre line, same height every frame".
- One animation per request; state the frame count and key pose per frame (e.g. "frame 1 wind-up axe behind head, frame 2 contact with a red smear arc, frame 3 recover").
- VFX: "on pure black, white-hot core, 3 colours, hard pixel edges, top-down perspective for ground effects (2:1 ellipse)".
- Reject and regenerate if the body height drifts by more than ±2 px or the silhouette changes design.

### 8.3 Naming and manifest
- Sprites: `art/anim/<entity>/<anim>.png` (strip, left to right), with the entity id in lowercase as in data (`warrior`, `thrall`, `jailerKrag` → sheet `krag`).
- VFX: `art/vfx3/<class|shared>/<name>_<core|glow|decal>.png`, clip id `<class>/<name>` (e.g. `paladin/sunspire-seal`).
- Icons: `art/icons/<id>.png` at 32² (`<id>_16.png` for tiny), id = ability, talent or item id.
- Frames after the cut: `art/frames3/<entity>_<anim>_<k>.png`. Never edit by hand after packing.

Manifest `art/anim/<entity>/anim.json` (extends the current format):
```json
{
  "id": "warrior", "kind": "hero", "cell": [48, 48], "wideCell": [64, 48],
  "pivot": [24, 46], "palette": "warrior", "srcScale": 2,
  "anims": {
    "idle":   { "frames": 2, "dur": [400, 400], "loop": true },
    "walk":   { "frames": 4, "dur": [120, 120, 120, 120], "loop": true },
    "attack": { "frames": 3, "dur": [90, 60, 150], "release": 1, "wide": true },
    "cast":   { "frames": 3, "dur": [100, 120, 160], "release": 1 },
    "slam":   { "frames": 3, "dur": [110, 60, 170], "release": 1, "wide": true },
    "dash":   { "frames": 2, "dur": [60, 100], "holdFrame": 0 },
    "hit":    { "frames": 1, "dur": [150] },
    "death":  { "frames": 4, "dur": [100, 100, 140, 1200], "hold": true },
    "sig":    { "frames": 3, "dur": [120, 400, 200] }
  }
}
```
VFX clip manifest: `{ "id", "size": "M", "cell": [64,64], "pivot": [32,32], "layer": "overlay|decal|particle|glow", "blend": "add|normal", "dirs": 1|8|16, "dur": [...], "palette": "paladin" }`.

### 8.4 Lint rules (`lint_art.py`, Pillow only, run in CI as `npm run art:lint`)
| Rule | Check |
|---|---|
| Cell | Every frame of a sheet = the manifest cell; strip width = frames × cell |
| Alpha | Alpha ∈ {0, 255} only (sprites); VFX core: on black, no alpha |
| Colours | ≤16 unique RGB per sprite (per clip for VFX); every colour ∈ master palette |
| Key bleed | No pixel within ΔE 25 of #FF00FF |
| Outline | Every opaque edge pixel touching transparency is the outline colour (heroes, enemies) |
| Pivot | The lowest opaque row of idle/walk/attack/cast = pivot y ±1; the hip column = pivot x ±1 |
| Height drift | Opaque bbox height across idle/walk/attack/cast within ±2 px of `ref` |
| Spill | No opaque pixel in the 1 px padding ring of the cell |
| Speckle | No isolated single pixels (8-neighbour) of a non-outline colour |
| Budget | Frame counts match the §5.6 matrix for the entity kind |

### 8.5 Contact-sheet check
`scripts/art/contact_sheet.py <entity>` writes `art/anim/<entity>/contact_sheet.png`:
- One row per anim at **4×** (the A15 scale) on a mid-grey `#3A3440` **and** a floor-tile background (two columns), plus a 1× row and a **silhouette row** (all black) to judge readability.
- A red pivot cross and baseline drawn on every cell; onion overlay of all frames of each anim (frames at 25% alpha stacked) to spot drift.
- For VFX: every frame on black, plus the composite over a test hero at 1× and 4×.

### 8.6 Acceptance checklist (the reviewer runs this before an asset ships)
- [ ] `lint_art.py` is green for the asset.
- [ ] Contact sheet: the pivot cross sits on the same body pixel in every frame (no slide); the onion overlay shows no body drift beyond the limbs and weapon.
- [ ] Silhouette row: each pose is readable in black alone; attack contact frames are distinct from idle.
- [ ] At 1× on the floor tile: the hero is findable in under 1 s among 30 copies of a thrall (screenshot test `tests/visual/swarm.png`).
- [ ] Palette matches the class or faction table; the rim colour is the class signature.
- [ ] In game on the A15 (installed PWA, full screen): no blur, uniform pixel size across hero, enemy and floor (zoom a screen recording to 400%: all pixels are 4×4 device px).
- [ ] Animation: walk loops without a pop; attack release lines up with the FX brightest frame and the damage number.
- [ ] FX: has the layers its tier requires (§6.2); off-black fringe absent; reduced-FX mode still readable.
- [ ] Manifest and `ABILITY_VFX` / POSE map updated; `npx tsc --noEmit`, `npm test`, `npx vite build` pass.
- [ ] The owner has approved the contact sheet (one class at a time, per CLASS_ANIM_SPEC).

### 8.7 Tool options if image-gen stays inconsistent
| Tool | Use | Why |
|---|---|---|
| **Aseprite** (paid, about $20) | The manual pass: smears, pivot fixes, frame selection, palette lock, onion skin; CLI export of strips plus JSON for `pack.py` | Industry standard for pixel animation; scriptable (`aseprite -b`) |
| **PixelLab** (AI, pixel-native) | Generate rotations and animations **from a reference sprite** at the exact cell size (48/64), with skeleton-based walk and attack cycles | Keeps the design consistent across frames, which Gemini struggles with; outputs real pixel grids |
| **Pixelorama** / **LibreSprite** (free) | Same role as Aseprite at no cost | If a licence is unwanted |
| **Retro Diffusion** (Aseprite extension) | Pixel-grid-correct generation and palette-constrained inpainting inside Aseprite | Good for icons and props at 32² |
| **Lospec palette tools** | Build and validate `dreadspire64` | Free |
Recommended mix: **Gemini for masters, icons and VFX concepts; PixelLab or an Aseprite hand pass for animation frames**; pixelize and lint for everything.

**OWNER DECIDES:** animation source: stay Gemini-only with pixelize and a hand pass (cheapest; the risk is drift) **vs** add PixelLab for character animation (recommended if two Gemini attempts at a class fail lint) **vs** commission hand animation for the 5 heroes only.
**OWNER DECIDES:** buy Aseprite (recommended) or use Pixelorama (free).

---

## 9. Order of work (suggested)
1. **P0 code:** render core (§2.6 renderer, atlas and canvas sizing, the `.sv-canvas` CSS). It fixes D1, D2, D4, D7, D8, D9 and D10 on today's art, which is the biggest visible win, with no new art.
2. **P0 pipeline:** recover the Hunter, wolf and bear sources; port `pack.py` to Pillow with fixed cells and pivots; add `pixelize.py`, `lint_art.py` and `contact_sheet.py`.
3. **Polish pass, Warrior first** (frame selection plus pixelize) → owner review on the A15 → lock the template.
4. Enemies and elites re-cut to fixed cells (fixes the D5 warp for all of them).
5. Mage and Paladin rebuilds (CLASS_ANIM_SPEC order), then Hunter polish, then Rogue from day one.
6. VFX: split vfx2 into core and glow; projectile direction sprites; status overlays; class decals; the 5 showcases.
7. UI: pixel icons at 32², HUD kit, retire ui-pack, ui-v2 and title.

---

## 10. OWNER DECIDES: all items
| # | Decision | Recommendation |
|---|---|---|
| 1 | Virtual width 270 (4× on the A15, art 2:1) vs 360 (3×, regenerate art smaller) | **270** |
| 2 | World under the status bar (full bleed) vs a black band | **Full bleed**, camera centred in the safe rect |
| 3 | Hero class rim always on vs only during bursts | **Always on** |
| 4 | Class colours: Warrior red / Paladin gold vs current data colours | **Warrior red / Paladin gold** |
| 5 | Rogue signature: Venom Teal vs violet vs crimson | **Venom Teal** |
| 6 | Directional VFX at 8 dirs vs 16 for arrows and lances | **8**, with 16 only for arrows and lances if 8 looks off in testing |
| 7 | Equipped weapon visible on the sprite vs baked class weapon plus rarity glint | **Baked plus glint** |
| 8 | Showcase on bursts only vs also on Fusion procs | **Bursts only** (Fusions get T2) |
| 9 | Hit-stop (40 ms) on crit, elite kill and burst | **Yes** |
| 10 | Animation source: Gemini-only vs adding PixelLab vs commissioning heroes | **Gemini plus hand pass; add PixelLab if 2 attempts fail lint** |
| 11 | Aseprite (paid) vs Pixelorama (free) | **Aseprite** |
