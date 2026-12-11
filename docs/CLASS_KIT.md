# Class Kit: everything one class needs

Every class ships the same kit. Replace `<cls>` with the class id (e.g. `hunter`). Counts are minimums, taken from Warrior, Mage and Paladin as built.

## 1. Data (src/survivors/data)
| Piece | Count | Where |
|---|---|---|
| Class definition (name, title, flavour, role melee/ranged/caster, HP, defense, speed, affinity tags, colours) | 1 | classes.ts `CLASSES.<cls>` |
| Resource + burst (e.g. Fury) | 1 | classes.ts `resource` |
| Signature abilities: 3 starters + 3 extras | 6 | abilities.ts, `classId: '<cls>'` |
| Specs, each with a passive, a starting ability (one of the 6) and its own manual ability | 3 | classes.ts `specs` |
| Manual abilities: 1 class-themed movement ability (the only one selectable at start, e.g. Hunter leaps backwards) + 3 more unlocked by class level (Lv 5 / 18 / 22, CLASS_UNLOCK_MILESTONES) | 4 | classes.ts `dash` + each spec `dashId` |
| Fusions (in-run ability pairs; were "synergies"): 4 class pairs + 2 with shared abilities | 6 | synergies.ts |
| Spec Synergies: one per spec pair | 3 | specSynergies.ts |
| Class talent nodes (on top of the shared core) | 4 | talentTrees.ts |
| Class-locked Legendary enhancers | 5 | gear.ts |
| Pose map: which ability plays which animation | 1 | renderer POSE_BY_ID / POSE_BY_KIND |
| VFX entries: cast, flight and/or hit per ability + manual | 10 | vfx.ts |

Note: the Altar Tree will have an expensive account-wide node that unlocks every manual ability for every class (see DECISIONS 2026-12-11).

## 2. Hero art
| Asset id | What |
|---|---|
| `masters/<cls>_master.png` | Master reference (front 3/4, weapon baked in). Every other piece is drawn from it. |
| `heroes/<cls>_full.webp` | Menu showcase (Campfire, Armory) |
| `heroes/<cls>_bust.webp` | Portraits, nameplates, class thumbnails |
| `<cls>_idle` | 1-4 frames |
| `<cls>_walk` | 6 frames |
| `<cls>_attack` | 6 frames (default for any ability) |
| `<cls>_cast` | 4 frames (buffs, shouts) |
| `<cls>_slam` | 4-6 frames (ground AoE) |
| `<cls>_charge` | 4 frames (manual ability wind-up) |
| `<cls>_dash` | 4 frames (movement) |
| `<cls>_death` | 5 frames |
| `<cls>_sig1`, `<cls>_sig2` | 2 signature poses (Warrior march/whirl, Mage staff/orb) |
| `<cls>_rest` | Campfire idle (optional) |
Rules: magenta #FF00FF background, same height for every row, feet on one baseline, weapon baked in.

## 3. Icons (src/survivors/ui/icons, file name = id)
| Ids | Count | Style |
|---|---|---|
| each of the 6 ability ids | 6 | 96 px full-bleed spell square |
| each of the 4 manual ability ids | 4 | 96 px round medallion |
| each of the 6 Fusion ids | 6 | 96 px spell square |
| `spec_<spec>` emblems | 3 | 96 px medallion |
| resource id (e.g. `fury`) | 1 | 64 px symbol |
| `banner<Cls>` | 1 | class banner |
| `tal_<cls>_*` (might, vigor, tempo, stride, skin, pull, mastery, dash, keystone) | 9 | 64 px symbols |
| enhancer ids | 5 | 32 px gear-px |

## 4. FX and sound
- VFX clips for each ability: cast and/or flight + hit (on pure black, additive), reusing the shared vfx library where it fits.
- Sound: today sounds are shared by kind (cast, hit, nova...). Optional: one signature cast sound per class.

## Totals per class
About 33 data entries, 3 menu images + 1 master, 10+ sprite strips, 35 icons, about 10 VFX hooks.

## Improvements (proposed)
1. `data/classKit.ts`: a single checklist built from the class data, listing every id above.
2. `tests/classKit.test.ts`: fails with a readable "missing" list per class (an icon, a pose, a Fusion short of 6), so a new class is done when the test is green.
3. A DEV menu "Class Kit" screen showing each class's checklist with green/red marks.
4. A Gemini prompt template that takes the class id and spits out every art id in the right names, with the cut/pack step.
5. Items get the same treatment: ITEM_KIT (id, slot, rarity, icon, Req. Lv, stats, enhancer text, drop source).
