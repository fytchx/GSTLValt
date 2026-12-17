# Dreadspire Decisions Log

The owner's decisions, newest first. When a decision changes, rewrite its entry instead of adding a contradicting line. Specs (CLASS_ITEM_ECONOMY_SPEC, SURVIVORS_MASTER_HANDOFF) say what was proposed. This file says what was chosen.

## 2026-12-17 (Post-phone-test pivot): Crisp Pixel-Art *Style*, Performance First
- **Performance over strict 270 px pixel-for-pixel:** Dropped the double offscreen buffers (`pix` + `glowBuf`) and full-screen bilinear additive blit that lagged the Galaxy A15 Mali GPU. Back to a **single direct canvas** capped by `QUALITY_DPR` (`low: 1.0`, `medium: 1.5`, `high: 2.0`) with a zero-GC reused insertion-sort pool for the unified foot-y draw order.
- **Visual direction (choice 2B):** Pixel-art *style* with slight high-quality smoothing (`imageSmoothingEnabled = true`, `imageSmoothingQuality = 'high'`) inspired by Emberhilt, Halls of Torment, and Vampire Survivors—letting master-style art and animations shine without forced chunkiness.
- **Outline kept:** Owner likes the current class-colored hero outline behind the fixed-cell sprite.
- **Consistent resolution & native path:** Added `ResizeObserver`, `visibilitychange`, `pageshow`, and `0×0` background guards in `SurvivorsHUD.tsx` to eliminate black-screen/resolution bugs on app switch. **Capacitor** is the planned wrapper for native Android + iOS builds.

## 2026-12-17: Master Spec (`docs/master/08_OWNER_DECISIONS.md`) — approved recommendations
All recommendations in `docs/master/08_OWNER_DECISIONS.md` are adopted as approved unless changed by the owner. Key decisions relied on in Phases 1–2:
- **#1 World buffer width:** 270 px virtual width for the world (×4 integer upscale on Galaxy A15 1080 px); UI layer stays 360 (×3). `WORLD_TO_PX = 0.625` (270 vpx = 432 world units).
- **#2 Safe area:** draw world under the status/gesture bars; camera centred in the safe rect.
- **#3 Hero rim:** class-coloured 1 px rim on heroes always on (integer offset, replacing sub-pixel 0.8 px outline).
- **#4–#5 Class colours:** Warrior red, Paladin gold, Mage blue-violet, Hunter green, Rogue deep violet/black with chartreuse poison `#9be34a`. (Palette recolouring lands in Phases 3–4.)
- **#9 Hit-freeze:** 40 ms on crits, elite kills, and bursts (Phase 6).
- **#25 Pet HP & stats:** 75% base HP inherit (bear keeps ×1.45), 12 s respawn, 320u leash.
- **#26 Hunter names:** Backleap, Keen Sight, Viper Barb, Quarry Mark, Solitary Draw (no WoW names).
- **#28 Paladin level-up fix:** add `ABILITY_LEVEL_EFFECTS` for all 6 Paladin abilities per `03_CLASSES.md` §6.4; keep current scalar 1.08 until tuned.
- **#40 Enemy damage scaling:** flat in Act 1; `×(1 + 0.06 × minutes past 10:00)` in Endless; remove unused `dmgScalePerMinute: 0.16`.
- **#44 Seeded end-of-run loot:** end-of-run Gear Chest rolls use the run seed (`lootRng`).
- **#51 Secret-seal unlocks:** the 4 undraftable shared abilities (`chainFrost`, `soulHarvest`, `spireBolt`, `cinderRing`) unlock through secret seals.

## 2026-12-09: Crafting, slots, menus

### Gear
- **8 slots:** weapon, offhand, helm, armor, gloves, boots, ring, relic. Gloves and offhand are being added.
- **Gear is shared** across classes. **Legendary enhancers stay class-locked**, and they are the class layer on loot.
- **Saves:** existing progress may be wiped. No migration is needed for this change, but bump `SAVE_VERSION`.

