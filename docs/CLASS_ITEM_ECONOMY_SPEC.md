# Gemini share link — e5a817be89dd16eec979c98c9db3a76b

URL: https://gemini.google.com/share/e5a817be89dd16eec979c98c9db3a76b
Browser tab title: "Gemini - direct access to Google AI"
Share type: Public **Gemini Canvas** share (accessibility tree container is labeled "Canvas editor"). It is a shared generated document, NOT a shared chat transcript — no user prompt or Gemini reply turns are shown anywhere on the page, only the rendered Canvas document.
Sign-in: NOT required. The full document renders for a signed-out visitor; the page shows only a "Sign in" button (top right), a "New chat" button, and a "Try Gemini Canvas" button plus a "Report unsafe content" link at the bottom.
Visible UI: single-column document, H1 title, bold run-in labels, numbered/bulleted lists, code blocks (monospace, grey background), a 4-column table, and checkbox-style "[ ]" checklist items.

## Document title
Dreadspire: Class, Item & Economy Evolution Spec

- Target Update: Next Content & Systems Refactor
- Prepared For: Hark
- Scope: Data-driven Class Architecture (Warrior, Mage, Paladin + future extensibility), 5-Slot Ability & Neutral Ley-Pool Drafting, Event-Driven Item Procs, and Universal Gear / Scrap Reforging Economy.

## 1. Core Architectural Goals
1. **Zero Hardcoded Class Branches**: Move all class-specific rules (resources, dash arrival triggers, specs, Ascendance ultimates, and signature ability pools) into a unified `ClassDefinition` schema in `src/survivors/data/classes.ts`. Adding a 4th or 5th class (e.g., Rogue, Necromancer) should require **zero changes** to `sim.ts` or `statCalc.ts`.
2. **5-Slot Active Loadout**: Increase `MAX_ACTIVE_ABILITIES` from 4 to `5` (plus dedicated Dash and Ascendance buttons) so players can reliably assemble **1 Evolution Pair (2 slots) + 1 Class Core/Utility + 2 Neutral Ley-Spells** per run.
3. **Two-Pool Drafting (Class + Neutral)**: Keep class identity pure by locking class abilities to their respective classes, while offering a shared pool of **8 Neutral Ley-Spells** that mutate dynamically based on the player's equipped/drafted `DamageTag`s.
4. **Event-Driven Item Procs**: Allow weapons, rings, relics, and armor to trigger actual abilities and combat bursts (`onCrit`, `onKill`, `onBlock`, `onDash`, `onCast`, `onResourceCap`) via a generic `ItemProcDefinition` hook with internal cooldowns (`icd`).
5. **Universal Gear + Scrap Reforging**: Keep all 6 gear slots (`helm, armor, boots, weapon, ring, relic`) equippable by any class, and let players spend **Scrap** in the Armory to reforge an item's `DamageTag` bonus affix.

## 2. Unified Class Blueprint (src/survivors/data/classes.ts)
### 2.1 TypeScript Schema  (code block shown on page)
```ts
export type ClassId = 'warrior' | 'mage' | 'paladin'; // Extensible for future classes
export type DamageTag =
  | 'physical' | 'bleed' | 'fire' | 'frost' | 'arcane' | 'radiant' | 'shadow'
  | 'melee' | 'projectile' | 'aoe' | 'dot' | 'shield';

export interface ClassResourceConfig {
  id: 'fury' | 'leyCharge' | 'zeal' | string;
  name: string;
  max: number;
  gainTrigger: 'onHitOrHurt' | 'onCast' | 'onBlockOrCast';
  gainAmount: number;
  burstEffect: {
    duration: number;
    description: string;
    statBonuses?: Partial<Record<string, number>>;
    freeNextCast?: boolean;
    guaranteedMulticast?: number;
    onTriggerAbilityId?: string;
  };
}

export interface SpecDefinition {
  id: string;
  name: string;
  startingAbilityId: string;
  passiveDescription: string;
  passiveHooks: {
    statBonuses?: Partial<Record<string, number>>;
    onCritAbilityId?: string;
    onKillHealPct?: number;
    dotTickRateMult?: number;
    blockCdrSeconds?: number;
    defenseToDamageRatio?: number;
  };
  ascendance: {
    id: string;
    name: string;
    duration: number;
    description: string;
    statBonuses?: Partial<Record<string, number>>;
    pulseAbilityId?: string;
    pulseInterval?: number;
  };
}

export interface ClassDefinition {
  id: ClassId;
  name: string;
  title: string;
  affinityTags: DamageTag[];
  baseStatOffsets: Partial<Record<string, number>>;
  resource: ClassResourceConfig;
  dashSkill: { id: string; name: string; cd: number; onArriveAbilityId?: string; grantShieldPctMaxHp?: number; };
  signatureAbilities: string[]; // 7 class-locked ability IDs
  specs: [SpecDefinition, SpecDefinition, SpecDefinition];
}
```
(On-page code block is rendered as one collapsed block; the code above is the same text re-broken into lines.)
### 2.2 Polished Class Definitions

