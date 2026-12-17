# 03 · CLASSES — Master Spec (Dreadspire: The Ley-Vaults)

Status: master spec draft, 2026-12-17 (Hark). Owner: Zane.
Scope: the 5 launch classes: Warrior, Mage, Paladin, Hunter (in code) + Rogue (new, **PROPOSED**).
Rule: document what exists as the baseline; do not redesign working pieces. Every number below marked "code" is copied from `src/survivors/data/*` at commit `794c809`.

**Tags used on every piece**

| Tag | Meaning |
|---|---|
| **Keep** | Works, on-brief; leave it alone. |
| **Polish** | Works, but needs tuning, art, text or a small fix. |
| **Rebuild** | Broken or off-brief; redo this piece (data or code). |
| **Missing** | Required by CLASS_KIT / owner goals; does not exist yet. |
| **PROPOSED** | New design written here; not in code; owner review before build. |
| **OWNER DECIDES:** | A call only Zane makes; a recommendation follows. |

Sources read: `data/classes.ts, abilities.ts, passives.ts, talentTrees.ts, specSynergies.ts, synergies.ts, companions.ts, gear.ts, balanceConfig.ts`, `engine/sim.ts` (casting, pets, movement), `canvas/renderer.ts` (poses, heights, pet draw), `ui/icons.ts, LevelUpModal.tsx, CampfireScene.tsx`, `canvas/art/atlasData.ts`, docs `CLASS_KIT, CLASS_ANIM_SPEC, CLASS_ITEM_ECONOMY_SPEC, SPEC_SYNERGIES, DECISIONS, ACTS_CONCEPT §11, SURVIVORS_MASTER_HANDOFF`.

---

## 1. Shared class systems (baseline, all classes)

| System | Code value | Where | Tag |
|---|---|---|---|
| Active combat abilities per run | `MAX_ABILITIES = 5`, levels 1-5 (`MAX_ABILITY_LEVEL`) | abilities.ts | Keep |
| Level-up draft | 1 of 3; class pool + neutral Ley-Spells; tag-share weight `TAG_DRAFT_WEIGHT = 1.35`; 2 Banish, 1 Pin | abilities.ts, balanceConfig.ts | Keep |
| Ability level effects | `ABILITY_LEVEL_EFFECTS[id]` = 4 steps (L2..L5); multipliers except `count`/`pierce` (additive) | abilities.ts | **Rebuild for Paladin** (see §6: no entries) |
| Speed type | `attack` scales with Attack Speed, `spell` with Haste | abilities.ts | Keep |
| Class scalars | warrior dmg 1.30 / cd 0.85 · mage 0.78 / 1.10 · paladin 1.08 / 0.96 · hunter 1.00 / 1.00 (hpMul 1.0 all) | balanceConfig.ts `classScalars` | Polish (add rogue) |
| Armor families | light 30 / medium 60 / heavy 100 common-set armor; DR = min(0.75, A/(A+K)), K by act 100/150/210/280/360 | balanceConfig.ts | Keep |
| Weapons | 2h_greatsword & bow: power ×1.6, +1 affix · 1h_mace, 1h_dagger ×1.0 · dual-wield offhand ×0.6 | gear.ts, balanceConfig.ts | Keep |
| Offhands | shield (base armor 20, defense pool) · tome (offense pool) · quiver (offense pool) | gear.ts | Keep |
| Resource | `ClassResourceConfig`: gains on `cast`/`hurt`/`block` (+`every`, `tag`, `speedType`); at `max` empties and fires `burst` | classes.ts | Keep |
| Specs | 3 per class; each sets `startingAbilityId` + passive hooks + own manual (`dashId`) | classes.ts | Keep |
| Unlocks | spec 1 Lv 0 · spec 2 Lv 5 · spec 3 Lv 15 · manuals: class dash Lv 0, spec manuals Lv 5 / 10 / 15 (`CLASS_UNLOCK_MILESTONES`) · Spec Synergy Lv 25 (`SPEC_SYNERGY_LEVEL`) · Altar ranks 1/2/3 override to spec 2 / spec 3 / Synergy for all classes | classes.ts | Keep |
| Spec trees | 8 nodes per spec: 3 T1, 3 T2, 2 Capstone; tier cost 3 / 6 / 10 Ley Gems (once per tier per spec, free swaps) | talentTrees.ts | Keep (fix Hunter values, §7) |
| Spec Synergy | one per spec pair (3 per class), data rules `on → do` | specSynergies.ts | Keep (Hunter thin, §7) |
| Fusions (in-run L5+L5 pairs; file still named synergies.ts) | Warrior 6, Mage 5, Paladin 5, Hunter 5 | synergies.ts | Polish (counts below 6) |
| Legendary enhancers (class-locked) | Warrior 5, Mage 5, Paladin 4, Hunter 2 | gear.ts `ENHANCERS` | Missing (Paladin 1, Hunter 3) |
| Run passives (shared) | 12: vitality, swiftness, greed, fury, vampiricTouch, leyPrism, echoingStrikes, rimeGlass, bloodthirst, ironVow, quickening, precision | passives.ts | Keep |
| Base crit | 8%, crit multiplier 1.75 | enemies.ts `RUN` | Keep |

**AbilityMod convention (important, code):** spec/talent `abilityMods` are **deltas**: the engine applies `x * (1 + mod)` (`sim.ts` ~L805) and sums several mods. `damageMul: 0.35` = +35 %, `cooldownMul: 0.25` = 25 % slower, `-0.25` = 25 % weaker. Exceptions that are absolute: `petDamageInherit`, `petHpInherit`, `petScale`, `petRespawnSec`, `trapArmMul` (multiplier), `trapCount`, `trapSlow`, `trapSlowSec`. The Hunter trees break this convention (§7.6).

**Engine rule (DECISIONS):** a new class is a new `CLASSES` entry + data; no `if (classId)` in the engine. Reality check: `sim.ts` `useDash()` branches on movement ids (`m.id === 'blink'`, `'disengage'`, ...), and on a few ability ids (Fusion hooks, `hallowedGround` zone). New manuals and ability behaviours need a small engine branch each. **Polish:** move movement behaviour to a `behaviour` key in `MOVEMENT` so new manuals reuse one of ~6 behaviours (dash, blink, buff, nova, toggle, root).

---

## 2. The class template (every class sheet uses these fields)

| # | Field | What it holds |
|---|---|---|
| 1 | Fantasy & title | One line of identity + `title` + `flavor` |
| 2 | Role | Campfire filter `melee / ranged / caster` + play role (bruiser, kiter, zoner, summoner) |
| 3 | Armor & weapons | `armorFamily`, allowed mainhand/offhand, `specWeaponUnlocks` |
| 4 | Stats | `maxHp`, `speed`, class scalar (dmg / cd), affinity tags |
| 5 | Resource | id, max, gains, burst (stats, duration, next-cast effect) |
| 6 | Movement + manuals | class dash (Lv 0) + 3 spec manuals (Lv 5/10/15) with MOVEMENT numbers |
| 7 | Starter abilities | 3 (one per spec) |
| 8 | Ability pool | 6 class abilities with id, kind, tags, numbers, L2-L5 effects |
| 9 | Specs (3) | id, starter, manual, passive text + hooks, unlock level |
| 10 | Spec Synergies | 3 pair rules |
| 11 | Talent trees | 3 × 8 nodes summary |
| 12 | Fusions | 6 (4 class pairs + 2 with neutral spells) |
| 13 | Companion | if any: CompanionDef + rules |
| 14 | Enhancers | 5 class-locked Legendary effects |
| 15 | Signature / showcase move | the one moment that sells the class in a clip |
| 16 | Identity colours & motifs | code colours vs proposed; silhouette motifs |
| 17 | SFX feel | cast/hit palette |
| 18 | Pose list | atlas strips now vs CLASS_ANIM_SPEC + `POSE_BY_ID` map |
| 19 | Unlock / MTX | free or unlock; what MTX may sell (classes, cosmetics, QoL; never power) |
| 20 | Gaps | Keep/Polish/Rebuild/Missing actions |

Column key for ability tables: **cd** s · **dmg** base · **rng** reach/radius/projectile speed (per kind) · **arc** rad · **n** count/jumps · **prc** pierce · **dur** s · **rad** secondary radius · **raw** = dmg × n / cd (direct hit only, before class scalar, DoTs, splash; for rough balance only).

---

## 3. Cross-class findings (fix list, all classes)

