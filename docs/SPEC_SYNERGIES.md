# Spec Synergies — Dreadspire: The Ley-Vaults

Unlocked at **Class Level 25** (or **Altar Rank 3**), **Spec Synergy** activates the last two selected specializations simultaneously: the hero gains both starter spells, both spec passives, and one automatic **Synergy** unique to that pair.

All synergies use existing combat systems only (crits, Burning, Chill, Rend/bleed, Multi-Cast, Attack Speed, Defense, thorns, healing, projectiles, AoE, cooldowns) and require zero extra buttons.

---

## Warrior
*Specs: **Arms** (crits apply Rend; <30% HP foes take +35% dmg; starter: Heroic Strike) · **Fury** (+10% Attack Speed; every 4th melee cast hurls a Throwing Axe; starter: Cleave) · **Protection** (30% Defense becomes damage; getting hit emits a thorns shockwave; starter: Thunder Clap).*

### 1. Bloodletting Volley
- **Pair:** Arms + Fury
- **Campfire Line:** Throwing Axes split on Bleeding foes; every Rend tick builds Attack Speed.
- **Mechanic:** When a free *Throwing Axe* (from Fury) hits an enemy afflicted with *Rend*, the axe shatters into 2 bone-iron splinters that pierce nearby enemies for **65% weapon damage** each and refresh *Rend* (once per axe). Meanwhile, each active *Rend* tick on any enemy grants **+2% Attack Speed** for **3s** (up to **10 stacks / +20%** max), accelerating the 4-cast *Throwing Axe* cycle.
- **Why It Fits:** Arms' *Rend* supercharges Fury's *Throwing Axe* and Attack Speed, while Fury's rapid casts keep *Rend* spread and refreshed.
- **VFX Hint:** Crimson-edged iron axe splinters bursting into dark red sparks on black, with faint blood-red speed streaks trailing the Warrior.

### 2. Iron Executioner
- **Pair:** Arms + Protection
- **Campfire Line:** Thorns shockwaves apply Rend; executing Bleeding foes restores Defense as a ward.
- **Mechanic:** Protection's *thorns shockwave* (and *Thunder Clap*) applies *Rend* to all enemies struck, and *Rend* ticks gain bonus damage equal to **40% of your Defense**. Whenever you kill a Bleeding enemy below **30% HP**, you gain a temporary **Iron Ward** equal to **150% of your Defense** (capped at **25% Max HP**, **5s** duration, **1.5s** internal cooldown) and emit a free mini-shockwave.
- **Why It Fits:** Protection's defensive shockwaves feed Arms' bleed-and-execute loop, while Arms' executes convert kills into Defense-scaled survivability.
- **VFX Hint:** Ash-grey shockwave rings laced with jagged crimson bleed arcs on black, with a dull bronze-iron shimmer around the Warrior on execute.

### 3. Retaliation Tempest
- **Pair:** Fury + Protection
- **Campfire Line:** Taking a hit triggers a free Cleave; every 4th melee cast pulses a thorns wave.
- **Mechanic:** Whenever Protection's *thorns shockwave* fires on taking damage (**0.8s** internal cooldown), the Warrior immediately unleashes a free *Cleave* arc (**80% weapon damage**, counts toward Fury's 4-cast counter). Conversely, every 4th melee cast alongside Fury's *Throwing Axe* also triggers a *thorns shockwave* around the Warrior scaling with **100% Defense**.
- **Why It Fits:** Getting hit fuels Fury's melee cadence and axe counter, while Fury's fast swings turn Protection's thorns into an offensive pulse.
- **VFX Hint:** Twin fiery-orange cleave arcs intersecting a spiked iron-grey shockwave ring on pure black.

---

## Mage
*Specs: **Pyromancy** (crits fire a free Fireball; Burning foes take +15% dmg; starter: Fireball) · **Cryomancy** (Chilled foes take +20% dmg from all sources; starter: Frost Nova) · **Arcanist** (+15% Multi-Cast chance; starter: Arcane Orb).*

### 4. Thermal Rupture
- **Pair:** Pyromancy + Cryomancy
- **Campfire Line:** Igniting a Chilled foe triggers a Steam Blast; Frost Nova fans Burning embers.
- **Mechanic:** Applying *Burning* (via *Fireball* or crit procs) to a *Chilled* enemy triggers a **Thermal Rupture** AoE blast (**110 px** radius, **120% spell damage**, **1.0s** cooldown per target) that preserves both *Chill* and *Burning* for **2.5s**. Casting *Frost Nova* on Burning enemies scatters **4 homing ember sparks** (**45% fire damage** each) outward.
- **Why It Fits:** Fire and frost amplify each other's damage multipliers (+15% and +20%) and trigger cross-elemental AoE bursts instead of cancelling out.
- **VFX Hint:** Violet-white steam shockrings colliding with bright orange embers and pale-blue frost shards on pure black.

