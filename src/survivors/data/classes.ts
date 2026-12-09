// Playable classes ("legends"), as data. Everything class-specific lives in
// one ClassDefinition here, so a new class is a new entry in CLASSES plus its
// art, talent tree and abilities: no `if (classId === ...)` in the engine.
//
// Schema follows "Dreadspire: Class, Item & Economy Evolution Spec".
// Fields marked (chunk N) are declared now and wired in that chunk; until
// then the engine ignores them.

import type { MovementKind } from './abilities';
import type { StatBonus } from '../engine/statCalc';

export type ClassId = 'warrior' | 'mage' | 'paladin';

/** Damage / delivery tags shared by classes, abilities and gear (chunk 2). */
export type DamageTag =
  | 'physical' | 'bleed' | 'fire' | 'frost' | 'arcane' | 'radiant' | 'shadow'
  | 'melee' | 'projectile' | 'aoe' | 'dot' | 'shield';

export const DAMAGE_TAGS: DamageTag[] = [
  'physical', 'bleed', 'fire', 'frost', 'arcane', 'radiant', 'shadow',
  'melee', 'projectile', 'aoe', 'dot', 'shield',
];

/** Stat bumps a resource, spec or Ascendance grants: same keys as gear/talents. */
export type StatBonuses = Partial<StatBonus>;

/** When a class resource fills. Only a primary cast counts (never a
 *  Multi-Cast copy or a burst's extra casts), so it can't feed itself. */
export interface ResourceGain {
  on: 'cast' | 'hurt' | 'block';
  amount: number;
  /** Only every Nth qualifying event pays out (Ley-Charges: every 3rd spell). */
  every?: number;
  /** Cast must come from an ability with this tag (Fury: melee). */
  tag?: DamageTag;
  /** Cast must be this speed type ('spell' = Haste-scaled). */
  speedType?: 'attack' | 'spell';
}

/** Class resource: Fury, Ley-Charges, Zeal. Fills from `gains`; at `max`
 *  it empties and fires `burst`. Engine code is generic: no class names. */
export interface ClassResourceConfig {
  id: string;
  name: string;
  max: number;
  gains: ResourceGain[];
  burst: {
    name: string;
    description: string;
    /** Seconds the stat bonuses last (0 = none). */
    duration: number;
    statBonuses?: StatBonuses;
    /** Applies to the next primary cast after the burst. */
    nextCast?: {
      resetCooldown?: boolean;
      /** Extra copies of that cast (Ley-Charges: 2 = casts 3 times). */
      extraCasts?: number;
      /** Fraction of its cooldown refunded (0.5 = half). */
      cooldownRefund?: number;
      /** Also casts this owned ability at `scale` damage (Zeal: mini Hallowed Ground). */
      bonusAbilityId?: string;
      bonusScale?: number;
    };
  };
}

/** Ascendance ultimate. Ids live in their own namespace (`asc_*`). (chunk 4) */
export interface AscendanceDefinition {
  id: string;
  name: string;
  duration: number;
  description: string;
  /** How the Ascendance meter fills. Required so every class answers it. */
  charge: { source: 'kills' | 'resourceCaps' | 'time'; amount: number };
  statBonuses?: StatBonuses;
  pulseAbilityId?: string;
  pulseInterval?: number;
  /** Damage/size scale for the pulse (default 1). */
  pulseScale?: number;
}

/** Specialization (chunk 4). Ids live in their own namespace (`spec_*`). */
export interface SpecDefinition {
  id: string;
  name: string;
  startingAbilityId: string;
  dashId: MovementKind;
  passiveDescription: string;
  /** Every hook is generic and optional; the engine never reads a spec id. */
  passiveHooks: {
    /** Permanent run stats (added like gear). */
    statBonuses?: StatBonuses;
    /** On a crit, cast this ability at `onCritScale` (max once per `onCritIcd` s). */
    onCritAbilityId?: string;
    onCritScale?: number;
    onCritIcd?: number;
    /** Heal this fraction of max HP per kill. */
    onKillHealPct?: number;
    /** Burn and bleed damage multiplier ("ticks faster"). */
    dotTickRateMult?: number;
    /** Not wired yet: no block mechanic. */
    blockCdrSeconds?: number;
    /** Each 1.0 defense adds `ratio` to damage (0.3 = 30% of defense as +damage). */
    defenseToDamageRatio?: number;
    /** Enemies under `belowPct` HP take `bonus` extra damage. */
    execute?: { belowPct: number; bonus: number };
    /** Enemies with this status take `bonus` extra damage. */
    statusDamage?: { status: 'chill' | 'burn' | 'bleed' | 'stun'; bonus: number };
    /** Every Nth primary cast (with `tag` if set) also casts `abilityId`. */
    everyNthCast?: { n: number; tag?: DamageTag; abilityId: string; scale: number };
    /** When hurt, cast this ability (thorns), max once per `icd` s. */
    onHurt?: { abilityId: string; scale: number; icd: number };
  };
  ascendance: AscendanceDefinition;
}

