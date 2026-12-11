# Acts 1-2 Concept (Gemini draft, 2026-12-11)

Source: Gemini, from the Hark prompt. Status: DRAFT. Zane liked it ("spot on"). Review notes and build order are in DECISIONS.md under 2026-12-11.

## 1. Act 1 and Act 2 Overview

### Act 1: The Prison

- **Theme:** Ironbound subterranean penitentiary where mundane stone and
  rusted shackles meet seeping blue ley-rot.

- **Lore Hook:** Built centuries ago by the Concordat to bury heretics
  and rogue arcanists alive, the upper Dreadspire was never meant to be
  excavated downward. When deep-shaft mining cracked the upper
  ley-crust, raw magic flooded the cellblocks, fusing iron collars into
  prisoners' bones and petrifying the guards inside their plate. You
  wake in the upper tier with a broken shackle and one path: straight
  down toward the lift-gate sealed by the Warden.

- **Objective:** Survive 10 minutes of escalating prison lockdowns and
  defeat **The Warden** at 10:00 to claim the Iron Lift Key and unlock
  Act 2.

- **Zones Over Time:**

  - **0:00–2:30 — The Cells:** Tight stone corridors, rusted iron
    grates, slow shambling packs, low environmental hazard.

  - **2:30–5:00 — The Yard:** Wider cobblestone execution grounds,
    flanking ambushers, first crossfire hexers.

  - **5:00–7:30 — The Pits:** Ash-choked mass graves with chain-linked
    rubble piles and denser elite patrols.

  - **7:30–10:00 — The Deep Block:** Cracked flagstones leaking raw blue
    ley-crystals, heavy armored waves, collapsing arena perimeter at
    10:00.

- **Boss Concept — The Warden (10:00):** A towering, iron-masked jailer
  dragging a heavy chain-flail and a glowing ley-lantern.

  - **Phase 1 (100%–65% HP) — Iron Decree:** Sweeps a wide 140-degree
    chain arc in front of him (telegraphed by a 1-second red floor
    wedge) and slams his lantern down to spawn 4 Chain Thralls every 8
    seconds.

  - **Phase 2 (65%–30% HP) — Shackled Arena:** Drives chains into the
    flagstones, shrinking the walkable ring by 25% and launching 3
    slow-moving iron manacle projectiles that root the player for 1
    second if hit.

  - **Phase 3 (30%–0% HP) — Ley-Overload:** Shatters his lantern; blue
    ley-beams rotate slowly clockwise from his body while he charges
    toward the player every 6 seconds, leaving ash trails.

### Act 2: The Ley-Conduits

- **Theme:** Flooded arcane aqueducts, brass pressure-valves, and raw
  crystalline ley-arteries beneath the prison foundations.

- **Lore Hook:** Beneath the Deep Block lies the true engine of the
  Dreadspire: an ancient network of stone conduits built to siphon raw
  ley-ichor up to the surface spires. Without the Concordat's
  regulators, the pipes have ruptured, crystallizing the tunnel walls
  and warping the wardens' constructs into living lightning rods. To
  reach the Core Vaults, you must survive the conduit surges and shatter
  the Arch-Siphoner controlling the pressure locks.

- **Objective:** Survive 10 minutes of unstable ley-surges and defeat
  **Arch-Siphoner Vaelis** at 10:00 to unlock Act 3 / Endless Descent.

- **Zones Over Time:**

  - **0:00–2:30 — The Cisterns:** Shallow stone channels, flickering
    blue crystal veins, steady swarm pressure.

  - **2:30–5:00 — The Aqueducts:** Long flagstone causeways flanked by
    iron grates where ranged constructs cross-fire.

  - **5:00–7:30 — The Resonator Halls:** Ritual circles etched into
    stone floors that periodically pulse with static energy.

  - **7:30–10:00 — The Pressure Heart:** Dense crystal clusters and
    cracked ash floors where surges fire every 10 seconds.

- **Boss Concept — Arch-Siphoner Vaelis (10:00):** A levitating,
  brass-and-bone arcanist-construct tethered to three ley-pylons.

  - **Phase 1 (100%–65% HP) — Conduit Volley:** Fires a 5-bolt spread of
    blue ley-sparks and activates 1 floor crystal cluster that radiates
    a slow-expanding shockwave ring.

  - **Phase 2 (65%–30% HP) — Pylon Tether:** Becomes 75%
    damage-resistant until you destroy 2 Ley-Crystal Pylons spawned at
    opposite edges of the arena while dodging telegraphed line-beams.

  - **Phase 3 (30%–0% HP) — Pressure Rupture:** Pulls the player gently
    toward the center every 7 seconds while dropping 4 telegraphed
    circular lightning strikes around himself, forcing well-timed dash
    escapes.

- **What Is New in Act 2 vs. Act 1:**

  - **Environmental Hazard — Ley-Surges:** Cracked floor veins glow
    bright blue for 1.5 seconds before discharging a line of damage;
    standing near (not on) a surging vein grants +15% Haste for 4
    seconds.

  - **Tethered Shielding:** New enemy type (**Conduit Drone**) links to
    nearby elites, granting 40% damage reduction until the drone is
    killed.

  - **Richer Crafting Loot:** Introduces **Ley Embers** as rare elite
    drops and unlocks Tier 2 gear bases (level requirement 6–12).

## 2. Set Pieces Per Act

*(Set pieces are placed procedurally by seed in concentric rings around
(0,0)—Inner: 0–600px, Middle: 600–1400px, Outer: 1400px+—using only
existing tile/decal assets so Endless Mode can mix and stitch them
seamlessly.)*

### Act 1 Set Pieces (9)

| Name                     | Ring   | Size   | What's There                                                         | Gameplay Purpose                                                                           | Floor Assets Used                               | Can Hold a Secret? |
|--------------------------|--------|--------|----------------------------------------------------------------------|--------------------------------------------------------------------------------------------|-------------------------------------------------|--------------------|
| **Guardhouse Entry**     | Inner  | Medium | Broken wooden benches, extinguished brazier, cracked stone floor.    | Safe orientation landmark near start; zero spawns for 60s.                                 | stone, flagstones, ash                          | No                 |
| **Cellblock Row**        | Inner  | Large  | Parallel iron grate cells with open rusted doors and bone piles.     | Creates parallel lanes that funnel Chain Thralls into neat lines for piercing skills.      | stone, iron grate, bones, chains                | No                 |
| **Whipping Post**        | Inner  | Small  | Central iron pillar with trailing chains and dried blood decals.     | Visual sightline anchor; holds 1–2 destructible supply crates.                             | earth, chains, blood decals                     | No                 |
| **The Gallows Yard**     | Middle | Large  | Raised flagstone platform with four corner chain-posts and rubble.   | Open arena ideal for kiting elites; high chance to host a Blood Shrine or Forgoten Armory. | flagstones, chains, rubble, blood decals        | Yes                |
| **Ash Pit**              | Middle | Medium | Sunken circular depression filled with grey ash and charred bones.   | Slows enemies by 10% inside the ash; often spawns Volatile Corpse clusters.                | ash, earth, bones                               | Yes                |
| **Rusted Armory Alcove** | Middle | Small  | Collapsed stone arch over an iron grate with scattered weapon racks. | Spawn point for Forgotten Armory or Cursed Anvil landmarks.                                | stone, iron grate, rubble                       | No                 |
| **Executioner's Circle** | Outer  | Large  | Wide ritual circle inlaid in flagstones surrounded by heavy chains.  | High-risk combat bowl; spawns timed elite ambushes and Rare landmarks.                     | flagstones, ritual circle, chains, blood decals | Yes                |
| **Collapsed Mine-Shaft** | Outer  | Medium | Jagged rubble mound exposing raw blue ley-crystals and earth.        | Visual bridge to Act 2 lore; guaranteed Ley-Crystal Vein spawn point.                      | earth, rubble, ley crystals                     | Yes                |
| **The Oubliette Grate**  | Outer  | Small  | Deep iron floor grate ringed by blood decals and bone fragments.     | Trigger site for the "Whispering Grate" secret event.                                      | iron grate, stone, bones, blood decals          | Yes                |

