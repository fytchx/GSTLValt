# 06 — Game Systems

Master spec, part 6. Written 2026-12-17 (Hark) from the code at `794c809`. Companion to `05_ACT1_AND_ENDLESS.md`.
Tags: **Keep** (done), **Polish** (works, needs tuning/UX/art), **Rebuild** (broken or wrong; fix in place), **Missing** (not built). Anything not in code is **PROPOSED**. **OWNER DECIDES:** = Zane's call, with Hark's recommendation. Numbers are from code unless marked PROPOSED; all economy numbers are first guesses.

Every section uses the same order: Purpose · Player loop · Data · Rules and numbers · UI · Save fields · Status · Gaps.

## Index

| # | System | Status |
|---|---|---|
| 1 | XP, level-up and ability offers | Keep |
| 2 | Abilities, Fusions, passives | Keep / Rebuild (4 unreachable neutrals) |
| 3 | Classes, class levels, specs, Spec Synergies | Keep |
| 4 | Talents (per-spec trees) | Keep |
| 5 | Movement manuals | Keep / Missing (Altar node) |
| 6 | Gear (9 slots, rarities, affixes) | Keep / Polish |
| 7 | Forge (crafting) | Keep / OWNER DECIDES (reforge currency) |
| 8 | Currencies | Polish |
| 9 | Crates, power-ups, mutators, curses | Keep / Missing (curses) |
| 10 | Satchel | Keep |
| 11 | Altar (Seals + Altar Tree) | Seals Keep, Tree Missing |
| 12 | Merchant (camp) and Dark Trader (run) | Keep / Polish |
| 13 | Daily quests | Keep |
| 14 | Records and stats | Polish |
| 15 | Sim Lab | Keep / Polish |
| 16 | Saves, persistence, migration | Rebuild (migrate guard) |
| 17 | Seeded runs | Keep / Polish |
| 18 | Settings and accessibility | Polish |
| 19 | Audio | Polish |
| 20 | Monetization (MTX) | Missing (rules only) |
| 21 | Dev menu | Keep |
| 22 | Economy flow diagram | — |
| 23 | Balance numbers needing confirmation | — |
| 24 | OWNER DECIDES list | — |

---

## 1. XP, level-up and ability offers

- **Purpose:** in-run growth; the draft is where builds are made.
- **Loop:** kill → Essence gem → pick up (magnet) → level → choose 1 of 3 cards → repeat.
- **Data:** `data/balanceConfig.ts` (`xpCurve`, `draft`), `data/enemies.ts` (XP per kind), `data/abilities.ts` (`TAG_DRAFT_WEIGHT`, `MAX_ABILITIES`), `data/passives.ts`; logic `engine/sim.ts` `gainXp`, `buildChoices`, `buildStatChoices`, `reroll`, `banish`, `togglePin`, `choose`.

| Rule | Value |
|---|---|
| XP per kill | thrall 1, stalker 2, hexer 3; elites `def.xp × 1.15` (Krag 20, Vex 35, Vane 50, Mimic 30, Kael 30); Echo 40 |
| XP to next level | `3 + 3·(L−1) + floor((L−1)^1.15)` (Lv1 3, Lv5 19, Lv10 42, Lv20 89, Lv30 138) |
| Cumulative XP | Lv 10 ≈ 219, Lv 20 ≈ 897, Lv 30 ≈ 2,054 |
| Ley-Storm | XP ×2 for 25 s |
| Base magnet | 115 (`RUN.baseMagnet`) × passive Essence Pull (+35%/rank) × gear `pull` |
| Gem cap | 220 on the floor; extra value merges into a random gem |
| Draft cadence | level-ups landing on Lv 2, 6, 10, 14 … (`draftLevel % 4 === 2`) = ability cards; the 3 between = stat cards |
| Ability card weights | class 60, neutral 20; ×1.35 if it shares a DamageTag with the build; upgrades and unlocks share the pool; a card that completes a Fusion is always shown |
| Max abilities / rank | 5 slots, rank 5 (`MAX_ABILITIES`, `MAX_ABILITY_LEVEL`) |
| Stat card rarity | common 52%, rare 30%, epic 13%, legendary 5% |
| Stat card values (c/r/e/l) | Crit 3/5/8/12%; Haste 4/7/11/16%; Atk Speed 5/8/13/18%; Move 4/7/11/15%; Vitality 15/25/40/65 HP; Might 5/9/14/20% dmg; Multi-Cast 6/10/16/24% |
| Passive card | 55% chance the 3rd stat card becomes a passive (12 passives, rank 5) |
| Fallback | "Second Wind" heal 40 when nothing is offerable |
| Rerolls | free `base.rerolls` (0 today) + all saved Reroll Tokens; used tokens are deducted at run end |
| Banish | 2 charges per run (`draft.banishCharges`); removes the ability from the run pool |
| Pin | 1 card held across rerolls |

- **UI:** `ui/LevelUpModal.tsx` (reroll, banish, pin; Fusion hint).
- **Save fields:** none (run state); `rerollTokens` spent.
- **Status:** Keep.
- **Gaps:** LevelUpModal on v2 rarity card frames (AUDIT P1, Polish); full-height layout and safe areas (Polish). Altar concept nodes "Seal of Banishment" and "Draft Anchor" are obsolete because banish and pin are already free; the Altar Tree (§11) uses "+1 banish" instead.

---

## 2. Abilities, Fusions, passives

- **Purpose:** the auto-cast kit; Fusions reward pairing two max-rank abilities.
- **Loop:** draft ability → rank to 5 → pair with its partner at 5 → Fusion fires.
- **Data:** `data/abilities.ts` (32 abilities, `ABILITY_LEVEL_EFFECTS`), `data/synergies.ts` (Fusions, code ids still "synergies"), `data/passives.ts`.

| Pool | Abilities | Unlock |
|---|---|---|
| Warrior (6) | heroicStrike, cleave, thunderClap, throwingAxe, battleShout, rend | starters by spec; battleShout, rend via Altar Seals |
| Mage (6) | fireball, frostNova, arcaneOrb, chainLightning, pyreTrail, iceLance | arcaneOrb, pyreTrail, iceLance via Seals |
| Paladin (6) | zealotStrike, purgingFlame, judgment, hallowedGround, blessedBanner, brandOfFaith | all open |
| Hunter (6) | companionHound, aimedShot, snareTrap, multiShot, serpentSting, explosiveShot | all open |
| Neutral (8) | boneVolley, ironAegis (open); bloodLeech, leySnare (Seals); chainFrost, soulHarvest, spireBolt, cinderRing | **no unlock path** |

