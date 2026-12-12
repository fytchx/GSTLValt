# Class Animation Spec (minimum set)

Owner decision 2026-12-11: before any new class is added, every class gets a new, polished set of animations built to this spec. Warrior goes first, then Mage, then Paladin. Hunter and every later class use the same spec.

## Why
The old hero strips (art/pack, cut by scripts/art/extract_pack.py) had weapons that spilled into the next cell. STRAY_FIX and DROP patch over that, which is why weapon heads look squashed against the body in the walk cycles and why idle only has 1 frame. The new set is drawn into fixed cells, so no patching is needed.

## Frame rules (every class, every animation)
- One PNG strip per animation, frames left to right, all cells exactly **96 x 96 px**, no gaps, magenta #FF00FF background.
- The character faces **right**; the game mirrors it.
- **Feet on the bottom row of the cell** (y = 95), and the body's hip centre on **column x = 48** in every frame of every animation. That fixed pin is what stops jitter.
- Body standing height is about **64 px**, the same in every animation. Write it as `ref` in the manifest.
- The weapon is drawn into the frames and must stay inside its own cell. In idle and walk, keep 2 to 4 px of air between the weapon head and the body.
- Pixel art only: hard pixels, no anti-aliasing, 32 colours or fewer per class. Use @dreadspire_gothic_pixel and the class master (art/masters/<cls>_master.png) for design. Original designs only.

## Required animations
| anim | frames | notes |
|---|---|---|
| idle | 4 | breathing loop; the weapon moves 1 px |
| walk | 6 | contact, down, pass, contact, down, pass |
| attack | 6 | melee: 1-2 wind-up, 3-4 swing and contact, 5-6 recover. ranged: 1-2 draw and aim, 3 release, 4 recoil, 5-6 recover |
| cast | 4 | buffs and shouts |
| dash | 4 | movement manual |
| hit | 2 | flinch, played when hurt |
| death | 6 | ends on the ground; the last frame holds |

Optional per class (only if the class kit uses it): charge 4, slam 6, sig1 and sig2 (4-6 each), rest 4 (Campfire).
Melee classes: Warrior, Paladin. Ranged: Mage (staff bolt), Hunter (bow).

## Files and pipeline
- Strips: `art/anim/<cls>/<anim>.png`
- Manifest: `art/anim/<cls>/anim.json` = `{"ref": 64, "cell": 96, "anims": {"walk": {"frames": 6, "fps": 9}, "attack": {"frames": 6, "fps": 14, "release": 3}, ...}}`
- New script `scripts/art/cut_anim.py` (Pillow only, no numpy or scipy). It cuts each strip into 96x96 cells and keys magenta to alpha 0 (hard alpha). It does **not** trim, so every frame keeps the fixed cell and the renderer's centring stays steady. It writes `art/frames2/<cls>_<anim>_<k>.png` and updates `art/frames2/pack.json` (`anims[<cls>]`, `ref[<cls>]`), replacing that class's old entries.
- Remove the class from `SHEETS` in extract_pack.py so the old strips can't overwrite it. Then run `python3 scripts/art/pack.py`.
- Renderer (canvas/renderer.ts): `ATLAS_REF[<cls>]` = the new ref. Check `ART_HEIGHT` still looks right (warrior 44, mage 44, paladin 47). `hit` is new: play it while the player's hurt flash is active (only when the sheet has it). Keep POSE_BY_ID mapping abilities to attack/cast/slam/etc.
- Checks: `npx tsc --noEmit`, `npm test`, `npx vite build`. Commit `art: <cls> anim set (Gemini)`. Also make a 4x contact sheet PNG (one row per anim) for the owner to review before moving to the next class.
