// Playable classes ("legends"), as data. Everything class-specific lives in
// one ClassDefinition here, so a new class is a new entry in CLASSES plus its
// art, talent tree and abilities: no `if (classId === ...)` in the engine.
//
// Schema follows "Dreadspire: Class, Item & Economy Evolution Spec".
// Fields marked (chunk N) are declared now and wired in that chunk; until
// then the engine ignores them, so this file changes no gameplay.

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

/** Class resource: Fury, Ley-Charges, Zeal... (chunk 3). */
export interface ClassResourceConfig {
  id: string;
  name: string;
  max: number;
  gainTrigger: 'onHitOrHurt' | 'onCast' | 'onBlockOrCast';
  gainAmount: number;
  burstEffect: {
    duration: number;
    description: string;
    statBonuses?: StatBonuses;
    freeNextCast?: boolean;
    guaranteedMulticast?: number;
    onTriggerAbilityId?: string;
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
  resource?: ClassResourceConfig; // chunk 3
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