- Speed type: `attack` scales with Attack Speed, `spell` with Haste. Ranks 2–5 each apply one `LevelEffect` (damage ×, cooldown ×, range ×, count +, pierce +, rank-4 bonus).
- **Fusions (21):** Warrior 4 class + 2 shared (ironTempest needs ironAegis, bloodHarvest needs soulHarvest); Mage 3 + 2 shared (permafrostArc needs chainFrost, voidSingularity needs leySnare); Paladin 3 + 2 shared (solarJudgment needs spireBolt, hallowedPyre needs cinderRing); Hunter 5. Fusion damage scales with Mastery and `synergyDamage`.
- **Passives (12):** Vitality (+20 HP), Swiftness (+8% move), Essence Pull (+35% pickup), Battle Fury (+10% dmg), Vampiric Touch (0.4% HP per kill), Ley-Prism (+1 projectile at ranks 1/3/5, +8% proj dmg), Echoing Strikes (+12% AoE, +6% Mastery), Rime-Glass (chilled deaths shatter 25% max HP), Bloodthirst (+1% atk spd per 15 kills, cap 10%/rank), Iron Vow (+15% dmg/+4% def below 60% HP), Quickening (+8% Haste), Precision (+6% crit). All per rank, max 5.
- **UI:** LevelUpModal; HUD ability chips; Campfire Fusion list.
- **Save:** `unlockedAbilities[class]`, `unlockedShared`.
- **Status:** Keep; **Rebuild** for the 4 neutrals.
- **Gaps:**
  1. chainFrost, soulHarvest, spireBolt, cinderRing can never be drafted (`unlockedShared` starts with 2, seals unlock only bloodLeech and leySnare). Four shared Fusions are unreachable. Fix: PROPOSED 4 new Altar Seals (one per neutral) tied to Act 1 secrets (§11.1), or add them to `INITIAL_SHARED_ABILITIES`.
  2. Concept's neutral "tag mutations" at max rank (CLASS_ITEM_ECONOMY_SPEC §3.3): Missing; leave parked.
  3. Item procs (spec §4): Missing; parked behind the gear pass.
  4. Paladin and Hunter have no ability seals (asymmetry with Warrior/Mage). OWNER DECIDES whether every class gets 2–3 sealed abilities. Rec: yes, it feeds the Altar side loop.

---

## 3. Classes, class levels, specs, Spec Synergies

- **Purpose:** long-term per-class growth; specs set the build's direction.
- **Loop:** play a class → Class XP (25% of Descent Score) → class level → unlock spec 2/3, manuals, Spec Synergy.
- **Data:** `data/classes.ts` (`CLASSES`, `CLASS_UNLOCK_MILESTONES`, `SPEC_SYNERGY_LEVEL`, `ALTAR_SPEC_RANK`), `data/altar.ts` (class XP curve), `data/specSynergies.ts`, `data/balanceConfig.ts` (`classScalars`).

| Class | HP | Speed | Armor | Weapons | Resource → burst | Scalar dmg/cd | Specs (starter, manual) |
|---|---|---|---|---|---|---|---|
| Warrior | 240 | 135 | heavy | 2H greatsword (Fury spec: 1H + dual wield) | Fury 100 (+8 melee cast, +12 hurt) → Bloodrage 4 s | 1.30 / 0.85 | Arms (heroicStrike, armsCharge) · Fury (cleave, furyEnrage) · Protection (thunderClap, protectionBulwark) |
| Mage | 180 | 142 | light | 1H dagger + tome | Ley-Charges 4 (+1 per 3 spells) → Ley-Surge: next spell ×3, half cd refund | 0.78 / 1.10 | Pyromancy (fireball, pyromancyToggle) · Cryomancy (frostNova, cryomancyIceBlock) · Arcanist (arcaneOrb, arcanistBlink) |
| Paladin | 260 | 128 | heavy | 1H mace + shield | Zeal 5 (+1 per 4 casts, +1 per block) → Zealotry: next cast ×2 + Hallowed Ground 60% | 1.08 / 0.96 | Vindication (zealotStrike, vindicationSprint) · Sentinel (judgment, sentinelBarrier) · Inquisition (purgingFlame, inquisitionBlind) |
| Hunter | 210 | 140 | medium | bow + quiver | Focus 5 (+1 per 4 casts) → Eagle's Eye 5 s (+25% crit, next shot ×3) | 1.00 / 1.00 | Beastmaster (companionHound, packRush) · Marksman (aimedShot, disengage) · Trapwright (snareTrap, trapRoll) |

| Class level rule | Value |
|---|---|
| XP for level lv→lv+1 | `round(60 + 35·lv + 12·lv^1.55)` (Lv 0→1: 60) |
| Cumulative | Lv 5 ≈ 866, Lv 10 ≈ 3,637, Lv 15 ≈ 8,878, Lv 25 ≈ 28,400 |
| Class XP per run | 25% of Descent Score (Act 1 win ≈ 770, loss at 5:30 ≈ 250) |
| Spec unlocks | spec 1 Lv 0 (auto), spec 2 Lv 5, spec 3 Lv 15 |
| Spec Synergy | Lv 25: last two picked specs both active (both starters, both passives, pair bonus) |
| Altar override | `altarSpecRank` 1 = spec 2, 2 = spec 3, 3 = Synergy for every class |
| Spec Synergies | 12 (3 per class), data rules: trigger (hit/crit/kill/hurt/cast/nthCast/multicast) → nova/cast/buff/cdr with ICD |

- **UI:** Campfire class carousel, nameplate + XP ring, 3 spec buttons with info tabs, Synergy box, Records & Stats popup.
- **Save:** `classXp`, `unlockedSpecs`, `unlockedMoves`, `synergyUnlocked`, `altarSpecRank`.
- **Status:** Keep.
- **Gaps:** Rogue class (owner order step 2) Missing; Paladin as "first unlock" (DECISIONS 12-11) has no ownership/lock mechanic (all four playable). OWNER DECIDES: class ownership model (§20). Lv 25 for Synergy is ~37 Act 1 wins on one class; the Altar rank 3 node is the faster account path, which is intended.

---

## 4. Talents (per-spec 3-tier trees)

- **Purpose:** permanent build shaping per spec; the main Ley Gem sink.
- **Loop:** earn Ley Gems → buy a tier in a spec → pick 1 option per tier → swap freely inside bought tiers.
- **Data:** `data/talentTrees.ts` (`SPEC_TALENT_TREES`: 12 specs × 8 options = 96 nodes; tier 1: 3 options, tier 2: 3, capstone: 2; `SPEC_TREE_TIER_COSTS`), hooks are generic `SpecHookSet` entries.

| Rule | Value |
|---|---|
| Tier cost (Ley Gems) | T1 3, T2 6, T3 10 (bought once per spec) |
| Per spec / class / all 4 classes | 19 / 57 / 228 Ley Gems |
| Swap inside a bought tier | free |
| Refund | 100% per spec or per class |
| Tier gate | the spec must be unlocked |
| Synergy | both active specs' picks apply |

- **UI:** `ui/TalentsV2.tsx` in the Skill Tree popup from Campfire.
- **Save:** `specTrees[specId] = { boughtTiers, picks }`; legacy `talents` kept only for refund-on-migrate.
- **Status:** Keep.
- **Gaps:** class-wide "Vault Core" nodes from phase 2 are gone (`talentBonus` returns nothing); `starter_slots`/`vault_tempo` ids only live as legacy refunds. Fine. Talent icons in pixel style (AUDIT P1, Polish).

---

## 5. Movement manuals

- **Purpose:** the one manual button; the class identity move.
- **Data:** `data/abilities.ts` `MOVEMENT` (15 moves), classes `dash` + spec `dashId`, `CLASS_UNLOCK_MILESTONES`.

