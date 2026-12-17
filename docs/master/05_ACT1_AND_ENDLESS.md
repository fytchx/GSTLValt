# 05 — Act 1 (The Prison) and Endless Descent

Master spec, part 5. Written 2026-12-17 (Hark) from the code at `794c809` and the docs listed at the end.
Owner goal (Zane, 2026-12-17): map the whole of Act 1, Endless and every system before building more. Existing work is the baseline; nothing here asks to redo it.

**How to read this file**
- Every built piece carries a tag: **Keep** (done, leave it), **Polish** (works, needs tuning, art or UX), **Rebuild** (works badly or is broken; fix in place), **Missing** (not built).
- Anything not in the code is labelled **PROPOSED**. Numbers in PROPOSED blocks are first guesses.
- **OWNER DECIDES:** marks a call only Zane makes, with Hark's recommendation.
- File paths are relative to `src/survivors/` unless they start with `docs/`, `scripts/`, `tests/` or `public/`.
- Times are run-clock `m:ss`. Distances are world units (the hero is about 30 units tall).

---

## 0. The main loop (owner direction)

```
Campfire -> pick class/spec/manual -> Select Descent (Act 1 | Endless)
  -> RUN: survive 10:00, level up, draft, find things (optional detours: secrets, Altar side loop)
  -> 10:00 The Warden -> kill = Act clear -> (later) next Act unlocks
  -> run end: Gold, Scrap, gear, Ley Gems, Class XP paid; satchel claimed ONLY if survived
  -> Campfire: Armory/Forge, Spec trees, Altar (Seals now, Altar Tree later), Merchant, dailies
Endless: unlocked by the first Warden kill; reuses every cleared Act's set pieces; runs until death.
```

Pillars that constrain Act 1 design (from DECISIONS.md and owner notes):
1. Secrets and the Altar side loop are optional detours. Their rewards ride in the satchel and are claimed only on survival.
2. Landmarks and power-ups are found, not handed out, and should be hard to find.
3. Solids rule: only big upright props inside set pieces block movement (hero and non-boss enemies; never projectiles, never bosses). Floor clutter never blocks.
4. Everything is intertwined: each content entry says which systems it touches (`touches[]` in data).
5. Tuning is data (`data/*`), never inline in `engine/sim.ts`.

---

## 1. Act 1 at a glance

| Field | Value (code) | File | Tag |
|---|---|---|---|
| Act id / index / name | `prison` / 1 / The Prison | data/acts.ts `ACTS.prison` | Keep |
| Duration to boss | 600 s (10:00) | acts.ts `duration`, enemies.ts `RUN.duration` | Keep |
| Waves | 4 × 2:30 (Cells, Yard, Pits, Deep Block) | acts.ts `waves` | Keep |
| Timeline | 3 elites, 5 random events, 1 boss | acts.ts `timeline` | Keep / Polish |
| Elite affixes | hasted, molten, juggernaut, vampiric (1 each) | acts.ts `AFFIXES`, `affixPool` | Keep |
| Enemy roster | thrall, stalker, hexer (+ warden boss) | data/enemies.ts | Keep (Act 1) |
| Map | infinite, seeded set pieces in rings | engine/worldLayout.ts, data/setPieces.ts | Keep |
| Floor | noise-blended earth/stone/ash + decals, no grid | canvas/renderer.ts, floorAssets.ts | Polish (seams, ambient) |
| Discovery Director | luck meter, pity, off-screen spawns | data/discovery.ts, sim `stepDiscovery` | Keep |
| Secrets | 3 of 6 built | data/secrets.ts, sim `stepSecrets` | Keep / Missing (3) |
| Satchel | carried, claimed on survival | sim `satchel`, persistence `claimSatchel` | Keep |
| Boss | The Warden, 3-pattern rotation + enrage | acts.ts `WARDEN_PATTERNS`, sim `stepWarden` | Rebuild (phases + arena) |
| Arena boundary | none (`clampX/clampY` return input) | sim.ts | Missing |
| Run end | RunEndModal (won/dead, rewards, satchel) | ui/RunEndModal.tsx | Polish |

---

## 2. Run structure, minute by minute

### 2.1 Spawn director (built)

| Rule | Formula / value | Where |
|---|---|---|
| Base spawn rate (enemies/s) | `0.6 + 0.45·m + 0.04·m²` (m = minutes) | balanceConfig `enemyCurve`, `spawnRateBalanced` |
| Wave multiplier | Cells 1.00, Yard 1.05, Pits 1.10, Deep Block 1.15 | acts.ts `waves[].spawnMul` |
| Mutator multiplier | `swarmingTide` ×1.3 | runEvents.ts |
| Ley-Storm multiplier | ×1.6 while `leyStormTime > 0` | sim `stepSpawning` |
| Spawn position | ring 330–450 around hero, random angle | sim `spawnPoint` |
| Enemy cap | 260 alive (`RUN.maxEnemies`); spawns stop at cap | enemies.ts |
| Recycle | enemies > 820 from hero move back to the ring | sim `RECYCLE_DIST` |
| Enemy HP scale | `1 + 0.28·m` (bosses exempt) × mutator `enemyHpMul` | sim `spawnEnemy` |
| Enemy damage scale | **none in code** (`dmgScalePerMinute = 0.16` is defined but unused) | enemies.ts `RUN`, balanceConfig | Rebuild (decide) |
| Formation waves | every 75 s from 1:15: 50/50 Breach Ring (14 thralls, r260, 70° gap) or Stalker Phalanx (5 stalkers) | sim `spawnFormation` |
| Spawning after the boss arrives | stops (only Warden summons) | sim `stepSpawning` (`if wardenSpawned return`) |

**OWNER DECIDES:** enemy damage scaling over time. Today contact and shot damage are flat all run; pressure comes only from count and HP. Recommendation: keep Act 1 flat (it reads well and the Warden is the damage check), and turn on `1 + 0.06·(m − 10)` damage scaling only in Endless (section 9.4). Delete the unused `0.16` constant or wire it, but don't leave it dead.

### 2.2 Density curve (computed from code)