### Crafting (Forge)
- Salvage, Enhance +1..+5, and Reforge Stat stay as built.
- **Reforge is infinite.** There is no per-item cap and no escalating lockout. Rerolling one item forever is allowed.
- **Reforging uses a dedicated currency** (name TBD), separate from Gold and Scrap, earned only from:
  1. **3 daily quests**
  2. **Finishing an Act run**
  3. **Reaching milestones in Endless**
  4. **Discovering Altar content** (seals and secrets)
- Gold and Scrap still pay for Enhance and Caches. The reforge currency is how play time (dailies, clears, depth, discovery) gates gear perfection.
- Tag Reforge (swapping damage tags) is a mode of the same Reforge and uses the same currency.

### Design pillar: everything is intertwined
Lore, secrets, class progression, random events, loot, and items feed each other. No system stands alone:
- Altar discoveries pay the reforge currency and unlock sealed spells and lore.
- Random events (Mimic, Dark Trader) can reveal Altar secrets and drop items.
- Class progression (hidden class XP, talents, ascendance) unlocks Altar seals, which point to loot (enhancers, procs).
- Item lore text points to Altar secrets and Endless milestones.
- When adding content, say in its data entry which other systems it touches.

### Menus (agreed)
- Title, then **Campfire** (hero select and start).
- Campfire stations: **Armory** (tabs: Gear, which is equip + bag, and Forge, which is enhance, reforge, salvage), **Altar** (tabs: Talents, Seals, Ascendance; the Talents tab merges into it), and **Merchant** (Armory Cache, reroll tokens, daily quests).
- **Settings** is a gear icon in the top bar, not a tab.
- **Portrait only.** Add a web manifest with `orientation: portrait` and a rotate-your-phone card for landscape.

### Still open
- The reforge currency's name and icon.
- Daily quest list and reset time.
- Endless mode is still deferred (ROADMAP). Its milestones are the hook for it.

## 2026-12-09 — Built: Campfire stations, 8 slots, Ley Embers
- Campfire nav is now Armory (Gear | Forge), Altar (Talents | Seals | Ascendance), Merchant. Settings is the gear icon in the top bar.
- Gear tab = paper doll (8 slots: weapon, helm, armor, gloves | offhand, boots, ring, relic) + equip. Forge tab = enhance, reforge, salvage.
- Merchant = Armory Cache, Reroll Tokens (moved out of the hero drawer), Daily Quests placeholder.
- SAVE_VERSION 2. v1 saves migrate (new slots empty, Embers 0); covered by a test.
- Ley Embers (placeholder name) are the only reforge cost: 1 per line. Sources in data/currencies.ts LEY_EMBER_SOURCES: Act clear 3, Altar discovery 2 (first guesses). Dailies and Endless sources are wired as numbers only until those systems exist.
- Gloves and offhand use one pack icon each until gear-px variants are drawn.
- Still open: currency name, daily quest list and reset time, Endless.

## 2026-12-09 — Menus fit one screen
- No page scrolling in the hub. Long lists page (arrows + dots); details open as popovers; the loadout and settings open as bottom sheets.
- Menu art comes from the Gemini UI pack v2 (docs/GEMINI_UI_PACK_V2_PROMPT.md). One painted backdrop per station.

## 2026-12-09 — Progression v3 (Zane's spec, phase 1 built)
- SAVE_VERSION 3. Per-class levels start at 0, curve `60 + lv*35 + lv^1.55*12`. Class XP = 25% of the Descent Score.
- Level 0: one starter (`starters[0]`, auto) + base dash. Manual abilities unlock at Lv 5/18/22, specs at Lv 10/15/20; pick 1 of each.
- Ascendance removed entirely.
- Ley Gems replace Ley Embers and Talent Essence (1:1 on migrate). Sources: act clear 3 (4 in Act 2+), 5:00/8:00 survival on losses, 35% elites / 50% mimics, Legendary salvage 2 (3 at +3), seals 2, dailies 1, Endless +1 per 3:00 past 10:00, Ley Crystal Vein 1.
- Gear needs class level: common 0, uncommon 3, rare 7, epic 12, legendary 17.
- Still to build: phase 2 (forge 5 actions, class card + loadout sheet, Gold+Gem class tree) and phase 3 (enhancers, passives/shared/synergies, events/landmarks/mutators/pickups, dailies, Endless, the rest of the v2 screens).