### Act 2 Set Pieces (9)

| Name                     | Ring   | Size   | What's There                                                             | Gameplay Purpose                                                               | Floor Assets Used                                     | Can Hold a Secret? |
|--------------------------|--------|--------|--------------------------------------------------------------------------|--------------------------------------------------------------------------------|-------------------------------------------------------|--------------------|
| **Intake Cistern**       | Inner  | Medium | Clean flagstones crossed by a dormant stone channel and road border.     | Calm starting landmark; teaches players what uncharged ley-channels look like. | flagstones, road, stone                               | No                 |
| **Sluice Gate**          | Inner  | Large  | Twin iron grates spanning a wide stone road with rubble choke points.    | Funnels swarms through two bridges, rewarding AoE zone skills.                 | road, iron grate, stone, rubble                       | No                 |
| **Crystal Outcrop**      | Inner  | Small  | Cluster of three small blue ley-crystals emerging from cracked earth.    | Safe early resource node for XP/Ley Gem shards after 90 seconds.               | earth, ley crystals, stone                            | No                 |
| **Resonator Plaza**      | Middle | Large  | Concentric ritual circle on flagstones linked by four ley-crystal veins. | Active Ley-Surge zone; rewards positioning near veins for Haste buffs.         | flagstones, ritual circle, ley crystals               | Yes                |
| **Ruptured Aqueduct**    | Middle | Medium | Broken stone canal leaking ash-sludge and jagged crystal shards.         | Creates split-path kiting routes against charging constructs.                  | stone, ash, ley crystals, rubble                      | Yes                |
| **Brass Valve Station**  | Middle | Small  | Iron grate platform ringed by heavy chains and scorched ash.             | Primary spawn anchor for Cursed Anvil and Shattered Reliquary landmarks.       | iron grate, chains, ash                               | No                 |
| **The Siphon Crucible**  | Outer  | Large  | Massive ritual circle surrounded by 6 crystal spires and blood decals.   | High-density elite arena; holds Rare/Secret landmarks and high-tier crates.    | ritual circle, ley crystals, flagstones, blood decals | Yes                |
| **Fossilized Bone-Weir** | Outer  | Medium | Calcified bones and chains wedged into an iron grate dam.                | High-risk ambush pocket; spawns Vault Mimics and cursed chests.                | iron grate, bones, chains, earth                      | Yes                |
| **Dead-End Ley-Vault**   | Outer  | Small  | Sealed stone alcove choked with glowing ley-crystals and rubble.         | Dedicated secret room unlocked via trail or resonance puzzle.                  | stone, ley crystals, rubble, ritual circle            | Yes                |

## 3. Enemies

### Act 1: The Prison

| Name                             | Role             | Behaviour in One Line                                                            | First Appears | What It Teaches the Player                                                     |
|----------------------------------|------------------|----------------------------------------------------------------------------------|---------------|--------------------------------------------------------------------------------|
| **Chain Thrall**                 | Fodder Swarm     | Walks steadily toward the player in loose packs with soft separation.            | 0:00          | Basic movement, kiting circles, and XP gem collection rhythm.                  |
| **Cell Stalker**                 | Flanker / Rusher | Predicts player movement vector, flashes a 0.4s red line, then lunges fast.      | 1:15          | Never walk in a straight line; save dash charges for telegraphed lunges.       |
| **Hexer**                        | Ranged Zoner     | Stops at 240px, orbits sideways, and drops a telegraphed floor curse circle.     | 2:00          | Weaving through frontline thralls to eliminate backline casters.               |
| **Jailer Krag** *(Elite)*        | Timed Bruiser    | Heavy armored guard with Juggernaut affix; slams a slow radial shockwave.        | 2:30          | Prioritizing single-target DPS and respecting melee telegraph rings.           |
| **Vex the Iron-Bound** *(Elite)* | Timed Speedster  | Hasted chain-whip executioner that dashes twice in quick succession.             | 5:00          | Using crowd control (Ley-Snare, Chain Frost) to peel fast elites.              |
| **Pyre-Keeper Vane** *(Elite)*   | Timed Caster     | Molten + Vampiric warden who leaves fire pools and heals off nearby thralls.     | 7:30          | Bursting priority targets before they sustain off fodder packs.                |
| **Vault Mimic** *(Event)*        | Ambush Treasure  | Disguised as an ornate crate; twitches when approached, then leaps aggressively. | 3:00+         | Checking crate tells before blindly walking over loot; high risk/reward burst. |

### Act 2: The Ley-Conduits

| Name                            | Role            | Behaviour in One Line                                                            | First Appears | What It Teaches the Player                                                        |
|---------------------------------|-----------------|----------------------------------------------------------------------------------|---------------|-----------------------------------------------------------------------------------|
| **Ichor Husk**                  | Swarm / Hazard  | Shambles forward and bursts into a small slowing ash-puddle on death.            | 0:00          | Kiting forward rather than standing on top of freshly killed packs.               |
| **Conduit Drone**               | Support Tether  | Floats near elites and projects a blue beam granting 40% damage reduction.       | 1:30          | Target prioritization—kill the frail drone before dumping cooldowns on the elite. |
| **Ley-Hound**                   | Pack Skirmisher | Hunts in trios; gains +35% speed whenever crossing a glowing floor crystal vein. | 2:15          | Reading arena floor assets (ley crystals) to anticipate enemy speed spikes.       |
| **Arc-Construct**               | Area Denial     | Plants itself at mid-range and fires a slow rotating lightning beam for 2.5s.    | 4:00          | Rotating around stationary threats while managing surrounding swarms.             |
| **Valve-Warden Gorr** *(Elite)* | Timed Tank      | Juggernaut + Molten construct that pulls the player inward before slamming.      | 2:30          | Positioning outside pull-radius or using dash immunity frames.                    |
| **Siphon-Magus Lyra** *(Elite)* | Timed Summoner  | Hasted caster shielded by 2 Conduit Drones; teleports every 6 seconds.           | 5:00          | Breaking support tethers first and tracking teleport blinks.                      |
| **The Brine-Golem** *(Elite)*   | Timed Colossal  | Vampiric + Juggernaut crystal juggernaut that leaves damaging crystal spikes.    | 7:30          | Full build DPS check and spatial awareness before the 10:00 boss.                 |
| **Crystal Scuttler** *(Event)*  | Loot Runner     | Glowing blue construct that flees away from the player for 12s before burrowing. | 3:30+         | Aggressive chasing into dangerous territory to secure rare Ley Embers/Gems.       |