**I. Warrior — The Iron-Bound Juggernaut**
- Affinity Tags: ['physical', 'bleed', 'melee', 'aoe']
- Resource — Fury (0–100): Gained on melee hits (+8) and taking damage (+12). At 100 Fury, triggers Bloodrage for 4.0s (+25% attackSpeed, +25% moveSpeed, next ability cast resets its cooldown immediately).
- Dash — charge: Bull-rushes forward, stunning Elites on contact and casting a mini-thunderClap (50% scale) on arrival.
- Signature Pool (7): heroicStrike, cleave, thunderClap, throwingAxe, battleShout, rend, seismicShatter.
- Specializations:
  1. Arms (Executioner): Starts with heroicStrike. Passive: Crits apply rend Bleed stacks; enemies below 30% HP take +35% damage. Ascendance (Bladestorm): Spins rapidly for 8s (warrior_spin_0), deflecting projectiles and launching cleave waves in all directions.
  2. Fury (Berserker): Starts with cleave. Passive: Gain +1.5% attackSpeed per 10 missing Fury; every 4th melee cast fires a free throwingAxe volley. Ascendance (Avatar of Slaughter): Grows in scale for 10s, doubling multicast chance and healing for 15% of Bleed damage dealt.
  3. Protection (Bulwark): Starts with thunderClap. Passive: Converts 30% of defense into flat melee damage; taking damage triggers radial thorns shockwaves. Ascendance (Unbreakable Bastion): Gains +75% damage reduction for 10s and pulses seismicShatter every 2.0s.

