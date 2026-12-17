# 04 · ENEMIES — Master Spec (Dreadspire: The Ley-Vaults)

Status: master spec draft, 2026-12-17 (Hark). Owner: Zane.
Scope: every enemy type in code (Act 1 "The Prison"), elites, affixes, the Warden, formations and event enemies, plus **PROPOSED** gaps for a full Act 1 roster and Endless scaling.
Rule: code is the baseline; tags **Keep / Polish / Rebuild / Missing / PROPOSED**; owner calls marked **OWNER DECIDES:** with a recommendation. Numbers marked "code" are from commit `794c809`: `data/enemies.ts, acts.ts, balanceConfig.ts, secrets.ts, runEvents.ts`, `engine/sim.ts` (AI, kits, Warden), `canvas/renderer.ts` + `canvas/art/atlasData.ts` (art). Design sources: `docs/ACTS_CONCEPT.md` §1, §3; `SEEDED_RUNS_TACTICAL_AI_SPEC.md`; `TARGETING_AGITATION_SPEC.md`.

---

## 1. Baseline enemy systems (code)

| System | Value | Where | Tag |
|---|---|---|---|
| Enemy schema | `EnemyDef { kind, name, hp, speed, radius, contactDamage, xp, color, boss?, keepMin?, keepMax?, shotCooldown?, shotDamage? }` | enemies.ts | Polish (add `type`, `tier`, `sizeTier`, `act`) |
| Kinds | `thrall`, `stalker`, `hexer`, `warden` (4) | enemies.ts | Missing (roster, §6) |
| Run length | 600 s; Warden at 10:00; 4 waves of 2:30 | enemies.ts `RUN`, acts.ts | Keep |
| Enemy cap | `maxEnemies: 260`; gems cap 220; enemy shots share 180 | enemies.ts, sim.ts | Keep |
| HP scaling | non-boss HP × (1 + 0.28 × minutes) → ×1.7 at 2:30, ×2.4 at 5:00, ×3.1 at 7:30, ×3.8 at 10:00 | `RUN.hpScalePerMinute`, sim.ts L1241 | Keep |
| Damage scaling | `dmgScalePerMinute: 0.16` is declared (RUN and BALANCE_CONFIG) but **never read**; enemy contact damage is flat all run | sim.ts | **Polish** (wire or delete, §8) |
| Spawn rate | per s = 0.6 + 0.45·m + 0.04·m² (m = minutes) → 0:00 0.6 · 1:00 1.09 · 2:30 1.98 · 5:00 3.85 · 7:30 6.22 · 10:00 9.1; × wave `spawnMul` (1 / 1.05 / 1.1 / 1.15) × mutator × Ley Storm 1.6 | balanceConfig.ts | Keep |
| Spawn ring | 330-450 u from the hero, random angle | sim.ts `spawnPoint` | Keep |
| Recycling | non-boss enemies beyond `RECYCLE_DIST` respawn on the 330-450 ring | sim.ts | Keep |
| Contact | hit when dist < radius + 14; `contactCooldown: 1.0` s per enemy | enemies.ts, sim.ts | Keep |
| Separation | radius push for all; thralls add soft Boids within 46 u (fan into crescents) | sim.ts | Keep |
| Chill / CC | chill halves speed; freeze/stun skip the AI step; knockback decays ×0.85/frame | sim.ts | Keep |
| CC multipliers | boss: stun ×0.3, slow ×0.5, knockback 0 · elite: stun ×0.4, slow ×0.6 (freeze → chill), knockback ×0.25 (affix `ccMul` multiplies again) | sim.ts, acts.ts `ELITE_RULES` | Keep |
| Rewards | XP gem = `xp`; gold chance thrall 12 % / stalker 20 % / hexer 45 % (1 gold, hexer 2); elite: XP × 1.15, 15 gold, Gear Chest; elite Ley Prism 18 %, boss 100 % | enemies.ts, balanceConfig.ts, acts.ts | Keep |
| Formations | every 75 s: Breach Ring (14 thralls on r260, 70° lit gap) or Stalker Phalanx (5 stalkers, 0.22 rad spread at 285-333 u) | sim.ts `spawnFormation` | Keep |
| Hit feedback | white flash (`e.flash`), damage numbers, micro hit-stop 35 ms on elite/echo kill | sim.ts, renderer.ts | Keep |
| Death | death strip at ~11 fps, body holds last frame and fades (corpse pool), ember particles if lighting on | renderer.ts L1403, L2073 | Keep |
| Mutators (run start) | Surcharged Ley-Veins (enemy speed ×1.15), Iron Tithe, Blood-Haze (enemy dmg ×1.2), Volatile Corpses (corpse burst 18, enemy HP ×1.15), Swarming Tide (spawn ×1.3), Gilded Vaults (enemy HP ×1.2) | runEvents.ts | Keep |
| Endless | after a Warden kill the run continues: +15 % HP per minute past 10:00 (multiplies the base scale), a 2-affix elite every 90 s | sim.ts `ENDLESS` | Polish (§8) |
| Targeting tiers | used by pets: boss 10, elite 5, hexer 3, else 1 (score = tier×40 − dist×0.35); hero abilities still use nearest-enemy | sim.ts L4299 | Polish (TARGETING_AGITATION_SPEC tiers: thrall 0.5, stalker 1.2, caster 3, elite 5, boss 10) |
| Ley-Agitation director | specified (kill-velocity → spawn ×0.62 interval, +22 % speed, +25 % HP, +35 % rewards at max) | TARGETING_AGITATION_SPEC | **Missing** |

---

## 2. Enemy taxonomy and rules per type

Hero reference: hero sprite ~44 px tall (`ART_HEIGHT` warrior/mage 44, paladin 47), body radius ~12; hero HP 180-260.
HP bands are **base HP at 0:00** (time scaling then applies); "× thrall" = multiple of the Chain Thrall's 30 HP.

### 2.1 Rules table

