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
}

/** Specialization (chunk 4). Ids live in their own namespace (`spec_*`). */
export interface SpecDefinition {
  id: string;
  name: string;
  startingAbilityId: string;
  passiveDescription: string;
  passiveHooks: {
    statBonuses?: StatBonuses;
    onCritAbilityId?: string;
    onKillHealPct?: number;
    dotTickRateMult?: number;
    blockCdrSeconds?: number;
    defenseToDamageRatio?: number;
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
  specs: SpecDefinition[]; // chunk 4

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
    initialUnlocks: ['heroicStrike', 'cleave', 'throwingAxe'],
    specs: [],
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
    initialUnlocks: ['fireball', 'frostNova', 'chainLightning'],
    specs: [],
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
    // no Blood Altar secrets for the Paladin yet: whole kit open from the start
    initialUnlocks: ['zealotStrike', 'purgingFlame', 'judgment', 'hallowedGround', 'blessedBanner', 'brandOfFaith'],
    specs: [],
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