## 4. Landmarks

*(Landmarks spawn via the Discovery Director in Middle and Outer rings
after 90 seconds. Off-screen tells use a single lightweight edge pulse
or ground trail—zero minimap clutter.)*

| Name                         | Rarity Tier | Where It Spawns | The Tell That Hints At It                                                  | Effect                                                                      | Cost or Risk                                                          | Systems It Touches                              |
|------------------------------|-------------|-----------------|----------------------------------------------------------------------------|-----------------------------------------------------------------------------|-----------------------------------------------------------------------|-------------------------------------------------|
| **Blood Shrine**             | Uncommon    | Middle / Outer  | Faint crimson mist drifting inward along the flagstones toward the shrine. | Grants +25% Damage and +15% Lifesteal for 45s upon completing ritual.       | Stand inside circle for 4s while an immediate elite pack spawns.      | Combat stats, Ley-Agitation, Altar milestones.  |
| **Cursed Anvil**             | Uncommon    | Middle / Outer  | Rhythmic metallic *clang* audio pulse when within 600px.                   | Upgrades 1 equipped gear item by +1 Forge Tier for the rest of the run.     | Costs 150 Gold or 20% current HP.                                     | Gear slots, Gold economy, Power estimation.     |
| **Shattered Reliquary**      | Uncommon    | Middle / Outer  | Soft golden ground shimmer pulsing once every 3 seconds at screen edge.    | Grants 1 free level-up draft card (with 1 free reroll).                     | Guarded by a stationary hexer/construct ambush ring.                  | Level-up draft, Reroll Tokens, Synergies.       |
| **Ley-Crystal Vein**         | Uncommon    | Middle / Outer  | Blue crackles radiating across nearby floor tiles.                         | Drops 25–40 Ley Gems and refills +50% class resource when shattered.        | Takes 3s of proximity/damage to break; attracts nearby swarms.        | Class skill tree, Ley Gems, Class resources.    |
| **Soul Brazier**             | Rare        | Middle / Outer  | Warm amber ember trail drifting across the screen toward the brazier.      | Restores 50% Max HP, clears active Curses, and grants +15% XP gain for 60s. | Single-use per run; attracts a 15-second frenzy wave on ignition.     | Sustain, Curse removal, XP pacing.              |
| **Forgotten Armory**         | Rare        | Outer           | Crossed iron-weapon glint icon briefly pulsing at screen border.           | Drops 1 guaranteed Magic/Rare gear piece scaled to your current class.      | Spawns a mini-boss guard that must be defeated to unlock the rack.    | Gear drops, Salvage/Scrap loop, Class build.    |
| **Ossuary Totem** *(New)*    | Uncommon    | Middle          | Pale bone fragments scattered in a pointing arrow trail on the ground.     | Summons 2 temporary skeletal guardians that fight beside you for 40s.       | Drains 10% Max HP on activation.                                      | Companion/summon scaling, Sustain, Altar Seals. |
| **Siphon Obelisk** *(New)*   | Rare        | Outer           | Deep hum SFX + blue lightning arcs snapping toward the obelisk.            | Pulls all uncollected XP gems and Gold on the map to you with +25% value.   | Overloads after 5s, releasing a dodgeable radial shockwave.           | Economy (Gold/XP), Magnet mechanics.            |
| **Penitent's Scale** *(New)* | Rare        | Outer           | Faint silver-gold balance glow visible through fog at 500px range.         | Doubles your carried secret/chest loot if you survive the rest of the run.  | Applies a permanent +20% enemy damage taken curse for the run.        | Carried vs. Claimed loot, Curses, Risk/reward.  |
| **The Abyssal Font** *(New)* | Secret      | Outer           | A continuous trail of glowing blue ley-drops leading off the main path.    | Awards 1 Altar Point, 1 Ley Ember, and unlocks a hidden Altar Seal entry.   | Triggers a 20-second survival gauntlet against 2 simultaneous elites. | Altar Tree, Altar Seals, Ley Embers, Lore.      |

## 5. Power-Ups and Pickups

*(All 8 existing crate power-ups plus 10 new pickups—kept visually
lightweight with single glowing sprites.)*

| Name                            | Rarity    | Effect                                                                         | Duration  | How It's Found                                 |
|---------------------------------|-----------|--------------------------------------------------------------------------------|-----------|------------------------------------------------|
| **Healing Draught**             | Common    | Restores 30% of Max HP instantly.                                              | Instant   | Wooden crates, random fodder drops (low rate). |
| **Soul Lure**                   | Common    | Increases XP and Gold pickup radius by +150%.                                  | 20s       | Wooden crates, Ash Pit props.                  |
| **Fervor**                      | Common    | Grants +25% Attack Speed and +15% Move Speed.                                  | 15s       | Wooden crates, elite drops.                    |
| **Wrath Sigil**                 | Uncommon  | All abilities deal +30% Critical Strike Damage.                                | 15s       | Iron crates, Blood Shrine perimeter.           |
| **Gold Cache**                  | Common    | Awards 40–90 Gold immediately.                                                 | Instant   | Crates, destructible barrels, Scuttlers.       |
| **Ley Gem Shard**               | Uncommon  | Awards 8–15 Ley Gems for class skill trees.                                    | Instant   | Ley-Crystal Veins, iron crates.                |
| **Magnet Orb**                  | Uncommon  | Pulls every XP gem and Gold coin on the floor to the player.                   | Instant   | Rare elite drop, Siphon Obelisk.               |
| **Frenzy Tonic**                | Rare      | Reduces all ability cooldowns by 40% and fills class resource.                 | 12s       | Ornate crates, mini-boss drops.                |
| **Aegis Ward** *(New)*          | Uncommon  | Grants a temporary barrier absorbing up to 25% Max HP in damage.               | 20s       | Iron crates, Sluice Gate props.                |
| **Cinder Seed** *(New)*         | Uncommon  | Your footsteps leave burning ash trails that damage pursuing swarms.           | 18s       | Ash Pits, Pyre-Keeper drops.                   |
| **Rime Shard** *(New)*          | Uncommon  | Emits a frost pulse every 2s that chills nearby enemies by 40%.                | 15s       | Act 2 Cistern crates, crystal outcrops.        |
| **Scrap Bundle** *(New)*        | Common    | Awards 12–25 Scrap for gear upgrading and reforging.                           | Instant   | Destructible weapon racks, crates.             |
| **Reroll Die** *(New)*          | Rare      | Grants +1 Reroll Token for level-up drafts.                                    | Instant   | Ornate chests, Vault Mimic drops.              |
| **Blood Pearl** *(New)*         | Rare      | Every kill heals 2 HP and extends this buff by 0.5s (up to 15s).               | 8s (base) | Blood Shrines, crimson enemy elites.           |
| **Ley-Spark Core** *(New)*      | Rare      | Triggers +100% Multicast chance on your next 5 ability casts.                  | 5 casts   | Act 2 Resonator Plazas, Conduit Drones.        |
| **Warden's Ration** *(New)*     | Common    | Increases HP regeneration by +5 HP/sec and Armor by +10%.                      | 20s       | Guardhouse Entry / Cellblock crates.           |
| **Seeker's Compass** *(New)*    | Rare      | Pulses a directional arrow toward the nearest undiscovered Landmark or Secret. | 25s       | Shattered Reliquary, Dark Trader event.        |
| **Unrefined Ley-Ember** *(New)* | Legendary | Grants 1 Ley Ember (carried—only kept if you survive/clear the run).           | Carried   | Secret gauntlets, Abyssal Font, Act bosses.    |