export interface DashDefinition {
  /** Behaviour key in MOVEMENT (abilities.ts). */
  id: MovementKind;
  onArriveAbilityId?: string; // chunk 4
  grantShieldPctMaxHp?: number; // chunk 4
}

export interface ClassDefinition {
  id: ClassId;
  name: string;
  title: string;
  flavor: string;

  // --- base stats
  maxHp: number;
  /** Fraction of incoming damage removed (0.18 = 18%). */
  defense: number;
  speed: number;

  // --- identity
  affinityTags: DamageTag[];
  dash: DashDefinition;
  /** 3 starters: player picks 2 before the run; the 3rd joins the draft pool. */
  starters: [string, string, string];
  /** Class-locked draft abilities beyond the starters. */
  extras: string[];
  /** Abilities open on Run 1, before Blood Altar awakenings. */
  initialUnlocks: string[];

  // --- systems (declared, wired later)
  resource?: ClassResourceConfig;
  specs: SpecDefinition[];

  // --- presentation
  color: string;
  resourceColor: string;
  /** Glow under the hero in combat. */
  auraColor: string;
}

/** @deprecated old name, kept so existing imports compile. */
export type ClassDef = ClassDefinition;

/** Every class-locked ability (starters + extras), in draft order. */
export function signatureAbilities(cls: ClassDefinition): string[] {
  return [...cls.starters, ...cls.extras];
}

