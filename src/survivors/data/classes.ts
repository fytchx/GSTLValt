// Playable classes ("legends"), as data. Everything class-specific lives in
// one ClassDefinition here, so a new class is a new entry in CLASSES plus its
// art, talent tree and abilities: no `if (classId === ...)` in the engine.
//
// Schema follows "Dreadspire: Class, Item & Economy Evolution Spec".
// Fields marked (chunk N) are declared now and wired in that chunk; until
// then the engine ignores them.

import type { MovementKind } from './abilities';
import type { StatBonus } from '../engine/statCalc';

export type ClassId = 'warrior' | 'mage' | 'paladin' | 'hunter';
export type ArmorFamily = 'light' | 'medium' | 'heavy';
export type WeaponType = '2h_greatsword' | '1h_mace' | '1h_dagger' | 'bow';
export type OffhandType = 'shield' | 'tome' | 'quiver';

export interface SpecWeaponUnlock {
  mainhandTypes?: WeaponType[];
  offhandTypes?: OffhandType[];
  allowDualWield?: boolean;
}

/** Damage / delivery tags shared by classes, abilities and gear (chunk 2). */
export type DamageTag =
  | 'physical' | 'bleed' | 'fire' | 'frost' | 'arcane' | 'radiant' | 'shadow' | 'poison'
  | 'melee' | 'projectile' | 'aoe' | 'dot' | 'shield';

