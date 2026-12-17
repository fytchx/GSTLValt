# Dreadspire Master Spec: Index

Written 2026-12-17. This folder is the single source of truth for the look, content and systems of launch scope:
Act 1, Endless, 5 classes (Warrior, Mage, Paladin, Hunter, Rogue) and every system.
Rule: **master and lock in what exists, never redo it for its own sake.** Every asset and feature is tagged
**Keep / Polish / Rebuild / Missing**. Anything not in code yet is marked **PROPOSED**. Owner calls are **OWNER DECIDES**,
and they're collected in `08_OWNER_DECISIONS.md`.

| # | File | What it locks |
|---|------|---------------|
| 01 | `01_ART_BIBLE.md` | Render rules (buffer, integer scale), sprite sizes, outlines, palettes, frame budgets, pose matrix for every entity, FX grammar and per-class showcase recipes, asset audit, art pipeline |
| 02 | `02_UI_TEXT_SPEC.md` | Layout, fonts, UI palette, component kit, damage numbers and combat text, HUD, every screen, icon families and gaps |
| 03 | `03_CLASSES.md` | Class template; full sheets for the 4 existing classes; the full PROPOSED Rogue kit; cross-class matrix; Campfire scaling |
| 04 | `04_ENEMIES.md` | Enemy taxonomy and rules, every current enemy, elites, the Warden, the PROPOSED Act 1 roster, Endless scaling |
| 05 | `05_ACT1_AND_ENDLESS.md` | Act 1 minute by minute, map, set pieces, secrets, the Warden fight, win/lose, Endless structure |
| 06 | `06_SYSTEMS.md` | 21 systems (XP, abilities, specs, talents, gear, Forge, currencies, Altar, saves, MTX...), economy flow, balance numbers |
| 07 | `07_ROADMAP.md` | Phased build order with an owner on every step |
| 08 | `08_OWNER_DECISIONS.md` | Every open call with a recommendation. Answer these first |

Older docs (`CLASS_ANIM_SPEC.md`, `CLASS_KIT.md`, `ACTS_CONCEPT.md`, `ROADMAP.md`, audits) are history. Where they disagree with this folder, this folder wins.

## Who does what
- **Zane:** decisions, phone testing (Galaxy A15 PWA), running Gemini image prompts, `dsync` in Termux.
- **Hark:** all code, wiring, cutting, packing, pixelize and lint scripts, tests, docs, review.
- **Gemini (chat):** image generation only. It can't reach the repo, so Zane attaches its images to Hark.
- **Optional tools:** PixelLab (pixel-native animation), Aseprite (hand fixes). Only if Gemini frames fail the art checks twice.