export const CLASSES: Record<ClassId, ClassDefinition> = {
  warrior: {
    id: 'warrior',
    name: 'Warrior',
    title: 'Iron & Blood',
    flavor: 'Plate, axes and fury. Wades into the swarm and stays there.',
    maxHp: 240,
    defense: 0.18,
    speed: 135,
    affinityTags: ['physical', 'bleed', 'melee', 'aoe'],
    dash: { id: 'charge' },
    resource: {
      id: 'fury',
      name: 'Fury',
      max: 100,
      gains: [
        { on: 'cast', tag: 'melee', amount: 8 },
        { on: 'hurt', amount: 12 },
      ],
      burst: {
        name: 'Bloodrage',
        description: '+25% Attack Speed and Move Speed for 4s; your next ability resets its cooldown.',
        duration: 4,
        statBonuses: { attackSpeed: 0.25, moveSpeed: 0.25 },
        nextCast: { resetCooldown: true },
      },
    },
    starters: ['heroicStrike', 'cleave', 'thunderClap'],
    extras: ['throwingAxe', 'battleShout', 'rend'],
    specs: [
      {
        id: 'spec_arms', name: 'Arms', startingAbilityId: 'heroicStrike', dashId: 'armsCharge',
        passiveDescription: 'Crits apply Rend. Enemies below 30% HP take +35% damage.',
        passiveHooks: { execute: { belowPct: 0.3, bonus: 0.35 }, onCritAbilityId: 'rend', onCritScale: 0.6, onCritIcd: 0.6 },
        ascendance: { id: 'asc_bladestorm', name: 'Bladestorm', duration: 8, description: 'Spin for 8s, cleaving in every direction.', charge: { source: 'kills', amount: 120 }, statBonuses: { moveSpeed: 0.2 }, pulseAbilityId: 'thunderClap', pulseInterval: 0.5, pulseScale: 0.8 },
      },
      {
        id: 'spec_fury', name: 'Fury', startingAbilityId: 'cleave', dashId: 'furyEnrage',
        passiveDescription: '+10% Attack Speed. Every 4th melee cast hurls a free Throwing Axe.',
        passiveHooks: { statBonuses: { attackSpeed: 0.1 }, everyNthCast: { n: 4, tag: 'melee', abilityId: 'throwingAxe', scale: 1 } },
        ascendance: { id: 'asc_avatar_slaughter', name: 'Avatar of Slaughter', duration: 10, description: '10s of +30% Multi-Cast and +30% Attack Speed.', charge: { source: 'kills', amount: 120 }, statBonuses: { multicast: 0.3, attackSpeed: 0.3 } },
      },
      {
        id: 'spec_protection', name: 'Protection', startingAbilityId: 'thunderClap', dashId: 'protectionBulwark',
        passiveDescription: '30% of your Defense becomes damage. Getting hit sends out a thorns shockwave.',
        passiveHooks: { defenseToDamageRatio: 0.3, onHurt: { abilityId: 'thunderClap', scale: 0.6, icd: 1.2 } },
        ascendance: { id: 'asc_unbreakable', name: 'Unbreakable Bastion', duration: 10, description: '+50% Defense for 10s, Thunder Clap every 2s.', charge: { source: 'kills', amount: 120 }, statBonuses: { defense: 0.5 }, pulseAbilityId: 'thunderClap', pulseInterval: 2 },
      },
    ],
    initialUnlocks: ['heroicStrike', 'cleave', 'throwingAxe'],
    color: '#c8a46a',
    resourceColor: '#d45238',
    auraColor: '#f07b3f',
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    title: 'Arcane, Fire & Frost',
    flavor: 'Fragile, fast and devastating at range. Blink out of trouble.',
    maxHp: 180,
    defense: 0.08,
    speed: 142,
    affinityTags: ['fire', 'frost', 'arcane', 'projectile', 'aoe'],
    dash: { id: 'blink' },
    resource: {
      id: 'leyCharge',
      name: 'Ley-Charges',
      max: 4,
      gains: [{ on: 'cast', speedType: 'spell', every: 3, amount: 1 }],
      burst: {
        name: 'Ley-Surge',
        description: 'Your next spell casts 3 times and refunds half its cooldown.',
        duration: 0,
        nextCast: { extraCasts: 2, cooldownRefund: 0.5 },
      },
    },
    starters: ['fireball', 'frostNova', 'arcaneOrb'],
    extras: ['chainLightning', 'pyreTrail', 'iceLance'],
    specs: [
      {
        id: 'spec_pyromancy', name: 'Pyromancy', startingAbilityId: 'fireball', dashId: 'pyromancyToggle',
        passiveDescription: 'Crits ignite: a free Fireball. Burning enemies take +15% damage.',
        passiveHooks: { onCritAbilityId: 'fireball', onCritScale: 0.5, onCritIcd: 0.8, statusDamage: { status: 'burn', bonus: 0.15 } },
        ascendance: { id: 'asc_combustion', name: 'Combustion', duration: 10, description: '10s of +100% Crit Chance and +20% damage.', charge: { source: 'kills', amount: 120 }, statBonuses: { crit: 1, damage: 0.2 } },
      },
      {
        id: 'spec_cryomancy', name: 'Cryomancy', startingAbilityId: 'frostNova', dashId: 'cryomancyIceBlock',
        passiveDescription: 'Chilled enemies take +20% damage from all sources.',
        passiveHooks: { statusDamage: { status: 'chill', bonus: 0.2 } },
        ascendance: { id: 'asc_glacial', name: 'Glacial Singularity', duration: 10, description: 'Frost Nova bursts from you every 1.2s for 10s.', charge: { source: 'kills', amount: 120 }, pulseAbilityId: 'frostNova', pulseInterval: 1.2 },
      },
      {
        id: 'spec_arcanist', name: 'Arcanist', startingAbilityId: 'arcaneOrb', dashId: 'arcanistBlink',
        passiveDescription: '+15% Multi-Cast chance.',
        passiveHooks: { statBonuses: { multicast: 0.15 } },
        ascendance: { id: 'asc_ley_overload', name: 'Ley-Overload', duration: 8, description: 'Chain Lightning arcs every 0.5s for 8s, +20% Multi-Cast.', charge: { source: 'kills', amount: 120 }, statBonuses: { multicast: 0.2 }, pulseAbilityId: 'chainLightning', pulseInterval: 0.5 },
      },
    ],
    initialUnlocks: ['fireball', 'frostNova', 'chainLightning'],
    color: '#7f9cff',
    resourceColor: '#3c78de',
    auraColor: '#9c7bff',
  },
  paladin: {
    id: 'paladin',
    name: 'Paladin',
    title: 'Flame & Faith',
    flavor: 'A crimson zealot of the white spire. Hammer, banner and holy fire.',
    maxHp: 260,
    defense: 0.2,
    speed: 128,
    affinityTags: ['radiant', 'fire', 'melee', 'aoe', 'shield'],
    dash: { id: 'charge' },
    resource: {
      id: 'zeal',
      name: 'Zeal',
      max: 5,
      gains: [
        { on: 'cast', every: 4, amount: 1 },
        { on: 'block', amount: 1 },
      ],
      burst: {
        name: 'Zealotry',
        description: 'Your next ability Multi-Casts and drops Hallowed Ground at your feet (60%).',
        duration: 0,
        nextCast: { extraCasts: 1, bonusAbilityId: 'hallowedGround', bonusScale: 0.6 },
      },
    },
    starters: ['zealotStrike', 'purgingFlame', 'judgment'],
    extras: ['hallowedGround', 'blessedBanner', 'brandOfFaith'],
    specs: [
      {
        id: 'spec_vindication', name: 'Vindication', startingAbilityId: 'zealotStrike', dashId: 'vindicationSprint',
        passiveDescription: 'Crits call down a Judgment.',
        passiveHooks: { onCritAbilityId: 'judgment', onCritScale: 0.6, onCritIcd: 0.7 },
        ascendance: { id: 'asc_avenging_wrath', name: 'Avenging Wrath', duration: 10, description: '10s of +100% Attack Speed and +30% Crit.', charge: { source: 'kills', amount: 120 }, statBonuses: { attackSpeed: 1, crit: 0.3 } },
      },
      {
        id: 'spec_sentinel', name: 'Sentinel', startingAbilityId: 'judgment', dashId: 'sentinelBarrier',
        passiveDescription: '+15% Defense.',
        passiveHooks: { statBonuses: { defense: 0.15 }, blockCdrSeconds: 0.25 },
        ascendance: { id: 'asc_guardian', name: 'Guardian of the Spire', duration: 10, description: '+45% Defense for 10s, Iron Aegis every 1.5s.', charge: { source: 'kills', amount: 120 }, statBonuses: { defense: 0.45 }, pulseAbilityId: 'ironAegis', pulseInterval: 1.5 },
      },
      {
        id: 'spec_inquisition', name: 'Inquisition', startingAbilityId: 'purgingFlame', dashId: 'inquisitionBlind',
        passiveDescription: 'Burns and bleeds deal 35% more. Each kill heals 0.5% Max HP.',
        passiveHooks: { dotTickRateMult: 1.35, onKillHealPct: 0.005 },
        ascendance: { id: 'asc_wrath_spire', name: 'Wrath of the Spire', duration: 10, description: 'Judgment falls every 0.8s for 10s.', charge: { source: 'kills', amount: 120 }, pulseAbilityId: 'judgment', pulseInterval: 0.8 },
      },
    ],
    // no Blood Altar secrets for the Paladin yet: whole kit open from the start
    initialUnlocks: ['zealotStrike', 'purgingFlame', 'judgment', 'hallowedGround', 'blessedBanner', 'brandOfFaith'],
    color: '#d8433a',
    resourceColor: '#f0d27a',
    auraColor: '#ffd27a',
  },
};

/** Display order = registry order. Add a class to CLASSES and it shows up. */
export const CLASS_ORDER = Object.keys(CLASSES) as ClassId[];

/** @deprecated read `CLASSES[id].initialUnlocks`. */
export const INITIAL_CLASS_ABILITIES = Object.fromEntries(
  CLASS_ORDER.map((id) => [id, CLASSES[id].initialUnlocks]),
) as Record<ClassId, string[]>;