export const DAMAGE_TAGS: DamageTag[] = [
  'physical', 'bleed', 'fire', 'frost', 'arcane', 'radiant', 'shadow', 'poison',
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


/** Generic per-ability modifier applied by spec passives and spec tree picks. */
export interface AbilityMod {
  damageMul?: number;
  cooldownMul?: number;
  countAdd?: number;
  radiusMul?: number;
  rangeMul?: number;
  arcMul?: number;
  durationMul?: number;
  zapRadiusMul?: number;
  pierceAdd?: number;
  fullCircle?: boolean;
  applyBleed?: boolean;
  stunSec?: number;
  echoDelay?: number;
  echoScale?: number;
  repeatDelay?: number;
  repeatScale?: number;
  reverseWave?: boolean;
  alwaysCrit?: boolean;
  trapArmMul?: number;
  trapCount?: number;
  trapSlow?: number;
  trapSlowSec?: number;
  petCountAdd?: number;
  petDamageInherit?: number;
  petDamageInheritDelta?: number;
  petHpInherit?: number;
  petScale?: number;
  petRespawnSec?: number;
}

export interface NthCastTrigger {
  n: number;
  tag?: DamageTag;
  speedType?: 'attack' | 'spell';
  abilityMatch?: string;
  abilityId: string;
  scale: number;
  armorBreakSec?: number;
  armorBreakBonus?: number;
  stunSec?: number;
}

export interface ResourceBurstMod {
  /** Collapse extra casts into one giant cast (Meteor Surge). */
  collapseExtraCastsToSingle?: { abilityId: string; damageMul: number; radiusMul: number };
  /** Override extraCasts count (Arcane Torrent: 4 = 5 total). */
  extraCastsOverride?: number;
  /** Override cooldownRefund (Arcane Torrent: 0). */
  cooldownRefundOverride?: number;
  /** Freeze enemies hit by `abilityId` during burst (Absolute Zero). */
  abilityFreezeSec?: { abilityId: string; sec: number };
  /** Make next cast of `abilityId` hit multiple times + break armor (Mortal Strike). */
  abilityMultiHit?: { abilityId: string; hits: number; damageBonus: number; armorBreakSec: number; armorBreakBonus: number };
  /** Fire extra proxy casts on burst (Wrath of the Spire: 5 Judgments at 50%). */
  bonusProjectiles?: { abilityId: string; count: number; scale: number };
  /** Multiply bonusAbilityId drop count (Pyre of the Faithful: 3 Hallowed Grounds). */
  bonusCount?: number;
  /** Multiply DoT tick rate while burst is active (Crimson Tide). */
  burstDotTickMult?: number;
}

/** Generic spec/talent hooks: the engine never inspects spec or talent ids. */
export interface SpecHookSet {
  statBonuses?: StatBonuses;
  abilityMods?: Record<string, AbilityMod>;
  onCritAbilityId?: string;
  onCritScale?: number;
  onCritIcd?: number;
  onCritOverride?: { scale?: number; icd?: number };
  onKillHealPct?: number;
  onKillHealPctOverride?: number;
  dotTickRateMult?: number;
  dotTickRateMultOverride?: number;
  blockCdrSeconds?: number;
  /** Fraction of armorDr added as bonus damage (0.30 * 0.60 DR = +18%). */
  armorToDamageRatio?: number;
  /** Bonus % applied to equipped shield's baseArmor. */
  shieldArmorPct?: number;
  /** Multiplier bonus to total thorns from all sources (0.5 = +50%). */
  thornsMult?: number;
  execute?: { belowPct: number; bonus: number };
  executeOverride?: { belowPct?: number; bonus?: number };
  statusDamage?: { status: 'chill' | 'burn' | 'bleed' | 'stun' | 'poison'; bonus: number };
  everyNthCast?: NthCastTrigger;
  extraEveryNthCasts?: NthCastTrigger[];
  extraOnCrits?: { abilityId: string; scale: number; icd: number }[];
  onHurt?: { abilityId: string; scale: number; icd: number };
  onHurtOverride?: { scale?: number; icd?: number };
  extraOnHurts?: { abilityId: string; scale: number; icd: number }[];
  onHurtCdr?: { abilityId: string; seconds: number; icd: number };
  extraOnHurtCdrs?: { abilityId: string; seconds: number; icd: number }[];
  chillDurationMul?: number;
  bleedMaxStacksAdd?: number;
  bleedDurationMul?: number;
  resourceGainMod?: { everyDelta?: number; onCastAmountOverride?: number };
  resourceBurstMod?: ResourceBurstMod;
  dashMod?: { durationMul?: number };
  dashArriveAbility?: { abilityId: string; scale?: number };
  /** [New] mechanics */
  deathSave?: { healPct: number; burnSec?: number; damageBonus?: number; damageDur?: number };
  absorbShieldOnCast?: { abilityId: string; pctMaxHp: number; cooldown: number };
  absorbShieldOnBurst?: { pctMaxHp: number; doubleThornsSec?: number };
  healOnBurstPct?: number;
  healOnDashPct?: number;
  nearbyStatusDr?: { status: 'chill' | 'burn' | 'bleed' | 'stun' | 'poison'; count: number; radius: number; dr: number };
  chainedMulticast?: { factor: number; maxExtra: number };
  killCooldownRefund?: { abilityId: string; belowPct: number; refundFraction: number };
  spreadStatusOnDeath?: { status: 'bleed'; radius: number };
  resourceOnCrit?: number;
  groundDebuff?: { abilityId: string; damageTakenBonus: number; dur: number };
  standingStillBuff?: { delay: number; dr?: number; abilityId?: string; hasteBonus?: number; damageBonus?: number };
  /** Pet & Trap generic hooks (Hunter / future summoners). */
  petBaseConfig?: { damageInherit: number; hpInherit: number; respawnSec: number; count: number };
  petApplyBleed?: boolean;
  petCommandNth?: { n: number; tag?: DamageTag; scale: number };
  perPetCrit?: number;
  tempSummonOnBurst?: { count: number; duration: number; damageInherit: number };
  livingPetDr?: number;
  onPetDeathDamageBuff?: { bonus: number; duration: number };
  noPetBonus?: { damageBonus?: number; pierceAdd?: number; tag?: DamageTag };
  markOnHit?: { bonusDamage: number; duration: number; firstHitOnly?: boolean };
  burstGuaranteedCrit?: { charges: number; pierceAll?: boolean };
  trapStunSec?: number;
  trapBurnGround?: { duration: number; scale: number };
  trapDropOnBurst?: { count: number; radius: number };
  trapChain?: { range: number; damageStep: number };
  dashDropsTrapAtDest?: boolean;
}

/** Specialization (chunk 4). Ids live in their own namespace (`spec_*`). */
export interface SpecDefinition {
  id: string;
  name: string;
  startingAbilityId: string;
  dashId: MovementKind;
  passiveDescription: string;
  /** Every hook is generic and optional; the engine never reads a spec id. */
  passiveHooks: SpecHookSet;
}

export interface DashDefinition {
  /** Behaviour key in MOVEMENT (abilities.ts). */
  id: MovementKind;
  onArriveAbilityId?: string; // chunk 4
  grantShieldPctMaxHp?: number; // chunk 4
}

export type ClassRole = 'melee' | 'ranged' | 'caster';
export const CLASS_ROLE_LABEL: Record<ClassRole, string> = { melee: 'Melee', ranged: 'Ranged', caster: 'Caster' };

export interface ClassDefinition {
  id: ClassId;
  name: string;
  title: string;
  flavor: string;

  // --- base stats
  maxHp: number;
  speed: number;
  // --- data-driven equipment rules
  armorFamily: ArmorFamily;
  allowedArmorFamilies: ArmorFamily[];
  allowedMainhandTypes: WeaponType[];
  allowedOffhandTypes: OffhandType[];
  specWeaponUnlocks?: Record<string, SpecWeaponUnlock>;

  // --- identity
  affinityTags: DamageTag[];
  dash: DashDefinition;
  /** Default data-driven companion roster cycled when pets spawn. */
  defaultCompanions?: string[];
  /** Optional 3-layer burst VFX textures (under public/assets/vfx/). Data-driven. */
  burstVfx?: { seal: string; pillar: string; orb: string };
  /** 3 starters, one per spec (spec.startingAbilityId). The spec picks it; the rest join the draft pool. */
  starters: [string, string, string];
  /** Class-locked draft abilities beyond the starters. */
  extras: string[];
  /** Abilities open on Run 1, before Blood Altar awakenings. */
  initialUnlocks: string[];

  // --- systems (declared, wired later)
  resource?: ClassResourceConfig;
  specs: SpecDefinition[];

  // --- presentation
  /** Role shown as a Campfire filter (melee / ranged / caster). */
  role: ClassRole;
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
    role: 'melee',
    name: 'Warrior',
    title: 'Iron & Blood',
    flavor: 'Plate, axes and fury. Wades into the swarm and stays there.',
    maxHp: 240,
    speed: 135,
    armorFamily: 'heavy',
    allowedArmorFamilies: ['heavy'],
    allowedMainhandTypes: ['2h_greatsword'],
    allowedOffhandTypes: [],
    specWeaponUnlocks: {
      spec_fury: { mainhandTypes: ['1h_mace', '1h_dagger'], allowDualWield: true },
    },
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
        description: '+25% Haste and +25% Move Speed for 4s; your next ability resets its cooldown.',
        duration: 4,
        statBonuses: { haste: 0.25, moveSpeed: 0.25 },
        nextCast: { resetCooldown: true },
      },
    },
    starters: ['heroicStrike', 'cleave', 'thunderClap'],
    extras: ['throwingAxe', 'battleShout', 'rend'],
    specs: [
      {
        id: 'spec_arms', name: 'Arms', startingAbilityId: 'heroicStrike', dashId: 'armsCharge',
        passiveDescription: 'Enemies below 30% HP take +35% damage, and Heroic Strike hits 20% harder.',
        passiveHooks: { execute: { belowPct: 0.3, bonus: 0.35 }, abilityMods: { heroicStrike: { damageMul: 0.2 } } }
      },
      {
        id: 'spec_fury', name: 'Fury', startingAbilityId: 'cleave', dashId: 'furyEnrage',
        passiveDescription: 'Every 4th melee cast also casts Rend at 100%, and bleeding enemies take +15% damage.',
        passiveHooks: { everyNthCast: { n: 4, tag: 'melee', abilityId: 'rend', scale: 1 }, statusDamage: { status: 'bleed', bonus: 0.15 } }
      },
      {
        id: 'spec_protection', name: 'Protection', startingAbilityId: 'thunderClap', dashId: 'protectionBulwark',
        passiveDescription: '30% of your Armor reduction becomes bonus damage. Getting hit sends out a Thunder Clap at 60% (1.2s limit).',
        passiveHooks: { armorToDamageRatio: 0.3, onHurt: { abilityId: 'thunderClap', scale: 0.6, icd: 1.2 } }
      },
    ],
    initialUnlocks: ['heroicStrike', 'cleave', 'throwingAxe'],
    color: '#c8a46a',
    resourceColor: '#d45238',
    auraColor: '#f07b3f',
  },
  mage: {
    id: 'mage',
    role: 'caster',
    name: 'Mage',
    title: 'Arcane, Fire & Frost',
    flavor: 'Fragile, fast and devastating at range. Blink out of trouble.',
    maxHp: 180,
    speed: 142,
    armorFamily: 'light',
    allowedArmorFamilies: ['light'],
    allowedMainhandTypes: ['1h_dagger'],
    allowedOffhandTypes: ['tome'],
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
        passiveHooks: { onCritAbilityId: 'fireball', onCritScale: 0.5, onCritIcd: 0.8, statusDamage: { status: 'burn', bonus: 0.15 } }
      },
      {
        id: 'spec_cryomancy', name: 'Cryomancy', startingAbilityId: 'frostNova', dashId: 'cryomancyIceBlock',
        passiveDescription: 'Chilled enemies take +20% damage from all sources.',
        passiveHooks: { statusDamage: { status: 'chill', bonus: 0.2 } }
      },
      {
        id: 'spec_arcanist', name: 'Arcanist', startingAbilityId: 'arcaneOrb', dashId: 'arcanistBlink',
        passiveDescription: '+15% Multi-Cast chance.',
        passiveHooks: { statBonuses: { multicast: 0.15 } }
      },
    ],
    initialUnlocks: ['fireball', 'frostNova', 'chainLightning'],
    color: '#7f9cff',
    resourceColor: '#3c78de',
    auraColor: '#9c7bff',
  },
  paladin: {
    id: 'paladin',
    role: 'melee',
    name: 'Paladin',
    title: 'Flame & Faith',
    flavor: 'A crimson zealot of the white spire. Hammer, banner and holy fire.',
    maxHp: 260,
    speed: 128,
    armorFamily: 'heavy',
    allowedArmorFamilies: ['heavy'],
    allowedMainhandTypes: ['1h_mace'],
    allowedOffhandTypes: ['shield'],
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
        passiveHooks: { onCritAbilityId: 'judgment', onCritScale: 0.6, onCritIcd: 0.7 }
      },
      {
        id: 'spec_sentinel', name: 'Sentinel', startingAbilityId: 'judgment', dashId: 'sentinelBarrier',
        passiveDescription: 'Shield armor +25%, thorns +50% from all sources, and getting hit cuts Judgment\'s cooldown by 0.25s.',
        passiveHooks: { shieldArmorPct: 0.25, thornsMult: 0.5, onHurtCdr: { abilityId: 'judgment', seconds: 0.25, icd: 0.5 } }
      },
      {
        id: 'spec_inquisition', name: 'Inquisition', startingAbilityId: 'purgingFlame', dashId: 'inquisitionBlind',
        passiveDescription: 'Burns and bleeds deal 35% more. Each kill heals 0.5% Max HP.',
        passiveHooks: { dotTickRateMult: 1.35, onKillHealPct: 0.005 }
      },
    ],
    // no Blood Altar secrets for the Paladin yet: whole kit open from the start
    initialUnlocks: ['zealotStrike', 'purgingFlame', 'judgment', 'hallowedGround', 'blessedBanner', 'brandOfFaith'],
    color: '#d8433a',
    resourceColor: '#f0d27a',
    auraColor: '#ffd27a',
    burstVfx: { seal: 'paladin_seal.png', pillar: 'paladin_pillar.png', orb: 'paladin_mace.png' },
  },
  hunter: {
    id: 'hunter',
    role: 'ranged',
    name: 'Hunter',
    title: 'Fang, Bow & Snare',
    flavor: 'Medium armor, bow and quiver. Hunts with loyal hounds, piercing arrows, or lethal traps.',
    maxHp: 210,
    speed: 140,
    armorFamily: 'medium',
    allowedArmorFamilies: ['medium'],
    allowedMainhandTypes: ['bow'],
    allowedOffhandTypes: ['quiver'],
    defaultCompanions: ['wolf', 'bear'],
    affinityTags: ['physical', 'poison', 'projectile', 'aoe', 'dot'],
    dash: { id: 'disengage' },
    resource: {
      id: 'focus',
      name: 'Focus',
      max: 5,
      gains: [{ on: 'cast', amount: 1, every: 4 }],
      burst: {
        name: "Eagle's Eye",
        description: '5s of +25% Crit Chance, and your next shot fires 3 times.',
        duration: 5,
        statBonuses: { critChance: 0.25 },
        nextCast: { extraCasts: 2 },
      },
    },
    starters: ['companionHound', 'aimedShot', 'snareTrap'],
    extras: ['multiShot', 'serpentSting', 'explosiveShot'],
    specs: [
      {
        id: 'spec_beastmaster',
        name: 'Beastmaster',
        startingAbilityId: 'companionHound',
        dashId: 'packRush',
        passiveDescription: 'A hound fights beside you (inherits 60% damage, 75% Max HP, your armor DR, crit & haste; returns in 12s if slain).',
        passiveHooks: {
          petBaseConfig: { damageInherit: 0.60, hpInherit: 0.75, respawnSec: 12, count: 1 },
        },
      },
      {
        id: 'spec_marksman',
        name: 'Marksman',
        startingAbilityId: 'aimedShot',
        dashId: 'disengage',
        passiveDescription: 'Solitary Draw: +30% damage and +1 pierce on all arrows while you have no living pet.',
        passiveHooks: {
          noPetBonus: { damageBonus: 0.30, pierceAdd: 1, tag: 'projectile' },
        },
      },
      {
        id: 'spec_trapwright',
        name: 'Trapwright',
        startingAbilityId: 'snareTrap',
        dashId: 'trapRoll',
        passiveDescription: 'Traps stun for 0.8s, and stunned enemies take 20% more damage.',
        passiveHooks: {
          trapStunSec: 0.8,
          statusDamage: { status: 'stun', bonus: 0.20 },
        },
      },
    ],
    initialUnlocks: ['companionHound', 'aimedShot', 'snareTrap', 'multiShot', 'serpentSting', 'explosiveShot'],
    color: '#5cd675',
    resourceColor: '#7ee695',
    auraColor: '#6be888',
  },
};

