# Roadmap (2026-12-17)

Owners: **Z** = Zane, **H** = Hark, **G** = Gemini (images only), **T** = optional tool (PixelLab or Aseprite).
Each phase ends at a **gate**: Zane checks it on the A15 before the next phase starts. Phases 1 and 2 can overlap.

## Phase 0: Lock decisions (Z, with H)
- Answer `08_OWNER_DECISIONS.md`. H writes the answers into `DECISIONS.md` and the specs.
- Gate: no blocking OWNER DECIDES items left in phases 1-4.

## Phase 1: Render foundation, so the current art stops looking low-res (H)
- Draw the world into a fixed low-res buffer (01 §2: 270 px wide), with integer upscaling only and `image-rendering: pixelated`.
- Round every draw position to the pixel; drop the 1.5× quality scale for the world layer.
- Glow goes on its own additive layer, the only soft element.
- Remove bob and squash tweens on characters and pickups.
- Re-pad trimmed frames (Mage, Paladin, enemies, NPCs) into fixed cells with a foot pivot, so nothing slides or shrinks.
- Fix the floor decor scale. Make `pack.py` Pillow-only and keep the Hunter/wolf/bear sources so a repack can't delete them.
- One y-sorted draw list (heroes, pets, enemies); better pet follow position.
- Gate: Z compares before and after on the phone.

## Phase 2: Correctness fixes found while writing the spec (H)
- Endless spawns nothing after the Warden. `migrate()` wipes saves on the next version bump (change it to `< 5`).
- 4 shared abilities can never be drafted. Paladin abilities have no level-up data.
- 4 Hunter talents use multipliers instead of adds, and Snare's slow time is used as its arm time.
- Enemy damage scaling is unused. The Ley-Storm banner text is wrong. The Soul-Echo shows on run 1. End-of-run loot ignores the seed.
- Pet stats should be 75% / 12 s / 320u. The Hunter role is Ranged.
- Tests for each. Gate: tests green, Z plays one Warden run and one Endless run.

## Phase 3: Pixel pipeline plus identity pilot (H builds, G draws, Z approves)
- H: master 64-colour palette file, `pixelize.py` (quantize to ≤16 colours, 48 px cells, 1 px dark outline, class rim), `artlint.py` (colours, AA, cell, pivot), contact-sheet script. All Pillow-only.
- Pilot on the **Warrior**: run the existing strips through the pipeline and cut to the 01 §5 frame budget. G redraws only frames that fail the lint.
- Gate: **Z approves the Warrior on device. This locks the identity**; every later asset is checked against it.

## Phase 4: Heroes and companions (G draws, T optional, H cuts, wires and reviews)
- Mage, Paladin, Hunter, then wolf and bear, to the pose matrix (01 §5), with class palettes and rims (01 §4).
- Gate: Z approves each class on device.

## Phase 5: Enemies, NPCs, props (G, H)
- Current enemies polished to the taxonomy rules (04): one bright tell colour, silhouette per type.
- Warden at 128 px, trader, altar, set-piece props, pickups.

## Phase 6: FX grammar and showcase bursts (H code, G art)
- H: 7-layer FX stack in code (ground decal, body, overlay, particles, glow, light shaft, screen beat), crit freeze, hit flash.
- G: per-class signature pieces (Paladin hammers, runes and gold ring; Mage glyph circle; Warrior slashes and cracks; Hunter feathers and spectral beast; Rogue smoke and dagger arcs), plus the 6 VFX clips still on v1 art.
- Every ability mapped in 01 §6 gets its recipe. Gate: Z reviews a burst for each class.

## Phase 7: UI kit, text and icons (H code, G art)
- One stylesheet and kit (remove the ~590 `!important` overrides). Self-hosted fonts (offline-safe). 6-role type ramp.
- Pixel digit sheet for damage numbers, with merging and caps. Boss bar and name plate, radial cooldown ring, low-HP vignette.
- Icon gaps (02 §9): Hunter talents, fusions, spec synergies, legendaries, status effects, slot-name fixes.
- Screens in order: HUD, level-up, Campfire carousel, results, Forge/gear, Altar, merchant, settings.

## Phase 8: Rogue (H kit and code, G art to spec from day one)
- 03 Rogue section: Malice resource, 6 abilities, 4 movement skills, 3 specs, talents, fusions, legendaries. Art follows phases 3-6 rules.

## Phase 9: Act 1 complete (H, G)
- Warden 3 phases plus the arena fence. Gaoler Brute and Turnkey Arbalest (minimum). Rewards for the 3 secrets. Altar Tree build.
- Sim Lab balance pass on the Act 1 curve.

## Phase 10: Endless and economy (H)
- 5-minute depths with gate bosses and satchel banking; Endless damage scaling; Forge reroll currency and cap; merchant rotation; Ley Gem costs.

## Phase 11: Release prep (H, Z)
- DEV menu off in release builds (with a test), A15 performance pass, audio pass (sampled, soft), MTX store rules (classes/cosmetics/QoL only).