## 2026-12-09 — Progression v3 phase 3 part A (built)
- Endless Descent unlocks after the first Warden kill. The Warden kill pays as a clear and the run continues; it ends on death. A two-affix elite every 90s, +15% enemy HP per minute past the act (ENDLESS in sim.ts).
- Daily quests: 3 per UTC day from a pool of 9 (no two on the same metric), resetting at 00:00 UTC. Each pays its Gold + 1 Ley Gem, claimed in the Merchant.

## 2026-12-11 Armory, Altar and Merchant scroll
Zane (phone test on the Pages build): Armory, Altar and Merchant get vertical scrolling inside the body; the sub-tabs, top bar and dock stay fixed. Campfire still fits one screen. This replaces the strict no-scroll rule for those three stations. START text is plain gold with a crisp shadow (the gradient-clip text read as doubled).

## 2026-12-11 Bottom-only scrolling, hidden DEV, installable test build
- Scrolling: only the bottom part scrolls (Armory bag, Altar talent list, Merchant dailies). The nameplate, doll, forge stage and shop shelves stay fixed. The bag shows every item; it no longer pages.
- DEV menu: on in local dev. On the Pages build it's hidden unless the device opened the game with ?dev=1 (remembered; ?dev=0 turns it off).
- The Pages build is an installable PWA (fullscreen, portrait, emblem icon). The service worker passes everything through and caches nothing. Settings shows "Build <sha> · <date>".

## 2026-12-11 — Natural arena floor (no tile grid)
- Floor uses blended base textures plus scattered decals, islands and props; no tile grid.
- Assets live in `public/assets/arena/floor/` (3 seamless 1024×1024 `.webp` bases, `floor_atlas.png` + `floor_atlas.json`, and 5 atmosphere PNGs) cut by `scripts/art/cut_floor.py` from `art/floor/`.
- `renderer.ts` bakes noise-splatted earth/stone/ash, non-overlapping stone islands, soft-edged decals, and island/edge-clustered props into 512×512 offscreen chunks once, with slow-drifting additive fog and ley glow scaled by Graphics quality (off on Low) and automatic fallback to legacy tiles if assets fail to load.

- 2026-12-11: Floor tuning. Art is scaled down to hero scale, placement follows the ground regions, props cluster, and nothing is clipped at chunk edges. The gloom is constant.

## 2026-12-11: Acts plan, step 1 (set pieces + Discovery Director)
- Content source: docs/ACTS_CONCEPT.md (Gemini draft that Zane approved). Hark's tweaks: rename the WoW-named Hunter skills, scale Ley Gem amounts to our economy (a vein is not 25-40 gems), Whispering Grate becomes a lockdown on the spot (no scene change), Pacifist's Opening = reach 2:30 at level 3 or lower, Dual Initiation is a mid-tree node.
- Build order: 1 set pieces + rings + Discovery Director, 2 carried satchel + 3 Act 1 secrets, 3 Warden phases + arena boundary, 4 Altar Points + Altar Tree, 5 HUD/UI refresh, 6 Act 2, 7 Hunter.
- Secrets are always optional detours. Rewards are carried and only claimed if you survive.
- Hunter replaces Paladin at launch (Mage, Warrior, Hunter). Paladin is the first unlock and the spell-FX showcase.
- Landmarks are no longer placed at run start. The Discovery Director (data/discovery.ts) spawns them off screen after 75 s from a hidden luck meter (time, kills, new ground) with pity. Rare tier from 3:30 in the middle and outer rings. Undiscovered finds only show a faint edge glow; once seen they get the pointer.
- Crates spawn just off screen at jittered times, sometimes in pairs.
- Art workflow: Gemini makes the art AND cuts and packs it (saves Hark usage). Hark reviews and wires it in.
- Solid objects: only big upright props inside set pieces block movement (hero and enemies, not projectiles, not bosses). Scattered floor clutter is never solid, so the open floor stays open.