| Rule | Value |
|---|---|
| At start | the class's base move (Warrior/Paladin Charge, Mage Blink, Hunter Disengage) |
| More choices | one more manual at class Lv 5, 10, 15 (each spec's `dashId`, in spec order) |
| Pick | 1 manual per run in the Campfire loadout |
| Examples | Charge cd 5 / 230 dist / 0.18 s invuln / 24 dmg; Blink cd 4.5 / 190 / 0.35 s; Ice Block cd 9 / 3 s invuln root; Disengage cd 4.5 / 200 / 0.35 s; Trap Roll cd 5 / 170 / drops a trap |
| Gear/talents | `dashCooldown`, `dashRange` stats; enhancers (Rimeblink, Juggernaut's Wake, Hawk Eye …) |

- **UI:** Campfire manual selector (V2ItemSquare); HUD manual ring with cooldown sweep.
- **Save:** `unlockedMoves[class]` (recomputed by `syncProgressionUnlocks`).
- **Status:** Keep. **Missing:** Altar "Unlock all manuals" node (§11.2). Hunter `marksman` reuses `disengage` as its spec manual, so Hunter has only 3 distinct manuals (Polish: give Marksman its own, or accept).

---

## 6. Gear (9 slots, rarities, affixes)

- **Purpose:** shared, long-tail power between runs; the Forge's raw material.
- **Loop:** run drops / chests / Armory Cache → bag (cap 60) → equip per class → Forge.
- **Data:** `data/gear.ts`, `data/balanceConfig.ts` (`armorFamilies`, `weaponScaling`, `statCaps`, `armorMitigationK`), `engine/lootAndCraft.ts`, `engine/statCalc.ts`.

**Slots (3×3 Armory grid):** helm, armor, gloves · ring1, relic, ring2 · weapon, offhand, boots. Gear is shared across classes but limited by armor family and weapon type (`allowedEquipmentFor`). 2H weapons lock the offhand (bow allows quiver). Warrior Fury unlocks dual wield (offhand ×0.6).

| Rarity | Drop weight | Cache weight | Affixes (min–max) | Power × | Salvage Scrap | Req. level |
|---|---|---|---|---|---|---|
| Common | 50 | 0 | 1–2 (60% 1) | 1.00 | 5 | 1 |
| Uncommon | 28 | 45 | 1–3 (20/60/20) | 1.20 | 12 | 1 |
| Rare | 14 | 35 | 2–3 (55% 2) | 1.45 | 25 | 1 |
| Epic | 6 | 15 | 3 | 1.75 | 50 | 1 |
| Legendary | 2 | 5 | 3 + class enhancer | 2.10 | 100 (+2/3 Ley Gems) | 1 |

2H weapons and bows add +1 affix and ×1.6 weapon power.

| Affix (13) | Range (× rarity power) | Slots |
|---|---|---|
| Haste | 2.0–4.5% | gloves, boots, rings, weapon, tome/quiver |
| Crit Chance | 1.5–3.5% | helm, gloves, rings, weapon |
| Crit Damage | 4–9% | helm, gloves, rings, weapon |
| Multi-Cast | 2–5% | gloves, rings, weapon |
| AoE Range | 2–5% | helm, rings, weapon |
| Element Damage | 3–6% | helm, armor, gloves, rings, weapon |
| Move Speed | 1.5–3.5% | boots |
| Max HP | 10–22 flat | helm, armor, boots, relic, shield |
| Armor % | 3–7% | helm, armor, boots, relic, shield |
| Regen | 0.2–0.5%/s | armor, boots, relic, shield |
| Resist | 2–5% | armor, boots, relic, shield |
| Thorns | 3–8% | armor, relic, shield |
| Life on Kill | 0.2–0.5% | gloves, relic, shield |

| Base value | Rule |
|---|---|
| Armor slots | `commonSetArmor × slotWeight × power`; light 30, medium 60, heavy 100; weights helm .25 / armor .35 / gloves .20 / boots .20 |
| Shield | 20 × power |
| Weapon power | 10 × archetype × power |
| Armor DR | `min(0.75, Armor / (Armor + K))`, K by act: 100, 150, 210, 280, 360 |
| Global caps | armorDr .75, haste .60, multicast 1.0, crit .75, critDmg 1.0, aoe .50, move .35, +3 projectiles, thorns 1.0, resist .75 |
| Enhance | +10% base and every stat per `+` (max +5) |
| Legendary enhancers | 16 class-locked (Warrior 5, Mage 5, Paladin 4, Hunter 2) |
| Drops per run | `(t≥60) + floor(t/180) + (won ? 2 : 0)` items, + 1 Uncommon+ per chest opened; smart class drops (slot/family/weapon valid for the class) |
| Auto-Salvage filter | salvage below a chosen rarity on pickup at run end |

- **UI:** `ui/ArmoryOverlay.tsx` Gear tab: paper doll, power line, paged bag, inspect with Ring 1/2 comparison, Req. Lv badge, Auto-Salvage filter.
- **Save:** `inventory[]`, `equipped[class][slot]`, `nextItemId`, `lootFilter`.
- **Status:** Keep; Polish (pixel gear icons per slot × rarity, empty-slot frames).
- **Gaps:**
  - DECISIONS 12-09 says gear needs class level (common 0 … legendary 17); Batch 2 removed all gates (`requiredLevel: 1`). **OWNER DECIDES**: rec. keep no gates (gear is shared; class level already gates specs).
  - Named items from ACTS_CONCEPT §10 (35 items with fixed stats), drop tables by source, secret item rewards: Missing. PROPOSED: named Legendaries only (class enhancer + fixed name/lore); keep everything else random.
  - Hunter has 2 enhancers vs the CLASS_KIT target of 5; Paladin 4. Polish.
  - `tagBias` from gear (tag affixes) Missing; gear has no DamageTag affixes yet.
  - Ley Embers / Tier 2 bases (Act 2 concept) Missing; tie to Act 2.

---

## 7. Forge (crafting) — fully mapped

- **Purpose:** turn duplicate/weak gear into materials and perfect the items you keep.
- **Loop:** salvage junk → Scrap → enhance/reroll keepers with Scrap + Gold; Legendaries can be attuned to another class.
- **Data:** `engine/lootAndCraft.ts` (`salvageValue`, `enhance`, `forgeEscalatedCost`, `rerollAllValues`, `rerollAffix`, `attuneLegendary`), `data/gear.ts` (`ENHANCE_COST`, `RARITY.salvage`), `balanceConfig.forge`.

### 7.1 Materials

| Material | Role in the Forge | Sources |
|---|---|---|
| Scrap | every Forge action | salvage, auto-salvage, full-bag overflow, Brazier secret (20) |
| Gold | every Forge action (×4 Scrap for rerolls/attune) | runs, dailies, secrets |
| Ley Gems | produced by salvaging Legendaries only | — |
| Ley Embers | Missing (Act 2 concept) | — |

### 7.2 Recipes (built)

| Action | Applies to | Cost | Effect | Escalates? |
|---|---|---|---|---|
| Salvage | any item | — | Scrap = rarity salvage + 50% of Scrap spent on enhancing; Legendary +2 Ley Gems (+3 at +3 or higher) | — |
| Enhance +1…+5 | any | +1: 50 g / 10 s; +2: 120 / 25; +3: 250 / 50; +4: 450 / 90; +5: 800 / 150 (total 1,670 g / 325 Scrap) | +10% base + stats per step | no |
| Reroll Values | any item with stats | Scrap = salvage × 1.5^n; Gold = Scrap × 4 | rerolls every affix's value inside its range | yes, n = item `rerollCount` |
| Reroll Affix | 1 chosen line | Scrap = 2 × salvage × 1.5^n; Gold ×4 | swaps the line for an unused stat from the slot pool, new value | yes (shared counter) |
| Attune | Legendary | 300 Scrap + 1,200 Gold (3 × salvage, ×4) | swaps the enhancer to another enhancer of the current class | no |

First-reroll cost table (n = 0):

| Rarity | Reroll Values (Scrap / Gold) | Reroll Affix | After 5 rerolls (×7.6) values |
|---|---|---|---|
| Common | 5 / 20 | 10 / 40 | 38 / 152 |
| Uncommon | 12 / 48 | 24 / 96 | 91 / 364 |
| Rare | 25 / 100 | 50 / 200 | 190 / 760 |
| Epic | 50 / 200 | 100 / 400 | 380 / 1,520 |
| Legendary | 100 / 400 | 200 / 800 | 759 / 3,036 |

- **UI:** Armory → Forge tab: item on the anvil, 5 actions (Salvage, Reroll Values, Reroll Affix per line, Enhance, Attune), escalation % shown.
- **Save:** item fields `plus`, `rerollCount`, `stats`, `enhancer`.
- **Status:** Keep.
- **Gaps:**
  - Dead legacy exports (`REROLL_VALUE_COST`, `REROLL_AFFIX_COST`, `REROLL_ENCHANT_COST`, `rerollValue`, `rerollEnchant`): delete (Polish).
  - Escalation is infinite (DECISIONS: "Reforge is infinite, no lockout") but compounding +50% makes the 10th reroll ×57. Matches "anti power creep", contradicts the spirit of "rerolling one item forever is allowed". **OWNER DECIDES** (rec: cap the multiplier at ×8 so it stays affordable forever).
  - **Reforge currency.** DECISIONS 12-09 chose a dedicated reforge currency earned only from dailies, Act clears, Endless milestones and Altar discoveries. That is exactly the Ley Gem source list today, but the Forge rerolls cost Scrap + Gold. **OWNER DECIDES**: rec. make Ley Gems the reforge gate with a light touch: Reroll Affix costs +1 Ley Gem (values stays Scrap + Gold). This keeps Scrap/Gold for volume and makes "perfecting" play-time gated, as decided.
  - Tag Reforge (DamageTag affixes) and proc tier scaling: Missing (needs tag affixes first).
  - PROPOSED **Temper** (rarity upgrade): Epic → Legendary costs 3 Legendary salvages' worth (300 Scrap) + 2,000 Gold + 5 Ley Gems; keeps stats, adds enhancer. **OWNER DECIDES** (rec: not before Act 2; it shortcuts the drop chase).
  - Cursed Anvil landmark in concept upgrades a gear item in-run; code upgrades an ability instead. Keep code.

---

## 8. Currencies

- **Purpose:** each currency gates one kind of progress.
- **Data:** `data/currencies.ts` (`CURRENCIES`, `LEY_GEM_SOURCES`), `data/gear.ts` (`SHOP`), `data/dailyQuests.ts`, `data/secrets.ts`, `engine/lootAndCraft.ts` (`runRewards`, `runLeyGems`).

| Currency | Scope | Sources (amounts) | Sinks (amounts) | Cap | Tag |
|---|---|---|---|---|---|
| **Essence (XP)** | run | kills (1/2/3), elites, Echo 40, Vein 60, Ley-Storm ×2 | levels | — | Keep |
| **Run Gold** (`goldFound`) | run | thrall 12%/stalker 20%/hexer 45% for 1–2; elite 15; Echo 30; crates 15–35; landmarks 20–25; Reliquary Spoils 25; mutators ×1.3–1.6 | Dark Trader 30/45/60; banked at run end | — | Keep |
| **Gold** | account | run payout `goldFound + 16·min + 4·lv + (won 200)`; dailies 100–260; secrets 60/120; satchel | Enhance (1,670 to +5), Forge rerolls (×4 Scrap), Attune 1,200, Armory Cache 150, Reroll Token 60, seal offerings 25–160, PROPOSED Altar Tree | — | Keep |
| **Scrap** | account | salvage 5/12/25/50/100 (+50% of enhance Scrap), auto-salvage, bag overflow, Brazier 20 | Enhance (325 to +5), rerolls, Attune 300, seal offerings 15–35 | — | Keep |
| **Ley Gems** | account | Act clear 3 (Act 2+: 4); loss survival 5:00 +1, 8:00 +1; elite 35%, mimic 50%; Vein 1; Gem Shard 1; Legendary salvage 2/3; seal awakened 2; daily 1 each; Endless +1 per 3:00; Grate secret 3 | spec tiers 3/6/10 (228 total); seal offerings 2–4 | — | Polish |
| **Reroll Tokens** | account | buy 60 Gold; lore seals +1 | used in runs | 5 | Keep |
| **Altar Points (AP)** | account | secrets (1/2/1 built) via satchel | **none yet** (Altar Tree Missing) | — | Missing sink |
| Talent Essence | retired | migrated 1:1 to Ley Gems | — | — | Keep (removed) |
| Ley Embers | retired name | migrated 1:1 to Ley Gems; Act 2 concept reuses the name | — | — | OWNER DECIDES |

- **UI:** top bar wallet; Dev menu ± by `devStep`.
- **Save:** `gold`, `scrap`, `leyGems`, `rerollTokens`, `altarPoints`.
- **Gaps:**
  - `altarPoints` is not in `CURRENCIES`, so the Dev menu and wallet can't show it. Add it (key `altarPoints`, glyph ✦) (Polish).
  - Persistence comment calls Ley Gems the "premium currency". Under the MTX rule they must never be sold; rename to "progress currency" (Polish).
  - **OWNER DECIDES:** reuse "Ley Ember" for Act 2's rare material? Rec: no. Pick a new name (e.g. "Ley Shard") to avoid confusing the migration history; or skip the material and pay Act 2 in Ley Gems.
  - Ley Gem income vs sink needs confirmation (§23).

---

## 9. Crates, power-ups, mutators, curses

### 9.1 Crates and power-ups

- **Purpose:** short in-run spikes that reward exploring.
- **Data:** `data/crates.ts` (`POWER_UPS`, `CRATE_RULES`), `data/discovery.ts` (`CRATE_DISCOVERY`); sim `stepCrates`, `smashCrate`, `applyPowerUp`.

| Rule | Value |
|---|---|
| Spawn | first 70–110 s; then every 55–120 s; 470–780 from hero (off screen); 30% pairs; max 2 alive; despawn > 1,400 |
| Break | walk within 26, or any friendly shot within 20 |
| Pickup | lies 20 s (blinks last 3 s), grab radius 24 |

| Power-up | Weight | Effect (code) |
|---|---|---|
| Healing Draught | 3 | +30% max HP |
| Gold Cache | 3 | +15–35 run Gold |
| Soul Lure | 2 | pulls all Essence |
| Fervor | 2 | +40% Attack Speed and Haste, 10 s |
| Wrath Sigil | 1.4 | 60 + 35·min damage + 0.8 s stun in r420 |
| Magnet Orb | 1.5 | pulls all, wider pickup 20 s |
| Frenzy Tonic | 1.5 | +30% damage + speed burst 8 s |
| Ley Gem Shard | 0.6 | +1 Ley Gem at run end |

Status: Keep. Gaps: concept's 10 extra pickups (Aegis Ward, Cinder Seed, Rime Shard, Scrap Bundle, Reroll Die, Blood Pearl, Ley-Spark Core, Warden's Ration, Seeker's Compass, Unrefined Ember) Missing. PROPOSED first three: **Scrap Bundle** (12–25 Scrap at run end, weight 1.5), **Reroll Die** (+1 run reroll, weight 0.8), **Seeker's Compass** (25 s arrow to the nearest unseen landmark/secret, weight 0.4; it is the one pickup that helps "hard to find"). Adding to the pool changes seeded picks → `npm run golden`. Dead fields `CRATE_RULES.first/every/spawnMin/spawnMax`: delete.

### 9.2 Floor mutators (built — Keep)

One per seeded run (`eventRng`), banner at start: Surcharged Ley-Veins (+25% Haste, enemies +15% speed), Iron Tithe (+25% def, +35% Gold, −15% HP), Blood-Haze (+25% dmg, +15% crit, enemies +20% dmg), Volatile Corpses (corpses burst 18, enemies +15% HP), Swarming Tide (+30% enemies, +30% Gold), Gilded Vaults (+60% Gold, enemies +20% HP). Gap: no "no mutator" option. **OWNER DECIDES:** always roll a mutator? Rec: yes for Act runs, but show it on the loading screen so it reads as the run's identity.

### 9.3 Curses (Missing — PROPOSED)

Voluntary mid-run pacts with a downside and an upside, offered by the Blood Shrine (as a choice), Dark Trader 4th slot, Penitent's Scale. Data: `data/curses.ts` (`CurseDef { id, downside StatBonuses/enemy muls, upside, touches }`), sim `curses[]`. First four: Frailty (−25% max HP, +30% dmg, +15% crit), Lead Chains (−15% move, +1.5 s dash cd, +35% armor, +40% AoE), Blood-Debt (lose 2 run Gold per hit, +1% dmg per 50 Gold carried, cap 40%), Hunted (extra elite at each 2:30 elite, +1 Rare+ chest). AP feat: win carrying 2+ curses (+2 AP).

---

## 10. Satchel

- **Purpose:** turn optional detours into an extraction risk: rewards are carried, not banked.
- **Loop:** finish a secret → reward goes to the satchel (HUD chip fills) → survive (kill the Warden) → claimed; die → lost.
- **Data:** `data/secrets.ts` (`SecretReward { ap, gold?, leyGems?, scrap? }`); sim `satchel`, `secretDone`, `claimSatchel`; persistence `claimSatchel`.

| Rule | Value |
|---|---|
| Holds | AP, Gold, Ley Gems, Scrap, secret ids |
| Claim condition | `state === 'won' || wardenSlain` |
| On claim | adds currencies; adds new ids to `secretsFound` |
| On death | all lost; RunEndModal shows "Satchel lost" |
| Each secret | once per run (`secretsDone`) |

- **UI:** HUD satchel chip (`satchel_0..2`), RunEndModal line.
- **Save:** `altarPoints`, `secretsFound` (claimed only).
- **Status:** Keep.
- **Gaps:** items in the satchel (Missing; needed for item rewards and the Unlearning's gear option); Endless banking at gates (05 §9.2, PROPOSED); "satchel heavy" HUD pulse (PROPOSED). **OWNER DECIDES:** an Altar node that keeps part of the satchel on death (concept "Carried Satchel" 50%). Rec: allow at most 25% of Gold/Scrap only, never AP or Ley Gems; otherwise the tension that makes the satchel work goes away.

---

## 11. Altar (Seals + Altar Tree)

### 11.1 Altar Seals (built — Keep / Polish)

- **Purpose:** lore and unlocks behind hidden milestones or an offering.
- **Data:** `data/altar.ts` `ALTAR_SEALS` (10): Warrior thunderClap / battleShout / rend; Mage arcaneOrb / pyreTrail / iceLance; shared bloodLeech / leySnare; lore Chronicle I (+1 token) / II (+1 token). Each has `whisper`, `lore`, `rewardText`, offering `cost` (Gold 25–160, Scrap 0–35, Ley Gems 0–4) and a hidden `secretCheck` run after every run.
- **Rules:** awakening by milestone pays +2 Ley Gems; buying pays nothing extra.
- **UI:** `ui/AltarTab.tsx` sub-tabs Seals, Milestones, Feats, Quests.
- **Save:** `awakenedSeals`, `unlockedAbilities`, `unlockedShared`, `milestones`.
- **Gaps:** secret seals referenced by `SECRETS[].seal` (`firstMartyr`, `sunkenCell`, `ashenPenance`) have no entries (Missing). PROPOSED: each awakens when its secret id is in `secretsFound` and unlocks one unreachable neutral: firstMartyr → soulHarvest, sunkenCell → chainFrost, ashenPenance → cinderRing, blindJailer → spireBolt. Seals for Paladin/Hunter (Missing). Seals as a 4-wide medallion grid (Polish).

### 11.2 Altar Tree (Missing — PROPOSED design)

**Fixed by owner:** account-wide; paid with Gold + Altar Points; separate from class/spec trees; has an expensive "unlock all manuals" node; drives `altarSpecRank` 1–3; never sold for real money.

Design rules (PROPOSED):
1. The tree changes how runs start and how the account finds things. Stat nodes are small (≤ +5% each) so class trees stay the main power.
2. Gold is the volume cost, AP is the gate. AP has a fixed, countable supply (no farmable AP source), so the tree has a known end.
3. The spine holds the three big account unlocks. Branches need 1 spine node first.
4. Nodes have 1 rank unless stated. Respec: none (AP is finite and nodes are permanent).

| Node | Branch | Effect | Cost (Gold + AP) | Requires |
|---|---|---|---|---|
| **Spec Mastery I** | Spine | `altarSpecRank` 1: spec 2 for every class | 1,500 + 4 | — |
| **Spec Mastery II** | Spine | rank 2: spec 3 for every class | 3,000 + 6 | Mastery I |
| **Spec Mastery III** | Spine | rank 3: Spec Synergy for every class | 6,000 + 10 | Mastery II |
| **Codex of Motion** | Spine | unlock all manual abilities for all classes | 5,000 + 8 | Mastery I |
| Awakened Spark | Origins | +5% max HP, +5% damage | 200 + 1 | Mastery I |
| Keeper's Reroll | Origins | +1 free reroll per run | 300 + 1 | Spark |
| Banisher | Origins | +1 Banish charge (3 total) | 500 + 2 | Keeper's Reroll |
| Dual Initiation (mid-tree, DECISIONS) | Origins | start with 1 extra random unlocked class ability at rank 1 | 900 + 3 | Banisher |
| Ley-Attunement | Mastery | +3% damage, +2% Attack Speed | 200 + 1 | Mastery I |
| Iron Constitution | Mastery | +15 max HP, +3% Armor | 300 + 1 | Attunement |
| Swift Stride | Mastery | +4% move, −6% manual cooldown | 600 + 2 | Constitution |
| Scavenger's Eye | Fortune | +10% Gold and Scrap from runs | 200 + 1 | Mastery I |
| Magnetic Pull | Fortune | +20% pickup radius | 300 + 1 | Scavenger |
| Alchemist's Potency | Fortune | power-ups last +25% | 600 + 2 | Magnetic |
| Satchel Strap | Fortune | keep 25% of satchel Gold/Scrap on death (never AP/Gems) | 1,200 + 3 | Alchemist (OWNER DECIDES) |
| Sixth Sense | Discovery | landmark/secret tells reach 35% farther | 300 + 1 | Mastery I |
| Cartographer's Luck | Discovery | Discovery luck +15% | 600 + 2 | Sixth Sense |
| Whisper-Reader | Discovery | seal riddles name their Act and zone | 800 + 2 | Cartographer |
| Keeper of the Vaults | Discovery | secrets pay +1 Ley Gem into the satchel | 1,500 + 3 | Whisper-Reader |

Totals: spine 15,500 Gold + 28 AP; branches 9,000 Gold + 26 AP; whole tree ≈ 24,500 Gold + 54 AP.

**AP supply (PROPOSED; built marked):**

| Source | AP | Once? |
|---|---|---|
| Crimson Trail / Whispering Grate / Brazier (built) | 1 / 2 / 1 | first claim only (PROPOSED; today every claim pays) |
| Pacifist / Shackle-Breaker / Warden's Blindspot | 2 / 1 / 2 | first claim |
| First Act 1 clear | 3 | yes |
| First Act 1 clear with each class (4) | 1 each | yes |
| 1,000 / 10,000 kills (lifetime) | 1 / 2 | yes |
| 25 / 100 elites | 1 / 2 | yes |
| 5 Mimics; beat a Soul-Echo; 10 Fusions triggered | 1 each | yes |
| Every landmark kind seen | 2 | yes |
| Win with 2+ curses; win with no Healing Draught | 2 each | yes |
| Endless Depth 3 / 5 / 7 | 1 each | yes |
| Abyssal Font | 1 | first 5 |
| **Act 1 era total** | **≈ 40** | |

With ~40 AP from Act 1, a player completes the spine (28) plus about half the branches; Act 2 secrets and milestones finish the tree.

**OWNER DECIDES:** do repeat secret claims pay AP? Code pays every time (a Grate farm = 2 AP per run). Rec: AP once per secret per account; repeats pay the Gold/Scrap/Gems part only. This makes AP a countable budget and the tree a real end goal.

- **UI (PROPOSED):** Altar → new "Tree" sub-tab (Missing); node art `node_*`/`link_*` from the menu pack exists unused. Vertical scroll, 5 columns (spine + 4 branches), tap a node for a popover with cost and Buy.
- **Save (PROPOSED, SAVE_VERSION 6):** `altarNodes: string[]` (bought ids); `apClaimed: string[]` (once-only AP source ids); `lifetime: { kills, elites, mimics, echoes, fusions, landmarkKinds: string[] }`. `altarSpecRank` becomes derived from `altarNodes` (keep the field for compatibility; sync on load). Codex of Motion read in `syncProgressionUnlocks` (adds every spec `dashId`).
- **Engine hooks:** Origins/Mastery/Fortune/Discovery effects pass through `buildRunSetup` as a `StatBonus` + run options (`rerolls`, `banishCharges`, `extraStarter`, `luckMul`, `tellMul`, `powerUpDurMul`, `goldMul`, `scrapMul`). No class names in the engine.
- **Status:** Missing (AP is earned with no sink today).

---

## 12. Merchant (camp) and Dark Trader (run)

| Item | Where | Cost | Effect | Tag |
|---|---|---|---|---|
| Armory Cache | Merchant | 150 Gold | 1 item, cache weights (Unc 45 / Rare 35 / Epic 15 / Leg 5), class-smart; blocked when bag is full (60) | Keep |
| Reroll Token | Merchant | 60 Gold | +1 token, max 5 | Keep |
| Daily quests | Merchant | — | 3 per UTC day; claim Gold + 1 Ley Gem | Keep |
| Crimson Draught | Dark Trader | 30 run Gold | heal 60% | Keep |
| Fate Die | Dark Trader | 45 run Gold | +1 run reroll | Keep |
| Forbidden Tome | Dark Trader | 60 run Gold | +1 level now | Keep |

- **Data:** `data/gear.ts` `SHOP`, `data/acts.ts` `TRADER_RULES`; sim `stepTrader`, `buyTraderOffer`.
- **UI:** `ui/MerchantTab.tsx`, `ui/TraderModal.tsx`.
- **Gaps:** Merchant stock never rotates (Polish). PROPOSED: a daily rotating "Vault Stock" of 3 items (one Rare+, seeded by UTC day, 300–900 Gold) as a Gold sink. Merchant keeper scene art (AUDIT, Gemini). Dark Trader 4th seeded slot (05 §4.8). OWNER DECIDES: cache price 150 vs income ~600 per win (rec: keep; it is the main Gold sink until the Altar Tree lands).

---

## 13. Daily quests

- **Data:** `data/dailyQuests.ts` (pool of 9, `DAILY_QUEST_COUNT` 3, FNV hash of the UTC day, no two on one metric); persistence `syncDaily`, `recordDailyProgress`, `claimDaily`.

| Quest | Target | Gold |
|---|---|---|
| Slay 500 / 1,500 enemies | kills (summed) | 120 / 220 |
| Defeat 3 elites | elites (summed, mimics excluded) | 160 |
| Finish 3 descents | runs | 120 |
| Survive 5:00 / 8:00 in one run | best single run | 140 / 200 |
| Slay the Warden | wins | 260 |
| Collect 300 Gold in runs | run Gold | 100 |
| Reach level 20 in one run | best single run | 150 |

Every quest also pays 1 Ley Gem. Reset 00:00 UTC (16:00 Pacific). Status: Keep. Gaps: reset at 16:00 PT is mid-afternoon for the owner (OWNER DECIDES: rec. keep UTC, show a countdown); no weekly quest (PROPOSED: 1 weekly worth 3 Ley Gems + 1 AP, AP once per week cap is fine because it's time-gated — OWNER DECIDES vs "AP is a fixed budget"; rec. weekly pays Gems only).

---

## 14. Records and stats

| Record | Field | Shown |
|---|---|---|
| Account runs / wins / best time | `record` | Title → Records popover |
| Per class runs, wins, best time, best score, best Endless time | `classRecords[c]` | Campfire Records & Stats popup, Title Records |
| Milestones (Krag, Vex, Vane, Mimic, Warden, max run level) | `milestones` | Altar → Milestones |
| Last run snapshot | `lastEcho` | Soul-Echo |
| Seed code | run only | RunEndModal |

Status: Polish. Gaps (PROPOSED): lifetime counters (kills, elites, mimics, echoes, fusions, landmark kinds — also feed AP); run history (last 20: date, class, spec, seed, time, level, score, won); best Endless depth; per-Act clears per class (needed for "clear with all classes" AP). All additive save fields for v6.

---

## 15. Sim Lab

- **Purpose:** headless balance testing with bots, so tuning isn't guesswork.
- **Data/code:** `scripts/balance-sim.ts` (Gemini, Batches 6–7), run with `npm run sim -- <flags>`.

| Flag | Values |
|---|---|
| `--class` | id or `all` (iterates `CLASS_ORDER`) |
| `--runs` | per class (default 10) |
| `--bot` | smart, kiter, brawler, facetank, vacuum, afk |
| `--draft` | synergy, dps, random |
| `--lv` | class level (unlocks) |
| `--spec`, `--starters`, `--dash` | comma lists / id |
| `--geared[=rarity]` | full set of generated gear (default rare) |
| `--tree` | auto-pick spec tree tiers |
| `--endless`, `--maxTime` | Endless mode, time limit (720 / 900) |
| `--csv=path` | per-run rows: class, seed, won, reached_warden, time, level, kills, damage, elites, gold, ley_gems, score, xp |

Output per class: Win %, Warden-reached %, median/avg time, avg level, kills, elites, top Fusions. Last reported: Lv 0 smart median 5:23, Warden 25%, win 0%; Lv 10 Rare + tree win 100%; Hunter specs within ~2%.

Status: Keep; Polish: no `--seed` base flag, no `--act`, bots ignore secrets/landmarks/satchel, Endless results invalid until the spawn bug (05 §9.1) is fixed, no in-game UI (fine: dev tool). PROPOSED target table to keep in `docs/` and check after each tuning commit: Lv 0 Warden reach 25–35% / win < 5%; Lv 10 Rare + tree win 70–85%; spec parity within ±10% median time.

---

## 16. Saves, persistence, migration

- **Data/code:** `engine/persistence.ts` (`SAVE_KEY 'dreadspire.survivors.save'`, `SAVE_VERSION 5`, `newSave`, `migrate`, `loadSave`, `writeSave`), tests in `tests/survivors_meta.test.ts`.

| SaveData field | Purpose |
|---|---|
| version | 5 |
| gold, scrap, leyGems, rerollTokens, altarPoints | currencies |
| inventory, equipped[class][9 slots], nextItemId, lootFilter | gear |
| talents (legacy), specTrees | trees |
| classXp, unlockedAbilities, unlockedSpecs, unlockedMoves, synergyUnlocked, altarSpecRank, unlockedShared | class progression |
| awakenedSeals, milestones, secretsFound | Altar |
| record, classRecords, lastEcho | records |
| daily { day, progress, claimed } | dailies |

Rules: localStorage JSON; `migrate` fills gaps, filters junk, clamps tokens to 5, refunds legacy talents as Ley Gems, re-syncs unlocks. Writes swallow storage errors. Settings live separately (`dstlv.settings.v1`).

- **Status:** **Rebuild (small, P0 before any bump).** `migrate` returns a fresh save when `r.version < SAVE_VERSION`. That was the intended clean v5 reset, but it means bumping to 6 **wipes every v5 save**, which breaks GUARDRAILS ("never wipe a save"). Fix first: change the guard to `r.version < 5` (the last intentional reset), then add a `v5 → v6` step that only adds fields. Test: load a v5 fixture, assert currencies/gear/trees survive and new fields default.
- **Gaps:** export/import save (string) for phone moves and bug reports (PROPOSED, Dev + Settings); cloud save (Missing, out of scope); a save-size check (inventory 60 items is fine).

---

## 17. Seeded runs

- **Data/code:** `engine/rng.ts` (mulberry32; streams spawn, event, loot, draft, combat, gem, discovery; 6-char code `LEY-94K`; `hashSeed`, `randomSeedCode`), sim uses streams only, `tests/classParity.test.ts` + `tests/fixtures/classParity.json` golden replay.

| Rule | Value |
|---|---|
| Every run | seeded (`setup.seed` or `randomSeedCode()`) |
| Manual seed entry | Dev only (Select Descent field) |
| Mutator | from `eventRng` at start |
| Layout, secrets | pure hashes of the seed (no stream draws) |
| Not seeded | run-end loot (`Math.random`), Armory Cache, Forge rolls |

Status: Keep; Polish: seed run-end loot (05 §6.2); show the seed on the pause screen; PROPOSED weekly Vault Trial seed (05 §9.5); allow manual seed entry for players (OWNER DECIDES; rec. yes, it is free replay value and harmless offline).

---

## 18. Settings and accessibility

- **Data:** `settings.ts` (saved `dstlv.settings.v1`), `ui/SettingsModal.tsx` (Campfire top-bar gear and pause menu), `ui/useSettings.ts`.

| Setting | Default |
|---|---|
| Stick mode floating / dynamic / fixed | floating |
| Dead zone / size / opacity | 0.06 / 52 px / 0.6 |
| Full speed, left-handed | off / off |
| Damage numbers, effects full/reduced | on / full |
| Quality low/medium/high (1×/1.5×/2×) | medium |
| Screen shake, vibration | on / on |
| SFX on + volume, music on + volume | on 0.55 / on 0.45 |
| Show FPS, auto-pause on hide | off / on |
| Build id + date | shown |

Status: Polish. Gaps (PROPOSED): telegraph colour-blind palette (red/purple/orange are the only threat colours today); text size; reduced flashing (hit-stop and crit flash); hold-to-dash vs tap; safe-area insets (AUDIT P1); a "reset settings" button.

---

## 19. Audio

- **Data/code:** `audio/sfx.ts` (`SfxKind`, `SAMPLE_MAP`, sampled mp3s, no synth fallback for sampled kinds), `audio/samples/` (24 clips + `SOURCES.md`), `audio/music.ts` (`menu` = distant.mp3, `run` = glow.mp3), sim `sfxQueue`.

Status: Polish. Gaps: Warden/boss music and Act 1 run music (Missing); per-class signature cast sounds (optional, CLASS_KIT); landmark/secret discovery stinger (the "found something" moment matters for hard-to-find content); ducking music under boss banners; the Cursed Anvil's "rhythmic clang" audio tell from the concept (PROPOSED as the tell for that landmark). Rule kept: soft, sampled, no beeps.

---

## 20. Monetization (MTX)

- **Status:** Missing (no store, no IAP code). Rules below are the owner's.

**Hard rules (owner):** MTX sells classes, cosmetics and QoL. Never power. Concretely, nothing sold may grant or speed up: Gold, Scrap, Ley Gems, Altar Points, Reroll Tokens, Class XP, gear, Forge actions, Altar Tree nodes, spec/talent unlocks, satchel protection, revives, or extra run rewards.

| PROPOSED product | Kind | OK? | Notes |
|---|---|---|---|
| New class (e.g. Rogue, Paladin) | class | yes | OWNER DECIDES: also earnable with play? Rec: every class is also unlockable by an Altar/AP-free milestone (e.g. clear Act 1 with 2 classes), MTX just skips the wait. |
| Hero skins, recolours | cosmetic | yes | per class |
| Campfire themes, menu backdrops | cosmetic | yes | AUDIT listed "campfire themes" |
| Ability VFX palettes, death effects, titles | cosmetic | yes | |
| Loadout presets (save 3 setups) | QoL | yes | |
| Extra bag pages (60 → 120) | QoL | yes, careful | more storage is convenience, not power; keep the free cap generous |
| Extra Reroll Token cap | — | **no** | tokens change run outcomes |
| Daily quest reroll | — | **no** | dailies pay Ley Gems |
| Start at higher Endless depth | — | **no** | progression |

Save (PROPOSED): `owned: { classes: string[], cosmetics: string[], qol: string[] }`, `equippedCosmetics`. The Hark/owner also needs a platform decision (web PWA payments vs store wrappers) before any code: **OWNER DECIDES**, rec. no MTX code before Act 2.

---

## 21. Dev menu

- **Code:** `ui/DevMenu.tsx`; on in local dev; on the Pages build only with `?dev=1` (remembered in `dstlv_dev`; `?dev=0` off). `DEV_MENU` must be false at release (GUARDRAILS).

| In-run tools | Camp tools |
|---|---|
| God mode, heal, kill all, +100 run Gold, +5 run Ley Gems, drop chest, grant level, +N levels (auto-pick), max abilities, apply any ability/passive, jump to time / +30 s / Warden, spawn enemy kind × count with affix, spawn elites, Mimic, Trader | currencies ± by `devStep` / zero / max, gear generator (class, slot, rarity, +), full slot set, Legendary sets, other save edits |

Status: Keep. Gaps (PROPOSED): spawn a landmark kind, trigger a secret, set Altar Points and buy nodes, force mutator, Endless depth jump, save export/import, "Class Kit" checklist screen (CLASS_KIT improvements).

---

## 22. Economy flow (text diagram)

```
                         ┌──────────────── IN RUN ────────────────────────────┐
 kills ──► Essence ──► levels ──► draft (abilities, stats, passives)            │
 kills/elites/crates/landmarks ──► run Gold ──► Dark Trader (heal/reroll/level) │
 elites (35%), mimics (50%), Vein, Gem Shard ──► run Ley Gems                   │
 elite/mimic/Echo/Reliquary chests ──► chest count                              │
 secrets ──► SATCHEL (AP, Gold, Gems, Scrap) ──┐                                │
                                               │ survive (Warden kill)?         │
                          yes ◄────────────────┤──────────► no: satchel lost   │
                         └─────────────────────┼────────────────────────────────┘
 RUN END                                        ▼
  Gold  = runGold + 16·min + 4·lv + (won 200) ─────────────┐
  Gems  = found + clear 3 | loss 1+1 + Endless 1/3:00 ─────┤
  Gear  = time drops + chest drops (auto-salvage → Scrap) ─┤
  Class XP = 25% Descent Score ──► class level ──► specs 2/3, manuals, Synergy
  AP (from satchel) ───────────────────────────────────────┤
  milestones ──► Altar Seals (+2 Gems each) ──► abilities, lore, tokens
                                                           ▼
 CAMP SINKS
  Gold  ──► Enhance (+1..+5) · Forge rerolls (×4 Scrap) · Attune · Armory Cache 150 · Reroll Token 60 · Seal offerings · [Altar Tree]
  Scrap ──► Enhance · rerolls · Attune · Seal offerings          ▲ salvage (5/12/25/50/100)
  Gems  ──► spec tree tiers 3/6/10 · Seal offerings · [Reroll Affix +1, PROPOSED]
  AP    ──► [Altar Tree: spec ranks, Codex of Motion, branches]  (no sink today)
  Tokens──► next runs' rerolls
 DAILIES  ──► Gold 100–260 + 1 Gem each (3/day)
 MTX      ──► classes, cosmetics, QoL only (never any box above)
```

---

## 23. Balance numbers needing owner confirmation

| # | Number | Current | Where | Hark note |
|---|---|---|---|---|
| 1 | Ley Gem spec tier costs | 3 / 6 / 10 (228 for 4 classes) | talentTrees.ts | ~2 weeks of daily play per class; confirm |
| 2 | Ley Gems per Act clear | 3 (Act 2+: 4) | currencies.ts | confirm |
| 3 | Loss survival gems | +1 at 5:00, +1 at 8:00 | currencies.ts | confirm |
| 4 | Elite / Mimic gem chance | 35% / 50% | currencies.ts | confirm |
| 5 | Daily quest gems | 1 each (3/day) | currencies.ts | confirm |
| 6 | Seal awakened | +2 gems | currencies.ts | confirm |
| 7 | Legendary salvage gems | 2 (3 at +3) | currencies.ts | confirm |
| 8 | Endless gems | +1 per 3:00 past 10:00 | currencies.ts | confirm |
| 9 | Seal offering gem costs | 2–4 | altar.ts | confirm |
| 10 | Whispering Grate gems | 3 | secrets.ts | confirm |
| 11 | Enhance costs | 50/10 … 800/150 (1,670 g + 325 Scrap to +5) | gear.ts | OK as first guess |
| 12 | Forge escalation | +50% per reroll, Gold = 4× Scrap, uncapped | balanceConfig | rec. cap ×8 |
| 13 | Attune | 300 Scrap + 1,200 Gold | lootAndCraft | confirm |
| 14 | Armory Cache / Reroll Token | 150 / 60 Gold, tokens max 5 | gear.ts | confirm |
| 15 | Run Gold payout | +16/min, +4/level, +200 win | lootAndCraft | confirm |
| 16 | Daily quest Gold | 100–260 | dailyQuests.ts | confirm |
| 17 | Class XP share | 25% of Descent Score | lootAndCraft | Lv 25 ≈ 37 wins/class; confirm |
| 18 | Warden HP | 82,000 flat | enemies.ts | retune after phases |
| 19 | Enemy damage scaling | none (0.16/min unused) | enemies.ts | decide (05 §11) |
| 20 | Endless HP | +15%/min past 10:00 | sim `ENDLESS` | re-check after bug fix |
| 21 | Discovery luck | 0.55/s, 0.22/kill, 5/cell, 50% + 20% pity | discovery.ts | rec. 0.12/kill, 40% |
| 22 | Secret AP | 1 / 2 / 1 | secrets.ts | rec. once per account |
| 23 | Altar Tree costs | ≈ 24,500 Gold + 54 AP (PROPOSED) | — | confirm shape |
| 24 | Bag cap | 60 | gear.ts | confirm |

---

## 24. OWNER DECIDES (this file)

1. **Reforge currency.** Rec: Ley Gems are the play-time gate; Reroll Affix costs +1 Ley Gem, the rest stays Scrap + Gold.
2. **Forge escalation cap.** Rec: cap the multiplier at ×8.
3. **Gear level gates.** Rec: none (keep Batch 2).
4. **Temper (rarity upgrade).** Rec: not before Act 2.
5. **AP once per secret per account.** Rec: yes; repeats pay Gold/Scrap/Gems only.
6. **Altar Tree shape and costs** (spine 15.5k Gold + 28 AP; tree ≈ 24.5k + 54). Rec: adopt as first guess, tune after AP sources exist.
7. **Satchel Strap node.** Rec: at most 25% of Gold/Scrap kept on death, never AP or Gems.
8. **Unreachable neutrals** (chainFrost, soulHarvest, spireBolt, cinderRing). Rec: unlock through the 4 secret seals.
9. **Seals for Paladin and Hunter.** Rec: 2–3 each.
10. **Act 2 material name** ("Ley Ember" reuse). Rec: new name or pay in Ley Gems.
11. **Weekly quest pays AP?** Rec: Gems only.
12. **Player seed entry.** Rec: yes.
13. **Class ownership / MTX classes also earnable.** Rec: yes, by play milestone; no MTX code before Act 2.
14. **Mutator every run.** Rec: yes, shown on the loading screen.
15. **Merchant rotating stock.** Rec: add a daily 3-item Vault Stock as a Gold sink.