## 6. Curses and Mutators

*(Run Mutators are rolled at run start or selected before descending;
Curses are voluntarily accepted mid-run at shrines, events, or items for
immediate power or multiplied rewards.)*

| Name                         | Type    | Downside                                                        | Upside                                                             | How You Get It                                         |
|------------------------------|---------|-----------------------------------------------------------------|--------------------------------------------------------------------|--------------------------------------------------------|
| **Surcharged Ley-Veins**     | Mutator | Floor ley-surges deal +30% damage and trigger 25% more often.   | +25% Haste and +20% Ley Gem drops across the run.                  | Rolled on run start / Act modifier.                    |
| **Iron Tithe**               | Mutator | All enemies have +20% Max HP.                                   | +35% Gold and +35% Scrap drops from all sources.                   | Rolled on run start / Act modifier.                    |
| **Blood-Haze**               | Mutator | Healing Draughts restore 40% less HP.                           | +20% Elite spawn rate and elites drop guaranteed Blood Pearls.     | Rolled on run start / Act modifier.                    |
| **Volatile Corpses**         | Mutator | Enemies explode 0.8s after death in a small telegraphed circle. | Explosions also damage other enemies for 15% of their Max HP.      | Rolled on run start / Act modifier.                    |
| **Swarming Tide**            | Mutator | Non-elite enemy spawn count increased by +30%.                  | +20% XP gem value and faster class resource generation.            | Rolled on run start / Act modifier.                    |
| **Gilded Vaults**            | Mutator | Enemies deal +15% damage and move +10% faster.                  | +50% Gold find and +1 extra item option on mini-boss chests.       | Rolled on run start / Act modifier.                    |
| **Curse of Frailty**         | Curse   | Reduces Max HP by 25% for the remainder of the run.             | Gain +30% All Damage and +15% Critical Strike Chance.              | Accepted at a Blood Shrine or Dark Trader.             |
| **Curse of the Hunted**      | Curse   | An extra elite spawns alongside every 2:30 mini-boss wave.      | Mini-boss chests drop +1 guaranteed Rare+ gear piece.              | Triggered by touching a Penitent's Scale.              |
| **Curse of Lead Chains**     | Curse   | Move Speed reduced by 15% and Dash cooldown +1.5s.              | Gain +35% Armor and +40% Area/Projectile size.                     | Picked up from Oubliette Grate secret or Cursed Anvil. |
| **Curse of Blood-Debt**      | Curse   | Lose 2 Gold every time you take damage from an enemy.           | Gain +1% Damage for every 50 Gold carried (up to +40%).            | Offered by the Dark Trader random event.               |
| **Curse of Arcane Overload** | Curse   | Taking a hit drains 50% of your current class resource.         | Ability cooldowns reduced by 20% and +15% Multicast chance.        | Accepted at an Abyssal Font or Siphon Obelisk.         |
| **Curse of the Blind**       | Curse   | Screen edge fog closes in 20% tighter around your hero.         | +40% Discovery Director luck (higher Rare/Secret landmark spawns). | Optional shrine pact in Middle/Outer rings.            |

## 7. Random Events

*(Triggered dynamically by the Discovery Director between minutes 1:30
and 8:30 so no two 10-minute runs feel identical.)*

| Name                      | Trigger                                                               | What Happens                                                                     | Reward                                                                    | Risk                                                                  |
|---------------------------|-----------------------------------------------------------------------|----------------------------------------------------------------------------------|---------------------------------------------------------------------------|-----------------------------------------------------------------------|
| **The Dark Trader**       | Spawns in Middle ring (4:00–7:00) with a purple lantern glow.         | Pauses combat briefly when interacted with; offers 3 items/boons for Gold or HP. | Discounted Rare gear, Reroll Tokens, or a powerful Curse pact.            | Spending HP leaves you vulnerable to surrounding packs on exit.       |
| **Vault Mimic Ambush**    | Opening an ornate crate after 3:00 (15% seeded chance).               | The crate springs open with teeth and summons 2 smaller Iron Mimics.             | Guaranteed Reroll Die + high Gold/Scrap burst.                            | Immediate close-range burst damage if you don't dodge back.           |
| **The Breach Ring**       | Timed formation spawn around 3:30 or 6:30.                            | 24 Thralls spawn in a shrinking circle with one glowing 70-degree gap.           | Killing the ring leader drops a Frenzy Tonic + Magnet Orb.                | Getting trapped inside the shrinking ring deals heavy contact damage. |
| **Crystal Scuttler Hunt** | Random spawn in Act 2 (3:30–8:00) with a chime SFX.                   | A glowing blue construct sprints away toward Outer ring hazards.                 | Drops 20 Ley Gems + 1 Unrefined Ley-Ember if killed before burrowing.     | Chasing it pulls you through un-cleared packs and ley-surges.         |
| **Warden's Lockdown**     | Random alarm horn in Act 1 (5:00–8:00).                               | Iron grates slam down around a medium arena for 25 seconds against heavy waves.  | Surviving spawns a Gilded Chest with a free ability rank-up.              | Zero room to run away; pure survivability and AoE check.              |
| **Conduit Surge Storm**   | Random static buildup in Act 2 (4:30–8:30).                           | Floor crystal veins pulse rapidly across the screen for 20 seconds.              | Enemies hit by surges take 50% damage; player gets +25% Move Speed.       | Misjudging telegraphed lines deals heavy lightning damage.            |
| **Soul-Echo Apparition**  | Spawns at the location/minute of a previous run's death (after 2:30). | A translucent spectral copy of your fallen hero attacks with 2 abilities.        | Defeating your Echo restores 50% Max HP and drops +30 Scrap.              | Mirrors your own class damage; dangerous if ignored in a crowd.       |
| **Pilgrim's Last Stand**  | Random distress flare in Outer ring (3:00–7:00).                      | A wounded prisoner kneels beside a reliquary under attack by Stalkers.           | Keeping the pilgrim alive for 15s awards a free passive upgrade.          | Dividing focus to protect a stationary NPC in a swarm.                |
| **Cursed Blood-Rain**     | Rare weather shift (6:00–8:30, 10% chance per run).                   | Crimson droplets fall for 30s, buffing enemy speed by 15%.                       | Every enemy killed during the rain drops double XP gems and Blood Pearls. | Faster swarms require active kiting and dash discipline.              |