## 2026-12-11 IDEA (parked until build steps 1-7 are done): the Unlearning
- Zane's idea: a random event NPC (genie-like) lets you UNLEARN one active ability and pick one of 3 trades: (a) swap it for 1 of 3 random abilities, (b) a permanent run stat boost, (c) a guaranteed Epic+ gear drop.
- Hark notes: it fits the random-event framework (sim randomHandlers, like the Dark Trader). Keep the ability's level when swapping (or a fixed refund) so late swaps aren't a trap. Put the gear drop in the carried satchel for risk/reward. Show 1 offer per run at most, after 3:00.

## 2026-12-11: Act 1 secrets (step 2) tuning, first guesses
- Crimson Trail: 1 AP + 60 Gold. Whispering Grate: 2 AP + 3 Ley Gems (scaled down from the concept's Ley Ember). Brazier of the Penitent: 1 AP + 120 Gold + 20 Scrap. Item rewards (Signet, Cinder-Core Relic) wait for the gear pass.
- Brazier trigger: "while affected by Fire" became carrying the candle's flame (KINDLED, 18 s), so every class can do it.

## 2026-12-11: Manual abilities per class (Zane)
- Each class starts with ONE selectable manual ability: its class-themed movement ability (e.g. Hunter: a leap backwards). The other 3 manuals unlock through class progression (already coded: CLASS_UNLOCK_MILESTONES Lv 5 / 18 / 22).
- Altar Tree (step 4): add an expensive account-wide node that unlocks ALL manual abilities for ALL classes.
- docs/CLASS_KIT.md is the per-class checklist every new class must fill.

## 2026-12-11 Specs, Spec Synergy, manuals, Campfire (Zane)
- A spec enhances one kind of build: it grants its passive AND sets your starter spell (spec.startingAbilityId). Pick 1 of 3.
- Spec unlocks by class level: spec 2 at Lv 5, spec 3 at Lv 15, Spec Synergy at Lv 25. Synergy = the last two specs you selected are both active: both starter spells + a unique Synergy bonus for that pair (3 pairs per class).
- Altar Tree (account-wide, hard to get): rank 1 unlocks spec 2 for all classes, rank 2 spec 3, rank 3 Synergy, regardless of class level.
- Manual abilities: the class movement ability at start, more manual choices at Lv 5, 10 and 15 (replaces 5/18/22).
- Campfire: START moves to the top. Three spec buttons with art; each has an info tab (bonus + starter spell). Locked specs show their art but can't be tapped. Records & Stats move to a popup.
- Synergy bonuses to be drafted by Gemini (docs/SPEC_SYNERGIES.md), reviewed before wiring.
- Open (Hark): the old per-class ability "synergies" (in-run, Class Kit) clash in name; the Vault Arsenal starter-slot node becomes obsolete.
- Zane 15:46: spec 1 is auto-selected at Lv 1. The old in-run ability "synergies" are renamed to Fusions.
- Spec Synergies draft landed (docs/SPEC_SYNERGIES.md, Gemini). Hark review: adopt the Vindication 0.25s Judgment ICD (A15 perf) and the Sentinel tweak. Trim Retaliation Tempest (two-way trigger loop risk) and the Iron Ward size when tuning.
- 2026-12-17 (Zane): order is polish Hunter, then Rogue, then polish all classes, then gameplay + content. Gemini does art only; Hark does code and everything else. New classes are built to CLASS_ANIM_SPEC from day one.
- 2026-12-17 (Zane): Gemini also cuts its art and wires it into the game. Hark keeps gameplay, systems, balance, saves and tests.