| Time | Wave | Spawns/s (with wave mul) | Enemy HP × | Mix thrall/stalker/hexer | Notes |
|---|---|---|---|---|---|
| 0:00 | Cells | 0.60 | 1.00 | 85/15/0 | mutator banner, start set piece |
| 1:00 | Cells | 1.09 | 1.28 | 85/15/0 | |
| 2:00 | Cells | 1.66 | 1.56 | 85/15/0 | |
| 2:30 | Yard | 2.07 | 1.70 | 62/28/10 | Jailer Krag |
| 3:00 | Yard | 2.43 | 1.84 | 62/28/10 | Soul-Echo |
| 4:00 | Yard | 3.19 | 2.12 | 62/28/10 | |
| 5:00 | Pits | 4.24 | 2.40 | 52/32/16 | Vex |
| 6:00 | Pits | 5.21 | 2.68 | 52/32/16 | |
| 7:30 | Deep Block | 7.16 | 3.10 | 45/35/20 | Pyre-Keeper Vane |
| 9:00 | Deep Block | 9.07 | 3.52 | 45/35/20 | cap of 260 usually reached around here with weak builds |
| 10:00 | (boss) | 0 (stops) | 3.80 | — | The Warden |

Base enemies (`data/enemies.ts`): Chain Thrall 30 HP / speed 52 / contact 5 / 1 XP; Cell Stalker 18 / 118 / 4 / 2 XP (predictive lunge, 0.45 s claw-line tell); Ash Hexer 26 / 60 / 4 / 3 XP, keeps 170–250, shoots every 2.8 s for 10.

### 2.3 Timeline (built, `ACTS.prison.timeline`)