## 8. Secrets and Challenges

*(Every secret is a completely optional mid-run detour. Rewards marked
**Carried** are held in a glowing satchel icon on your HUD and are only
permanently claimed if you survive/beat the run.)*

### Act 1 Secrets & Challenges (6)

| Name                        | Act   | How It's Hinted                                                                            | How You Find It                                                                  | The Challenge                                                                 | Reward (Carried Until Survived)                                  | Altar Seal or Lore Unlocked                                                  |
|-----------------------------|-------|--------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------------------------------------------------------------------|------------------------------------------------------------------------------|
| **The Crimson Trail**       | Act 1 | Faint blood footprints leading off the flagstones in the Middle ring.                      | Follow the persistent blood trail into the Outer ring without losing it.         | Step onto the Sacrifice Ring at the end and survive a 20s Blood Hound ambush. | 1 Altar Point + **Blood-Forged Signet** (Rare Ring) *(Carried)*. | **Seal of the First Martyr** (Lore + unlocks *Blood Leech* starter option).  |
| **The Whispering Grate**    | Act 1 | Rattling chain audio + faint blue glow rising from an Oubliette Grate.                     | Stand motionless on the Oubliette Grate for 4 seconds.                           | Drops you into a tiny sub-vault against 2 Hexers and 15 Chain Thralls.        | 2 Altar Points + 1 Ley Ember *(Carried)*.                        | **Seal of the Sunken Cell** (Lore on how the first miners breached the ley). |
| **Brazier of the Penitent** | Act 1 | Unlit braziers at the 4 corners of *The Gallows Yard* set piece.                           | Walk past all 4 braziers while affected by any Fire or Molten effect.            | Igniting all 4 summons **Pyre-Apostate Kael**, a secret mini-boss.            | 1 Altar Point + **Cinder-Core Relic** *(Carried)*.               | **Seal of Ashen Penance** (Unlocks *Cinder Ring* neutral spell mastery).     |
| **Pacifist's Opening**      | Act 1 | Cryptic riddle on an Altar Seal silhouette: *"Hunger ignored until the first bell tolls."* | Reach the 2:30 mini-boss (**Jailer Krag**) without collecting a single XP gem.   | Defeat Jailer Krag at Level 1 (gems remain on floor to collect afterward).    | 2 Altar Points + +150 Gold *(Carried)*.                          | **Seal of Iron Restraint** (Lore + permanent +5% XP gain node unlock).       |
| **Shackle-Breaker**         | Act 1 | Rusted chain piles around *The Whipping Post* and *Executioner's Circle*.                  | Smash 15 destructible chain/crate props before minute 4:00.                      | Triggers an immediate swarm of 3 Iron Mimics.                                 | 1 Altar Point + 35 Scrap *(Carried)*.                            | **Seal of Unbound Iron** (Lore on the prison revolt).                        |
| **Warden's Blindspot**      | Act 1 | Altar silhouette hint: *"Stand in the jailer's light without flinching."*                  | During The Warden boss fight, stand inside his lantern ring for 5 total seconds. | Survive the close-range chain sweeps while staying inside the inner zone.     | 2 Altar Points + 1 Ley Ember *(Carried)*.                        | **Seal of the Blind Jailer** (Reveals The Warden's true identity).           |

### Act 2 Secrets & Challenges (6)

| Name                     | Act   | How It's Hinted                                                                   | How You Find It                                                               | The Challenge                                                             | Reward (Carried Until Survived)                                   | Altar Seal or Lore Unlocked                                                     |
|--------------------------|-------|-----------------------------------------------------------------------------------|-------------------------------------------------------------------------------|---------------------------------------------------------------------------|-------------------------------------------------------------------|---------------------------------------------------------------------------------|
| **The Singing Crystals** | Act 2 | Three ley-crystals in *Crystal Outcrop* emit musical chimes when passed.          | Touch the 3 crystals in ascending pitch order (small → medium → large).       | Opens a fissure spawning a Crystal Golem + 2 Conduit Drones.              | 1 Altar Point + **Resonant Prism** (Rare Relic) *(Carried)*.      | **Seal of the Ley-Choir** (Lore on Concordat harmonic tuning).                  |
| **Overcharged Conduit**  | Act 2 | Altar silhouette hint: *"Feed the broken pipe until it weeps blue."*              | Lure 30 enemies into dying directly on top of a surging floor ley-vein.       | Survive the resulting super-surge shockwaves for 15 seconds.              | 2 Altar Points + 1 Ley Ember *(Carried)*.                         | **Seal of Ruptured Veins** (Unlocks *Ley-Snare* + *Chain Frost* synergy bonus). |
| **The Sunken Floodgate** | Act 2 | Bubbles and blue light leaking from a sealed iron grate in *Sluice Gate*.         | Destroy all 4 rubble piles blocking the grate before minute 5:00.             | Releases a flood wave + **The Drowned Jailer** secret elite.              | 1 Altar Point + 40 Scrap *(Carried)*.                             | **Seal of the Lower Cistern** (Lore on the flooded lower wards).                |
| **Untethered Slayer**    | Act 2 | Altar silhouette hint: *"Strike the shielded giant while its chains still hold."* | Kill an elite in Act 2 *without* destroying its linked Conduit Drone first.   | Overcome the elite's 40% damage reduction before the timer escalates.     | 2 Altar Points + +200 Gold *(Carried)*.                           | **Seal of Brute Force** (Lore + +5% Elite damage bonus).                        |
| **The Dead-End Vault**   | Act 2 | A trail of leaking blue ichor droplets leading to *Dead-End Ley-Vault*.           | Dash (Charge / Blink / Disengage) directly into the cracked crystal wall.     | Triggers a 25-second survival lockdown inside the small crystal vault.    | 2 Altar Points + **Arc-Siphoner's Band** (Rare Ring) *(Carried)*. | **Seal of the Hidden Archive** (Lore on the Core Vaults below).                 |
| **Zero-Surge Dancer**    | Act 2 | Altar silhouette hint: *"Walk the aqueducts untouched by the spire's pulse."*     | Beat **Arch-Siphoner Vaelis** without taking damage from any floor Ley-Surge. | Requires clean positioning and dash timing across the full 10-minute run. | 3 Altar Points + 2 Ley Embers *(Carried)*.                        | **Seal of the Unscathed** (Prestige title + gold border cosmetic).              |