| Type | Role in a fight | Size tier (radius · draw height) | Base HP band | Speed band (u/s) | Contact / hit damage | Behaviour rule | Telegraph rule | Spawn role | Death FX | Target tier | Example (code / P) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Fodder** | the swarm; XP carrier; teaches kiting | S · r12-14 · h32-38 | 20-40 (×0.7-1.3) | 45-60 | 4-6 contact | seek + soft separation; no abilities | none | 50-85 % of the mix all run | short death strip (5f), dust puff, corpse fades | 0.5 | thrall |
| **Swarmer** | pressure + chip; punishes standing still | XS · r6-9 · h20-28 | 6-12 (×0.2-0.4) | 120-150 | 2-3 contact | packs of 5-8 spawned together; zig-zag seek; no separation from own pack | none; pack spawn has a 0.6 s floor-crack tell | bursts on a timer or from props (grates) | pop (3f) + spark; no corpse | 0.3 | Shackle Mite (P) |
| **Ranged** | forces movement; backline | S · r10-12 · h32-36 | 18-30 (×0.6-1.0) | 50-65 | 8-12 per shot; 3-4 contact | keeps a ring (170-340 u), strafes, backpedals under 120 u | aim line or ground rune ≥ 0.7 s; projectile speed ≤ 330 u/s | 10-20 % from wave 2 | crumple (5f) + weapon drop decal | 3 (caster) / 2 (archer) | hexer, Turnkey Arbalest (P) |
| **Charger** | burst threat; teaches dash timing | S · r10-12 · h28-32 | 15-25 (×0.5-0.8) | 110-130 cruise; ×3 lunge | 4-6 contact; lunge ×1.25 | predictive intercept; within 180 u: stop, telegraph, lunge 0.22 s; 3.2 s cd | line telegraph 0.45 s, red, length = lunge reach | 15-35 % from wave 1 | collapse (5f) + skid mark | 1.2 | stalker |
| **Tank** | soaks; body-blocks lanes; armor check | M · r16-20 · h44-50 | 100-160 (×3.5-5) | 35-45 | 10-14 contact; smash 14-18 | slow seek; knockback-immune; −30 % damage taken from the front arc (or flat armor) | overhead smash: circle ≥ 0.8 s, red | 5-10 % from wave 3; never more than 8 alive | heavy fall (6f) + screen-shake 2 px + armor clatter decal | 1.5 | Gaoler Brute (P) |
| **Caster** | support / denial: heals, shields, curses | S · r11-13 · h34-38 | 25-40 (×0.8-1.3) | 45-60 | 3-4 contact; effect not damage | stays behind fodder; periodic support pulse or curse rune; flees when hero < 140 u | lilac rune or beam ≥ 0.85 s; support beams visible as tethers | 5-10 % from wave 3-4; cap 4 alive | dissolve to ash (5f) + lilac wisp | 3 | hexer, Chain Chaplain (P) |
| **Elite** | named 2:30 champion; teaches one Warden mechanic | L · radius × 1.5-1.7 · h46-56 | base × 22-45 at spawn time (≈ 1.1k-3.6k) | base × 0.85-1.15 | base × 2-2.4 | base AI + signature kit + 1 affix (2 in Endless) | kit telegraph 0.85-1.0 s in the elite's colour; affix telegraphs in the affix colour | timeline at 2:30 / 5:00 / 7:30; banner "ELITE INCOMING" | own death strip (5f) + Gear Chest + 35 ms hit-stop + gold burst | 5 | Krag, Vex, Vane |
| **Mini-boss** | optional fight from events/secrets; big reward | L · h48-60 | base × 26-30 (≈ 1k-1.6k) | base × 1.05-1.15 | base × 1.8-2.1 | elite rules + an ambush or summon trigger; may skip the affix | ≥ 0.85 s | event / secret only (Mimic, Kael, Soul-Echo) | elite death + reward burst (2 chests for Mimic) | 5 | Mimic, Kael, Echo |
| **Boss** | act finale; 3 phases | XL · r30-40 · h80-120 | fixed (Warden 82 000), no time scale | 55-65 (enrage ×1.45) | patterns 40-175; contact 80-100 | pattern rotation; summons; phase changes by HP | every pattern ≥ 0.7 s (enraged) / ≥ 0.95 s; donut "safe inside" rings; boss HP bar | at act duration; normal spawns stop | roar + death strip (6f) + slow-mo 0.3 s + loot fountain | 10 | Warden |