| # | Finding | Evidence | Tag |
|---|---|---|---|
| F1 | Paladin abilities never scale with level: no `ABILITY_LEVEL_EFFECTS` entries for any of the 6 Paladin ids, yet level text promises +30 % etc. | abilities.ts L280-306; sim.ts L767 | **Rebuild** (add 6 entries, §6) |
| F2 | Hunter talent values use absolute numbers where the engine expects deltas (Heavy Draw ×2.4 dmg ×2.25 cd; Wider Snare ×2.4 radius; Fast Arming cd ×1.8 instead of ×0.8; Sniper's Patience cd ×2.3) | talentTrees.ts Hunter; sim.ts L805 | **Rebuild** (values, §7.6) |
| F3 | Snare Trap `duration: 2.0` is read as **arm time** (placeTrap uses `owned.duration`), so traps arm in 2.0 s; Fast Arming text says "0.6 s to 0.2 s" | sim.ts L4379 | **Rebuild** (add `armSec: 0.6` field or use 0.6) |
| F4 | Hunter `role: 'caster'` → Campfire filter shows Melee / Caster only; Hunter is ranged | classes.ts; CampfireScene L187 | Polish |
| F5 | Hunter has only 3 unique manuals: class dash `disengage` = Marksman `dashId` | classes.ts | **Missing** (Marksman manual, §7) |
| F6 | Paladin class dash reuses Warrior `charge` (only the trail colour changes) | classes.ts; sim.ts L2476 | Polish (own `radiantCharge` id, §6) |
| F7 | `POSE_BY_ID` / `POSE_BY_KIND` have no `hunter` entry; `ART_HEIGHT` has no `hunter` (falls back to 44) | renderer.ts L2269-2290 | Polish |
| F8 | Fusion counts below CLASS_KIT 6 (Mage, Paladin, Hunter 5); 8 Fusion icons missing (ironTempest, bloodHarvest, permafrostArc, voidSingularity, solarJudgment, hallowedPyre, packAmbush, pinnedPrey) | synergies.ts; ui/icons | Missing |
| F9 | `TAG_ICON` has no `poison` key → poison tag renders empty on draft cards (Serpent Sting, Rogue) | icons.ts; LevelUpModal L95 | Polish |
| F10 | Name collisions: Fusion `colossusSmash` vs Arms T2 node "Colossus Smash"; Fusion `wrathOfTheSpire` vs Vindication capstone "Wrath of the Spire" | synergies.ts, talentTrees.ts | Polish (rename talent nodes) |
| F11 | Docs out of date: CLASS_KIT says manuals Lv 5/18/22 and "4 class talent nodes"; SPEC_SYNERGIES describes older passives (e.g. "Arms crits apply Rend", "Fury +10 % AS", "Sentinel +15 % Defense") | docs | Polish (this file supersedes) |
| F12 | Class identity colours in code do not match the proposed palette (Warrior tan, Paladin red) | classes.ts | **OWNER DECIDES** (§9.4) |
| F13 | Some spec manuals and kinds are shared behaviour copies (Arcanist Blink = Blink with 1.5 s invuln) | abilities.ts MOVEMENT | Keep (intended) |
| F14 | DECISIONS v3 "gear needs class level" vs code `requiredLevel: 1` for every rarity | gear.ts RARITY | Keep code (newer decision "zero rarity level gates") |

---

## 4. WARRIOR — "Iron & Blood"

### 4.1 Identity
| Field | Value (code unless noted) | Tag |
|---|---|---|
| Fantasy | Plate juggernaut who wades into the swarm and stays there; fury builds from swinging and from being hit | Keep |
| Role | `melee`; frontline bruiser, cleave/execute | Keep |
| Armor / weapons | heavy only · `2h_greatsword` · no offhand · Fury spec unlocks `1h_mace` / `1h_dagger` + dual-wield | Keep |
| Stats | HP 240 · speed 135 · scalar dmg 1.30 / cd 0.85 | Keep |
| Affinity tags | physical, bleed, melee, aoe | Keep |
| Colours (code) | color `#c8a46a` · resource `#d45238` · aura `#f07b3f` | Polish → red (§9.4) |
| Unlock | free, playable from start | Keep |

### 4.2 Resource — Fury
| id | max | gains | burst | Tag |
|---|---|---|---|---|
| `fury` | 100 | +8 per melee-tag cast · +12 when hurt | **Bloodrage**: 4 s +25 % Haste, +25 % Move Speed; next ability resets its cooldown | Keep |

### 4.3 Movement & manuals (MOVEMENT, code)
| id | name | unlock | cd | dist | dur | invuln | dmg | control | width | Tag |
|---|---|---|---|---|---|---|---|---|---|---|
| `charge` | Charge | Lv 0 (class dash) | 5 | 230 | 0.18 | 0.18 | 24 | 0.6 stun | 34 | Keep |
| `armsCharge` | Charge (Arms) | Lv 5 | 5 | 230 | 0.18 | 0.18 | 28 | 1.0 stun | 36 | Polish (same name as class dash; rename "Crushing Charge") |
| `furyEnrage` | Enrage | Lv 10 | 8 | 0 | 4 | 0 | 0 | 0 | 0 | Keep (takes +25 % damage while active) |
| `protectionBulwark` | Shield Wall | Lv 15 | 8 | 0 | 4 | 0 | 20 | 0 | 110 | Keep (knockback 210, dmg scales armor/thorns) |

### 4.4 Abilities (code)
| id | name | slot | kind | spd | tags | cd | dmg | rng | arc | n | prc | dur | rad | raw | L2 · L3 · L4 · L5 | Tag |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `heroicStrike` | Heroic Strike | starter (Arms) | strike | atk | physical, melee | 0.85 | 32 | 92 | 0.65 | – | – | – | 52 | 37.6 | dmg×1.3 · cd×0.85 · dmg×1.3 rng×1.15 · cd×0.8 | Keep |
| `cleave` | Cleave | starter (Fury) | cone | atk | physical, melee, aoe | 1.6 | 22 | 100 | 1.05 | – | – | – | – | 13.8 | dmg×1.3 · rng×1.15 arc×1.15 · cd×0.8 · dmg×1.35 arc×1.12 | Keep |
| `thunderClap` | Thunder Clap | starter (Prot) | nova | spell | physical, aoe | 3.4 | 16 | 112 | – | – | – | 1.6 slow | – | 4.7 | rng×1.25 · dmg×1.3 · cd×0.85 +stun · rng×1.25 dmg×1.3 | Keep |
| `throwingAxe` | Throwing Axes | extra | axe | atk | physical, projectile | 1.8 | 16 | 420 | – | 1 | 1 | – | – | 8.9 | +1 axe · dmg×1.25 · +1 axe +1 prc · cd×0.85 | Keep |
| `battleShout` | Battle Shout | extra | shout | spell | physical, aoe | 7 | 12 | 130 | – | – | – | 4 buff | – | 1.7 | rng×1.25 · dur×1.4 · cd×0.8 · dmg×1.5 rng×1.25 | Keep (+25 % Haste, +15 % dmg 4 s) |
| `rend` | Rend | extra | cone | atk | physical, bleed, melee, dot | 2.6 | 10 | 115 | 0.7 | – | – | 4 bleed | – | 3.8 | dmg×1.3 · arc×1.25 · dur×1.5 · cd×0.8 | Keep (stacks 5) |

`initialUnlocks`: heroicStrike, cleave, throwingAxe (thunderClap, battleShout, rend are Blood Altar awakenings). **Polish:** thunderClap is a spec starter but locked behind the Altar; a Lv 15 Protection player must own it → make every spec starter part of `initialUnlocks`.

### 4.5 Specs (code)
| id | name | unlock | starter | manual | passive (text) | hooks | Tag |
|---|---|---|---|---|---|---|---|
| `spec_arms` | Arms | Lv 0 | heroicStrike | armsCharge | Enemies <30 % HP take +35 %; Heroic Strike +20 % | execute 0.3/0.35; heroicStrike damageMul 0.2 | Keep |
| `spec_fury` | Fury | Lv 5 | cleave | furyEnrage | Every 4th melee cast also casts Rend 100 %; bleeding enemies take +15 % | everyNthCast n4 melee → rend 1.0; statusDamage bleed 0.15 | Keep |
| `spec_protection` | Protection | Lv 15 | thunderClap | protectionBulwark | 30 % of armor DR → bonus damage; getting hit casts Thunder Clap 60 % (1.2 s ICD) | armorToDamageRatio 0.3; onHurt thunderClap 0.6/1.2 | Keep |

### 4.6 Spec Synergies (code)
| id | pair | rules | Tag |
|---|---|---|---|
| `syn_bloodletting` Bloodletting Volley | Arms + Fury | hit on bleeding: nova r70 dmg 18 apply bleed (ICD 0.6); buff +2 % AS 3 s ×10 (ICD 0.3) | Keep |
| `syn_ironexec` Iron Executioner | Arms + Prot | hurt: nova r110 dmg 10 ×(1+Def×1.5) bleed (0.8); kill bleeding: +8 % armor 4 s (1.5) | Keep |
| `syn_tempest` Retaliation Tempest | Fury + Prot | hurt: cast Cleave 0.8 (1.2); nthCast: nova r100 dmg 14 ×(1+Def×2) (1.0) | Keep (trimmed per DECISIONS) |

### 4.7 Talent trees (code, 8 nodes each)
| spec | T1 (3 Ley Gems) | T2 (6) | Capstone (10) | Tag |
|---|---|---|---|---|
| Arms | Overhead Blow (HS +35 %, 25 % slower) · Cleaving Follow-through (HS splash +50 %) · Long Reach (HS range +40 %) | Colossus Smash (5th melee → HS 250 % + armor break 25 %/4 s) · Executioner's Resolve (execute 40 %) · Second Wind (kill heal 0.8 %) | Mortal Strike (Bloodrage: next HS ×3 hits +50 %, armor break) · Deathblow (kill <30 % refunds ½ HS cd) | Keep; Polish rename "Colossus Smash" node → "Sundering Blow" (F10) |
| Fury | Wide Sweep (Cleave arc/range +35 %) · Whirl (Cleave full circle) · Hemorrhage (Cleave applies Bleed) | Rending Blows (bleed 8 stacks, +25 % dur) · Throwing Frenzy (4th melee → free Axe) · Rampage (Fury per cast 8→12) | Crimson Tide (bleeds tick ×2 in Bloodrage) · Open Veins (bleed spreads on death r130) | Keep |
| Protection | Wide Clap (+35 % r) · Concussive Clap (stun 0.6) · Reverberation (repeat 0.5 s @60 %) | Spiked Plate (thorns clap 100 %, 0.8 ICD) · Hold the Line (hit → −0.3 s Charge cd) · Iron Resolve (Shield Wall heals 10 %) | Last Stand (death save 30 % HP, +30 % dmg 8 s) · Unbreakable (Bloodrage shield 15 %) | Keep |

### 4.8 Fusions (code)
sweepingStrikes (HS+Cleave) · seismicShatter (Cleave+TC) · colossusSmash (HS+TC) · thunderAxes (TC+Axe) · ironTempest (Cleave+ironAegis) · bloodHarvest (Rend+soulHarvest). Count 6 = **Keep**; icons missing for ironTempest, bloodHarvest (**Missing**).

### 4.9 Enhancers (code)
juggernautsWake, executionersOath, ironBastion, sanguineEdge, warlordsBanner (5). **Keep.**

### 4.10 Presentation
| Field | Baseline | Proposed / action | Tag |
|---|---|---|---|
| Signature move | Bloodrage → reset Heroic Strike; Arms capstone Mortal Strike triple hit | Showcase clip: Charge into pack → Whirl Cleave → Bloodrage red flash → triple Heroic Strike | Keep |
| Motifs | plate, greatsword, blood | Iron-dark plate, notched greatsword, red tabard rags, chain wraps; blood-red rim light | Polish |
| SFX | shared `swing`, `nova`, `clang` | heavy metal whoosh, low thump on clap, wet crunch on crit/bleed, roar on Bloodrage | Polish |
| Poses (atlas) | idle 4, walk 6, attack 6, cast 4, dash 4, charge 4, hit 2, death 6, slam 6 (new CLASS_ANIM_SPEC set, `art/anim/warrior`) | add sig1 (whirl), sig2 (Bloodrage roar), rest 4 | Keep / Missing (optional) |
| POSE_BY_ID | thunderClap → slam, battleShout → cast; kind nova → slam, shout/aegis → cast | add rend → attack, throwingAxe → cast (throw) | Polish |

---

## 5. MAGE — "Arcane, Fire & Frost"

### 5.1 Identity
| Field | Value (code) | Tag |
|---|---|---|
| Fantasy | Ley-scarred glass cannon; fragile, fast, devastating at range; blinks out of trouble | Keep |
| Role | `caster`; zoner / AoE nuker | Keep |
| Armor / weapons | light only · `1h_dagger` (staff fiction) + `tome` | Keep |
| Stats | HP 180 · speed 142 · scalar dmg 0.78 / cd 1.10 | Polish (dmg 0.78 is low; watch after Paladin fix) |
| Affinity | fire, frost, arcane, projectile, aoe | Keep |
| Colours (code) | `#7f9cff` · resource `#3c78de` · aura `#9c7bff` | Keep (already blue-violet) |
| Unlock | free | Keep |

### 5.2 Resource — Ley-Charges
| id | max | gains | burst | Tag |
|---|---|---|---|---|
| `leyCharge` | 4 | +1 every 3rd spell-type cast | **Ley-Surge**: next spell casts 3 times (extraCasts 2), refunds 50 % cd | Keep |

### 5.3 Movement & manuals
| id | name | unlock | cd | dist | dur | invuln | dmg | control | width | Tag |
|---|---|---|---|---|---|---|---|---|---|---|
| `blink` | Blink | Lv 0 | 4.5 | 190 | 0 | 0.35 | 20 | 2 chill | 64 | Keep |
| `pyromancyToggle` | Cinder | Lv 5 | 0.4 | 0 | 0 | 0 | 0 | 0.45 | 0 | Polish (toggle `pyroRush`; unclear to players; needs tooltip + HUD state) |
| `cryomancyIceBlock` | Ice Block | Lv 10 | 9 | 0 | 3 | 3 | 15 | 2 chill | 95 | Keep (roots self) |
| `arcanistBlink` | Blink (Arcanist) | Lv 15 | 5 | 190 | 0 | 1.5 | 20 | 2 | 64 | Polish (rename "Ley Phase") |

### 5.4 Abilities (code)
| id | name | slot | kind | spd | tags | cd | dmg | rng | n | prc | dur | rad | raw | L2 · L3 · L4 · L5 | Tag |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `fireball` | Fireball | starter (Pyro) | fireball | spell | fire, projectile, aoe, dot | 1.3 | 22 | 330 | 1 | – | 3 burn | 52 | 16.9 | dmg×1.25 · rad×1.3 · +1 · cd×0.8 | Keep |
| `frostNova` | Frost Nova | starter (Cryo) | nova | spell | frost, aoe | 3.2 | 16 | 120 | – | – | 2 chill | – | 5.0 | rng×1.25 · dmg×1.3 · freeze (rank) · cd×0.8 | Keep |
| `arcaneOrb` | Arcane Orb | starter (Arcanist) | orb | spell | arcane, projectile | 3.0 | 8 | 90 | 1 | – | 4 life | 70 zap | 2.7 | dmg×1.3 · rad×1.25 · +1 · dur×1.4 | Keep |
| `chainLightning` | Chain Lightning | extra | chain | spell | arcane, projectile | 2.2 | 20 | 260 | 3 | – | – | 120 | 27.3 | +1 · dmg×1.25 · +1 rad×1.25 · +1 cd×0.85 | Keep |
| `pyreTrail` | Pyre Trail | extra | trail | spell | fire, aoe, dot | 0.3 | 12 | 0 | – | – | 2.5 | 32 | 40.0 | dmg×1.3 · rad×1.3 · dur×1.4 · dmg×1.3 | Keep |
| `iceLance` | Ice Lance | extra | lance | atk | frost, projectile | 1.0 | 18 | 540 | 1 | 2 | – | – | 18.0 | dmg×1.25 · +2 prc · +1 · cd×0.8 | Keep (always crits chilled; `attack` type on a caster is intended for gear mixing) |

`initialUnlocks`: fireball, frostNova, chainLightning. **Polish:** arcaneOrb (Arcanist starter) is altar-locked; same fix as Warrior.

### 5.5 Specs (code)
| id | name | unlock | starter | manual | passive | hooks | Tag |
|---|---|---|---|---|---|---|---|
| `spec_pyromancy` | Pyromancy | Lv 0 | fireball | pyromancyToggle | Crits fire a free Fireball (50 %, 0.8 s ICD); burning +15 % dmg taken | onCrit fireball 0.5/0.8; statusDamage burn 0.15 | Keep |
| `spec_cryomancy` | Cryomancy | Lv 5 | frostNova | cryomancyIceBlock | Chilled enemies take +20 % | statusDamage chill 0.2 | Keep |
| `spec_arcanist` | Arcanist | Lv 15 | arcaneOrb | arcanistBlink | +15 % Multi-Cast | statBonuses multicast 0.15 | Polish (flat stat; weakest passive feel; add "Multi-Cast copies +10 % dmg" hook later) |

### 5.6 Spec Synergies (code)
| id | pair | rules | Tag |
|---|---|---|---|
| `syn_thermal` Thermal Rupture | Pyro + Cryo | hit burn+chill: nova r110 dmg 30 (1.0); cast frostNova: nova r120 dmg 8 burn (2.0) | Keep |
| `syn_cinder` Cinder Echo | Pyro + Arcanist | +5 % multicast; multicast: nova r90 dmg 14 burn (0.6) | Keep |
| `syn_prism` Shattered Prism | Cryo + Arcanist | hit chilled: nova r80 dmg 16 chill (0.8); multicast: nova r140 dmg 4 chill (1.5) | Keep |

### 5.7 Talent trees (code)
| spec | T1 | T2 | Capstone | Tag |
|---|---|---|---|---|
| Pyromancy | Twin Embers (+1 FB, −25 %) · Wide Blast (+40 % r) · Slow Burn (burn +60 % dur) | Cinder Rain (5th spell → Cinder Ring 80 %) · Wildfire (crit FB 90 %) · Ashen Vigor (kill heal 0.6 %) | Meteor Surge (Ley-Surge = one FB ×3 dmg ×2 r) · Phoenix Mantle (death save 25 %, burn screen 6 s) | Keep |
| Cryomancy | Wide Frost (+35 % r) · Double Nova (echo 0.4 s @70 %) · Deep Chill (+50 % dur, +15 % slow) | Glacial Pulse (4th spell → Nova 60 %) · Icicle Crits (crit → Ice Lance 60 %) · Ice Barrier (Nova shield 8 %, 6 s) | Absolute Zero (Surge Novas freeze 2 s) · Frozen Heart (3+ chilled near: −20 % dmg taken) | Keep |
| Arcanist | Orbital Pair (+1 orb, −25 % life) · Resonant Zap (+40 % zap r) · Long Orbit (+60 % life) | Spell Echo (6th spell → Chain Lightning 90 %) · Ley Siphon (charge every 2nd spell) · Blink Orb (Blink leaves Orb) | Arcane Torrent (Surge ×5, no refund) · Spellweaver (Multi-Cast copies can re-roll at ½) | Keep |

### 5.8 Fusions, enhancers
Fusions (5): thermalShock, arcaneMeteor, glacialSingularity, permafrostArc (+chainFrost), voidSingularity (+leySnare). **Missing:** 6th class-pair Fusion — PROPOSED `stormbrand` = chainLightning + fireball: "Chain Lightning jumps ignite; Fireballs on burning foes arc to 2 more targets." Icons missing for permafrostArc, voidSingularity.
Enhancers (5): rimeblink, cinderheart, leyConduit, frostbiteCirclet, arcaneOverflow. **Keep.**

### 5.9 Presentation
| Field | Baseline | Proposed / action | Tag |
|---|---|---|---|
| Signature | Ley-Surge triple cast | Clip: 4 charges → Fireball ×3 (or Meteor Surge single huge one) over a chilled pack → Thermal Rupture steam | Keep |
| Motifs | robes, tome | ley-crack scars glowing blue-violet on skin, floating tome chained to wrist, short ritual dagger | Polish |
| SFX | shared `fire`, `arcane`, `nova` | glassy chime on Blink, crackle on burn, ice creak on chill, rising hum while charges fill | Polish |
| Poses (atlas, old pack) | staff 4, idle 4, walk 6, attack 6, orb 4, cast 4, charge 4, death 5, rest 6 | **Rebuild** to CLASS_ANIM_SPEC (owner order: Warrior, Mage, Paladin); add hit 2, dash 4 | Rebuild |
| POSE_BY_ID | arcaneOrb → orb, chainLightning → staff, frostNova → cast, boneVolley → staff | keep mapping on new strips | Keep |

---

## 6. PALADIN — "Flame & Faith"

### 6.1 Identity
| Field | Value (code) | Tag |
|---|---|---|
| Fantasy | Zealot of the white spire: hammer, shield, banner, holy fire | Keep |
| Role | `melee`; armored zealot / sustain bruiser | Keep |
| Armor / weapons | heavy only · `1h_mace` + `shield` | Keep |
| Stats | HP 260 · speed 128 · scalar dmg 1.08 / cd 0.96 | Keep |
| Affinity | radiant, fire, melee, aoe, shield | Keep |
| Colours (code) | `#d8433a` (crimson) · resource `#f0d27a` · aura `#ffd27a` | Polish → gold primary (§9.4) |
| Unlock | in code: free; DECISIONS 2026-12-11: "Hunter replaces Paladin at launch; Paladin is the first unlock and the spell-FX showcase" | **OWNER DECIDES** (§11) |

### 6.2 Resource — Zeal
| id | max | gains | burst | Tag |
|---|---|---|---|---|
| `zeal` | 5 | +1 every 4th cast · +1 per block (barrier) | **Zealotry**: next ability Multi-Casts (extraCasts 1) and drops Hallowed Ground at 60 % | Keep |

### 6.3 Movement & manuals
| id | name | unlock | cd | dist | dur | invuln | dmg | control | width | Tag |
|---|---|---|---|---|---|---|---|---|---|---|
| `charge` (shared) | Charge | Lv 0 | 5 | 230 | 0.18 | 0.18 | 24 | 0.6 | 34 | **Polish** → PROPOSED own id `radiantCharge` (same numbers, gold trail, leaves 1 s of Hallowed Ground at 40 % at the end) |
| `vindicationSprint` | Sprint | Lv 5 | 4.5 | 0 | 2.0 | 0 | 0 | 0.65 | 0 | Polish (rename "Zealous Stride"; "Sprint" is generic) |
| `sentinelBarrier` | Barrier | Lv 10 | 6 | 0 | 6 | 0 | 0 | 0 | 0 | Keep (blocks one hit, pulse r84 dmg 18 + armor×0.35) |
| `inquisitionBlind` | Blind | Lv 15 | 6 | 0 | 0 | 0 | 18 | 1.0 stun | 150 | Keep |

### 6.4 Abilities (code)
| id | name | slot | kind | spd | tags | cd | dmg | rng | arc | n | dur | rad | raw | levelText (promised) | Tag |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `zealotStrike` | Zealot's Strike | starter (Vind) | strike | atk | radiant, melee | 0.95 | 30 | 84 | 0.55 | – | – | 48 | 31.6 | +30 % · 15 % faster · +30 %, wider splash · 20 % faster | **Rebuild** (no level effects) |
| `purgingFlame` | Purging Flame | starter (Inq) | cone | spell | fire, radiant, aoe | 1.9 | 21 | 112 | 0.95 | – | – | – | 11.1 | +30 % · wider, longer · 20 % faster · +35 %, wider | Rebuild |
| `judgment` | Judgment | starter (Sent) | orb | spell | radiant, projectile | 3.2 | 9 | 90 | – | 1 | 4 | 70 | 2.8 | +30 % smite · bigger radius · +1 hammer · +40 % life | Rebuild |
| `hallowedGround` | Hallowed Ground | extra | trail | spell | radiant, aoe, dot | 0.32 | 11 | 0 | – | – | 2.5 | 32 | 34.4 | +30 % · wider · +40 % dur · +30 % | Rebuild |
| `blessedBanner` | Blessed Banner | extra | shout | spell | radiant, aoe | 7 | 12 | 130 | – | – | 4 | – | 1.7 | +25 % r · +40 % dur · 20 % faster · +50 %, +25 % r | Rebuild |
| `brandOfFaith` | Brand of Faith | extra | cone | atk | fire, radiant, melee, dot | 2.6 | 10 | 115 | 0.7 | – | 4 | – | 3.8 | +30 % · wider · +50 % dur · 20 % faster | Rebuild |

**PROPOSED level effects (match the promised text 1:1, mirror Warrior/Mage siblings):**
```
zealotStrike:   [{damage:1.3},{cooldown:0.85},{damage:1.3,radius:1.25},{cooldown:0.8}]
purgingFlame:   [{damage:1.3},{range:1.15,arc:1.15},{cooldown:0.8},{damage:1.35,arc:1.12}]
judgment:       [{damage:1.3},{radius:1.25},{count:1},{duration:1.4}]
hallowedGround: [{damage:1.3},{radius:1.3},{duration:1.4},{damage:1.3}]
blessedBanner:  [{range:1.25},{duration:1.4},{cooldown:0.8},{damage:1.5,range:1.25}]
brandOfFaith:   [{damage:1.3},{arc:1.25},{duration:1.5},{cooldown:0.8}]
```
Expect a large Paladin power jump (every L5 ability currently plays at L1 numbers); re-check scalar 1.08 after the fix. `initialUnlocks` = whole kit (Keep).

### 6.5 Specs (code)
| id | name | unlock | starter | manual | passive | hooks | Tag |
|---|---|---|---|---|---|---|---|
| `spec_vindication` | Vindication | Lv 0 | zealotStrike | vindicationSprint | Crits call down a Judgment (60 %, 0.7 s ICD) | onCrit judgment 0.6/0.7 | Keep |
| `spec_sentinel` | Sentinel | Lv 5 | judgment | sentinelBarrier | Shield armor +25 %, thorns +50 %, hit → −0.25 s Judgment cd (0.5 s ICD) | shieldArmorPct 0.25; thornsMult 0.5; onHurtCdr | Keep |
| `spec_inquisition` | Inquisition | Lv 15 | purgingFlame | inquisitionBlind | Burns & bleeds +35 %; kill heals 0.5 % | dotTickRateMult 1.35; onKillHealPct 0.005 | Keep |

Note: classes.ts lists specs in order Vindication, Sentinel, Inquisition → Sentinel is spec 2 (Lv 5), Inquisition spec 3 (Lv 15). talentTrees.ts lists Inquisition before Sentinel (display only). Keep.

### 6.6 Spec Synergies (code)
| id | pair | rules | Tag |
|---|---|---|---|
| `syn_bastion` Hammer of the Bastion | Vind + Sent | cast Judgment: +3 % armor & +1.5 % crit 5 s ×6 (0.2); crit: +3 % armor (0.7) | Keep |
| `syn_verdict` Searing Verdict | Vind + Inq | crit: nova r70 dmg 10 burn (0.5); kill burn/bleed: all cd −0.25 s (0.25) | Keep |
| `syn_pyre` Sanctified Pyre | Sent + Inq | dot ×(1+Def×0.8); kill: nova r130 dmg 8 ×(1+Def×2) burn (0.5) | Keep |

### 6.7 Talent trees (code)
| spec | T1 | T2 | Capstone | Tag |
|---|---|---|---|---|
| Vindication | Crushing Blow (ZS +35 %, 20 % slower) · Holy Splash (+50 % splash) · Second Blow (echo 0.12 s @50 %) | Righteous Verdict (crit Judgment 100 %) · Zeal Strike (3rd Strike → Brand) · Zeal Surge (crit +1 Zeal) | Wrath of the Spire (Zealotry + 5 Judgments @50 %) · Divine Hammer (5th Strike → 300 % smite, stun 1 s) | Keep; Polish rename capstone → "Spire's Reckoning" (F10) |
| Inquisition | Broad Wave (arc +40 %, range +25 %) · Twin Waves (reverse wave) · Cinder Edge (PF drops HG 40 %) | Searing Brand (DoT bonus 60 %) · Purging Pulse (4th spell → Banner 60 %) · Zealot's Feast (kill heal 1 %) | Pyre of the Faithful (Zealotry drops 3 HG) · Searing Ward (on HG: +20 % dmg taken 4 s) | Keep |
| Sentinel | Heavy Hammer (+35 %) · Twin Hammers (+1) · Consecrated Reach (+40 % r) | Retribution (hit → Judgment 50 %, 1.5 s) · Long Barrier (+50 % dur) · Mending Faith (Zeal fill heals 15 %) | Zealous Bulwark (shield 20 %, thorns ×2 5 s) · Immovable (still 1 s: −25 % dmg, Judgment +25 % speed) | Keep |

### 6.8 Fusions, enhancers
Fusions (5): sanctifiedShield, martyrsVow, wrathOfTheSpire, solarJudgment (+spireBolt), hallowedPyre (+cinderRing). **Missing:** 6th class pair — PROPOSED `bannerOfAsh` = blessedBanner + brandOfFaith: "Banner pulses re-brand every foe in range (+1 stack) and branded foes inside the banner take +15 %." Icons missing for solarJudgment, hallowedPyre.
Enhancers (4): dawnbreaker, martyrsCenser, oathkeepersPlate, beaconOfZeal. **Missing 1:** PROPOSED `pilgrimsLantern` "Hallowed Ground you stand on grants +15 % Haste."

### 6.9 Presentation
| Field | Baseline | Proposed / action | Tag |
|---|---|---|---|
| Signature | Zealotry Multi-Cast + Hallowed Ground drop | Clip: 5 Zeal → Zealotry → Wrath capstone 5 hammers rain gold light; the spell-FX showcase class | Keep |
| Motifs | crimson zealot, white spire sigil | white-gold plate, tower-shield with spire sigil, crimson banner cloth only as accent, halo of embers | Polish (colour call §9.4) |
| SFX | shared | bell-toll on Judgment, choir swell on Zealotry, anvil clang on block, fire whoosh on Purging Flame | Polish |
| Poses (atlas, old pack) | slam 6, cast 4, rest 4, overhead 4, charge 4, walk 6, attack 6, death 5, **idle 1** | **Rebuild** to CLASS_ANIM_SPEC; add idle 4, hit 2, dash 4 | Rebuild |
| POSE_BY_ID | judgment → overhead, blessedBanner/ironAegis → cast, purgingFlame/brandOfFaith → slam | keep | Keep |

---

## 7. HUNTER — "Fang, Bow & Snare"

### 7.1 Identity
| Field | Value (code) | Tag |
|---|---|---|
| Fantasy | Medium-armor archer who hunts with loyal beasts, piercing arrows or lethal traps | Keep |
| Role | code `caster` → **Polish to `ranged`** (F4); kiter / summoner / trapper | Polish |
| Armor / weapons | medium only · `bow` (2H, still allows `quiver` via `allowedOffhandOverrides`) | Keep |
| Stats | HP 210 · speed 140 · scalar 1.00 / 1.00 | Keep |
| Affinity | physical, poison, projectile, aoe, dot | Keep |
| Companions | `defaultCompanions: ['wolf', 'bear']` (cycled by pet index) | Keep |
| Colours (code) | `#5cd675` · resource `#7ee695` · aura `#6be888` | Polish (deepen to forest green so poison chartreuse stays distinct, §9.4) |
| Unlock | launch class (DECISIONS 2026-12-11) | Keep |

### 7.2 Resource — Focus
| id | max | gains | burst | Tag |
|---|---|---|---|---|
| `focus` | 5 | +1 every 4th cast | **Eagle's Eye**: 5 s +25 % Crit Chance; next shot fires 3 times (extraCasts 2) | Polish (rename burst "Hawk's Patience" or "Keen Sight": "Eagle Eye" is a WoW Hunter spell name) |

### 7.3 Movement & manuals
| id | name | unlock | cd | dist | dur | invuln | dmg | control | width | Tag |
|---|---|---|---|---|---|---|---|---|---|---|
| `disengage` | Disengage | Lv 0 | 4.5 | 200 | 0.16 | 0.35 | 0 | 0 | 0 | Polish (WoW name; rename "Backleap"; leaps away from nearest enemy within 260) |
| `packRush` | Pack Rush | Lv 5 (Beastmaster) | 5 | 0 | 2.0 | 0 | 0 | 0.30 | 0 | Keep (sprint + pets reset bite and lunge 60 % toward target) |
| `disengage` (dup) | — | Lv 10 (Marksman) | — | — | — | — | — | — | — | **Missing**: PROPOSED `volleyStep` "Volley Step": cd 5, dist 150, dur 0.14, invuln 0.25, dmg 18, control 0, width 0; sidestep that fires 5 arrows (aimedShot proxy @40 %) back along the path |
| `trapRoll` | Trap Roll | Lv 15 (Trapwright) | 5 | 170 | 0.16 | 0.25 | 0 | 0 | 0 | Keep |

### 7.4 Abilities (code)
| id | name | slot | kind | spd | tags | cd | dmg | rng | n | prc | dur | rad | raw | L2 · L3 · L4 · L5 | Tag |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `companionHound` | Companion Hound | starter (BM) | summon | atk | physical, melee | 1.0 bite | 22 | 260 | 1 | – | – | – | 22.0×inherit | dmg×1.25 · cd×0.85 · dmg×1.3 · cd×0.8 | Keep |
| `aimedShot` | Aimed Shot | starter (MM) | lance | atk | physical, projectile | 1.25 | 30 | 560 | 1 | 2 | – | – | 24.0 | dmg×1.25 · +2 prc · +1 · cd×0.8 | Keep |
| `snareTrap` | Snare Trap | starter (Trap) | trap | atk | physical, aoe | 3.2 | 24 | 200 | 1 | – | 2.0 (read as arm time, F3) | 68 | 7.5 | dmg×1.3 · rad×1.25 · +1 · cd×0.8 | Rebuild (arm time) |
| `multiShot` | Multi-Shot | extra | volley | atk | physical, projectile | 1.6 | 15 | 440 | 4 | 1 | – | – | 37.5 | +2 · dmg×1.25 · +1 prc · cd×0.8 | Polish (raw highest in game; fine for fan spread, watch) |
| `serpentSting` | Serpent Sting | extra | lance | atk | poison, projectile, dot | 1.35 | 16 | 500 | 1 | 1 | 4 poison | – | 11.9 | dmg×1.3 · +1 · dur×1.4 · cd×0.8 | Polish (WoW name; rename "Viper Barb"; poison = 45 % of hit/s per stack, 5 stacks) |
| `explosiveShot` | Explosive Shot | extra | fireball | atk | fire, projectile, aoe | 2.0 | 24 | 460 | 1 | – | 2 burn | 76 | 12.0 | dmg×1.25 · rad×1.25 · +1 · cd×0.8 | Keep (name generic; OK) |

`initialUnlocks` = whole kit (Keep).

### 7.5 Specs (code)
| id | name | unlock | starter | manual | passive | hooks | Tag |
|---|---|---|---|---|---|---|---|
| `spec_beastmaster` | Beastmaster | Lv 0 | companionHound | packRush | Hound inherits 60 % dmg, 50 % HP, armor DR, crit & haste; returns in 10 s | petBaseConfig {0.60, 0.50, 10, 1} | **Polish** → owner decision 75 % HP, 12 s (§7.8) |
| `spec_marksman` | Marksman | Lv 5 | aimedShot | disengage (dup) | Lone Wolf: +30 % dmg, +1 pierce on arrows with no living pet | noPetBonus {0.30, 1, projectile} | Polish (needs own manual; "Lone Wolf" is a WoW talent name → "Solitary Draw") |
| `spec_trapwright` | Trapwright | Lv 15 | snareTrap | trapRoll | Traps stun 0.8 s; stunned enemies take +20 % | trapStunSec 0.8; statusDamage stun 0.2 | Keep |

### 7.6 Talent trees (code) + value fixes
| spec | T1 | T2 | Capstone | Tag |
|---|---|---|---|---|
| Beastmaster | Second Hound (+1 pet, −15 % inherit) · Alpha Hound (1 pet, 90 % dmg, 70 % HP, ×1.25 size) · Rending Bite (pet bleed) | Hunter's Command (5th shot → pet slam 150 %) · Pack Tactics (+8 % crit per pet) · Fast Recall (respawn 4 s) | Stampede (burst summons 3 beasts 6 s @45 %) · Spirit Bond (pet alive −15 % dmg taken; on death +20 % 5 s) | Keep (absolute pet fields are correct) |
| Marksman | Piercing Barb (+2 prc) · Heavy Draw · Twin Shot (+1 arrow) | Chain Shot (crit → Multi-Shot 60 %) · Steady Aim (still 1 s: +20 %) · Hunter's Mark (first hit marks, +15 % 6 s) | Kill Zone (burst: 5 shots crit + pierce all) · Sniper's Patience | Rebuild values (below) |
| Trapwright | Wider Snare · Double Trap (2 traps 90 px) · Fast Arming | Mine Roll (trap at roll start & end) · Burning Residue (3 s fire ground @45 %) · Lingering Snare (50 % slow 3 s) | Minefield (burst drops 6 traps r130) · Chain Detonation (120 px chain, +30 %/link) | Rebuild values (below) |

**Value fixes (delta convention):**

| node | code | engine result today | intended | fix |
|---|---|---|---|---|
| heavy_draw | damageMul 1.40, cooldownMul 1.25 | ×2.40 dmg, ×2.25 cd | +40 %, 25 % slower | damageMul 0.40, cooldownMul 0.25 |
| snipers_patience | cooldownMul 1.30 | ×2.30 cd | 30 % slower | cooldownMul 0.30 |
| wider_snare | radiusMul 1.40 | ×2.40 radius | +40 % | radiusMul 0.40 |
| fast_arming | cooldownMul 0.80, trapArmMul 0.333 | cd ×1.80 (slower!) | cd 20 % shorter, arm 0.6→0.2 s | cooldownMul −0.20; keep trapArmMul; fix F3 base arm 0.6 |

Also "Hunter's Mark" is a WoW ability name → rename "Quarry Mark".

### 7.7 Spec Synergies (code) — thin
| id | pair | code rules | description promises | Tag |
|---|---|---|---|---|
| `syn_predatorpack` Predator Pack | BM + MM | crit: +8 % haste 4 s ×3 (0.6) | "Hound attacks mark targets; projectile crits trigger a frenzy" (no marking) | Polish |
| `syn_huntinggrounds` Hunting Grounds | BM + Trap | kill: all cd −0.2 s (0.4) | "Kills near your pack … pulse a toxic shockwave" (no shockwave) | Polish |
| `syn_ambush` Deadly Ambush | MM + Trap | crit on stunned: nova r75 dmg 14 (0.5) | matches | Keep |

PROPOSED second rules (existing schema only): Predator Pack add `{ on:'hit', needs:['bleed'], icd:0.8, do:[{kind:'buff', key:'predMark', stat:'crit', amount:0.02, duration:4, maxStacks:5}] }` and reword to "Crits build Haste; hits on bleeding prey build Crit." Hunting Grounds add `{ on:'kill', needsAny:['poison','stun'], icd:0.6, do:[{kind:'nova', at:'enemy', radius:90, damage:12, apply:'poison', color:'#9be34a'}] }`.

### 7.8 Companion (code vs owner decision)
| Field | Code | Owner decision 2026-12-17 | Action | Tag |
|---|---|---|---|---|
| Leash | none; pet picks targets within 320 of the **hero** (`query(px,py,320)`) and otherwise follows to (px−28, py) | 320 u leash | Add hard leash: if pet–hero > 320, drop target and return (speed ×1.5); never chase beyond | Polish |
| HP | hpInherit 0.50 × CompanionDef.hpMul (wolf 1.0, bear 1.45), min 20 | 75 % of hero Max HP | petBaseConfig.hpInherit 0.75 (bear stays ×1.45 → 109 %; **OWNER DECIDES** whether 75 % is after or before the bear multiplier; recommend: 75 % is the wolf/base, bear keeps its ×1.45 tank identity) | Polish |
| Respawn | 10 s (Fast Recall 4 s) | 12 s | petRespawnSec default 12; Fast Recall 5 s (keep the 58 % cut) | Polish |
| Damage | inherits 0.60 × companion damageMul (wolf 1.0, bear 1.25); bite cd = ability cd / (1+haste) × attackCdMul (wolf 0.9, bear 1.2) | — | Keep | Keep |
| Damage taken | contact damage × (1 − hero armorDr) | ACTS_CONCEPT idea: 30 % AoE DR | Keep for now | Keep |
| Targeting | score = tier×40 − dist×0.35, tier boss 10 / elite 5 / hexer 3 / else 1 | — | Keep | Keep |
| Roster | wolf "Timber Wolf" h44 r14 speed ×1.24 · bear "War Bear" h58 r18 speed ×1.02 | Wolf/Bear | Keep | Keep |

**Known Hunter art/render issues (owner list):**

| Issue | Cause found in code | Fix spec | Tag |
|---|---|---|---|
| Wolf draws over/under the hero wrongly | Renderer draws all enemies, then all pets, then the hero in fixed passes (renderer.ts L1412 / L1442 / L1503); no y-sort, and the idle follow point is (px−28, py), the same row as the hero, so sprites overlap | One y-sorted draw list for enemies + pets + hero keyed on foot-y; idle follow point behind the hero relative to facing (−faceX×30, +8); pet never closer than 22 u to hero centre | Rebuild |
| Thick outline | `drawOutline(..., sim.cls.color, 0.8, 0.85)` is applied to every hero; Hunter's bright green at 0.85 alpha reads heavy, and `ART_HEIGHT.hunter` is missing (44 fallback) | Outline 1 px, alpha 0.5, colour = darkened class colour; add `ART_HEIGHT.hunter = 44` explicitly after the new strip lands; pets get no outline | Polish |
| Empty level-up icons | Ability icons exist (96 px, verified). Empty slots come from: poison tag not in `TAG_ICON` (F9); Fusion ids `packAmbush`, `pinnedPrey` have no icon or alias; `disengage`/`packRush`/`trapRoll` not in `MEDALLION_IDS` (render as squares) | Add `poison: 'tag_poison_droplet'` (and give `dot` its own icon); draw 5 Hunter Fusion icons; add Hunter manuals to `MEDALLION_IDS`; verify on device | Polish |

### 7.9 Fusions, enhancers
Fusions (5): packAmbush, pinnedPrey, venomousVolley, explosiveSnare, alphaPredator — **all 5 are class pairs; Missing:** 1 class pair + both neutral pairs fail CLASS_KIT shape (4 class + 2 shared). PROPOSED: replace nothing; add `barbedVolley` = multiShot + boneVolley ("Multi-Shot arrows splinter on kill into 2 bone shards") and `venomHex` = serpentSting + leySnare ("Ley-Snare pulls poisoned foes harder and adds 1 poison stack per second"). Result 7; acceptable.
Enhancers (2): serpentFang, hawkEye. **Missing 3** — PROPOSED: `packleadersTorc` "Your pets' bites have +10 % crit and slain pets return 4 s sooner"; `trappersLedger` "Traps re-arm once after detonating (50 % damage)"; `windcutterString` "Aimed Shot gains +1 pierce per 2 enemies already hit (max +3)".

### 7.10 Presentation
| Field | Baseline | Proposed / action | Tag |
|---|---|---|---|
| Signature | Focus burst triple shot; Stampede capstone | Clip: Backleap out of a pack → Focus burst triple Aimed Shot pierces a line → wolf finishes the elite | Keep |
| Motifs | leather, bow, hounds | forest-green leather + bone toggles, recurve bow with antler tips, fur mantle, quiver of fletched arrows; beasts with ley-blue eyes (Ash-Fang lore) | Polish |
| SFX | shared `swing`, `arcane` (lance) | bowstring thrum + arrow whistle, trap snap (metal), wolf growl/bite, bear huff | Polish |
| Poses (atlas) | hunter: idle 4, walk 6, attack 6, cast 4, death 5; wolf/bear: walk 4, attack 4, idle 1 | per owner order Hunter polish first: full CLASS_ANIM_SPEC set (add hit 2, dash 4, death 6); optional sig1 (triple-draw), rest 4; pets: idle 4, hit 2, death 4 | Polish / Missing |
| POSE_BY_ID | none | `hunter: { snareTrap:'cast', companionHound:'cast' }`, kind `trap` → cast, `summon` → cast, `lance`/`volley`/`fireball` → attack | Missing |
| Spec art | spec_* emblems exist; `specart_beastmaster/marksman/trapwright.webp` missing | draw 3 | Missing |
| Talent icons | `tal_hunter_*` missing (other classes have 9) | draw 9 or retire the tal_ set (trees use stat icons) | **OWNER DECIDES** (recommend retire: spec trees use `icon` keys like `crit`, `haste`) |

---

## 8. ROGUE — "Venom, Shade & Steel" (complete PROPOSED kit)

Everything in this section is **PROPOSED**. Owner-fixed inputs: medium armor; `1h_dagger` + `tome`; second dagger (dual-wield) at Spec 3; shares the `poison` tag with the Hunter's Serpent Sting; class colour purple/black with poison green. Names and look are original (no WoW ability, spec or resource names).

### 8.1 Identity
| Field | Value | Notes |
|---|---|---|
| Fantasy | A cutpurse-alchemist from the Concordat's own archive: keeps a chained ledger of poisons (the tome), fights close with a crescent dagger, vanishes into ley-smoke | Tome = poison ledger; explains the offhand |
| Title / flavor | "Venom, Shade & Steel" · "Fast, fragile up close and cruel at the edges. Every cut is an invoice." | |
| Role | `melee` (Campfire); skirmisher / DoT assassin | Only medium-armor melee |
| Armor / weapons | `armorFamily: 'medium'`, allowed `['medium']` · mainhand `['1h_dagger']` · offhand `['tome']` · `specWeaponUnlocks: { spec_duskblade: { mainhandTypes: ['1h_dagger'], allowDualWield: true } }` | Mage shares dagger + tome; gear is shared anyway |
| Stats | `maxHp: 200` · `speed: 148` (fastest) · scalar `{ hpMul: 1.0, damageMul: 1.15, cooldownMul: 0.95 }` | Between Hunter (1.0) and Warrior (1.30); melee in medium armor earns a premium |
| Affinity | `['physical', 'poison', 'shadow', 'melee', 'dot']` | First class to own `shadow` |
| Colours | color `#7b3fc4` (bruise purple) · resourceColor `#9be34a` (poison chartreuse) · auraColor `#4a2380`; ink `#16101f` | §9.4 |
| Unlock | **OWNER DECIDES** (§11) | |

### 8.2 Resource — Malice
```ts
resource: {
  id: 'malice', name: 'Malice', max: 5,
  gains: [
    { on: 'cast', tag: 'melee', every: 2, amount: 1 },
    { on: 'cast', tag: 'poison', every: 3, amount: 1 },
  ],
  burst: {
    name: 'Black Bloom',
    description: '4s of +20% Crit Chance and +15% Move Speed; your next ability casts twice.',
    duration: 4,
    statBonuses: { critChance: 0.20, moveSpeed: 0.15 },
    nextCast: { extraCasts: 1 },
  },
},
```
Balance: Eagle's Eye gives 5 s +25 % crit + 2 extra casts at the same fill rate (every 4th cast, max 5 ≈ 20 casts); Malice fills ~25-30 % faster on a melee build and pays less (4 s, +20 %, 1 extra cast). Schema-only, no engine work.

### 8.3 Movement & manuals
| id | name | unlock | cd | dist | dur | invuln | dmg | control | width | behaviour | Engine |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `veilDash` | Veil Dash | Lv 0 (class) | 4.5 | 190 | 0.16 | 0.30 | 14 | 3 (poison s) | 34 | dash through enemies (charge path); each enemy passed takes dmg + 1 poison stack | [New] branch: charge path + `applyPoison` |
| `miasmaRoll` | Miasma Roll | Lv 5 (Venomwright) | 5 | 160 | 0.16 | 0.25 | 10 (cloud dps) | 3 (cloud s) | 70 | roll; leaves a poison cloud zone at the start | [New] zone kind `miasma` (copy `pyre` zone, poison) |
| `nightCloak` | Night Cloak | Lv 10 (Shadewalker) | 9 | 0 | 2.5 | 0 | 22 (exit burst) | 0.6 daze | 110 | 2.5 s: enemies lose you (no contact damage, projectiles still hit), +30 % move speed; ends early on manual re-press or timeout with an Umbral burst r110 | [New] branch (reuse `sprintTime` + contact skip flag) |
| `ghostLunge` | Ghost Lunge | Lv 15 (Duskblade) | 6 | ≤260 | 0.12 | 0.30 | 30 | 0 | 0 | blink behind the highest-tier enemy within 260 (boss > elite > hexer); next Twin Fang always crits | [New] branch (blink path + target pick + 1-cast `alwaysCrit`) |

### 8.4 Abilities (6, ids final)
| id | name | slot | kind | spd | tags | cd | dmg | rng | arc | n | prc | dur | rad | raw | Engine |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `blightDagger` | Blight Dagger | starter (Venomwright) | lance | atk | poison, projectile, dot | 1.2 | 14 | 480 | – | 1 | 1 | 4 poison | – | 11.7 | poison on hit via `s.src` like serpentSting (generalise to an `appliesPoison` flag) |
| `umbralBurst` | Umbral Burst | starter (Shadewalker) | nova | spell | shadow, aoe | 3.0 | 18 | 115 | – | – | – | 1.0 (L4 daze 0.4 s) | – | 6.0 | nova kind; rankBonus → stun 0.4 (as Thunder Clap) |
| `twinFang` | Twin Fang | starter (Duskblade) | strike | atk | physical, melee | 0.7 | 24 | 80 | 0.5 | – | – | – | 36 | 34.3 | strike kind; no engine work |
| `ricochetKnife` | Ricochet Knife | extra | chain | atk | physical, projectile | 2.2 | 15 | 260 | – | 3 | – | – | 120 | 20.5 | chain kind; no engine work |
| `vialToss` | Vial Toss | extra | fireball | spell | poison, projectile, aoe, dot | 2.2 | 18 | 320 | – | 1 | – | 3 poison | 60 | 8.2 | fireball kind applies burn today → [New] `status: 'poison'` override on AbilityDef |
| `caltropScatter` | Caltrop Scatter | extra | trail | atk | physical, bleed, aoe, dot | 0.45 | 7 | 0 | – | – | – | 3 | 26 | 15.6 | trail kind → [New] zone kind `caltrop` (bleed 1 stack + 25 % slow) |

Level effects (same shape as siblings):
```ts
blightDagger:   [{ damage: 1.3 }, { count: 1 }, { duration: 1.4 }, { cooldown: 0.8 }],
umbralBurst:    [{ range: 1.25 }, { damage: 1.3 }, { cooldown: 0.85, rankBonus: true }, { range: 1.25, damage: 1.3 }],
twinFang:       [{ damage: 1.3 }, { cooldown: 0.85 }, { damage: 1.3, radius: 1.25 }, { cooldown: 0.8 }],
ricochetKnife:  [{ count: 1 }, { damage: 1.25 }, { count: 1, radius: 1.25 }, { count: 1, cooldown: 0.85 }],
vialToss:       [{ damage: 1.25 }, { radius: 1.3 }, { count: 1 }, { cooldown: 0.8 }],
caltropScatter: [{ damage: 1.3 }, { radius: 1.3 }, { duration: 1.4 }, { damage: 1.3 }],
```
levelText: blightDagger `['+30% damage', '+1 dagger', 'Poison lasts 40% longer', 'Throws 20% faster']` · umbralBurst `['+25% radius', '+30% damage', 'Bursts 15% faster, dazes briefly', '+25% radius, +30% damage']` · twinFang `['+30% damage', 'Strikes 15% faster', '+30% damage, wider splash', 'Strikes 20% faster']` · ricochetKnife `['+1 bounce', '+25% damage', '+1 bounce, longer bounces', '+1 bounce, throws 15% faster']` · vialToss `['+25% damage', 'Bigger splash', '+1 vial', 'Throws 20% faster']` · caltropScatter `['+30% damage', 'Wider caltrops', 'Caltrops last 40% longer', '+30% damage']`.
`initialUnlocks`: all 6 (no Blood Altar secrets yet, like Paladin/Hunter). Colours/glyphs: TF `#d9d2e8`, BD `#9be34a`, UB `#7b3fc4`, RK `#c9c2d6`, VT `#7fe04a`, CS `#a89cb8`.

Balance read (×class scalar): Twin Fang 34.3 × 1.15 = 39 vs Heroic Strike 37.6 × 1.30 = 49 and Zealot's Strike 31.6 × 1.08 = 34 → Rogue melee sits between, with a smaller splash (36 vs 52/48) and medium armor. Blight Dagger direct 11.7 vs Serpent Sting 11.9 with faster stacking. Umbral Burst 6.0 vs Thunder Clap 4.7 / Frost Nova 5.0 with no slow/chill until L4. Ricochet Knife 20.5 vs Chain Lightning 27.3 (Rogue gets physical/bleed synergies instead).

Poison rules (shared with Hunter): poison = 45 % of the applying hit per second per stack, max 5 stacks (`poisonEnemy`), ticks every 0.5 s, boosted by `tagDamage.poison`. Hunter and Rogue use the **same** poison status and colour; neither class may get a "poison does X more" passive that the other lacks without a reason (Venomwright gets +3 stacks; Hunter's serpentFang enhancer +20 %).

### 8.5 Specs
| order | id | name | unlock | starter | manual | passive | hooks |
|---|---|---|---|---|---|---|---|
| 1 | `spec_venomwright` | Venomwright | Lv 0 | blightDagger | miasmaRoll | Poison stacks to 8 instead of 5; poisoned enemies take +15 % damage | `statusDamage: { status: 'poison', bonus: 0.15 }`, [New] `poisonMaxStacksAdd: 3` |
| 2 | `spec_shadewalker` | Shadewalker | Lv 5 | umbralBurst | nightCloak | Getting hit releases an Umbral Burst at 60 % (1.5 s limit); each kill heals 0.4 % Max HP | `onHurt: { abilityId: 'umbralBurst', scale: 0.6, icd: 1.5 }`, `onKillHealPct: 0.004` |
| 3 | `spec_duskblade` | Duskblade | Lv 15 | twinFang | ghostLunge | Wields a second dagger. +10 % Crit Chance; every 3rd melee cast also throws a Ricochet Knife at 80 % | `statBonuses: { critChance: 0.10 }`, `everyNthCast: { n: 3, tag: 'melee', abilityId: 'ricochetKnife', scale: 0.8 }`; weapon unlock dual-wield |

**OWNER DECIDES:** "dual-wield at Spec 3" = (a) only while Duskblade is active (code-native `specWeaponUnlocks` keyed by spec id, like Fury), or (b) for the whole class from Lv 15. Recommend (a): it matches the engine and the Fury precedent, and gives Duskblade a visible identity.

### 8.6 Spec Synergies (existing rule schema only)
```ts
{ id: 'syn_septic', name: 'Septic Edge', specs: ['spec_venomwright', 'spec_duskblade'], color: '#9be34a',
  description: 'Crits on poisoned foes burst into venom and sharpen your next cuts.',
  rules: [
    { on: 'crit', needs: ['poison'], icd: 0.5, do: [{ kind: 'nova', at: 'enemy', radius: 70, damage: 14, apply: 'poison', color: '#9be34a' }] },
    { on: 'crit', icd: 0.4, do: [{ kind: 'buff', key: 'septic', stat: 'crit', amount: 0.015, duration: 4, maxStacks: 6 }] },
  ] },
{ id: 'syn_creepingdusk', name: 'Creeping Dusk', specs: ['spec_venomwright', 'spec_shadewalker'], color: '#6a3fb0',
  description: 'Poisoned kills spread venom; taking a hit flings a free Vial Toss.',
  rules: [
    { on: 'kill', needsAny: ['poison'], icd: 0.4, do: [{ kind: 'nova', at: 'enemy', radius: 90, damage: 10, apply: 'poison', color: '#7fe04a' }] },
    { on: 'hurt', icd: 2, do: [{ kind: 'cast', abilityId: 'vialToss', scale: 0.6 }] },
  ] },
{ id: 'syn_blackout', name: 'Blackout', specs: ['spec_shadewalker', 'spec_duskblade'], color: '#3a1f63',
  description: 'Umbral Burst shaves your cooldowns; crits build Haste.',
  rules: [
    { on: 'cast', abilityId: 'umbralBurst', icd: 1, do: [{ kind: 'cdr', seconds: 0.3 }] },
    { on: 'crit', icd: 0.5, do: [{ kind: 'buff', key: 'blackout', stat: 'haste', amount: 0.03, duration: 3, maxStacks: 5 }] },
  ] },
```
Note: `SynStatus` already includes `poison`; no schema change.

### 8.7 Talent trees (outline, deltas per §1 convention)
| spec | T1 (3) | T2 (6) | Capstone (10) |
|---|---|---|---|
| Venomwright | **Virulent Edge** BD +30 %, 20 % slower `{blightDagger:{damageMul:0.3,cooldownMul:0.2}}` · **Split Blade** +1 dagger, −25 % `{countAdd:1,damageMul:-0.25}` · **Lingering Toxin** poison +50 % dur [New] `poisonDurationMul: 0.5` | **Plague Cadence** every 4th poison cast → Vial Toss 70 % `extraEveryNthCasts [{n:4,tag:'poison',abilityId:'vialToss',scale:0.7}]` · **Toxic Harvest** poison spreads on death r110 [widen] `spreadStatusOnDeath {status:'poison'}` · **Venom Rush** Malice gains faster `resourceGainMod {everyDelta:-1}` | **Black Bloom Plague** burst also flings 4 vials @60 % `resourceBurstMod.bonusProjectiles {vialToss,4,0.6}` · **Necrotic Ledger** poison ticks can crit [New] `dotCanCrit: 'poison'` |
| Shadewalker | **Wide Dusk** UB +35 % r `{radiusMul:0.35}` · **Echoing Dark** UB repeats 0.4 s @60 % `{echoDelay:0.4,echoScale:0.6}` · **Dazing Dark** UB stuns 0.4 s `{stunSec:0.4}` | **Shade Retort** thorns burst 100 %, 1.0 s `onHurtOverride {scale:1,icd:1}` · **Long Cloak** Night Cloak +40 % `dashMod {durationMul:0.4}` · **Caltrop Wake** manual drops caltrops at 150 % `dashArriveAbility {caltropScatter,1.5}` | **Eclipse** Black Bloom shield 15 % `absorbShieldOnBurst {pctMaxHp:0.15}` · **Last Light** death save 25 %, +25 % dmg 6 s `deathSave {healPct:0.25,damageBonus:0.25,damageDur:6}` |
| Duskblade | **Keen Fangs** TF +30 %, 20 % slower `{twinFang:{damageMul:0.3,cooldownMul:0.2}}` · **Reaving Arc** TF splash +50 % `{radiusMul:0.5}` · **Long Lunge** TF range +35 % `{rangeMul:0.35}` | **Throat Cut** execute <30 % +30 % `execute {0.3,0.3}` · **Glint Reflex** crit → Ricochet Knife 50 % (0.6 s) `extraOnCrits [{ricochetKnife,0.5,0.6}]` · **Cutthroat Tempo** crit +1 Malice `resourceOnCrit: 1` | **Thousand Cuts** Black Bloom: next TF hits 4× +30 %, armor break `abilityMultiHit {twinFang,4,0.3,4,0.2}` · **Ghost Edge** burst: next 4 casts crit `burstGuaranteedCrit {charges:4}` |
New hooks needed: `poisonMaxStacksAdd`, `poisonDurationMul`, `dotCanCrit`, widen `spreadStatusOnDeath.status` to include `'poison'`. All generic (Hunter can use them too).

### 8.8 Fusions (6: 4 class pairs + 2 shared)
| id | pair | effect |
|---|---|---|
| `toxicRiposte` | twinFang + blightDagger | Twin Fang hits on poisoned foes add +1 poison stack and deal +25 % |
| `glintCascade` | twinFang + ricochetKnife | Twin Fang crits throw a free Ricochet Knife; knives +2 bounces |
| `plagueVial` | blightDagger + vialToss | Vials leave a 3 s poison cloud (r60, 30 % dps); vials deal +30 % to poisoned foes |
| `duskSnare` | umbralBurst + caltropScatter | Umbral Burst scatters a ring of caltrops; caltrops daze 0.3 s (1 s ICD per enemy) |
| `graveSiphon` | umbralBurst + bloodLeech (neutral) | Blood Leech heals +2 per poisoned or dazed foe and dazes 0.3 s |
| `boneRicochet` | ricochetKnife + boneVolley (neutral) | Bone Volley shards ricochet once to a new foe; knives +15 % |

### 8.9 Enhancers (5, class-locked Legendary)
`nightglassFang` "Veil Dash leaves a 3 s poison cloud along its path." · `ledgerOfLastBreath` "Poisoned enemies burst on death for 20 % of their Max HP as poison splash." · `twilightSheath` "After your manual ability, your next 3 casts crit." · `cutpursesCoin` "Kills during Black Bloom extend it by 0.3 s (max +2 s)." · `widowsVial` "Poison ticks 25 % faster on elites and bosses."

### 8.10 Presentation
| Field | Proposed |
|---|---|
| Signature / showcase | **Black Bloom**: at 5 Malice the Rogue's shadow peels off as a violet-black double that mirrors the next ability (the extra cast), every poisoned enemy on screen flares chartreuse for 0.3 s. Duskblade clip: Ghost Lunge behind an elite → Black Bloom → Thousand Cuts 4-hit flurry with two daggers |
| Motifs | asymmetric half-mask (lower face), short hooded capelet with ragged black ribbons, bruise-purple leather with stitched ledger-page patches, chained ledger tome on the hip with three green glass vials, crescent "fang" dagger; second dagger worn reversed on the back until Duskblade |
| Avoid (originality) | no full face-wrap + twin-tip hood combo, no "combo point" pips, no energy bar, no WoW spell names (Backstab, Eviscerate, Vanish, Shadowstep, Fan of Knives, Garrote, Rupture, Envenom, Sprint) |
| SFX feel | short bright steel flicks, cloth snap on dash, glass vial pop + acid hiss, low whisper swell on Night Cloak, dry ticking for poison stacks, Black Bloom = inverted reverse-cymbal |
| Poses (CLASS_ANIM_SPEC from day one) | idle 4 · walk 6 · attack 6 (stab combo) · cast 4 (vial toss / tome flip) · dash 4 · hit 2 · death 6; optional `throw` 4 (daggers), `sig1` 4-6 (Black Bloom split), `sig2` 4-6 (dual flurry, Duskblade), `rest` 4 |
| POSE_BY_ID | `rogue: { blightDagger:'throw', ricochetKnife:'throw', vialToss:'cast', umbralBurst:'cast' }`; kind `strike` → attack; `trail` → none |
| Icons | 6 ability squares, 4 manual medallions, 6 Fusion squares, 3 `spec_*` emblems + 3 `specart_*`, `malice` resource symbol, `bannerRogue`, 5 enhancer gear-px |

---

## 9. Cross-class matrix

### 9.1 Identity
| | Warrior | Mage | Paladin | Hunter | Rogue (P) |
|---|---|---|---|---|---|
| Campfire role | melee | caster | melee | ranged (code: caster) | melee |
| Play role | bruiser, execute | AoE zoner, glass cannon | sustain bruiser, holy zones | kiter, pets/traps | skirmisher, DoT assassin |
| Armor | heavy | light | heavy | medium | medium |
| Weapon / offhand | 2H greatsword / – (Fury: dual 1H) | 1H dagger / tome | 1H mace / shield | bow / quiver | 1H dagger / tome (Duskblade: dual dagger) |
| HP · speed | 240 · 135 | 180 · 142 | 260 · 128 | 210 · 140 | 200 · 148 |
| Scalar dmg / cd | 1.30 / 0.85 | 0.78 / 1.10 | 1.08 / 0.96 | 1.00 / 1.00 | 1.15 / 0.95 |
| Resource (max) · fill | Fury 100 · melee cast +8, hurt +12 | Ley-Charges 4 · every 3rd spell | Zeal 5 · every 4th cast, block | Focus 5 · every 4th cast | Malice 5 · every 2nd melee, every 3rd poison |
| Burst | Bloodrage 4 s Haste/MS, cd reset | Ley-Surge ×3 cast, ½ refund | Zealotry multicast + HG | Focus burst 5 s crit, ×3 shot | Black Bloom 4 s crit/MS, ×2 cast |
| Class dash | Charge 230 (stun) | Blink 190 (chill) | Charge (shared) | Disengage 200 back | Veil Dash 190 (poison) |
| Range band | 80-130 | 90-540 | 84-130 | 200-560 | 80-480 |
| Primary statuses | bleed, stun, slow | burn, chill, freeze | burn (brand), stun, slow | poison, stun (traps), mark, bleed (pets) | poison, bleed, daze |

### 9.2 Damage-tag ownership (count of class-locked abilities carrying the tag; A = in affinityTags)
| tag | Warrior | Mage | Paladin | Hunter | Rogue (P) | Neutral |
|---|---|---|---|---|---|---|
| physical | 6 A | · | · | 4 A | 3 A | 2 |
| bleed | 1 A | · | · | · | 1 | 1 |
| fire | · | 2 A | 2 A | 1 | · | 1 |
| frost | · | 2 A | · | · | · | 1 |
| arcane | · | 2 A | · | · | · | 1 |
| radiant | · | · | 6 A | · | · | 1 |
| shadow | · | · | · | · | 1 A | 2 |
| poison | · | · | · | 1 A | 2 A | · |
| melee | 3 A | · | 2 A | 1 | 1 A | · |
| projectile | 1 | 4 A | 1 | 4 A | 3 | 3 |
| aoe | 3 A | 3 A | 3 A | 2 A | 3 | 5 |
| dot | 1 | 2 | 2 | 1 A | 3 A | 2 |
| shield | · | · | · | · | · | 1 (Paladin A) |
Gaps: `shield` has one neutral ability only; `bleed` has no affinity owner other than Warrior (Rogue caltrops add one); `shadow` gets its first owner with the Rogue. Hunter's `poison` affinity rests on a single ability today → Rogue makes the tag a real cross-class draft lane (and Hunter's Venomous Volley / serpentFang already key off poison).

### 9.3 Ability kind usage (engine behaviours)
| kind | Warrior | Mage | Paladin | Hunter | Rogue (P) |
|---|---|---|---|---|---|
| strike | heroicStrike | – | zealotStrike | – | twinFang |
| cone | cleave, rend | – | purgingFlame, brandOfFaith | – | – |
| nova | thunderClap | frostNova | – | – | umbralBurst |
| shout | battleShout | – | blessedBanner | – | – |
| axe / lance / volley | throwingAxe | iceLance | – | aimedShot, serpentSting, multiShot | blightDagger |
| fireball | – | fireball | – | explosiveShot | vialToss (poison) |
| orb | – | arcaneOrb | judgment | – | – |
| chain | – | chainLightning | – | – | ricochetKnife |
| trail | – | pyreTrail | hallowedGround | – | caltropScatter (bleed) |
| summon / trap | – | – | – | companionHound, snareTrap | – |

### 9.4 Identity colours (proposed; coordinate with the art bible)
| Class | code color / resource / aura | Proposed primary | Secondary / accent | Telegraph-safe? |
|---|---|---|---|---|
| Warrior | `#c8a46a` / `#d45238` / `#f07b3f` | blood red `#c8372d` | dark iron `#3a3d44`, ember `#f07b3f` | red is also the enemy-danger hue → hero aura must stay warm orange, never pure red rings |
| Mage | `#7f9cff` / `#3c78de` / `#9c7bff` | blue-violet `#7a6cff` | frost `#9fdcff`, fire `#f27a2e` | Keep |
| Paladin | `#d8433a` / `#f0d27a` / `#ffd27a` | gold `#e8b64a` | white `#fff2c2`, crimson banner `#b8322c` (accent only) | Keep |
| Hunter | `#5cd675` / `#7ee695` / `#6be888` | forest green `#4f9e5a` | bone `#d8cfb8`, amber trap `#e6b84c` | must not match poison chartreuse |
| Rogue | — | purple `#7b3fc4` + ink `#16101f` | poison chartreuse `#9be34a` | purple vs enemy caster violet (`#a676e0` Hexer) → Rogue VFX stay darker/desaturated; Hexer telegraphs stay bright lilac |
**Coordination with `01_ART_BIBLE.md` (written in parallel):** the bible agrees on Warrior red / Paladin gold (its hexes: Warrior Rage Red `#FF3B30`, Paladin Radiant Gold `#FFD23F`, Mage Ley Blue `#3D8BFF`, Hunter Wild Green `#3EE86A`) and the art-bible hexes win for art; the hexes above are the in-data `color` suggestions and should be set to the bible's values once approved. **Conflict:** the bible proposes Rogue = **Venom Teal `#19E6C1`** with shadow plum, and separate poison tints (Hunter `#64E66C`, Rogue teal). The owner brief for this file says Rogue = purple/black with poison green, and one shared poison status. **OWNER DECIDES:** Rogue signature colour. Rec: follow the owner brief (purple/black body + poison green accents), but take the bible's point that green must be told apart from the Hunter by hue: Rogue poison = chartreuse `#9be34a` (yellow-green), Hunter identity = forest/wild green, and one poison status tint for both classes (chartreuse) so the shared `poison` tag reads the same on every enemy.
**OWNER DECIDES:** Warrior red vs Paladin's current crimson. Recommend Warrior = red, Paladin = gold with crimson only on banner cloth; this means re-colouring the Paladin `color` field and "crimson zealot" flavour line ("A zealot of the white spire…").
**OWNER DECIDES:** unify the poison status colour for both classes as chartreuse `#9be34a` (today Serpent Sting `#64e66c` ≈ Hunter green). Recommend yes.

---

## 10. Campfire scaling rules

How classes present and grow at the Campfire as the roster goes from 4 to 5 (and later more).

| Rule | Baseline (code) | Proposed | Tag |
|---|---|---|---|
| Registry order | `CLASS_ORDER = Object.keys(CLASSES)`: warrior, mage, paladin, hunter | Launch order: warrior, mage, hunter, paladin, rogue (free first, unlockables last) | Polish |
| Role filter | All / roles present in data; today Melee + Caster | All / Melee / Ranged / Caster; Hunter → ranged; Rogue melee | Polish |
| Class selector | scrolling emblem bar (bust + XP ring + Lv), arrows ±140 px | Keep; at 5+ classes on 360 px width show 4 emblems and scroll; selected emblem centres | Keep |
| Locked class card | none (all classes playable) | bust desaturated + lock; tap opens "How to unlock" (play path) and, if sold, the price; never shows stats as locked | Missing |
| Class level curve | XP to next = round(60 + 35·lv + 12·lv^1.55); class XP = 25 % of Descent Score | Keep | Keep |
| Cumulative XP | Lv 1: 60 · Lv 5: 866 · Lv 10: 3 637 · Lv 15: 8 878 · Lv 25: 28 401 | Keep; show next milestone on the class card | Keep |
| What a level grants | unlocks only, no stats: spec 2 (5), manual 1 (5), manual 2 (10), spec 3 (15), manual 3 (15), Synergy (25) | Keep (power comes from gear, trees, Altar; levels give options) | Keep |
| Altar override | Altar rank 1/2/3 → spec 2 / spec 3 / Synergy for every class; planned node unlocks all manuals for all classes | Keep | Keep |
| Spec buttons | 3 spec buttons with art + info (bonus + starter); locked shows art, not tappable; spec 1 auto at Lv 1 | Keep; Synergy shows both selected specs' emblems joined | Keep |
| Tree cost per class | 3 specs × (3 + 6 + 10) = 57 Ley Gems for every tier of every tree; 5 classes = 285 | Keep; make the cost visible on the Altar tab | Keep |
| Gear | shared across classes, class rules via armor family / weapon types; no rarity level gates | Keep; armory greys items the selected class cannot equip | Keep |
| New class cost to engine | zero `classId` branches for data; small engine branches for new movement/ability behaviours (§1) | Keep goal; add MOVEMENT `behaviour` key | Polish |

---

## 11. Unlock / MTX status

Rule (owner 2026-12-17): MTX sells classes, cosmetics and QoL only, never power. No store or class lock exists in code; all 4 classes are playable.

| Class | Code | DECISIONS 2026-12-11 | Owner 2026-12-17 | Recommendation |
|---|---|---|---|---|
| Warrior | free | launch | launch | free |
| Mage | free | launch | launch | free |
| Hunter | free | launch (replaces Paladin) | launch | free |
| Paladin | free | first unlock, spell-FX showcase | launch | unlock by play (e.g. first Warden kill with any class) **or** buy as a shortcut |
| Rogue | — | — | launch | unlock by play (e.g. class Lv 10 on any class, or a Rogue secret in Act 1) **or** buy |

**OWNER DECIDES:** which of the 5 launch classes are free. Recommend 3 free (Warrior, Mage, Hunter) + Paladin and Rogue earnable by play with an optional purchase shortcut, so a bought class is never a power gate. Cosmetics per class: skins (palette + silhouette pieces), weapon glows, Campfire rest poses, death FX; QoL: extra loadout presets, extra stash pages (not reforge currency).

---

## 12. CLASS_KIT checklist status

Counts from CLASS_KIT §1-3 (updated: manuals Lv 0/5/10/15; "talent nodes" now 24 spec-tree nodes). ✔ done · ◐ partial · ✘ missing.

| Kit item (min) | Warrior | Mage | Paladin | Hunter | Rogue (P) |
|---|---|---|---|---|---|
| Class definition | ✔ | ✔ | ✔ (colour call) | ◐ role | ✘ |
| Resource + burst | ✔ | ✔ | ✔ | ◐ rename | ✘ (§8.2 ready) |
| 6 abilities | ✔ | ✔ | ◐ no level effects | ✔ | ✘ (§8.4 ready) |
| 3 specs (passive + starter + manual) | ✔ | ✔ | ✔ | ◐ Marksman manual dup | ✘ |
| 4 manuals (unique) | ✔ | ✔ | ◐ shares Charge | ◐ 3 unique | ✘ |
| 6 Fusions | ✔ 6 | ◐ 5 | ◐ 5 | ◐ 5 (0 shared) | ✘ |
| 3 Spec Synergies | ✔ | ✔ | ✔ | ◐ 2 thin | ✘ |
| 24 spec-tree nodes | ✔ | ✔ | ✔ | ◐ 4 bad values | ✘ |
| 5 enhancers | ✔ | ✔ | ◐ 4 | ◐ 2 | ✘ |
| Pose map (POSE_BY_ID) | ✔ | ✔ | ✔ | ✘ | ✘ |
| VFX hooks (~10) | ✔ | ✔ | ✔ | ◐ (verify vfx.ts) | ✘ |
| Master ref `masters/<cls>_master.png` | ✔ (master_warrior) | ✔ | ✔ | ✘ | ✘ |
| full / bust / camp webp | ✔ | ✔ | ✔ | ✔ | ✘ |
| Anim set (CLASS_ANIM_SPEC) | ✔ new set | ◐ old pack | ◐ old pack, idle 1 | ◐ no hit/dash | ✘ |
| 6 ability icons | ✔ | ✔ | ✔ | ✔ | ✘ |
| 4 manual medallions | ✔ | ✔ | ✔ | ◐ 3, not in MEDALLION_IDS | ✘ |
| Fusion icons | ◐ 4/6 | ◐ 3/5 | ◐ 3/5 | ✘ 0/5 (3 via alias) | ✘ |
| 3 spec emblems + 3 spec art | ✔ | ✔ | ✔ | ◐ emblems only | ✘ |
| Resource icon | ✔ fury | ✘ leyCharge | ✘ zeal | ✘ focus | ✘ |
| Banner | ✔ | ✔ | ✔ | ✔ | ✘ |
| tal_<cls>_* (9) | ✔ | ✔ | ✔ | ✘ | ✘ (OWNER DECIDES retire) |
| Signature SFX | ✘ | ✘ | ✘ | ✘ | ✘ |
Improvement (CLASS_KIT §Improvements, still valid): build `data/classKit.ts` + `tests/classKit.test.ts` so this table is generated and a class is "done" when the test is green.

---

## 13. Build order (follows owner order 2026-12-17: polish Hunter → Rogue → polish all → content)

1. Hunter: F2 values, F3 arm time, F4 role, companion 75 % / 12 s / 320 leash, y-sort draw list + follow offset, outline, icons (F9, Fusion, medallions), POSE_BY_ID, Marksman manual `volleyStep`, renames (WoW names), Spec Synergy second rules, 3 enhancers, CLASS_ANIM_SPEC strips (Gemini).
2. Rogue: data entries §8 → engine hooks (poison status override, caltrop/miasma zones, 4 movement branches, 4 generic hooks) → tests → art (Gemini, CLASS_ANIM_SPEC).
3. All classes: Paladin level effects (F1), starter unlock fix, missing Fusions/enhancers, colour pass, Mage/Paladin anim rebuild, resource icons, docs F11.

---

## 14. OWNER DECIDES (this file)

1. **Class colours:** Warrior red vs Paladin crimson. Rec: Warrior red; Paladin gold, crimson only on banner; rewrite the Paladin flavour line.
2. **Rogue colour + poison colour** (conflicts with 01_ART_BIBLE's Venom Teal): Rec: Rogue purple/black per owner brief; one chartreuse `#9be34a` poison tint for Hunter and Rogue.
3. **Free vs unlock classes at launch.** Rec: Warrior, Mage, Hunter free; Paladin + Rogue earnable by play, purchase as a shortcut only.
4. **Rogue dual-wield trigger:** only while Duskblade is active vs whole class from Lv 15. Rec: Duskblade only (Fury precedent).
5. **Companion HP 75 %:** before or after the bear ×1.45. Rec: 75 % is the base; bear keeps ×1.45.
6. **Hunter renames** of WoW-named pieces (Disengage, Eagle's Eye, Serpent Sting, Hunter's Mark, Lone Wolf). Rec: Backleap, Keen Sight, Viper Barb, Quarry Mark, Solitary Draw.
7. **`tal_<cls>_*` icon set:** draw for Hunter/Rogue or retire. Rec: retire (spec trees use stat icons).
8. **Paladin power after the level-effect fix:** accept the jump and re-tune scalar later, or ship the fix with scalar 1.08 → 0.95. Rec: ship the fix at 1.08, measure, then tune.
9. **Rogue spec order** (Venomwright Lv 0, Shadewalker Lv 5, Duskblade Lv 15). Rec: as written; dual-wield becomes the Lv 15 reward.