## 9. Altar Tree (Account-Wide Progression)

*(24 nodes across 4 branches. Unlocked permanently for every class using
**Altar Points** + **Gold**. Never sold for real money.)*

| Node Name                | Branch                                | Effect                                                                         | Cost (Gold + Altar Points) | Prerequisite                              |
|--------------------------|---------------------------------------|--------------------------------------------------------------------------------|----------------------------|-------------------------------------------|
| **Awakened Spark**       | **Origins** *(Run Start)*             | All classes start every run with +10% Max HP and +10% Damage.                  | 100g + 1 AP                | None (Root)                               |
| **Dual Initiation**      | **Origins** *(Run Start)*             | All classes begin runs with **2 chosen starting abilities** instead of 1.      | 350g + 3 AP                | Awakened Spark                            |
| **Keeper's Reroll I**    | **Origins** *(Run Start)*             | Start every run with +1 free Draft Reroll Token.                               | 250g + 2 AP                | Awakened Spark                            |
| **Seal of Banishment**   | **Origins** *(Run Start)*             | Gain 1 **Banish** charge per run to permanently remove an unwanted draft card. | 400g + 3 AP                | Keeper's Reroll I                         |
| **Draft Anchor**         | **Origins** *(Run Start)*             | Unlock the **Pin** button on level-up drafts to freeze 1 card across rerolls.  | 500g + 4 AP                | Dual Initiation                           |
| **Veteran's Boon**       | **Origins** *(Run Start)*             | Start every run at Level 2 (1 immediate draft pick on spawn).                  | 800g + 6 AP                | Draft Anchor + Seal of Banishment         |
| **Ley-Attunement I**     | **Mastery** *(Account Stats)*         | +4% All Damage and +3% Attack Speed for all classes.                           | 150g + 1 AP                | None (Root)                               |
| **Iron Constitution I**  | **Mastery** *(Account Stats)*         | +20 Max HP and +3% Armor for all classes.                                      | 150g + 1 AP                | Ley-Attunement I                          |
| **Swift Stride**         | **Mastery** *(Account Stats)*         | +6% Move Speed and -8% Movement/Dash cooldown for all classes.                 | 300g + 2 AP                | Iron Constitution I                       |
| **Harmonic Resonance**   | **Mastery** *(Account Stats)*         | Neutral abilities (Bone Volley, Ley-Snare, etc.) deal +15% damage.             | 450g + 3 AP                | Ley-Attunement I                          |
| **Ley-Attunement II**    | **Mastery** *(Account Stats)*         | +6% Critical Strike Chance and +15% Crit Damage for all classes.               | 650g + 4 AP                | Swift Stride + Harmonic Resonance         |
| **Ascendant Vessel**     | **Mastery** *(Account Stats)*         | +10% Class Resource generation and +10% Ultimate/Ascendance duration.          | 900g + 6 AP                | Ley-Attunement II                         |
| **Scavenger's Eye**      | **Fortune** *(Loot & Economy)*        | +15% Gold and +15% Scrap dropped across all runs.                              | 150g + 1 AP                | None (Root)                               |
| **Magnetic Pull**        | **Fortune** *(Loot & Economy)*        | +25% base XP and Gold pickup radius for all classes.                           | 250g + 2 AP                | Scavenger's Eye                           |
| **Alchemist's Potency**  | **Fortune** *(Loot & Economy)*        | Crate power-ups last +25% longer and Healing Draughts heal +10% more.          | 350g + 2 AP                | Magnetic Pull                             |
| **Reforger's Discount**  | **Fortune** *(Loot & Economy)*        | Reduces Gold cost of Armory upgrades and Ley Ember reforging by 20%.           | 500g + 3 AP                | Scavenger's Eye                           |
| **Gilded Reliquaries**   | **Fortune** *(Loot & Economy)*        | +15% chance for gear drops to upgrade one rarity tier (Magic → Rare).          | 700g + 5 AP                | Alchemist's Potency + Reforger's Discount |
| **Carried Satchel**      | **Fortune** *(Loot & Economy)*        | Even if you die in a run, you keep 50% of carried Gold and Scrap from secrets. | 950g + 6 AP                | Gilded Reliquaries                        |
| **Sixth Sense**          | **Discovery** *(Secrets & Landmarks)* | Off-screen landmark and secret tells appear 35% earlier and brighter.          | 200g + 1 AP                | None (Root)                               |
| **Cartographer's Luck**  | **Discovery** *(Secrets & Landmarks)* | Increases Discovery Director luck meter by +20% (more Rare landmarks/events).  | 350g + 2 AP                | Sixth Sense                               |
| **Pact-Breaker**         | **Discovery** *(Secrets & Landmarks)* | Reduces the downside penalty of all mid-run Curses by 25%.                     | 450g + 3 AP                | Cartographer's Luck                       |
| **Relic Resonance**      | **Discovery** *(Secrets & Landmarks)* | Unlocks shared Altar Seal Relics in the loot pool for all classes.             | 600g + 4 AP                | Sixth Sense                               |
| **Whisper-Reader**       | **Discovery** *(Secrets & Landmarks)* | Reveals the exact Act and Zone hint on locked Altar Seal silhouettes.          | 750g + 5 AP                | Pact-Breaker + Relic Resonance            |
| **Keeper of the Vaults** | **Discovery** *(Secrets & Landmarks)* | Secret gauntlets award +1 bonus Ley Ember upon surviving the run.              | 1,000g + 7 AP              | Whisper-Reader                            |

### 16 Ways to Earn Altar Points (AP)

1.  **First Clear of Act 1 (The Prison):** +3 AP

2.  **First Clear of Act 2 (The Ley-Conduits):** +4 AP

3.  **Clear Act 1 with All 3 Launch Classes:** +3 AP

4.  **Clear Act 2 with All 3 Launch Classes:** +4 AP

5.  **Slay 1,000 Total Enemies (Account-Wide):** +1 AP

6.  **Slay 10,000 Total Enemies (Account-Wide):** +2 AP

7.  **Defeat 25 Timed Elites:** +1 AP

8.  **Defeat 100 Timed Elites:** +2 AP

9.  **Discover Every Landmark Type at Least Once:** +2 AP

10. **Complete Each Act 1 Secret & Survive the Run (6 secrets):** +1 to
    +2 AP each (9 AP total)

11. **Complete Each Act 2 Secret & Survive the Run (6 secrets):** +1 to
    +3 AP each (11 AP total)

12. **Win a Run While Carrying 2 or More Active Curses:** +2 AP