### 2.2 Shared rules
1. **One verb per type.** Fodder walks, chargers lunge, ranged shoots, tanks block, casters support. A new enemy that needs two verbs is an elite.
2. **Telegraph floor.** Any hit worth ≥ 10 % of a 180-HP hero (≥ 18 dmg after the act's scaling) needs a telegraph ≥ 0.45 s; ≥ 25 % (≥ 45 dmg) needs ≥ 0.7 s and a shape that shows the exact area. Contact damage needs no telegraph.
3. **Telegraph grows, then fires.** Shapes fill from centre to edge over the telegraph time, flash white for 1 frame, then resolve. Damage uses the shape drawn, never a larger hidden radius.
4. **Ranged caps.** Ranged + caster ≤ 20 % of live enemies and ≤ 24 enemy projectiles on screen (outside boss patterns), so the hero can always read bullets.
5. **Size = threat.** Bigger always means more HP. Nothing smaller than the hero may be more dangerous per hit than something bigger (swarmers are dangerous only in numbers).
6. **No surprise immunities.** Knockback-immune or armored enemies show it (tank shield plating, elite aura). CC multipliers follow §1 and are listed on the codex card.
7. **Spawn honesty.** Enemies spawn off-screen (≥ 330 u) except formations and event ambushes, which always have a banner or a ground tell first.
8. **Pool-friendly.** All enemies share one pooled `Enemy` struct; new behaviour = new branch keyed by `kind` (or a `behaviour` key, Polish) with no per-frame allocation (see the inlined grid walk in sim.ts).

### 2.3 Poses each type needs
| Type | idle | walk | attack | windup / tele | hit | death | extra |
|---|---|---|---|---|---|---|---|
| Fodder | – | 6 | 4 (contact swipe) | – | 2 | 5 | – |
| Swarmer | – | 4 | – | – | – | 3 | pack-burst emerge 3 |
| Ranged | 2 | 6 | 4 (release on f3) | 2 (aim) | 2 | 5 | – |
| Charger | – | 6 | 4 (lunge) | 2 (crouch) | 2 | 5 | – |
| Tank | 2 | 6 | 6 (smash, contact f4) | 3 | 2 | 6 | block 2 |
| Caster | 2 | 6 | 4 (cast) | 2 | 2 | 5 | channel loop 4 |
| Elite | 2 | 6 | 5 | 3 | 2 | 5 | signature 4-6 |
| Mini-boss | 2 | 6 | 5 | 3 | 2 | 5 | reveal/ambush 4 |
| Boss | 4 | 6 | 4-6 per pattern | 4 | 2 | 6 | roar 4, phase change 6 |
Format: same as heroes where possible (magenta key, feet on one baseline, fixed cell; CLASS_ANIM_SPEC rules), facing right, mirrored by the game.

---

## 3. Current enemies (code)

### 3.1 Core roster
| id | name | type | act | hp | speed | radius | contact | xp | gold % | color | first in mix | Tag |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `thrall` | Chain Thrall | fodder | 1 | 30 | 52 | 13 | 5 | 1 | 12 | `#8a8f7a` | 0:00 (85 %) | Keep |
| `stalker` | Cell Stalker | charger | 1 | 18 | 118 | 10 | 4 (lunge 5) | 2 | 20 | `#b5564a` | 0:00 (15 %) | Polish (start at 1:00, §3.3) |
| `hexer` | Ash Hexer | ranged caster | 1 | 26 | 60 | 12 | 4; rune/bolt 10 | 3 | 45 | `#a676e0` | 2:30 (10 %) | Keep |
| `warden` | The Warden | boss | 1 | 82 000 | 58 | 34 | 88 | 0 | – | `#eb5757` | 10:00 | Polish (§5) |

Time-scaled HP (non-boss): thrall 30 → 51 / 72 / 93 / 114 at 2:30 / 5:00 / 7:30 / 10:00 · stalker 18 → 31 / 43 / 56 / 68 · hexer 26 → 44 / 62 / 81 / 99.

### 3.2 Behaviour (code)
| id | Movement | Attack | Telegraph | Notes | Tag |
|---|---|---|---|---|---|
| thrall | straight seek; Boids separation within 46 u (force ≤ 0.45) so packs fan into crescents | contact 5, 1.0 s cd | none | Warden summons 3 per barrage | Keep |
| stalker | predictive intercept (aims at hero pos + velocity × 0.45 s) | first lunge after 1.2-2.0 s; when ≤ 180 u: stop 0.45 s, lunge 0.22 s at speed × 3.1 (~366 u/s ≈ 80 u), contact × 1.25 with 0.45 s cd; then 3.2 s cd | red line `#eb5757`, width 16, length 195, + `telegraph` SFX | elites built on stalker (Vex, Mimic, Echo) skip the lunge AI | Keep |
| hexer | ring keeper: < 120 u backpedal (strafe 0.35); 120-265 u orbit (strafe 0.72); > 265 approach (strafe 0.25); orbit side by id parity | every 2.8 s (first at 50-150 %) within 420 u: if ≤ 300 u drops a **floor rune** on the hero's position, else fires a `hex` bolt (speed 190, life 3 s, 0.55 s windup) for 10 | rune: lilac `#a676e0` circle r54 for 0.85 s, moves at 25 % while casting | elite hexers (Vane, Kael) always fire bolts | Keep |
| warden | see §5 | | | | |

### 3.3 Act 1 wave mix (code)
| wave | from | spawnMul | thrall | stalker | hexer | Note |
|---|---|---|---|---|---|---|
| The Cells | 0:00 | 1.00 | 85 | 15 | – | ACTS_CONCEPT: stalker first at 1:15; handoff: 1:00 |
| The Yard | 2:30 | 1.05 | 62 | 28 | 10 | concept: hexer at 2:00 |
| The Pits | 5:00 | 1.10 | 52 | 32 | 16 | |
| The Deep Block | 7:30 | 1.15 | 45 | 35 | 20 | concept: "heavy armored waves" → no tank exists |
**OWNER DECIDES:** stalker entry time. Rec: add a 0:00-1:00 sub-wave of 100 % thralls (teach kiting first), stalkers from 1:00.

### 3.4 Art status (atlas, code)
| sheet | strips (frames) | `ART_HEIGHT` | atlas ref | Pack source | Tag |
|---|---|---|---|---|---|
| thrall | walk 6, attack 4, hit 2, death 5 | 36 | 60 | art/pack/enemies/chain_thrall | Keep |
| stalker | walk 6, attack 4, hit 2, death 5 | 30 | 62 | cell_stalker | Polish (add 2-frame crouch for the lunge tell) |
| hexer | walk 6, attack 4, hit 2, death 5 | 36 | 61 | ash_hexer | Polish (add channel loop for the rune) |
| warden | walk 6, windup 4, attack 4, roar 4, hit 2, death 6 | 84 | 120 | the_warden | Polish (one attack strip serves 3 patterns; add pull + barrage strips for P2/P3) |
| krag | walk 6, attack 5, death 5 | 54 | 63 | elites/jailer_krag | Polish (no hit) |
| vex | walk 6, attack 5, death 5 | 46 | 61 | elites/vex | Polish (no hit, no dash pose) |
| vane | walk 4, attack 5, death 5 | 54 | 63 | elites/vane | Polish (walk 4 → 6) |
| mimic | walk 6, attack 4, hit 2, death 5 | 38 | 61 | npcs | Keep (needs closed-chest idle = reveal tell) |
| Kael | none (hexer body × 1.6, tinted) | – | – | – | **Missing** own sheet |
| Soul-Echo | none (stalker body, radius 16) | – | – | – | **Missing** (should draw the fallen hero's own sheet, ghost-tinted cyan) |

---

## 4. Elites, mini-bosses and affixes

### 4.1 Timed elites (Act 1, code)
| id | name | at | base | hpMul | speedMul | dmgMul | radiusMul | xp | colour | HP at spawn (no affix) | Kit (ELITE_KITS) | Teaches (concept) | Tag |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `jailerKrag` | Jailer Krag | 2:30 | thrall | 22 | 1.1 | 2.0 | 1.5 | 20 | `#e0a040` | ≈ 1 120 | **Shackle Slam**: every 4.2 s mark hero position, 1.0 s amber circle r78, then 24 × dmgMul (48) if inside; moves at 25 % while winding up | respect melee rings (Warden slam) | Keep |
| `vexIronBound` | Vex the Iron-Bound | 5:00 | stalker | 40 | 0.85 | 2.4 | 1.7 | 35 | `#7fb3d5` | ≈ 1 730 | **Chain Dash**: every 4.0 s steel-blue line w28 × 165 for 0.85 s, then dashes 0.35 s at 340 u/s; 22 × dmgMul (≈ 53) on touch | dodge lines (Warden chain-pull) | Polish (concept: dashes twice; code once) |
| `pyreKeeperVane` | Pyre-Keeper Vane | 7:30 | hexer | 45 | 1.0 | 2.0 | 1.6 | 50 | `#ff7a2e` | ≈ 3 630 | **Pyre Ring**: every 4.4 s, 0.95 s tell, 8 radial bolts speed 165, 13 × dmgMul (26) each; also fires hexer bolts | weave bullet rings (Warden barrage) | Polish (concept: fire pools + heals off thralls; not built) |

All three roll one affix from the act pool; Juggernaut adds HP ×1.8 → Vane ≈ 6 500. Gear Chest + 15 gold + XP × 1.15 on kill.

### 4.2 Event / secret mini-bosses (code)
| id | name | trigger | base | hpMul | speedMul | dmgMul | radiusMul | xp | HP (typical) | Behaviour | Tag |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `mimic` | Vault Mimic | fake chest after 3:20 (event `mimic` 65 % at 200 s) | stalker | 30 | 1.05 | 2.1 | 1.45 | 30 | ≈ 1 040 | chase only (elite stalkers skip the lunge AI; no kit); drops 2 Gear Chests | Polish (give it a leap kit: 0.7 s crouch, leap 140 u) |
| `kael` | Pyre-Apostate Kael | Brazier of the Penitent secret (light 4 braziers) | hexer | 26 | 1.15 | 1.8 | 1.6 | 30 | ≈ 1 620 at 5:00 | hexer elite: bolts only; no kit (eliteId not in `stepEliteKit`) | Polish (PROPOSED kit: Ember Lattice, 3 crossing fire lines, 0.95 s tell) |
| Soul-Echo | "Fallen Vanguard" / last run's label | random event, once per run | stalker (isEcho) | – | speed 102 | `echoConfig.damageMul` (1.2) | radius 16 | 40 gem | 380 + 1.5 × seconds (≈ 830 at 5:00) | stalker lunge AI; CC stun ×0.4, slow ×0.5, kb ×0.25; reward: chest + 30 gold | Polish (concept: mirrors the fallen hero with 2 of its abilities; art should be the hero's own sheet) |
| Blood Hounds | Crimson Trail secret | 5 stalkers per wave every 2.2 s for 25 s inside r150 ring | stalker | – | – | – | – | 2 | normal stalker | normal stalker | Keep |
| Grate lockdown | Whispering Grate secret | fence r210 | 2 hexers + 15 thralls | – | – | – | – | – | normal | normal; 60 s safety | Keep |
| Endless elite | every 90 s after a Warden kill | random act elite | + 2 different affixes | | | | | | e.g. Vane + Juggernaut + Molten | as elite | Keep |

### 4.3 Elite modifiers (affixes, code)
| id | name | effect (code) | colour | telegraph | Counter-play | Tag |
|---|---|---|---|---|---|---|
| `hasted` | Hasted | speed × 1.45 | `#f2d06b` | – | kite wider; slows | Keep |
| `molten` | Molten | every 3.4 s: 0.9 s orange circle r78 on itself, then 14 × dmgMul; moves at 30 % while charging | `#ff7a2e` | orange circle | step out | Keep |
| `juggernaut` | Juggernaut | HP × 1.8, CC × 0.5 again, knockback immune | `#9aa7b8` | – | DPS check | Keep |
| `vampiric` | Vampiric | heals 8 % Max HP when it hits you; damage × 1.15 | `#c2304a` | – | don't get touched | Keep |
Shared: affix chip + colour on the nameplate; one affix per timed elite (`affixPool` all 4), two in Endless (no duplicates).

**PROPOSED affixes** (Act 1 pool stays 4; these join Act 2+ and Endless):
| id | name | effect | telegraph | Notes |
|---|---|---|---|---|
| `shackled` | Shackled | every 6 s throws a chain at the hero: 0.8 s line tell, hit = root 0.6 s (no damage) | steel line | trains the Warden P2 manacles |
| `warded` | Warded | spawns with a shield = 25 % Max HP that regenerates after 4 s without damage | white ring | anti-burst; rewards sustained DoT (Rogue/Hunter poison) |
| `splitting` | Splitting | on death splits into 3 base enemies with elite tint (no affix) | – | swarm spike; never on Mimic |
| `hexbound` | Hexbound | leaves a lilac curse rune r54 where it stood every 5 s (0.85 s tell, 12 dmg) | lilac circle | area denial |

---

## 5. Act 1 boss — The Warden

### 5.1 Code baseline
| Field | Value | Tag |
|---|---|---|
| Stats | HP 82 000 (no time scale), speed 58, radius 34, contact 88, xp 0, colour `#eb5757`; CC: stun ×0.3, slow ×0.5, no knockback | Keep |
| Arrival | 10:00 (`timeline at 600`); normal spawning stops; formations stop | Keep |
| Rotation | 3 patterns in order, one every `attackCd` 3.4 s (enraged 2.4 s); telegraph 0.98 s (enraged 0.72 s); stands still while telegraphing | Keep |
| Enrage | HP < 35 %: speed × 1.45, faster rotation and tells, slam 175, barrage 16 bolts offset 0.15 rad, +1 stalker per barrage | Polish (concept wants 3 phases) |
| Kill | normal run: `won`; Endless: run continues, `wardenSlain`, elite every 90 s | Keep |
| Art | walk 6, windup 4, attack 4, roar 4, hit 2, death 6; h84, ref 120 | Polish |

**WARDEN_PATTERNS (code):**
| # | Pattern (code name) | Tell | Resolve | Numbers | Tag |
|---|---|---|---|---|---|
| 0 | Earthshatter Slam + delayed ring | red circle r105 on the hero's position (0.98 / 0.72 s) | slam inside r105; then donut ring 100-185 at the same spot after 0.55 s (orange ring tell) | slam 125 (enraged 175); ring 85 | Keep |
| 1 | Chain-Pull + sweep | red line w34 × 230 toward the hero | if on the line (w44) and not dashing: pulled up to 95 u toward him; then sweep r85 around him | sweep 85 | Keep |
| 2 | Prison Spike Barrage + summons | lilac circle r88 on himself | 12 radial bolts (16 enraged) speed 175, 42 each; +3 thralls (+1 stalker enraged) at spawn points | 42 / bolt | Keep |

Findings: (a) pattern hits call `hurtPlayer` without an attacker, so thorns never reflect Warden pattern damage and mutator `enemyDmgMul` does not apply → Polish (pass the Warden as attacker for thorns; decide mutator). (b) slam 175 vs a light-armor 180-HP Mage with common armor (DR ≈ 23 % at K 100) ≈ 135 dmg = 75 % HP; acceptable only because the tell is a fixed spot the hero can leave. Keep, flag for tuning.

### 5.2 Concept (ACTS_CONCEPT §1) vs code
| Concept phase | Concept mechanic | In code? |
|---|---|---|
| P1 100-65 % Iron Decree | 140° chain arc in front (1 s red wedge); lantern slam spawns 4 thralls every 8 s | partly: barrage summons 3 thralls; no wedge |
| P2 65-30 % Shackled Arena | chains shrink the walkable ring by 25 %; 3 slow manacle projectiles root 1 s | no (arena boundary = DECISIONS build step 3, not built) |
| P3 30-0 % Ley-Overload | lantern shatters; slow clockwise ley beams from his body; charges every 6 s leaving ash trails | no (enrage at 35 % only speeds up) |
| Secret: Warden's Blindspot | stand inside his lantern ring 5 s total | no |

### 5.3 PROPOSED phase plan (enemy-side detail)
Canonical phase plan, arena and HUD: **`05_ACT1_AND_ENDLESS.md` §5.2** (arena fence r460 → 345, `WARDEN_PHASES` keys, art `wfx_*`, `beam_ley`, `telegraph_wedge`). This table adds the per-pattern numbers and tells in the same terms, keeping the 3 code patterns.

| Phase | HP | Rotation (cd / tell) | Patterns | Numbers (P = proposed, else code) | Summons | Art |
|---|---|---|---|---|---|---|
| Arrival "The Tenth Bell" | — | 2 s intro, invulnerable | fence rises r460 (05 §5.2); non-boss enemies outside are culled | — | — | roar 4 (reuse) |
| **P1 Iron Decree** | 100-65 % | 3.4 s / 0.98 s | **Chain Sweep** replaces Slam (P): 140° red wedge r150, 1.0 s tell · Chain-Pull (code) · Barrage (code) | sweep 110 (P); pull 85; barrage 12 × 42 | lantern slam: 4 thralls every 8 s (P, replaces the barrage's 3) | windup/attack (reuse), `sweep` 4 (P) |
| **P2 Shackled Arena** | 65-30 % | 3.0 s / 0.9 s (P) | Chain Sweep · Chain-Pull · **Manacles** (P) replaces Barrage: 3 shackles speed 120, root 1.0 s on hit | manacle 20 + root 1.0 (P) | 4 thralls every 8 s + 1 stalker per 2nd summon (P) | `throw` 4 (P), `wfx_manacle` |
| fence shrink | at 65 % | 0.4 s hit-stop + banner "SHACKLED ARENA" | fence 460 → 345 over 3 s; touching the fence = 15 dmg + push in (P) | — | — | `wfx_fence` |
| **P3 Ley-Overload** | 30-0 % | enrage values (code): 2.4 s / 0.72 s, speed × 1.45 | Slam+Ring returns (175 / 85) · **Ley Beams** (P): 2 opposite beams from his body, length 260, width 26, clockwise 40°/s, 18 dmg per 0.5 s touch · **Ash Charge** (P) every 6 s: 0.8 s line tell w40 × 300, 380 u/s, 60 dmg, ash trail 3 s at 12 dps (05) and 20 % slow | see left | none (dodge focus) | `charge` 4 (P), `beam_ley`, `wfx_ash` |

The code's 35 % enrage moves to the P3 line at 30 %. Warden's Blindspot: lantern ring r70 around him in P1-P2 (05 §5.2), shown as a pale-gold donut; 5 s total inside completes the secret. **Missing** until phases land.

---

## 6. PROPOSED: full Act 1 roster

Goal: every taxonomy type appears in Act 1 at least once, so Act 2+ can add variants instead of new verbs. All names original. Numbers in `EnemyDef` format; base HP before time scaling.

### 6.1 New enemy definitions
| id | name | type | hp | speed | radius | contact | xp | gold % | color | extra fields | Behaviour | Telegraph | Appears | Poses | Target tier |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `mite` | Shackle Mite | swarmer | 8 | 135 | 7 | 2 | 1 (packs of 6 share 3 gems) | 5 | `#9c8f6a` | `packSize: 6` | spawn as a pack from a floor grate or crack; zig-zag seek (±25° wobble, 0.4 s period); ignore Boids inside own pack | 0.6 s dust-burst at the pack spawn point (on-screen spawn allowed) | 1:15 (Cells), every ~20 s | walk 4, emerge 3, death 3 | 0.3 |
| `arbalest` | Turnkey Arbalest | ranged | 22 | 55 | 11 | 3 | 3 | 35 | `#b08a5a` | `keepMin: 260, keepMax: 340, shotCooldown: 3.2, shotDamage: 9` | keeps a long ring; aims a straight bolt (speed 320, pierce 0); never fires while a hexer rune is active within 120 u of the hero (stacking guard) | 0.7 s thin red aim line from it to the hero (locks at 0.2 s left) | 2:30 (Yard) | idle 2, walk 6, aim 2, attack 4, hit 2, death 5 | 2 |
| `brute` | Gaoler Brute | tank | 130 | 40 | 18 | 12 | 6 | 50 | `#6f7480` | `armor: 0.3`, knockback immune | slow seek; every 5 s if hero ≤ 110 u: **Cell-Door Smash** | red circle r60 at its front, 0.85 s; 18 dmg | 5:00 (Pits) 6 %, Deep Block 10 %; max 8 alive | idle 2, walk 6, windup 3, attack 6, hit 2, death 6 | 1.5 |
| `bloater` | Ash Bloater | fodder variant (exploder) | 40 | 46 | 15 | 0 | 3 | 15 | `#8a6a4f` | `burst: { radius: 70, damage: 14, enemyDamage: 25, telegraph: 0.8 }` | walks in; at ≤ 50 u or on death: swells, 0.8 s orange circle, bursts (hurts hero 14 and enemies 25) | orange circle r70 | 7:30 (Deep Block) 8 % | walk 6, swell 3, death 3 | 0.8 |
| `chaplain` | Chain Chaplain | caster (support) | 34 | 50 | 12 | 3 | 4 | 45 | `#b9a3d8` | `pulseCooldown: 5, healPct: 0.12, radius: 120` | stays 220-300 u away behind fodder; every 5 s heals enemies within 120 u by 12 % Max HP (not bosses, elites 4 %); flees when hero < 140 u | 0.85 s lilac ring r120 on itself; healed enemies flash pale gold | 5:00 4 %, Deep Block 6 %; max 4 alive | idle 2, walk 6, cast 4, channel 4, hit 2, death 5 | 3 |

Engine notes: `mite` and `bloater` need small new branches; `arbalest` reuses the hexer ring + `fireShot`; `brute` reuses the elite kit pattern (`kitCd/kitTele`) on a non-elite; `chaplain` adds a heal pulse. All fit the pooled `Enemy` struct (fields `kitCd`, `kitTele`, `aiCd`, `aiTele` already exist).

### 6.2 PROPOSED Act 1 wave mix
| wave | from | spawnMul | thrall | stalker | hexer | arbalest | brute | bloater | chaplain | mite packs |
|---|---|---|---|---|---|---|---|---|---|---|
| Cells (intro) | 0:00 | 1.00 | 100 | – | – | – | – | – | – | – |
| Cells | 1:00 | 1.00 | 82 | 18 | – | – | – | – | – | from 1:15, 1 per 25 s |
| Yard | 2:30 | 1.05 | 58 | 24 | 10 | 8 | – | – | – | 1 per 20 s |
| Pits | 5:00 | 1.10 | 46 | 24 | 12 | 8 | 6 | – | 4 | 1 per 20 s |
| Deep Block | 7:30 | 1.15 | 36 | 22 | 12 | 6 | 10 | 8 | 6 | 1 per 15 s |
Ranged + caster stays ≤ 20 % (§2.2 rule 4). Formations unchanged; add PROPOSED formation **Gaol Line** (from 5:00): 4 brutes abreast at 300 u with 6 arbalests behind them, banner "GAOL LINE — flank them".

### 6.3 PROPOSED elite and mini-boss fixes
| Item | Change | Tag |
|---|---|---|
| Vex | second dash 0.4 s after the first, re-aimed (concept "dashes twice"); second line tell 0.6 s | Polish |
| Vane | add **Pyre Pools**: each Pyre Ring leaves 3 fire pools (r40, 3 s, 6 dps) where bolts would have landed at 1.2 s; drop the "heals off thralls" idea (Chaplain owns healing) | Polish |
| Mimic | reveal: closed-chest idle that twitches when hero ≤ 120 u (0.5 s), then **Lid Leap** every 4 s (0.7 s circle tell r60, 30 dmg) | Polish |
| Kael | own sheet; kit **Ember Lattice** (3 crossing fire lines w26 × 300, 0.95 s tell, 24 dmg) + bolts | Polish |
| Soul-Echo | draw with the fallen hero's sheet, cyan ghost tint; casts 2 of that hero's run abilities at 40 % (proxy casts), keeps lunge AI | Polish |

---

## 7. Readability rules

### 7.1 Silhouette per type (shape language)
| Type | Silhouette rule | Must read at 50 % zoom on a phone |
|---|---|---|
| Fodder | hunched, round, arms low, chains trailing; mid-grey | "slow blob" |
| Swarmer | tiny, low, many legs/sparks; never taller than the hero's knee (≤ 50 % hero height) | "a carpet" |
| Ranged | upright, thin, weapon held out horizontally (crossbow, staff); weapon tip catches light | "something is pointed at me" |
| Charger | lean, forward-tilted, long limbs, red eye glint; crouches before a lunge | "about to jump" |
| Tank | square, wide shoulders, shield or door slab in front; 1.3-1.5 × hero width | "a wall" |
| Caster (support) | tall hood/mitre, raised hands, floating chain censer; pale lilac accents | "kill me first" |
| Elite | base silhouette × 1.5-1.7 + unique prop (Krag shackle-maul, Vex chain whips, Vane brazier crown) + aura ring + nameplate | "named threat" |
| Boss | ≥ 2 × hero height, unique outline (Warden: iron mask, lantern, chain-flail), persistent HP bar | "the fight" |
Outlines follow `01_ART_BIBLE.md`: every sprite has the 1 px `#140C18` dark outline; heroes add a class-colour rim, companions a 60 % owner rim, elites a full elite-colour rim; normal enemies and the boss get **no** coloured rim, so the hero always pops.

### 7.2 Telegraph colour coding
| Colour | Hex (code) | Meaning | Used by (code) | Rule |
|---|---|---|---|---|
| Danger red | `#eb5757` | physical hit zone / charge path | stalker line, Warden slam & pull | default for "this will hurt" |
| Fire orange | `#ff7a2e` / `#ff6b4a` | fire burst, burning ground | Molten, Vane, Warden ring | lingering fire = orange floor |
| Curse lilac | `#a676e0` | caster rune / curse / barrage source | hexer rune, Warden barrage tell | casters only |
| Elite signature | elite colour (Krag `#e0a040`, Vex `#7fb3d5`, Vane `#ff7a2e`) | that elite's kit | ELITE_KITS | always paired with the elite's nameplate colour |
| Ley blue (P) | `#7fd6ff` | arcane / ley beams, Act 2 surges | (Warden P3 beams, Act 2) | never used by hero VFX at full saturation near enemies |
| Root steel (P) | `#9aa7b8` | root / chain / immobilise | (Manacles, Shackled affix) | |
| Safe gold (P) | `#ffe08a` @ 35 % | safe zone / secret zone | (Blindspot ring, Breach gap uses green `#5cd675` today) | **Polish:** make the Breach Ring gap gold too, so green stays the Hunter's colour |
Rules: (1) telegraphs draw on the floor layer under enemies, over decals; (2) fill alpha 0.25-0.35, edge 2 px at 0.9; (3) hero ability VFX never use a filled red floor circle; (4) colour-blind safety: every telegraph also has a shape (circle, line, wedge, donut) and a fill-progress animation, so colour is never the only cue; (5) at most 8 enemy telegraphs on screen outside boss fights (oldest non-elite skips its attack).

### 7.3 Status and tier markers
| Marker | Rule |
|---|---|
| Elite | aura ring in elite colour + nameplate (name · affix chip in affix colour) + "ELITE INCOMING" banner 2.6 s |
| Boss | top HP bar with phase ticks at 65 % / 30 % (P) + name |
| Off-screen | edge chevrons: mini-boss/elite crimson, chests gold, landmarks violet, Soul-Echo cyan (SEEDED_RUNS spec chunk 4) — **Polish** (verify all four exist) |
| Status on enemies | burn orange tint, chill blue tint, poison drip (one tint for Hunter + Rogue poison; colour per 03_CLASSES §9.4 / 01_ART_BIBLE decision), bleed red drip, stun stars, mark reticle; max 2 icons per enemy |
| Hit | white flash 0.08 s; crit numbers gold; elites never flash longer than 0.1 s (readability of their tells) |

---

## 8. PROPOSED: Endless scaling (enemy side)

Canonical Endless structure (Depths, Gate Guardians, satchel banking) and formulas: **`05_ACT1_AND_ENDLESS.md` §9.2-9.4**. Baseline (code): Endless unlocks after the first Warden kill; the run continues; HP × (1 + 0.15 × minutes past 10:00) on top of the act curve; a 2-affix elite every 90 s.

**P0 bug (found in 05, confirmed in sim.ts):** `stepSpawning` returns early on `wardenSpawned`, which stays true after the Warden dies, so in Endless no waves, formations or Endless elites spawn. Fix: return only while the Warden is alive. Everything below assumes the fix.

| Lever | Rule (05 formula where one exists) | Enemy-side addition here |
|---|---|---|
| Enemy damage | `1 + 0.06·(m − 10)`, Endless only (Act 1 stays flat) | delete or rename the unused `dmgScalePerMinute` so it can't be mistaken for live tuning |
| HP | built: `(1 + 0.28·m)·(1 + 0.15·(m − 10))` | tune `hpPerMinute` first (×37 at 30:00) |
| Spawn | built quad curve, capped by 260 alive | above ~12 spawns/s convert extra spawns into **packs** (1 brute + 4 thralls, or 1 mite pack) so density reads as groups, not noise |
| Roster | wave mix = the Deep Block mix of the Depth's act (05 §9.2) | add the PROPOSED Act 1 types (§6) to the Deep Block mix, so Endless gets tanks, ranged and exploders before Act 2 exists |
| Elites | cadence `max(45, 90 − 3·(m − 10))` s; 2 affixes, 3 from 25:00 | PROPOSED affixes (§4.3) join the Endless pool; never 2 movement affixes (Hasted + Shackled) on one elite |
| Gate Guardian | Depth 2 = Warden Echo (60 % HP, P1 + P2); later Depths = that act's boss at `0.6 + 0.25·(d − 2)` | Warden Echo uses the Warden sheet with a cyan ghost tint and no summons in P2 |
| Agitation | — | build the Ley-Agitation director (TARGETING_AGITATION_SPEC) for acts and Endless; its +18 % elite injection must respect the elite cadence floor (45 s) |
| Readability | — | keep §2.2 caps at every minute: ranged + caster ≤ 20 %, ≤ 24 enemy projectiles, ≤ 8 telegraphs on screen |
**OWNER DECIDES:** enemy damage scaling. Rec (aligned with 05): Act 1 flat; Endless `1 + 0.06·(m − 10)`; remove the dead `0.16` constant.

---

## 9. Full enemy register (all, one table)

| id | name | type | act | hp (base) | speed | radius | dmg (contact / attack) | xp | behaviour (short) | art | status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| thrall | Chain Thrall | fodder | 1 | 30 | 52 | 13 | 5 | 1 | seek + Boids | ✔ walk/attack/hit/death | Keep |
| stalker | Cell Stalker | charger | 1 | 18 | 118 | 10 | 4 / lunge 5 | 2 | intercept + 0.45 s line + lunge | ✔ (no crouch) | Keep / Polish |
| hexer | Ash Hexer | ranged caster | 1 | 26 | 60 | 12 | 4 / 10 | 3 | ring keeper; rune or bolt | ✔ (no channel) | Keep |
| warden | The Warden | boss | 1 | 82 000 | 58 | 34 | 88 / 42-175 | 0 | 3-pattern rotation + enrage < 35 % | ✔ 6 strips | Polish (phases) |
| jailerKrag | Jailer Krag | elite | 1 | thrall × 22 | × 1.1 | × 1.5 | × 2 / slam 24 | 20 | Shackle Slam | ✔ (no hit) | Keep |
| vexIronBound | Vex the Iron-Bound | elite | 1 | stalker × 40 | × 0.85 | × 1.7 | × 2.4 / dash 22 | 35 | Chain Dash | ✔ (no hit) | Polish |
| pyreKeeperVane | Pyre-Keeper Vane | elite | 1 | hexer × 45 | × 1.0 | × 1.6 | × 2 / bolts 13 ×8 | 50 | Pyre Ring | ✔ (walk 4) | Polish |
| mimic | Vault Mimic | mini-boss | 1 | stalker × 30 | × 1.05 | × 1.45 | × 2.1 | 30 | chase | ✔ | Polish |
| kael | Pyre-Apostate Kael | mini-boss | 1 | hexer × 26 | × 1.15 | × 1.6 | × 1.8 / bolts | 30 | bolts | ✘ own sheet | Polish |
| (echo) | Soul-Echo | mini-boss | any | 380 + 1.5/s | 102 | 16 | stalker × 1.2 | 40 | stalker lunge | ✘ | Polish |
| mite | Shackle Mite | swarmer | 1 (P) | 8 | 135 | 7 | 2 | 1 | pack zig-zag | ✘ | PROPOSED |
| arbalest | Turnkey Arbalest | ranged | 1 (P) | 22 | 55 | 11 | 3 / 9 | 3 | long ring, aim line | ✘ | PROPOSED |
| brute | Gaoler Brute | tank | 1 (P) | 130 | 40 | 18 | 12 / 18 | 6 | armored, smash | ✘ | PROPOSED |
| bloater | Ash Bloater | fodder (exploder) | 1 (P) | 40 | 46 | 15 | 0 / 14 | 3 | swell + burst | ✘ | PROPOSED |
| chaplain | Chain Chaplain | caster (support) | 1 (P) | 34 | 50 | 12 | 3 / heal 12 % | 4 | heal pulse, flees | ✘ | PROPOSED |
| (Act 2) | Ichor Husk, Conduit Drone, Ley-Hound, Arc-Construct, Valve-Warden Gorr, Siphon-Magus Lyra, Brine-Golem, Crystal Scuttler, Arch-Siphoner Vaelis | various | 2 | – | – | – | – | – | ACTS_CONCEPT §3 | ✘ | Missing (Act 2 is build step 6) |

---

## 10. Data schema and build checklist

### 10.1 PROPOSED `EnemyDef` additions (generic, no `kind` checks in new code)
```ts
export type EnemyType = 'fodder' | 'swarmer' | 'ranged' | 'charger' | 'tank' | 'caster' | 'elite' | 'miniboss' | 'boss';
export interface EnemyDef {
  // existing: kind, name, hp, speed, radius, contactDamage, xp, color, boss?, keepMin?, keepMax?, shotCooldown?, shotDamage?
  type: EnemyType;            // drives tier weight, codex, caps
  act: ActId | 'any';
  tierWeight: number;         // targeting (TARGETING_AGITATION_SPEC): thrall 0.5, stalker 1.2, hexer 3 ...
  sizeTier: 'XS' | 'S' | 'M' | 'L' | 'XL';
  armor?: number;             // flat damage reduction 0..0.5 (brute 0.3)
  kbImmune?: boolean;
  packSize?: number;          // swarmers
  burst?: { radius: number; damage: number; enemyDamage?: number; telegraph: number };  // bloater
  pulse?: { cooldown: number; healPct: number; radius: number };                        // chaplain
  goldChance?: number;        // move from BALANCE_CONFIG.dropWeights.goldChance
  codex: { blurb: string; tip: string };  // 1 line each, shown on first kill
}
```
`ENEMY_TIER` lookups in sim (`e.kind === 'hexer' ? 3 : 1`) become `ENEMIES[e.kind].tierWeight`.

### 10.2 Enemy codex card (first kill unlocks; Altar → Seals tab or a Bestiary page)
| Field | Source |
|---|---|
| Portrait | walk frame 0, 2× |
| Name · type chip · act | `name`, `type`, `act` |
| Threat line | `codex.blurb` (≤ 70 chars), e.g. "Lunges along a red line after a short crouch." |
| Counter tip | `codex.tip` (≤ 70 chars), e.g. "Sidestep the line; dash through the lunge." |
| CC table | stun / slow / knockback multipliers (§1) |
| Kills | account total (feeds AP milestones in ACTS_CONCEPT §9) |

### 10.3 Build checklist
| # | Task | Files | Tag |
|---|---|---|---|
| E1 | Endless spawn P0 fix + test (step 120 s past the kill, assert spawns + 1 elite) | sim.ts, tests | Rebuild |
| E2 | `EnemyDef` additions + move tier weights / gold chance into data | enemies.ts, sim.ts, balanceConfig.ts | Polish |
| E3 | Stalker intro delay (0:00-1:00 thralls only) | acts.ts | Polish (owner call) |
| E4 | Warden phases + arena fence + manacles + beams + ash charge + Blindspot ring | acts.ts `WARDEN_PHASES`, sim.ts | Rebuild (05 §5.2) |
| E5 | Warden pattern damage passes the Warden as attacker (thorns) | sim.ts | Polish |
| E6 | Elite kit fixes: Vex double dash, Vane pyre pools, Mimic lid leap, Kael lattice | acts.ts `ELITE_KITS`, sim.ts | Polish |
| E7 | Soul-Echo uses the fallen hero's sheet + 2 proxy casts | sim.ts, renderer.ts | Polish |
| E8 | 5 PROPOSED Act 1 types (data + AI branches) | enemies.ts, acts.ts, sim.ts | PROPOSED |
| E9 | Enemy art: stalker crouch, hexer channel, elite hit strips, Vane walk 6, Kael sheet, 5 new types (Gemini, CLASS_ANIM_SPEC rules) | art/pack, atlas | Missing |
| E10 | Telegraph colour pass: Breach gap gold; shape + fill-progress on every tell; telegraph cap 8 | renderer.ts, sim.ts | Polish |
| E11 | Ley-Agitation director | engine/agitationDirector.ts | Missing |
| E12 | Enemy damage scaling in Endless; delete dead constant | sim.ts, enemies.ts, balanceConfig.ts | Polish (owner call) |

### 10.4 Tests to add
- Every `EnemyKind` has an atlas sheet with `walk` and `death` (art presence test, like the class kit test).
- Spawn mix: over 600 simulated seconds with a fixed seed, ranged + caster share ≤ 20 % of spawns.
- Telegraph floor: every enemy attack that can deal ≥ 18 damage has a telegraph ≥ 0.45 s (assert from data: `ELITE_KITS`, `AFFIXES.molten`, `WARDEN_PATTERNS`, new types).
- Warden phases fire at 65 % and 30 % exactly once each; fence radius ends at 345.
- Endless: after the Warden dies, enemies spawn and an elite arrives within 90 s.

---

## 11. OWNER DECIDES (this file)

1. **Stalker entry time:** 0:00 (code) vs 1:00. Rec: 0:00-1:00 pure thralls, stalkers from 1:00.
2. **Warden phases:** concept 65 / 30 with arena fence vs code's single 35 % enrage. Rec: ship 65 / 30 together with the fence (05 §5.2, build step 3); keep code until then. Chain Sweep damage 110 (05) vs a lighter 70 if Sim Lab shows P1 too punishing.
3. **Enemy damage scaling:** Rec (aligned with 05): Act 1 flat, Endless only `1 + 0.06·(m − 10)`; delete the dead `0.16` constant.
4. **Full Act 1 roster:** add the 5 PROPOSED types (Mite, Arbalest, Brute, Bloater, Chaplain) before Act 2. Rec: yes, at least Brute (tank) and Arbalest (ranged) for launch; the other 3 can follow.
5. **Warden thorns / mutators:** pattern damage ignores thorns and `enemyDmgMul`. Rec: thorns apply (pass the attacker); mutators do not scale the boss.
6. **Breach Ring gap colour:** green → gold. Rec: gold (green belongs to the Hunter).
7. **Vane's "heals off thralls":** drop it in favour of the Chaplain. Rec: drop; give Vane fire pools.