| At | Event | Type | Chance | What it does (code) | Tag |
|---|---|---|---|---|---|
| 0:00 | Floor mutator | seeded | 100% (every real run has a seed) | 1 of 6 `FLOOR_MUTATORS` from `eventRng` | Keep |
| 1:10–1:50 | First crate(s) | discovery | 100% | `CRATE_DISCOVERY.first` 70–110 s, then every 55–120 s, 30% pairs | Keep |
| 1:15 | Discovery Director live | director | — | `DISCOVERY.minTime` 75 s | Keep |
| 1:15, 2:30, 3:45 … 8:45 | Formation | formation | 100% | Breach Ring or Stalker Phalanx | Keep |
| 2:30 | **Jailer Krag** | elite | 100% | thrall base, HP ×22, dmg ×2, slam kit 78 r / 24 dmg / 1.0 s tell | Keep |
| 3:00 | **Soul-Echo** | fixed | 100% | ghost stalker, HP 380 + 1.5·t, dmg ×(last run's damageMul or 1.2) | Polish |
| 3:20 | Vault Mimic chest | random | 65% | fake chest 135 from hero; elite HP ×30, drops 2 chests | Keep |
| 3:30 | Rare landmarks open | director | — | `rareMinTime` 210 s | Keep |
| 4:00 | Cursed Obelisk | random | 60% | 6 stalker/hexer ring at 230 + 1 chest | Polish (no landmark art/tell) |
| 5:00 | **Vex the Iron-Bound** | elite | 100% | stalker base, HP ×40, line-dash 165 long / 22 dmg / 0.85 s tell | Keep |
| 5:40 | Wandering Priest | random | 55% | heal 50%, +1 reroll, +10% Haste (no NPC, instant) | Polish |
| 6:20 | Dark Trader | random | 55% | NPC 155 away; 3 offers for run Gold | Keep |
| 7:30 | **Pyre-Keeper Vane** | elite | 100% | hexer base, HP ×45, 8-bolt radial volley 13 dmg / 0.95 s tell | Keep |
| 8:10 | Ley-Storm Surge | random | 60% | 25 s: spawn ×1.6, XP ×2 (banner says "XP/Gold"; gold is NOT doubled) | Polish (fix banner or code) |
| 10:00 | **The Warden** | boss | 100% | section 5 | Rebuild |

Elite shared rules (`ELITE_RULES`): stun ×0.4, slow ×0.6, knockback ×0.25, 15 Gold, XP ×1.15, chest grab radius 26, banner 2.6 s. Each Act elite drops 1 Gear Chest (opens the Reliquary choice) and has a 35% Ley Gem roll (Mimic 50%).

### 2.4 Minute-by-minute player experience (current + PROPOSED adds)

| Window | Pressure | Player job | Optional detours available | PROPOSED additions |
|---|---|---|---|---|
| 0:00–1:15 | trickle of thralls | learn stick, first level-ups (Lv 2 ability draft) | Guardhouse Entry, Cellblock Row nearby | Guardhouse "no spawns for 60 s" safe bubble from the concept (Missing) |
| 1:15–2:30 | first formation, crates, first landmark rolls | pick a direction to explore | crates; uncommon landmarks; Crimson Trail start (~1150 from origin) | none |
| 2:30–5:00 | Krag, Echo, Mimic, Obelisk | first DPS check | Whispering Grate (outer ring), Gallows Yard braziers | Pacifist's Opening check at 2:30; Shackle-Breaker (before 4:00) |
| 5:00–7:30 | Vex, Priest, Trader | build should be online (2–3 abilities at Lv 3+) | rare landmarks; trader | Unlearning genie (parked) |
| 7:30–10:00 | Vane, Ley-Storm, cap pressure | survive, hold the satchel | last chance to finish secrets | PROPOSED "satchel glow" HUD pulse when carrying ≥ 2 AP |
| 10:00+ | Warden | boss fight inside the arena | Warden's Blindspot (PROPOSED secret) | arena boundary + phases |

### 2.5 Level-ups (summary; full rules in 06_SYSTEMS §1)

- XP to next level: `3 + 3·(L−1) + floor((L−1)^1.15)` → Lv 2 needs 3, Lv 10→11 needs 42, Lv 20→21 needs 89. Cumulative to Lv 20 ≈ 897 XP.
- Draft cadence: level-ups landing on Lv 2, 6, 10, 14 … offer ability cards (class 60 / neutral 20 weight, ×1.35 if the tag matches the build); the three between offer stat cards (common 52% / rare 30% / epic 13% / legendary 5%) with a 55% chance the third card is a passive.
- Controls: rerolls (saved tokens + free), 2 Banish charges, 1 Pin.
- Typical bot level at 10:00: low 20s (Sim Lab; humans higher).

---

## 3. The map

### 3.1 Layout (built, `engine/worldLayout.ts`)

| Rule | Value | Tag |
|---|---|---|
| World | infinite; spatial grid wraps (32×32 cells of 64) | Keep |
| Layout cell | 750 × 750, one set piece max per cell, seeded by `mix(seed, i, j)` | Keep |
| Rings (distance from run origin) | inner < 900, middle < 1900, outer ≥ 1900 | Keep |
| Fill chance per cell | inner 0.55, middle 0.62, outer 0.72 | Polish (outer may be too dense for "hard to find") |
| Start cell (0,0) | always `START_SET_PIECE.prison` = Guardhouse Entry | Keep |
| Jitter | piece centre jittered inside cell minus radius minus 30 margin | Keep |
| Deterministic | pure functions; sim and renderer agree; no RNG stream draws | Keep |
| Random floor islands | stay out of set-piece footprints | Keep |

Concept rings were 0–600 / 600–1400 / 1400+; the code uses 900 / 1900. **Keep the code values** (they were tuned to screen size).

### 3.2 Tiles, floor and props (built)

| Layer | Content | Source | Tag |
|---|---|---|---|
| Base | 3 seamless 1024² webp (earth, stone, ash) splatted by world-continuous fBm noise, baked into 512² chunks | `public/assets/arena/floor/`, renderer `buildFloorChunk` | Polish (faint chunk seams on device) |
| Islands | 1–3 stone islands per chunk, stone regions only | floor_atlas | Keep |
| Decals | 6–12 soft decals per chunk, themed by region; additive ley decal | floor_atlas | Keep |
| Props | 20–40 clustered props per chunk; skulls ≤ 1/chunk; pale props muted 30% | floor_atlas | Keep |
| Lights | braziers, candle stubs, ritual circles push light pools | renderer `FLOOR_LIGHTS` | Polish (floating flames with no holder — POLISH LIST) |
| Atmosphere | drifting fog + ley glow, off on Low quality; gloom constant 0.36 | renderer | Polish (raise ambient a little — AUDIT 12-11) |
| Set-piece props | discovery atlas: gallows, whipping post, braziers lit/unlit, bench, chain post, guard table, cage, crates, barrels | `public/assets/arena/discovery/` | Keep |

### 3.3 Solids rule (built — Keep)

- `SetPiecePart.solid` = collider radius as a fraction of the part's width, at its base (`y + 0.15·w`).
- `sim.collideSolids` pushes the hero and non-boss enemies out (enemies slide). Projectiles and bosses ignore solids.
- Solid today: Gallows (`w 110, solid 0.3`), 4 Gallows Yard braziers (`w 30, solid 0.3`). Nothing else.
- PROPOSED additions (only big upright props): Whipping Post (0.25), Cage (0.3), Weapon Rack (0.25). Never: bones, chains, pebbles, candles, shackles, decals, islands.
- Rule for new acts: a prop is solid only if it is taller than the hero and its art exists. Encode it in data; never in the renderer.

### 3.4 Act 1 set pieces (all 9 built in `data/setPieces.ts`)

| # | Set piece | Ring | Radius | Weight | Landmark slot | Secret | Solids | Touches | Tag |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Guardhouse Entry | start (inner) | 190 | 0 (start only) | — | — | — | floor | Polish (concept's 60 s safe bubble Missing) |
| 2 | Cellblock Row | inner | 240 | 3 | — | — | — | floor, crates | Keep |
| 3 | Whipping Post | inner | 140 | 2 | — | — | — (PROPOSED post solid) | floor, crates | Keep |
| 4 | The Gallows Yard | middle | 260 | 3 | (0, 70) | Brazier of the Penitent | gallows, 4 braziers | floor, discovery, secrets | Keep |
| 5 | Ash Pit | middle | 200 | 2 | (0, 0) | yes (unused) | — | floor, discovery, secrets, mutators | Polish (concept's 10% slow in ash: Missing) |
| 6 | Rusted Armory Alcove | middle | 170 | 2 | (0, 10) | — | — | floor, discovery | Keep |
| 7 | Executioner's Circle | outer | 260 | 3 | (0, 0) | yes (unused) | — | floor, discovery, secrets, elites | Polish (timed elite ambush: Missing) |
| 8 | Collapsed Mine-Shaft | outer | 210 | 2 | (0, 0) | yes (unused) | — | floor, discovery, secrets, leyGems | Polish ("guaranteed vein" not enforced) |
| 9 | The Oubliette Grate | outer | 150 | 2 | — | Whispering Grate | — | floor, secrets | Keep |

PROPOSED per-piece behaviour still missing (from ACTS_CONCEPT §2), each a small data flag:
- `safeSeconds` (Guardhouse: no spawns within radius for the first 60 s).
- `slowEnemies` (Ash Pit: enemies inside move 10% slower).
- `prefersLandmark` (Mine-Shaft: first rare roll goes to its slot as a Ley-Crystal Vein).
- `ambush` (Executioner's Circle: entering it after 5:00 spawns a timed elite once per run).

---

## 4. Finding things: Discovery Director, landmarks, crates, events, secrets

### 4.1 Discovery Director (built — Keep, `data/discovery.ts`)

| Parameter | Value | Meaning |
|---|---|---|
| minTime / rareMinTime | 75 s / 210 s | no finds before 1:15; rare tier from 3:30 |
| threshold | 100 | luck needed per roll |
| luckPerSec / perKill / perNewCell | 0.55 / 0.22 / 5 | explore cell = 260 units |
| baseChance / pityStep | 0.5 / +0.2 per miss | |
| maxActive | 2 unused landmarks in the world | |
| spawnMin–Max | 640–1250 from hero, 60% forward bias | always off screen |
| Set-piece slot preference | 80% if a free slot is in band | |
| despawn | 2600 | unused landmarks far away vanish; slot freed |
| tellRange / seenRange | 1150 / 330 | faint edge glow → pointer once seen |
| tier weights | uncommon 72 / rare 28 (rare only middle+outer) | |

Expected finds per 10:00 run: luck ≈ 0.55·525 s ≈ 290 + kills (≈1,500·0.22 ≈ 330) + exploring (≈ 20 new cells·5 = 100) ≈ 720 → ~7 rolls → ~4–5 landmarks spawned, fewer reached.

**OWNER DECIDES:** "hard to find". Today a player who walks sees ~4 landmarks per run, each with a tell glow. Recommendation: lower `luckPerKill` to 0.12 and `baseChance` to 0.4 (→ ~3 spawns/run), keep tells faint, and let the Altar Discovery branch (06 §11) buy back visibility. Pointer only after "seen" stays.

### 4.2 Landmarks (`data/runEvents.ts` `LANDMARKS`, sim `stepLandmarks`)

Built (6). Touch radius 28; one use each.

| Landmark | Tier | Effect (code) | Cost / risk (code) | Tag |
|---|---|---|---|---|
| Blood Shrine | uncommon | +20% damage, +10% crit (run) | lose 25% current HP | Polish (concept: 4 s channel + elite pack) |
| Cursed Anvil | uncommon | +1 level to a random owned ability (or +15% atk speed) | 4-stalker ambush | Keep |
| Shattered Reliquary | uncommon | +1 Gear Chest, +1 reroll, +20 Gold | none | Polish (needs a guard) |
| Ley-Crystal Vein | uncommon | +1 Ley Gem (run), +60 XP | none | Keep |
| Soul Brazier | rare | 20 s Frenzy, +10% Multi-Cast | none | Polish (concept: frenzy wave) |
| Forgotten Armory | rare | +1 ability level (or +10% dmg), +25 Gold | none | Polish (concept: mini-boss guard + gear drop) |

Art exists but no data (atlas `lm_*`): **Missing**.

| PROPOSED landmark | Tier | Effect | Cost / risk | Touches |
|---|---|---|---|---|
| Ossuary Totem | uncommon | 2 skeletal guardians for 40 s | −10% max HP (run) | companions, sustain |
| Siphon Obelisk | rare | pulls all gems/coins on screen, +25% value | 5 s later a dodgeable shockwave ring | economy, magnet |
| Penitent's Scale | rare | doubles the satchel's Gold/Scrap/Gems (not AP) if survived | +20% damage taken (run) | satchel, curses |
| Abyssal Font | secret tier | +1 AP to the satchel and +1 Ley Gem | 20 s gauntlet vs 2 elites | Altar, satchel |

### 4.3 Crates and power-ups (built; detail in 06 §9)

- Spawn: first at 70–110 s, then every 55–120 s, 470–780 from hero (off screen), 30% pairs, max 2 alive, despawn beyond 1400.
- Smashed by touch (26) or any friendly shot; drops 1 of 8 power-ups by weight; pickups last 20 s.
- Weights: heal 3, gold 3, lure 2, fervor 2, wrath 1.4, magnetOrb 1.5, frenzyTonic 1.5, leyGemShard 0.6 (≈ 4% of crates).
- Tag: **Keep** (spawn), **Polish** (`CRATE_RULES.first/every/spawnMin/spawnMax` are dead after the discovery switch; delete them).

### 4.4 Random events (built)

| Event | Trigger | Effect | Tag |
|---|---|---|---|
| Vault Mimic | 3:20, 65% | strange chest; touching spawns Mimic elite (HP ×30, dmg ×2.1); drops 2 chests | Keep |
| Cursed Obelisk | 4:00, 60% | instant 6-foe ring at 230 + a chest | Polish (no object to approach; make it a landmark-style object the player chooses to touch) |
| Wandering Priest | 5:40, 55% | instant heal 50%, +1 reroll, +10% Haste | Polish (free buff with no choice; give it an NPC and a choice) |
| Dark Trader | 6:20, 55% | NPC; pauses; 3 offers for run Gold: heal 60% (30 g), reroll (45 g), +1 level (60 g) | Keep (Polish: offers are fixed) |
| Ley-Storm Surge | 8:10, 60% | 25 s: spawn ×1.6, XP ×2 | Polish (banner/code mismatch on Gold) |
| Soul-Echo | 3:00, always | ghost of last run's class | Polish (spawns even on the first run as "Fallen Vanguard"; concept: at the spot/minute you died) |
| Formations | every 75 s | Breach Ring / Stalker Phalanx | Keep |

PROPOSED events (from concept + parked ideas; add to the timeline as `random` entries; each new seeded entry needs `npm run golden`):

| Event | When | What | Reward | Risk |
|---|---|---|---|---|
| Warden's Lockdown | 5:00–8:00, 35% | grates (wfx_fence) close a 260-radius arena for 25 s | gilded chest: free ability rank-up | no escape |
| Pilgrim's Last Stand | 3:00–7:00, 30%, outer ring | protect a kneeling NPC 15 s | free passive rank | split focus |
| Cursed Blood-Rain | 6:00–8:30, 10% | 30 s, enemies +15% speed | kills drop double XP | faster swarms |
| **The Unlearning** (parked idea) | after 3:00, max 1/run, 25% | genie NPC: unlearn 1 ability, pick: (a) 1 of 3 random abilities at the same level, (b) +10% permanent run stat, (c) Epic+ gear into the satchel | as listed | lose a built ability |

### 4.5 Secrets (`data/secrets.ts`, sim `stepSecrets`)

Secrets activate only in the `prison` act; layout from seed hashes (no RNG draws, golden-safe). All rewards go to the satchel.

| Secret | Status | Hint | Find | Challenge (code) | Reward (code) | Seal | Tag |
|---|---|---|---|---|---|---|---|
| The Crimson Trail | built | blood footprints from ~1150 from origin | follow to the Sacrifice Ring at ~2150 | step in; kill 25 inside the ring (r150) within 25 s; Blood Hounds 5 per 2.2 s; retry after 30 s | 1 AP + 60 Gold | firstMartyr | Keep |
| The Whispering Grate | built | blue glow on the Oubliette Grate | stand still within 42 for 4 s | fence r210 lockdown: 2 hexers + 15 thralls; breaks when all die (60 s safety, no reward) | 2 AP + 3 Ley Gems | sunkenCell | Keep |
| Brazier of the Penitent | built | 4 unlit braziers + a lit candle in Gallows Yard | touch candle → KINDLED 18 s; touch all 4 braziers | Pyre-Apostate Kael (hexer base, HP ×26, dmg ×1.8) | 1 AP + 120 Gold + 20 Scrap | ashenPenance | Keep |
| Pacifist's Opening | **Missing** | Altar seal riddle | reach 2:30 at level ≤ 3 (DECISIONS tweak) | beat Krag at that level | PROPOSED 2 AP + 150 Gold | ironRestraint | Missing |
| Shackle-Breaker | **Missing** | rusted chain piles at Whipping Post / Executioner's Circle | smash 15 chain/crate props before 4:00 | 3 Iron Mimics | PROPOSED 1 AP + 35 Scrap | unboundIron | Missing (needs destructible props) |
| Warden's Blindspot | **Missing** | Altar riddle "stand in the jailer's light" | during the Warden fight, 5 s total inside his lantern ring | survive close sweeps | PROPOSED 2 AP + 3 Ley Gems | blindJailer | Missing (depends on Warden rebuild) |

Notes:
- The three seal ids (`firstMartyr`, `sunkenCell`, `ashenPenance`) are referenced but **no matching `ALTAR_SEALS` entries exist** in `data/altar.ts`; `secretsFound` is saved but nothing reads it yet. **Missing** (06 §11).
- Item rewards from the concept (Blood-Forged Signet, Cinder-Core Relic) wait for the gear pass. **Missing**.
- AP from built secrets: 4 total. With the 3 PROPOSED: 9 AP for Act 1 secrets.

### 4.6 Satchel (built — Keep; rules in 06 §10)

- Holds AP, Gold, Ley Gems, Scrap and secret ids found this run. HUD chip shows `satchel_0..2` art.
- Claimed in `SurvivorsGame.finish` only when `sim.claimSatchel()` returns non-null: `state === 'won' || wardenSlain`.
- Dying loses everything in it. RunEndModal shows "Satchel claimed" or "Satchel lost".
- **OWNER DECIDES:** does reaching 10:00 (Warden spawned) without killing him count as survived? `secrets.ts` comments say "or the Act timer reached", the code says Warden kill only. Recommendation: **Warden kill only** — the boss is the extraction gate and gives the satchel its tension.

### 4.7 Altar side loop (in-run part)

Today: Altar Seals awaken after the run from milestone checks (`checkAltarDiscoveries`) or are bought at the Altar. In-run, only secrets feed AP. **Missing** in-run Altar content:
- PROPOSED "Altar whispers": an awakened-but-unsolved seal shows its riddle on the pause screen for the current Act (helps the hard-to-find goal without markers).
- PROPOSED Abyssal Font landmark (4.2) as the one in-run AP source outside secrets.
- The side loop stays optional: never on the critical path to the Warden, never time-gated after 9:00 except Warden's Blindspot.

### 4.8 Trader (in-run)

Built Dark Trader (4.4). Spends **run Gold** (`goldFound`), which would otherwise be banked at run end, so every buy is a real trade-off. Keep. PROPOSED: a 4th rotating slot (one of: Curse pact, Seeker's Compass, Reroll Die ×2) seeded from `eventRng`.

---

## 5. The Warden

### 5.1 Built (Rebuild in place)

| Stat | Value | Source |
|---|---|---|
| HP | 82,000 flat (no time scale; tuned in Batch 6) | enemies.ts |
| Speed / radius / contact | 58 / 34 / 88 | enemies.ts |
| CC | stun ×0.3, slow ×0.5, knockback 0, ignores solids | sim `spawnEnemy` |
| Attack cycle | every 3.4 s (enraged 2.4), telegraph 0.98 s (enraged 0.72) | sim `stepWarden` |
| Enrage | below 35% HP: speed ×1.45, faster cycle, bigger volley | sim |
| Pattern 0 Earthshatter Slam | 105 r at hero's position, 125 dmg (175 enraged); then ring 100–185 after 0.55 s, 85 dmg | `WARDEN_PATTERNS` |
| Pattern 1 Chain-Pull | line 230 × 34; yanks hero up to 95 toward him unless dashing/invulnerable; then sweep r85, 85 dmg | |
| Pattern 2 Prison Volley | 12 bolts (16 enraged) speed 175, 42 dmg; summons 3 thralls (+1 stalker enraged) | |
| Normal spawning | stops when he spawns | sim `stepSpawning` |
| HUD | timer shows "THE WARDEN"; overhead HP bar; red edge pointer | SurvivorsHUD, renderer |
| Sim Lab | Lv 0 smart bot: Warden reached 25%, win 0%; Lv 10 Rare + tree: win 100% | AI_HANDOFF Batch 7 |

Problems: no phases, no arena, the hero can kite forever on an infinite map, Warden's Blindspot can't exist, and the boss HUD frame (`frame_boss`, `boss_skull` from the HUD pack) is unused.

### 5.2 PROPOSED three-phase fight (art ready: `discovery2` `wfx_*`, `beam_ley`, `telegraph_wedge`, `slam_ring`)

| Phase | HP | Name | Kit | New data keys (`WARDEN_PHASES` in acts.ts) |
|---|---|---|---|---|
| Arrival | — | The Tenth Bell | 2 s intro banner; arena fence rises (r 460 around the midpoint of hero and Warden) | `arenaRadius 460`, `introSec 2` |
| 1 | 100–65% | Iron Decree | current 3-pattern rotation, except Slam becomes a 140° chain sweep wedge (`telegraph_wedge`, 1.0 s, r 150, 110 dmg); lantern slam summons 4 thralls every 8 s | `sweepArc 140`, `sweepRange 150`, `summonEvery 8`, `summonCount 4` |
| 2 | 65–30% | Shackled Arena | fence shrinks 25% over 3 s (460 → 345); 3 slow manacle shots (`wfx_manacle`, speed 120) root 1 s on hit; Chain-Pull stays | `shrinkTo 0.75`, `manacles 3`, `rootSec 1` |
| 3 | 30–0% | Ley-Overload | lantern breaks (`wfx_lantern_broken`); 2 ley beams (`beam_ley`) rotate clockwise 40°/s; charges at hero every 6 s leaving ash (`wfx_ash`, 3 s, 12 dps); enrage stats apply | `beams 2`, `beamTurn 40`, `chargeEvery 6`, `ashDps 12` |

- Arena boundary: radial clamp of the hero to the fence (replace the identity `clampX/clampY` with a `clampToArena()` used only while `arena` is set). Non-boss enemies outside the fence are culled at arrival; summons spawn inside it. Fence parts: `wfx_fence`, `wfx_fence_corner`, `wfx_chain_anchor` (not solid props; the clamp does the work).
- Lantern ring for Warden's Blindspot: radius 70 around the Warden in phases 1–2; standing inside accumulates time (5 s total → secret).
- HP: keep 82,000 for now; re-run Sim Lab after phases (target: Lv 0 smart bot reaches the Warden 25–35% and wins < 5%; Lv 10 + Rare gear wins 70–85%, not 100%).
- Boss bar: use `frame_boss` + `boss_skull` with phase ticks at 65% and 30%.
- Each phase change: 0.4 s hit-stop, banner, telegraph SFX.

**OWNER DECIDES:** keep the boss's HP flat, or scale it with the class level / gear power? Recommendation: flat. The Warden is a fixed bar to measure growth against; Endless is where scaling lives.

---

## 6. Win and lose flow

### 6.1 Built

| Step | Win (Warden killed, normal mode) | Lose (HP 0) |
|---|---|---|
| Sim state | `won`, `stats.time` frozen | `dead` |
| Screen | RunEndModal: won, stats, rewards, Fusions, seed code, satchel claimed | same, satchel lost |
| Gold | `goldFound + 16·min + 4·level + 200` | `goldFound + 16·min + 4·level` |
| Gear items | `(t≥60 ? 1 : 0) + floor(t/180) + 2` (last one at least Rare) + 1 per chest (Uncommon+) | same minus the +2 and the Rare floor |
| Ley Gems | found + 3 (Act 1 clear) | found + 1 at 5:00 + 1 at 8:00 survived |
| Class XP | 25% of Descent Score | same |
| Satchel | claimed | lost |
| Records | runs, wins, bestTime, per-class runs/wins/bestTime/bestScore/bestEndlessTime | same |
| Milestones | kragSlain/vexSlain/vaneSlain/mimicSlain/wardenSlain, maxRunLevel | same |
| Echo | `lastEcho` = this class, level, damageMul | same |
| Dailies | progress fed | same |
| Altar | `checkAltarDiscoveries` (+2 Ley Gems per seal awakened) | same |
| Buttons | Restart / Campfire | same |

Descent Score: `base = 1.5·t + 0.6·kills + 18·level + 80·elites + 60·mimics + (won ? 600·actIndex : 0)`, × `actMul = 1 + 0.45·(act−1)` × `endlessMul = 1 + 0.05·max(0, (t − 600)/60)`.

Worked example, Act 1 win at Lv 22 with 1,500 kills, 3 elites, 1 mimic: base = 900 + 900 + 396 + 240 + 60 + 600 = 3,096 → Class XP 774 (≈ Lv 0→4 on a new class; Lv 25 needs ~28,400 cumulative ≈ 37 such wins).

### 6.2 Gaps

| Gap | Tag | Fix |
|---|---|---|
| Run-end loot uses `Math.random`, not the run seed | Polish | Seed it from `lootRng` so a shared seed reproduces the loot too (OWNER DECIDES; recommendation yes) |
| No Act-clear moment (rewards just appear in the same modal) | Missing | PROPOSED "Act Cleared" banner + Iron Lift Key reveal + "Act 2: coming soon" card; first clear pays 3 AP (06 §11) |
| `milestones.wardenSlain` only set when `state === 'won'`, not on an Endless Warden kill | Rebuild (small) | set it on `wardenSlain` too |
| No death recap (what killed you, at what time) | Missing | PROPOSED: last 3 damage sources on the death screen |
| RunEndModal score breakdown exists; Class XP bar, gems, gear earned are in, v2 frames not | Polish | AI_HANDOFF next task 4 |

---

## 7. Act 1 rewards summary (per run; formulas from code, amounts are Hark estimates)

| Source | Typical loss at 5:30 | Typical win at 10:00 |
|---|---|---|
| Run Gold (end payout) | goldFound ~60 + 88 + ~60 = ~210 | ~150 + 160 + ~90 + 200 = ~600 |
| Gear items | 1 + 1 + chests (~1–2) = 3–4 | 1 + 3 + 2 + chests (~3–4) = 9–10 |
| Ley Gems | 1 (5:00) + ~0.5 elites + ~0.3 veins ≈ 2 | 3 + ~1 elite + ~0.5 ≈ 4–5 |
| Scrap | only from auto-salvage filter | same |
| AP / satchel | lost | 0–4 (if secrets done) |
| Class XP | ~250 | ~770 |

Owner check: a fresh account needs 3/6/10 Ley Gems per spec tree tier (19 per spec, 57 per class, 228 for all four classes). At ~4–5 gems per win plus 3/day from dailies, one class's full tree is ~2 weeks of daily play. See 06 §8 and the confirmation list.

---

## 8. Act 1 content list (everything, one place)

| Kind | Built | Missing / PROPOSED |
|---|---|---|
| Waves | Cells, Yard, Pits, Deep Block | — |
| Enemies | Chain Thrall, Cell Stalker, Ash Hexer | Blood Hound (uses stalker), Iron Mimic (small) — PROPOSED own sprites |
| Elites | Jailer Krag, Vex the Iron-Bound, Pyre-Keeper Vane, Vault Mimic, Pyre-Apostate Kael (secret), Soul-Echo | — |
| Affixes | Hasted, Molten, Juggernaut, Vampiric | — |
| Boss | The Warden (3 patterns + enrage) | 3 phases + arena (§5.2) |
| Set pieces | 9 (§3.4) | per-piece behaviours (§3.4) |
| Landmarks | 6 | 4 with art (§4.2) |
| Power-ups | 8 | 10 concept pickups (06 §9) |
| Mutators | 6 (always one per run) | Curses (06 §9.3) |
| Random events | Mimic, Obelisk, Priest, Trader, Ley-Storm, Echo, 2 formations | Lockdown, Pilgrim, Blood-Rain, Unlearning |
| Secrets | Crimson Trail, Whispering Grate, Brazier of the Penitent | Pacifist's Opening, Shackle-Breaker, Warden's Blindspot |
| Altar Seals tied to Act 1 | 10 milestone seals (Warrior/Mage abilities, shared, lore) | 6 secret seals (ids exist, entries don't) |
| Lore | Chronicle I, II | Iron Lift Key, Warden identity |
| Music | 1 run track (`glow`) | Act 1 track + Warden track (PROPOSED) |

---

## 9. Endless Descent

### 9.1 Built baseline

| Piece | Code | Tag |
|---|---|---|
| Unlock | Select Descent list; unlocked when `save.record.wins > 0` | Keep |
| Mode | same Act 1 run with `SimOptions.endless = true` | Keep |
| Warden kill | pays as a clear (`won` in rewards), banner "ENDLESS DESCENT", run continues | Keep |
| Satchel | claimable after the Warden kill (`wardenSlain`) | Keep |
| Enemy HP past 10:00 | × `(1 + 0.15·(m − 10))` on top of `1 + 0.28·m` | Keep (formula) |
| Elites past 10:00 | intended: one Act elite every 90 s with 2 affixes | **Rebuild — never fires** |
| Normal spawns past 10:00 | intended: continue | **Rebuild — never fire** |
| Ley Gems | +1 per 3:00 past 10:00 | Keep |
| Score | `endlessMul = 1 + 0.05·(t−600)/60` | Keep |
| Records | `classRecords[c].bestEndlessTime` (time past 10:00) | Keep |
| Daily quest "win" | counts Endless Warden kill | Keep |
| Sim Lab | `--endless` flag, `maxTime` 900 | Keep (results invalid until the bug is fixed) |

**P0 bug.** `stepSpawning` starts with `if (this.wardenSpawned) return;`. `wardenSpawned` stays `true` after the Warden dies in Endless, so nothing below it runs: no wave spawns, no formations, no Endless elites. After 10:00 the map is empty except stragglers. The test "Endless Descent: the Warden does not end the run, elites keep coming" only checks the state, not spawns. Fix: early-return only while the Warden is alive (`if (this.warden?.alive) return;`), and add a test that steps 120 s past the kill and asserts enemies and one elite spawned. Golden parity is unaffected (normal mode never reaches that branch).

Other built-baseline gaps: the timeline is exhausted at 10:00 (no events, crates continue, Discovery continues); Soul-Echo never respawns; elites come only from Act 1's three.

### 9.2 PROPOSED structure: Depths

Endless = a run of **Depths**. Depth 1 is the normal Act 1 run (0:00–10:00, Warden). Each later Depth lasts 5:00 and ends with a **Gate Guardian** (a reprised act boss).

| Depth | Time | Act theme (rotation) | Ends with | Satchel |
|---|---|---|---|---|
| 1 | 0:00–10:00 | Act 1 | The Warden | banks on kill |
| 2 | 10:00–15:00 | next cleared Act (Act 1 until Act 2 exists) | Warden Echo (60% HP, phase 1+2 only) | banks |
| 3 | 15:00–20:00 | rotation | Gate Guardian of that Act | banks |
| n | 10 + 5·(n−2) … | `clearedActs[(n−1) mod k]` | its Act boss at Depth scale | banks |

- **Satchel banking:** killing a Gate Guardian moves the satchel's contents to a "banked" pile that survives death; a fresh satchel starts. This keeps the carried-vs-claimed tension per Depth without punishing a 25-minute run for one death.
- **Gate rules:** spawning pauses 10 s at each gate; the guardian fights in a small arena (reuse §5.2 fence, r 380).
- **Between gates:** the wave mix of that Act's Deep Block wave (last wave), its elite roster, its affix pool, one random event from its pool per Depth (seeded), formations every 60 s.

### 9.3 Act rotation and set-piece reuse (PROPOSED)

- `worldLayout` filters `p.acts.includes(actId)`. Change the filter input to a set: `actSet: ActId[]`. Normal runs pass `[act]`; Endless passes every cleared Act.
- Each Depth's **floor theme** switches by ring band, not by time, so the world stays consistent: the start area uses Act 1, and each new layout cell picks its Act by `mix(seed, i, j) mod k` among cleared Acts. Set pieces keep their own Act's floor parts.
- Secrets in Endless: each Act's secrets can trigger once per run (same seed-hash layout), rewards go to the current satchel.
- Landmarks: the full pool from every cleared Act; rare tier odds +5% per Depth (cap 50%).
- Until Act 2 ships, rotation = Act 1 only; Depths still add gates and scaling.

### 9.4 PROPOSED scaling formulas (m = run minutes, d = depth)

| Quantity | Formula | At 15:00 | At 20:00 | At 30:00 |
|---|---|---|---|---|
| Enemy HP (non-boss) | `(1 + 0.28·m)·(1 + 0.15·(m−10))` (built) | ×9.1 | ×16.5 | ×37.6 |
| Enemy damage | `1 + 0.06·(m−10)` (new, Endless only) | ×1.30 | ×1.60 | ×2.20 |
| Spawn rate | built quad curve, capped by 260 alive | 18.8/s | 29.4/s | cap |
| Elite cadence | `max(45, 90 − 3·(m−10))` s (built is flat 90) | 75 s | 60 s | 45 s |
| Elite affixes | 2 from 10:00, 3 from 25:00 | 2 | 2 | 3 |
| Gate Guardian HP | `bossBaseHp · (0.6 + 0.25·(d−2))` | 0.6× | 0.85× | 1.35× |
| Rare landmark weight | `28 + 5·(d−1)`, cap 50 | 33 | 38 | 48 |
| Ley Gems | +1 per 3:00 past 10:00 (built) | +1 | +3 | +6 |

Note the HP curve is steep (×37 at 30 min). Sim Lab target after the bug fix: a Lv 25 class with Epic gear dies between 18:00 and 25:00 median. Tune `hpPerMinute` (0.15) first.

**OWNER DECIDES:** Endless gate length (5:00 per Depth) and whether Endless starts at Depth 1 (full Act 1) every time. Recommendation: always start at Depth 1 for now (it doubles as Act 1 practice); add "Start at highest banked Depth − 1" as an Altar Tree node later, not as MTX.

### 9.5 Leaderboards and records

| Item | Status | PROPOSED |
|---|---|---|
| Per-class best Endless time | built (`bestEndlessTime`) | Keep |
| Best Endless depth | Missing | `classRecords[c].bestDepth` (save field, migrate default 0) |
| Endless run history (seed, class, spec, time, depth, score) | Missing | last 20 runs in save `runHistory[]` |
| Local leaderboard screen | Missing | Records popup tab "Endless": per class best time/depth/score + seed code to replay |
| Weekly seeded "Vault Trial" | Missing | fixed weekly seed from UTC week key (like dailies), same mutator for everyone; local best only |
| Global online leaderboard | Missing | needs a backend; out of scope for now |

**OWNER DECIDES:** online leaderboard ever? Recommendation: not before launch. Ship the weekly seeded trial with shareable seed codes first; it gives comparison without servers or cheat handling.

### 9.6 Endless rewards (built + PROPOSED)

| Reward | Built | PROPOSED |
|---|---|---|
| Act clear pay at the Warden kill | yes (gold +200, 3 gems, 2 bonus items) | keep |
| Ley Gems over time | +1 per 3:00 | keep |
| Score multiplier | +5% per minute past 10:00 | keep |
| Depth milestones (DECISIONS: Endless milestones pay the reforge currency) | no | first time reaching Depth 3/5/7 per account: +2/+3/+5 Ley Gems and +1 AP each |
| Gear | normal formula (1 per 3:00) | Gate Guardian drops 1 chest at Depth rarity floor (Depth 3+ Rare, 5+ Epic) |
| Cosmetic | — | Depth 5 / 10 titles and a campfire ember color (account cosmetics, never power) |

---

## 10. Checklist: exists vs missing

### Act 1
- [x] 10:00 timeline, 4 waves, 3 elites with lesson kits, affixes
- [x] Spawn curve, formations, enemy cap, recycle
- [x] 6 floor mutators (one per seeded run)
- [x] Infinite seeded map, rings, 9 set pieces, solids rule
- [x] Natural floor (polish: seams, ambient, floating flames)
- [x] Discovery Director + 6 landmarks + tells/pointers
- [x] Crates (discovery timing) + 8 power-ups
- [x] Mimic, Obelisk, Priest, Trader, Ley-Storm, Soul-Echo
- [x] Satchel + 3 secrets (Crimson Trail, Whispering Grate, Brazier of the Penitent)
- [x] Warden 3-pattern rotation + enrage
- [x] RunEndModal with satchel claimed/lost
- [ ] Warden phases 1–3 + arena boundary + boss bar (art ready)
- [ ] Warden's Blindspot, Pacifist's Opening, Shackle-Breaker secrets
- [ ] Secret seals (`firstMartyr`, `sunkenCell`, `ashenPenance` …) as Altar entries
- [ ] 4 landmarks with art (Ossuary Totem, Siphon Obelisk, Penitent's Scale, Abyssal Font)
- [ ] Set-piece behaviours (safe start, ash slow, mine-shaft vein, circle ambush)
- [ ] Destructible props (needed by Shackle-Breaker)
- [ ] Act-clear moment, death recap
- [ ] Ley-Storm gold mismatch fix; Echo only when a previous run exists
- [ ] Decide enemy damage scaling; delete dead `CRATE_RULES` timing and `dmgScalePerMinute` if unused
- [ ] Act 1 music + Warden music

### Endless
- [x] Unlock after first Warden kill; mode flag; Warden kill pays a clear
- [x] HP scaling past 10:00, Ley Gem per 3:00, score multiplier, bestEndlessTime
- [ ] **P0: spawns and elites after the Warden (bug)** + test
- [ ] Depths + Gate Guardians + satchel banking
- [ ] Act rotation / multi-act layout filter
- [ ] Endless damage scaling, elite cadence and 3-affix elites
- [ ] Depth milestones paying Ley Gems + AP
- [ ] Records: best depth, run history, Endless tab
- [ ] Weekly seeded Vault Trial

---

## 11. OWNER DECIDES (this file)

1. **Enemy damage scaling over time.** Rec: flat in Act 1; `1 + 0.06·(m−10)` only in Endless.
2. **"Hard to find" landmark rate.** Rec: `luckPerKill` 0.22 → 0.12, `baseChance` 0.5 → 0.4 (~3 per run).
3. **Satchel survival rule.** Rec: Warden kill only (not just reaching 10:00).
4. **Warden HP flat vs scaled.** Rec: flat 82,000; retune after phases with Sim Lab targets in §5.2.
5. **Seed the run-end loot.** Rec: yes, from `lootRng`.
6. **Endless structure (Depths of 5:00 with Gate Guardians + satchel banking).** Rec: yes; always start at Depth 1.
7. **Online leaderboard.** Rec: not before launch; weekly seeded trial first.
8. **Secret rewards for the 3 missing secrets** (2 AP + 150 g; 1 AP + 35 Scrap; 2 AP + 3 gems). Rec: as listed.
9. **Penitent's Scale doubles satchel Gold/Scrap/Gems but never AP.** Rec: yes (AP stays a fixed, countable budget).

Sources read: `data/acts.ts, setPieces.ts, discovery.ts, secrets.ts, crates.ts, currencies.ts, runEvents.ts, enemies.ts, balanceConfig.ts, altar.ts`, `engine/sim.ts, worldLayout.ts, lootAndCraft.ts, persistence.ts, rng.ts`, `ui/SurvivorsGame.tsx, SurvivorsHUD.tsx, CampfireHub.tsx, RunEndModal.tsx`, `tests/survivors_meta.test.ts`, `public/assets/arena/discovery*/`, `docs/ACTS_CONCEPT.md, DECISIONS.md, ROADMAP.md, GUARDRAILS.md, SEEDED_RUNS_TACTICAL_AI_SPEC.md, AUDIT_2026-12-11.md`, `AI_HANDOFF.md`.