**II. Mage — The Ley-Scarred Arcanist**
- Affinity Tags: ['fire', 'frost', 'arcane', 'projectile', 'aoe']
- Resource — Ley-Charges (0–4): Gained every 3 spell casts (+1). At 4 Charges, your next spell casts 3 times in rapid succession (guaranteedMulticast: 3) and refunds 50% of its cooldown.
- Dash — blink: Instant short-range teleport passing through enemy hitboxes, leaving a freezing frostNova (60% scale) at the departure point.
- Signature Pool (7): fireball, frostNova, arcaneOrb, chainLightning, iceLance, arcaneMeteor, leyWard.
- Specializations:
  1. Pyromancy (Cataclysm): Starts with fireball. Passive: Crits ignite targets; ignited enemies detonate on death for AoE fire damage, spreading burn. Ascendance (Combustion): For 10s, Fire spells have 100% Crit Chance and scale burn ticks with Crit Damage.
  2. Cryomancy (Winter's Grasp): Starts with frostNova. Passive: Chilled enemies take +20% damage from all sources; hitting Frozen targets with iceLance shatters them into 3 piercing shards. Ascendance (Glacial Singularity): Summons a roving black-ice vortex (glacialSingularity) for 10s that pulls enemies inward and fires iceLance volleys.
  3. Arcanist (Ley-Weaver): Starts with arcaneOrb. Passive: +15% base multicast chance; multicast projectiles deal +20% bonus damage. Ascendance (Ley-Overload): Calls down continuous arcaneMeteor strikes for 8s while chainLightning arcs with zero cooldown penalty.

**III. Paladin — The Ash-Sworn Templar**
- Affinity Tags: ['radiant', 'fire', 'melee', 'aoe', 'shield']
- Resource — Zeal (0–5): Gained every 4th cast (+1) or whenever you block/absorb damage (+1). At 5 Zeal, your next ability casts with 100% Multicast and drops a mini-hallowedGround (60% scale) at your feet.
- Dash — radiantCharge (paladin_charge_0): Charges forward in golden fire, knocking back enemies and granting an absorb shield equal to 15% Max HP.
- Signature Pool (7): zealotStrike, hallowedGround, sanctifiedShield, judgment, blessedBanner, ironAegis, purgingFlame.
- Specializations:
  1. Vindication (Retribution): Starts with zealotStrike. Passive: Crits and judgment hits call down a beam of light, applying Brand of Faith (+20% radiant/fire damage taken). Ascendance (Avenging Wrath): Sprouts golden wings for 10s, doubling attackSpeed and crit, while every zealotStrike projects a golden cleave wave.
  2. Sentinel (Protection): Starts with sanctifiedShield. Passive: +15% defense; blocking or absorbing damage reduces active Paladin cooldowns by 0.25s. Ascendance (Guardian of the Spire): Gains +60% damage reduction for 10s, pulls enemies inward, and detonates ironAegis shrapnel every 1.5s.
  3. Inquisition (Purifier): Starts with purgingFlame. Passive: Radiant and Fire DoTs tick 35% faster; killing a burning/branded enemy heals 1.5% Max HP. Ascendance (Wrath of the Spire): Channels a revolving solar beam (wrathOfTheSpire) around you for 10s while auto-firing judgment hammers at every Elite on screen.

## 3. 5-Slot Ability System & Neutral Ley-Pool (abilities.ts & synergies.ts)
### 3.1 Loadout & HUD Changes
- Update MAX_ACTIVE_ABILITIES = 5 in sim.ts.
- Adjust SurvivorsHUD.tsx ability bar styling so 5 active skill icons + Dash + Ascendance fit cleanly on portrait mobile screens without overlapping the touch joystick.
- Increase Elite Essence drop multiplier by +15% so players can comfortably rank up 5 skills and hit 1–2 Evolutions before the 10-minute Warden boss.

### 3.2 Two-Pool Drafting Rules
Every entry in abilities.ts includes (code block):
```ts
pool: 'class' | 'neutral';
classId?: ClassId; // Required if pool === 'class'
tags: DamageTag[];
```
When generating level-up cards:
- Candidate pool = ALL_ABILITIES.filter(a => a.pool === 'neutral' || a.classId === player.classId).
- Apply a 1.35x weight multiplier to abilities sharing at least one DamageTag with the player's equipped items or already-drafted abilities.
### 3.3 The 8 Neutral Ley-Spells & Tag Mutations
"Neutral spells are available to all classes and evolve/mutate at Max Rank based on the player's dominant DamageTag:" — rendered as a 4-column table (ID | Name | Base Effect | Tag-Reactive Evolution / Mutation):

| ID | Name | Base Effect | Tag-Reactive Evolution / Mutation |
|---|---|---|---|
| bloodLeech | Life Drain | Tethers up to 3 enemies, draining HP over time and healing a % of damage dealt. | • bleed / physical: Consumes Bleed stacks on tethered enemies for instant burst healing & +Fury. • radiant / shield: Overhealing converts into an absorb shield. |
| leySnare | Ley-Snare | Drops a gravitational rune that slows and roots enemies inside. | • melee / aoe: Pulls snared enemies tightly together into melee range. • projectile / arcane: Refracts projectiles passing through the rune into +2 extra shards. |
| boneVolley | Bone Volley | Fires a fan of piercing ossuary shards in your facing/movement direction. | • physical / bleed: Applies rend Bleed stacks and scales damage with defense. • fire / radiant: Ignites into Cinder-Bones that explode on impact. |
| pyreTrail | Pyre Trail | Leaves burning footsteps behind you as you move (moveSpeed scaling). | • dash / haste: Dashing leaves a wide blazing wall across the entire dash path. • frost: Stepping over frostNova ice triggers thermalShock steam blasts. |
| soulSiphon | Soul Harvest | Periodically pulls distant Essence gems inward and detonates expired gems for AoE damage. | • Resource Synergy: Every 15 gems pulled grants +20 Fury / +1 Ley-Charge / +1 Zeal. |
| thornCarapace | Iron Briars | Surrounds you in orbiting spectral spikes that damage enemies on contact and grant +10% DR. | • shield / defense: Fires spikes outward as piercing projectiles whenever you block or take a hit. |
| hexWard | Cursed Sigil | Brands a cluster of enemies with a decaying hex, reducing their speed and damage by 20%. | • dot / crit: Hexed enemies take +25% critical strike damage and explode on death. |
| astralOrbit | Ley-Satellites | Summons 2 orbiting arcane spheres (multicast adds extra spheres). | • melee / aoe: Spheres orbit faster and knock enemies back, creating a protective perimeter. |

## 4. Event-Driven Item Proc Engine (gear.ts & sim.ts)
### 4.1 ItemProcDefinition Schema
"Add an optional proc object to GearItem definitions in gear.ts. sim.ts evaluates equipped procs inside its combat event pipeline while respecting per-item internal cooldowns (icd) to protect mobile frame rates." (code block):
```ts
export type ProcTrigger =
  | 'onCrit' | 'onHit' | 'onKill' | 'onBlock' | 'onDash' | 'onCast' | 'onResourceCap';

export interface ItemProcDefinition {
  id: string;
  name: string;
  description: string;
  trigger: ProcTrigger;
  chance: number;        // 0.0 to 1.0
  icd: number;           // Internal cooldown in seconds (min 0.2s)
  tagFilter?: DamageTag; // Optional: only fires if event source matches this tag
  everyNth?: number;     // Optional: fires every Nth valid trigger (e.g., every 5th cast)
  action: {
    type: 'castAbility' | 'grantShieldPct' | 'restoreResource' | 'cdrFlat';
    abilityId?: string;   // e.g., 'divineStorm', 'chainLightning', 'leySnare'
    scaleFactor?: number; // Multiplier on ability base damage (e.g., 0.65)
    value?: number;       // Shield %, resource amount, or CDR seconds
  };
}
```

### 4.2 Signature Unique / Legendary Proc Items
1. **Ashbringer's Shard (Weapon — Legendary)** — Trigger: onCrit (tagFilter: 'melee' or 'radiant', chance: 1.0, icd: 0.6s). Effect: Unleashes a Divine Storm (divineStorm — golden whirlwind using paladin_spin_0 FX) around the player for 75% radiant weapon damage and heals 1% Max HP per enemy hit.
2. **Tempest Caller's Band (Ring — Epic/Legendary)** — Trigger: onCast (tagFilter: 'projectile', everyNth: 5, icd: 0.2s). Effect: Fires a free Chain Lightning (chainLightning, 80% scale) that arcs to 4 targets and applies Static (+15% crit chance taken for 3s).
3. **Heart of the Oubliette (Relic — Legendary)** — Trigger: onKill (tagFilter: 'dot', chance: 0.35, icd: 0.35s). Effect: Detonates the slain enemy in a Crimson Nova (bloodLeech burst), spreading remaining DoT damage to nearby enemies and granting +10 Fury / +1 Zeal / +1 Ley-Charge.
4. **Chrono-Shatter Greaves (Boots — Epic)** — Trigger: onDash (chance: 1.0, icd: 1.0s). Effect: Drops a gravitational Ley-Snare (leySnare, 70% scale) at your departure point and reduces the remaining cooldown of your highest-CD ability by 1.5s.
5. **Aegis of the Penitent (Armor — Epic/Legendary)** — Trigger: onBlock (or onHurt if unshielded, chance: 1.0, icd: 1.0s). Effect: Launches a radial volley of 6 Bone Shards (boneVolley, 60% scale) and grants +15% haste for 3s.
6. **Pyre-Glass Signet (Ring — Epic)** — Trigger: onCrit (tagFilter: 'fire' or 'frost', chance: 0.5, icd: 0.5s). Effect: Triggers a localized Thermal Shock (thermalShock, 65% scale) steam explosion even without owning the opposite elemental spell.

## 5. Universal Gear & Scrap Reforging Economy (lootAndCraft.ts, ArmoryOverlay.tsx)
### 5.1 Gear Stat & Tag Affix Structure
All 6 equipment slots (helm, armor, boots, weapon, ring, relic) remain class-agnostic so items can be freely shared across Warrior, Mage, and Paladin in the Campfire Armory:
- Base Stats (1–2 per item): Flat/percent rolls from core stats (maxHp, defense, attackSpeed, crit, haste, mastery, multicast, moveSpeed, pull).
- Tag Affixes (1–2 per item depending on rarity): +12% to +25% [DamageTag] Damage; +10% to +20% [DamageTag] Area / Duration; +1 Projectile (Rare+ Weapons/Rings with projectile affinity)
- Proc Slot (0–1 per item): Epic and Legendary items roll 1 ItemProcDefinition.

### 5.2 Currency Loop & Scrap Reforging
"To prevent off-tag loot drops from feeling useless when playing a different class, expand the Armory crafting loop using existing currencies (gold, scrap, talentEssence, eliteSkull):"
1. Salvage (lootAndCraft.ts): Dismantling unwanted gear yields Scrap scaled by item rarity (Common: 5, Rare: 15, Epic: 40, Legendary: 100).
2. Tag Reforging (ArmoryOverlay.tsx — New Action): Players select an equipped or inventory gear piece and click Reforge Tag (costs 25 Scrap + 50 Gold, escalating slightly per reforge on the same item). Rerolls one of the item's DamageTag affixes (e.g., converting +18% Physical Damage into +18% Radiant Damage for Paladin, or +18% Frost Damage for Mage) while keeping the item's base stats and ItemProcDefinition intact.
3. Tier Upgrading: Spending Gold + Scrap upgrades an item's rank (+1 to +5), scaling both its core stats and its ItemProcDefinition.scaleFactor (+5% proc potency per rank).
4. Ascendance Awakening (AltarTab.tsx): Spending Talent Essence + Elite Skulls unlocks class Talent Tree keystones and upgrades Spec ascendance duration/potency.

## 6. Implementation Checklist for Hark
- [ ] src/survivors/data/classes.ts: Implement ClassDefinition interface and populate Warrior, Mage, and Paladin configs (resources, dash triggers, 3 specs, Ascendance definitions, 7 signature skills).
- [ ] src/survivors/data/abilities.ts & synergies.ts: Add pool: 'class' | 'neutral' and tags: DamageTag[] to all abilities; implement the 8 Neutral Ley-Spells and tag-reactive mutations; add divineStorm internal proc ability.
- [ ] src/survivors/engine/sim.ts & SurvivorsHUD.tsx: Raise MAX_ACTIVE_ABILITIES to 5, hook generic ClassResourceConfig + SpecDefinition listeners, and add the ICD-throttled ItemProcDefinition event dispatcher (onCrit, onKill, onBlock, onDash, onCast, onResourceCap).
- [ ] src/survivors/data/gear.ts & lootAndCraft.ts: Add DamageTag affix rolls and proc definitions to Epic/Legendary gear; implement reforgeItemTag(itemId, affixIndex) using scrap + gold.
- [ ] src/survivors/ui/ArmoryOverlay.tsx: Add the Reforge Tag button and proc tooltip display to item inspection cards.
(End of document — no further content; page then shows only "Report unsafe content" and "Try Gemini Canvas".)