13. **Defeat 5 Vault Mimics:** +1 AP

14. **Trigger 10 Ability-Pair Synergies Across Runs:** +1 AP

15. **Defeat a Soul-Echo Apparition:** +1 AP

16. **Complete an Act 1 or Act 2 Run with Zero Healing Draughts Used:**
    +2 AP

### How the Altar Tree Differs From Class Skill Trees (Zero Overlap)

The **Altar Tree** is strictly **account-wide infrastructure, run
economy, and discovery mechanics**—it modifies how runs start (2
starting abilities, rerolls, banishes), how loot drops, how secrets are
telegraphed, and small baseline universal stats. **Class Skill Trees**
(spent with Gold + Ley Gems per individual character) never touch
account economy or secrets; instead, they exclusively govern
**class-specific mechanics**, unlocking that class's 2nd and 3rd
Specializations, decoupled class movement/signature abilities, resource
cap mechanics (Fury, Ley-Charges, Focus), and deep multipliers for that
class's 6 signature spells.

## 10. Items: Complete Starter List

*(3+ items across all 8 gear slots—Weapon, Helm, Armor, Gloves, Offhand,
Boots, Ring, Relic—plus 2 class-locked Legendaries each for **Mage**,
**Warrior**, and **Hunter**.)*

| Name                           | Slot    | Rarity    | Level Req | Stats                                                      | Special Effect (Legendary Only)                                                                                                             | Class Lock  | Where It Drops                      |
|--------------------------------|---------|-----------|-----------|------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|-------------|-------------------------------------|
| **Rusted Shiv**                | Weapon  | Common    | 1         | +8 Damage, +4% Attack Speed                                | —                                                                                                                                           | None        | Act 1 Cells / Crates                |
| **Conduit-Etched Blade**       | Weapon  | Magic     | 3         | +16 Damage, +6% Crit Chance                                | —                                                                                                                                           | None        | Act 1 Middle / Act 2 Cisterns       |
| **Warden's Cleaver**           | Weapon  | Rare      | 6         | +28 Damage, +12% Bleed Damage, +5% Crit                    | —                                                                                                                                           | None        | Jailer Krag / Act 1 Boss            |
| **Searing Astrolabe Staff**    | Weapon  | Legendary | 8         | +42 Damage, +15% Fire/Arcane Damage, +10% Haste            | **Ley-Conduit:** Every 4th Fire or Arcane cast fires a free piercing *Spire Bolt* that splits into 2 on hit.                                | **Mage**    | Arch-Siphoner Vaelis / Outer Vaults |
| **Gore-Soaked Great-Axe**      | Weapon  | Legendary | 8         | +46 Damage, +18% Physical Damage, +12% Attack Speed        | **Crimson Wake:** Critical hits with *Cleave* or *Rend* trigger an instant blood shockwave dealing 60% weapon damage and healing 3 HP.      | **Warrior** | The Warden / Act 2 Elites           |
| **Whisper-String Longbow**     | Weapon  | Legendary | 8         | +40 Damage, +15% Projectile Speed, +14% Crit Chance        | **Twin-Fang Volley:** Every 5th ranged attack commands your Beast Companion to lunge at the target, dealing 150% damage and applying Bleed. | **Hunter**  | Arch-Siphoner Vaelis / Outer Vaults |
| **Tattered Hood**              | Helm    | Common    | 1         | +25 Max HP, +3% Move Speed                                 | —                                                                                                                                           | None        | Act 1 Cells                         |
| **Iron-Barred Casque**         | Helm    | Magic     | 4         | +55 Max HP, +6% Armor                                      | —                                                                                                                                           | None        | Act 1 Yard / Pits                   |
| **Visor of the Arc-Watch**     | Helm    | Rare      | 7         | +85 Max HP, +10% Haste, +8% Crit Chance                    | —                                                                                                                                           | None        | Act 2 Aqueducts / Elites            |
| **Crown of Rime-Glass**        | Helm    | Legendary | 9         | +110 Max HP, +18% Frost Damage, +12% Multicast             | **Permafrost:** Chilled enemies take +20% damage from all sources; shattering a frozen enemy refunds 15% of your active cooldowns.          | **Mage**    | Act 2 Boss / Secret Vaults          |
| **Padded Prisoner Tunic**      | Armor   | Common    | 1         | +35 Max HP, +4% Armor                                      | —                                                                                                                                           | None        | Act 1 Cells                         |
| **Chain-Linked Brigandine**    | Armor   | Magic     | 4         | +75 Max HP, +9% Armor                                      | —                                                                                                                                           | None        | Act 1 Pits / Elites                 |
| **Siphon-Plated Cuirass**      | Armor   | Rare      | 7         | +120 Max HP, +13% Armor, +8% HP Regen                      | —                                                                                                                                           | None        | Act 2 Resonator Halls               |
| **Juggernaut's Iron Plate**    | Armor   | Legendary | 9         | +165 Max HP, +18% Armor, +15% Thorns                       | **Unbreakable Momentum:** Taking damage grants +3 Fury and emits a radial iron shockwave (1.5s internal cooldown) that knocks back grunts.  | **Warrior** | The Warden / Act 2 Pressure Heart   |
| **Frayed Handwraps**           | Gloves  | Common    | 1         | +5% Attack Speed, +4% Crit Damage                          | —                                                                                                                                           | None        | Act 1 Cells                         |
| **Shackle-Link Gauntlets**     | Gloves  | Magic     | 3         | +9% Attack Speed, +10 Damage                               | —                                                                                                                                           | None        | Act 1 Yard / Forgotten Armory       |
| **Ley-Threaded Grips**         | Gloves  | Rare      | 6         | +13% Attack Speed, +8% Crit Chance, +10% Haste             | —                                                                                                                                           | None        | Act 2 Cisterns / Conduit Drones     |
| **Stalker's Beast-Claw Grips** | Gloves  | Legendary | 8         | +16% Attack Speed, +14% Crit Chance, +20% Companion Damage | **Pack Frenzy:** Whenever your Beast Companion lands a critical hit, you gain +20% Attack Speed and +10% Move Speed for 3 seconds.          | **Hunter**  | Act 2 Elites / Crystal Scuttler     |
| **Cracked Buckler**            | Offhand | Common    | 1         | +5% Armor, +15 Max HP                                      | —                                                                                                                                           | None        | Act 1 Cells                         |
| **Runed Lantern**              | Offhand | Magic     | 4         | +12% Pickup Radius, +8% Haste                              | —                                                                                                                                           | None        | Pyre-Keeper Vane / Act 1 Pits       |
| **Brass Conduit Focus**        | Offhand | Rare      | 7         | +14% All Damage, +10% Multicast                            | —                                                                                                                                           | None        | Act 2 Sluice Gate / Elites          |
| **Tome of the Fractured Ley**  | Offhand | Rare      | 9         | +18% Ability Area, +12% Haste, +25 Max HP                  | —                                                                                                                                           | None        | Arch-Siphoner Vaelis                |
| **Worn Leather Boots**         | Boots   | Common    | 1         | +6% Move Speed                                             | —                                                                                                                                           | None        | Act 1 Cells                         |
| **Iron-Shod Treads**           | Boots   | Magic     | 4         | +10% Move Speed, +5% Armor                                 | —                                                                                                                                           | None        | Act 1 Yard                          |
| **Ley-Runner Greaves**         | Boots   | Rare      | 7         | +14% Move Speed, -12% Dash Cooldown                        | —                                                                                                                                           | None        | Act 2 Aqueducts                     |
| **Ash-Step Sabatons**          | Boots   | Rare      | 8         | +15% Move Speed, +12% Dodge/Damage Reduction while moving  | —                                                                                                                                           | None        | Act 2 Pressure Heart                |
| **Tarnished Copper Band**      | Ring    | Common    | 1         | +10% Gold Find, +10 Max HP                                 | —                                                                                                                                           | None        | Act 1 Crates                        |
| **Band of Quickening**         | Ring    | Magic     | 4         | +8% Haste, +6% Attack Speed                                | —                                                                                                                                           | None        | Act 1 Middle Ring                   |
| **Signet of the Siphon**       | Ring    | Rare      | 7         | +10% Crit Chance, +15% Pickup Radius                       | —                                                                                                                                           | None        | Act 2 Resonator Plaza               |
| **Ouroboros Ley-Loop**         | Ring    | Rare      | 9         | +12% All Damage, +10% Resource Generation                  | —                                                                                                                                           | None        | Act 2 Outer Vaults                  |
| **Chipped Bone Idol**          | Relic   | Common    | 2         | +15 Max HP, +5% XP Gain                                    | —                                                                                                                                           | None        | Act 1 Ash Pit                       |
| **Prisoner's Lucky Coin**      | Relic   | Magic     | 5         | +15% Gold Find, +10% Discovery Luck                        | —                                                                                                                                           | None        | Vault Mimic / Dark Trader           |
| **Heart of the Conduit**       | Relic   | Rare      | 8         | +15% Haste, +12% Elemental/Bleed Damage                    | —                                                                                                                                           | None        | Act 2 Boss / Siphon Obelisk         |