### 5. Cinder Echo
- **Pair:** Pyromancy + Arcanist
- **Campfire Line:** Multi-Cast Fireballs leave burning ash pools; crit Fireballs gain +25% Multi-Cast.
- **Mechanic:** Any *Fireball* or *Arcane Orb* that triggers Arcanist's *Multi-Cast* leaves a **90 px** *Ash Pool* on impact for **3s**, dealing **30% fire damage/sec** and refreshing *Burning*. Free *Fireballs* spawned by Pyromancy crits roll with **+25% bonus Multi-Cast chance** (**40% total**) and fire at slight angles so echoes blanket crowds.
- **Why It Fits:** Arcanist's Multi-Cast multiplies Pyromancy's crit-Fireball chain reactions, while Pyromancy's free crit procs give Arcanist extra Multi-Cast rolls.
- **VFX Hint:** Twin spiralling orange-violet fireballs trailing glowing ember ash rings on pure black.

### 6. Shattered Prism
- **Pair:** Cryomancy + Arcanist
- **Campfire Line:** Arcane Orbs refract into frost bolts on Chilled foes; Multi-Cast chills nearby.
- **Mechanic:** When *Arcane Orb* hits a *Chilled* enemy, it refracts **3 Frost Bolts** toward nearby targets (**55% spell damage** each, applying *Chill*, max 1 refraction per orb). Additionally, whenever any spell triggers *Multi-Cast*, an icy pulse (**140 px** radius) applies *Chill* for **2.5s** around the Mage so Cryomancy's +20% vulnerability stays active.
- **Why It Fits:** Cryomancy's Chill turns Arcanist's orbs into multi-target frost volleys, and Arcanist's Multi-Cast spreads Chill between *Frost Nova* cooldowns.
- **VFX Hint:** A glowing violet orb splitting into sharp pale-blue crystal bolts with crisp ley-blue refraction lines on pure black.

---

## Paladin
*Specs: **Vindication** (crits call down a Judgment; starter: Zealot's Strike) · **Sentinel** (+15% Defense; starter: Judgment) · **Inquisition** (burns and bleeds deal +35% dmg; kills heal 0.5% Max HP; starter: Purging Flame).*

### 7. Hammer of the Bastion
- **Pair:** Vindication + Sentinel
- **Campfire Line:** Judgment grants stacking Defense; high Defense boosts Vindication crit and slam AoE.
- **Mechanic:** Every *Judgment* (from Sentinel's starter cast or Vindication's crit proc) grants **+3% Defense** for **5s** (stacking up to **6× / +18%** max). While at **3+ stacks**, *Judgment* and *Zealot's Strike* gain **+10% Crit Chance**, **+30% AoE radius**, and bonus damage equal to **45% of your total Defense**.
- **Why It Fits:** Sentinel's *Judgment* casts and Defense scaling directly supercharge Vindication's crit-driven *Judgment* slams.
- **VFX Hint:** A blinding gold-white Judgment pillar expanding into a heavy golden-iron bastion ring on pure black.

### 8. Searing Verdict
- **Pair:** Vindication + Inquisition
- **Campfire Line:** Judgment ignites foes with Purging Flame; kills by burn or bleed refund cooldowns.
- **Mechanic:** Every *Judgment* called down by Vindication's crits applies *Purging Flame* (**45% spell damage/sec** Burn for **3s**) across its impact zone. Whenever an enemy dies while Burning or Bleeding, active ability cooldowns tick down by **0.25s** (capped at **1.0s** refunded per second) and Vindication's next *Zealot's Strike* gains **+35% crit damage**.
- **Why It Fits:** Vindication's crit Judgments spread Inquisition's empowered burns, while Inquisition's burn/bleed kills accelerate Vindication's strikes.
- **VFX Hint:** Crimson-gold Judgment beams erupting into bright orange-amber purging flames on pure black.

### 9. Sanctified Pyre
- **Pair:** Sentinel + Inquisition
- **Campfire Line:** Kill heals pulse Purging Flame around you; Defense empowers all burn and bleed ticks.
- **Mechanic:** Whenever Inquisition's kill-heal triggers (**0.5s** internal cooldown), a *Sanctified Pyre* wave (**130 px** radius) ripples outward, applying *Burning* and dealing **35% of your Defense** as fire damage. Additionally, all your *Burn* and *Bleed* ticks gain bonus damage equal to **20% of your Defense**.
- **Why It Fits:** Sentinel's Defense turns Inquisition's DoTs and kill-sustain into an armored aura of constant fire around the Paladin.
- **VFX Hint:** Warm golden-amber holy fire rings radiating outward from the Paladin over pure black.

---

## Suggested Spec Passive Tweaks (Optional)
- **Sentinel *(Suggestion)*:** Add *"Taking damage reduces Judgment's cooldown by 0.25s (0.5s ICD)"* to Sentinel's passive. Right now `+15% Defense` is purely passive; tying Defense/hits into *Judgment* cadence makes both **Hammer of the Bastion** and **Sanctified Pyre** feel noticeably more active.
- **Arms *(Suggestion)*:** Ensure *Rend* refreshes duration and adds a bleed stack (up to 3 stacks) on crit rather than overwriting. That prevents wasted procs when **Bloodletting Volley** or **Iron Executioner** apply *Rend* rapidly.
- **Vindication *(Suggestion)*:** Give crit-triggered *Judgment* procs a brief **0.25s** internal cooldown so multi-hit AoE crits don't spike framerate or trigger instant cooldown loops with **Searing Verdict**.