/** Display order = registry order. Add a class to CLASSES and it shows up. */
export const CLASS_ORDER = Object.keys(CLASSES) as ClassId[];

/** @deprecated read `CLASSES[id].initialUnlocks`. */
export const INITIAL_CLASS_ABILITIES = Object.fromEntries(
  CLASS_ORDER.map((id) => [id, CLASSES[id].initialUnlocks]),
) as Record<ClassId, string[]>;

/** What a class level unlocks (SAVE_VERSION 4, DECISIONS 2026-12-11).
 *  Spec 1 is always open; spec 2 at Lv 5, spec 3 at Lv 15. The base dash is
 *  always a manual choice; one more manual ability opens at Lv 5, 10 and 15.
 *  Spec Synergy (two specs at once) opens at SPEC_SYNERGY_LEVEL. Altar ranks
 *  1-3 grant spec 2, spec 3 and Synergy to every class regardless of level. */
export interface ClassUnlockMilestone {
  level: number;
  kind: 'manual' | 'spec';
  index: 0 | 1 | 2;
}

export const CLASS_UNLOCK_MILESTONES: ClassUnlockMilestone[] = [
  { level: 0, kind: 'spec', index: 0 },
  { level: 5, kind: 'spec', index: 1 },
  { level: 5, kind: 'manual', index: 0 },
  { level: 10, kind: 'manual', index: 1 },
  { level: 15, kind: 'spec', index: 2 },
  { level: 15, kind: 'manual', index: 2 },
];

/** Class level that unlocks Spec Synergy. */
export const SPEC_SYNERGY_LEVEL = 25;
/** Altar rank that grants spec index 1, spec index 2, and Synergy to every class. */
export const ALTAR_SPEC_RANK = { spec2: 1, spec3: 2, synergy: 3 } as const;

/** Level a spec or manual ability id unlocks at for `cls` (0 = always), or undefined if it is not one. */
export function unlockLevelFor(cls: ClassDefinition, id: string): number | undefined {
  if (id === cls.dash.id) return 0;
  for (const m of CLASS_UNLOCK_MILESTONES) {
    const sp = cls.specs[m.index];
    if (!sp) continue;
    if (m.kind === 'spec' && sp.id === id) return m.level;
    if (m.kind === 'manual' && sp.dashId === id) return m.level;
  }
  return undefined;
}