## 11. Hunter Class Sketch

### Class Identity & Core Resource: **Focus (0–100)**

- **Archetype:** High-mobility ranged marksman who kites packs with
  traps and volleys while a ferocious Beast Companion mauls priority
  targets.

- **Resource Loop:** Regenerates 10 Focus/sec passively and gains +8
  Focus on every critical hit. At **100 Focus**, enters *Predator's
  Trance* for 4 seconds (+25% Attack Speed, projectiles pierce +2
  additional enemies).

### The Companion Beast: **Ash-Fang (Shadow-Wolf)**

- **Behavior:** Autonomous AI melee fighter that stays within a 320px
  leash around the Hunter. Prioritizes **Elites, Hexers, and Conduit
  Drones** over basic fodder, lunging between targets with bite/claw
  attacks.

- **How It Scales:** Inherits **60% of the Hunter's Damage**, **100% of
  Crit Chance**, **80% of Attack Speed**, and **100% of Move Speed**
  (plus dedicated Companion nodes in the Hunter skill tree and gloves).

- **How It Dies & Returns:** Has its own HP pool equal to 75% of the
  Hunter's Max HP with 30% inherent AoE damage reduction (so floor
  hazards don't unfairly one-shot it). If reduced to 0 HP, it dissolves
  into blue ley-mist for a **12-second respawn timer** (reduced by 1
  second per enemy the Hunter kills).

### 6 Signature Class Abilities

1.  **Piercing Arrow:** Fires a high-velocity arrow in the movement/aim
    direction that pierces up to 3 enemies, dealing extra damage to
    targets farther away.

2.  **Multishot Volley:** Unleashes a 5-arrow fan spread in front of the
    Hunter, knocking back nearby swarmers.

3.  **Barbed Trap:** Tosses an iron snare trap beneath the Hunter that
    arms after 0.5s, rooting enemies in a 90px radius for 2s and
    applying a heavy **Bleed**.

4.  **Kill Command:** Orders Ash-Fang to immediately blink-lunge onto
    the highest-HP target in range, dealing heavy burst physical damage
    and stunning for 0.8s.

5.  **Serpent Sting:** Fires a venomous dart that applies a stacking
    poison DoT; when a poisoned enemy dies, it splashes poison to 2
    nearby enemies.

6.  **Hawk Barrage:** Calls down a rain of arrows on the densest cluster
    of enemies on screen for 2.5 seconds.

### 2 Movement / Utility Skills (Decoupled Progression Unlocks)

1.  **Disengage (Default Starter):** Vaults backward 160px away from
    facing direction, firing a concussive shot forward that slows
    pursuing enemies by 40% for 2s.

2.  **Aspect of the Cheetah (Unlocked via Hunter Skill Tree):** Grants
    +45% Move Speed and phasing through enemy collision boxes for 3
    seconds while leaving a speed-trail that buffs Ash-Fang's attack
    speed by +30%.

### 4 Internal Ability Synergies

1.  **Blood-Scented Volley** *(Multishot Volley + Barbed Trap):* Arrows
    fired through or near an active Barbed Trap split into +2 barbed
    shafts that apply Bleed.

2.  **Alpha's Execution** *(Kill Command + Piercing Arrow):* Piercing
    Arrows mark the first target hit with *Hunter's Mark* (+25% damage
    taken); Kill Command deals double damage and resets 50% of its
    cooldown if it strikes a marked target.

3.  **Venom-Rain** *(Serpent Sting + Hawk Barrage):* Every arrow in Hawk
    Barrage spreads active Serpent Sting stacks to all enemies inside
    the target zone.

4.  **Rime-Fang Hunt** *(Kill Command + Neutral: Chain Frost):*
    Ash-Fang's attacks deal +30% bonus Frost damage to Chilled enemies
    and trigger mini frost-novas on critical hits.

## 12. The Single Best Idea

**The "Carried vs. Claimed" Secret Satchel paired with the Soul-Echo
Apparition.**

In almost every mobile survivors-like, runs either feel completely
consequence-free (you just farm currencies passively even when you die)
or secrets become checklist chores you look up once and forget. By
making **secret rewards (Altar Points, Ley Embers, and Sealed Relics)
physically "Carried" in a glowing satchel on your HUD that you ONLY keep
if you survive the 10-minute run**, every secret discovery instantly
transforms the rest of that run into a high-stakes extraction
thriller—your palms actually sweat during minute 8 when you're holding 2
Altar Points and a Ley Ember with 30% HP left. And when you *do* die
carrying loot, spawning a **Soul-Echo Apparition** of that exact build
at the spot you fell on a future run turns your most painful deaths into
personal, unforgettable revenge stories players will screenshot and
share.
