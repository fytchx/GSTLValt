// Aggregates a run's starting stats: class base + equipped gear + Spec/Altar bonuses.
// Every scalable stat passes through a single post-total clamping step in computeRunStats().

import { actArmorK, BALANCE_CONFIG } from '../data/balanceConfig';
import type { ClassDef, ClassId, SpecHookSet } from '../data/classes';
import { RUN } from '../data/enemies';
import { ENHANCERS, ENHANCE_STEP, type GearSlot } from '../data/gear';
import type { SpecTalentNode } from '../data/talentTrees';
import type { GearItem } from './lootAndCraft';

/** Additive bonuses. Percent stats are fractions (0.1 = +10%). */
export interface StatBonus {
  haste: number;
  attackSpeed: number;
  multicast: number;
  mastery: number;
  critChance: number;
  critDamage: number;
  armor: number; // flat Armor
  armorPct: number; // % Armor multiplier
  shieldArmor: number; // internal: equipped shield baseArmor
  shieldArmorPct: number; // bonus % applied to shield baseArmor
  weaponPower: number; // flat Weapon Power
  thorns: number; // % incoming raw hit damage reflected before mitigation
  thornsMult: number; // % multiplier to thorns from all sources (0.5 = +50%)
  resist: number;
  elementDamage: number;
  maxHp: number; // flat
  moveSpeed: number; // percent
  pull: number; // percent Essence pickup radius
  damage: number; // percent
  dashCooldown: number; // percent reduction of movement-ability cooldown
  dashRange: number; // percent: Blink distance / Charge stun width
  synergyDamage: number; // percent, applied on top of mastery
  rerolls: number; // free level-up rerolls per run
  bonusProjectiles: number; // integer bonus projectiles
  // --- class tree / elemental damage
  physicalDamage: number;
  bleedDamage: number;
  fireDamage: number;
  frostDamage: number;
  radiantDamage: number;
  poisonDamage: number;
  burnDuration: number;
  chillSlow: number;
  aoeRange: number;
  aoeRadius: number;
  lifeOnKill: number;
  killHeal: number;
  healingReceived: number;
  regenPct: number;
  // Legacy alias kept optional for any talentTree/passive migration
  crit?: number;
}

export const TAG_DAMAGE_KEYS: [string, keyof StatBonus][] = [
  ['physical', 'physicalDamage'],
  ['bleed', 'bleedDamage'],
  ['fire', 'fireDamage'],
  ['frost', 'frostDamage'],
  ['radiant', 'radiantDamage'],
  ['poison', 'poisonDamage'],
];

export function emptyBonus(): StatBonus {
  return {
    haste: 0,
    attackSpeed: 0,
    multicast: 0,
    mastery: 0,
    critChance: 0,
    critDamage: 0,
    armor: 0,
    armorPct: 0,
    shieldArmor: 0,
    shieldArmorPct: 0,
    weaponPower: 0,
    thorns: 0,
    thornsMult: 0,
    resist: 0,
    elementDamage: 0,
    maxHp: 0,
    moveSpeed: 0,
    pull: 0,
    damage: 0,
    dashCooldown: 0,
    dashRange: 0,
    synergyDamage: 0,
    rerolls: 0,
    bonusProjectiles: 0,
    physicalDamage: 0,
    bleedDamage: 0,
    fireDamage: 0,
    frostDamage: 0,
    radiantDamage: 0,
    poisonDamage: 0,
    burnDuration: 0,
    chillSlow: 0,
    aoeRange: 0,
    aoeRadius: 0,
    lifeOnKill: 0,
    killHeal: 0,
    healingReceived: 0,
    regenPct: 0,
  };
}

export function addBonus(a: StatBonus, b: Partial<StatBonus>): StatBonus {
  const out = { ...a };
  for (const k of Object.keys(b) as (keyof StatBonus)[]) {
    const val = b[k];
    if (typeof val !== 'number') continue;
    if (k === 'crit') {
      out.critChance += val;
    } else {
      (out[k] as number) += val;
    }
  }
  return out;
}

/** Final post-cap numbers the sim reads at run start. */
export interface RunStats {
  maxHp: number;
  armor: number;
  armorDr: number; // min(0.75, armor / (armor + K))
  weaponPower: number;
  thorns: number; // 0..1.00
  resist: number;
  elementDamage: number;
  speed: number;
  haste: number; // 0..0.60
  attackSpeed: number;
  multicast: number; // 0..1.00
  mastery: number;
  crit: number; // 0..0.75
  critDamage: number; // 0..1.00 bonus above baseline crit
  bonusProjectiles: number; // 0..3
  damageMul: number;
  pullMul: number;
  dashCdMul: number;
  dashRangeMul: number;
  synergyMul: number;
  rerolls: number;
  tagDamage: Record<string, number>;
  burnDurMul: number;
  chillMul: number;
  aoeMul: number; // 1.0..1.50
  killHeal: number;
  healMul: number;
  regenPct: number;
}

/** Compute post-total capped stats for the given Act index (default Act 1, K=100). */
export function computeRunStats(cls: ClassDef, ...bonuses: Partial<StatBonus>[]): RunStats {
  return computeRunStatsForAct(cls, 1, ...bonuses);
}

export function computeRunStatsForAct(cls: ClassDef, actIndex: number, ...bonuses: Partial<StatBonus>[]): RunStats {
  let b = emptyBonus();
  for (const x of bonuses) b = addBonus(b, x);

  const caps = BALANCE_CONFIG.statCaps;
  const rawArmor = b.armor + b.shieldArmor * b.shieldArmorPct;
  const armor = Math.max(0, Math.round(rawArmor * (1 + b.armorPct)));
  const k = actArmorK(actIndex);
  const armorDr = Math.min(caps.armorDr, armor > 0 ? armor / (armor + k) : 0);

  const haste = Math.min(caps.haste, Math.max(0, b.haste));
  const multicast = Math.min(caps.multicast, Math.max(0, b.multicast));
  const crit = Math.min(caps.critChance, Math.max(0, RUN.baseCrit + b.critChance));
  const critDamage = Math.min(caps.critDamage, Math.max(0, b.critDamage));
  const aoeBonus = Math.min(caps.aoeRange, Math.max(0, b.aoeRange + b.aoeRadius));
  const moveBonus = Math.min(caps.moveSpeed, Math.max(-0.5, b.moveSpeed));
  const thorns = Math.min(caps.thorns, Math.max(0, b.thorns * (1 + b.thornsMult)));
  const resist = Math.min(caps.resist, Math.max(0, b.resist));
  const bonusProjectiles = Math.min(caps.bonusProjectiles, Math.max(0, Math.floor(b.bonusProjectiles)));

  return {
    maxHp: cls.maxHp + b.maxHp,
    armor,
    armorDr,
    weaponPower: Math.max(0, Math.round(b.weaponPower)),
    thorns,
    resist,
    elementDamage: b.elementDamage,
    speed: cls.speed * (1 + moveBonus),
    haste,
    attackSpeed: b.attackSpeed,
    multicast,
    mastery: b.mastery,
    crit,
    critDamage,
    bonusProjectiles,
    damageMul: 1 + b.damage,
    pullMul: 1 + b.pull,
    dashCdMul: Math.max(0.4, 1 - b.dashCooldown),
    dashRangeMul: 1 + b.dashRange,
    synergyMul: 1 + b.synergyDamage,
    rerolls: b.rerolls,
    tagDamage: Object.fromEntries(TAG_DAMAGE_KEYS.map(([t, key]) => [t, b[key] as number])),
    burnDurMul: 1 + b.burnDuration,
    chillMul: 1 + b.chillSlow,
    aoeMul: 1 + aoeBonus,
    killHeal: b.killHeal + b.lifeOnKill,
    healMul: 1 + b.healingReceived,
    regenPct: b.regenPct,
  };
}

/** Value of one rolled stat (or base power/armor) after enhancement. */
export function enhancedValue(value: number, plus: number): number {
  return value * (1 + ENHANCE_STEP * plus);
}

/** Sum of base Armor, Weapon Power (with 0.6x dual-wield offhand), and rolled affixes on equipped items. */
export function gearBonus(items: (GearItem | null | undefined)[]): Partial<StatBonus> {
  const out: Partial<StatBonus> = {};
  for (const it of items) {
    if (!it) continue;
    if (it.baseArmor) {
      const arm = enhancedValue(it.baseArmor, it.plus);
      out.armor = (out.armor ?? 0) + arm;
      if (it.offhandType === 'shield') out.shieldArmor = (out.shieldArmor ?? 0) + arm;
    }
    if (it.baseWeaponPower) {
      const dwMul =
        it.slot === 'offhand' && it.weaponType
          ? BALANCE_CONFIG.weaponScaling.dualWieldOffhandMul
          : BALANCE_CONFIG.weaponScaling.dualWieldMainhandMul;
      out.weaponPower = (out.weaponPower ?? 0) + enhancedValue(it.baseWeaponPower, it.plus) * dwMul;
    }
    for (const st of it.stats) {
      const v = enhancedValue(st.value, it.plus);
      const key = st.stat as keyof StatBonus;
      out[key] = ((out[key] as number | undefined) ?? 0) + v;
    }
  }
  return out;
}

/** Legendary enhancers that are active for this class. */
export function activeEnhancers(items: (GearItem | null | undefined)[], classId: ClassId): string[] {
  const out: string[] = [];
  for (const it of items) {
    const e = it?.enhancer ? ENHANCERS[it.enhancer] : undefined;
    if (e && e.classId === classId && !out.includes(e.id)) out.push(e.id);
  }
  return out;
}

/** Extract StatBonus contributions from generic SpecHookSet entries (passives or spec tree picks). */
export function specHookStatBonus(hooks: SpecHookSet): Partial<StatBonus> {
  const out: Partial<StatBonus> = hooks.statBonuses ? { ...hooks.statBonuses } : {};
  if (hooks.shieldArmorPct) out.shieldArmorPct = (out.shieldArmorPct ?? 0) + hooks.shieldArmorPct;
  if (hooks.thornsMult) out.thornsMult = (out.thornsMult ?? 0) + hooks.thornsMult;
  return out;
}

/** Aggregate stat bonuses from active per-spec tree picks. */
export function specTalentBonus(nodes: readonly SpecTalentNode[]): Partial<StatBonus> {
  let b = emptyBonus();
  for (const node of nodes) {
    b = addBonus(b, specHookStatBonus(node.hooks));
  }
  return b;
}

/** @deprecated Legacy signature kept for compatibility; returns empty bonus. */
export function talentBonus(_classId: ClassId, _ranks: Record<string, number>): Partial<StatBonus> {
  return emptyBonus();
}

export type Equipped = Record<GearSlot, string | null>;

const RARITY_POWER: Record<string, number> = {
  common: 10,
  uncommon: 25,
  rare: 50,
  epic: 85,
  legendary: 135,
};

const STAT_WEIGHTS: Partial<Record<keyof StatBonus, number>> = {
  damage: 180,
  attackSpeed: 160,
  haste: 160,
  critChance: 170,
  critDamage: 120,
  multicast: 200,
  mastery: 140,
  synergyDamage: 140,
  armor: 1.5,
  armorPct: 140,
  weaponPower: 3.5,
  thorns: 130,
  resist: 120,
  elementDamage: 150,
  moveSpeed: 110,
  maxHp: 0.45,
  pull: 45,
  dashCooldown: 120,
  dashRange: 80,
  rerolls: 25,
  physicalDamage: 90,
  bleedDamage: 90,
  fireDamage: 90,
  frostDamage: 90,
  radiantDamage: 90,
  burnDuration: 50,
  chillSlow: 50,
  aoeRange: 110,
  aoeRadius: 100,
  lifeOnKill: 4000,
  killHeal: 4000,
  healingReceived: 60,
  regenPct: 6000,
};

/** Centralized Item Power score weighting base Armor/Weapon Power, affixes, rarity, enhancement, and Legendary procs. */
export function estimateItemPower(item: GearItem | null | undefined): number {
  if (!item) return 0;
  let score = (RARITY_POWER[item.rarity] ?? 10) + item.plus * 14;
  if (item.baseArmor) score += enhancedValue(item.baseArmor, item.plus) * 1.5;
  if (item.baseWeaponPower) score += enhancedValue(item.baseWeaponPower, item.plus) * 3.5;
  for (const st of item.stats) {
    const val = enhancedValue(st.value, item.plus);
    score += val * (STAT_WEIGHTS[st.stat] ?? 100);
  }
  if (item.enhancer) score += 45;
  return Math.round(score);
}

/** Stat deltas between a candidate stash item and the currently equipped item. */
export function compareItemStats(
  candidate: GearItem,
  current: GearItem | null | undefined,
): { stat: keyof StatBonus; delta: number }[] {
  const map = new Map<keyof StatBonus, number>();
  if (candidate.baseArmor) map.set('armor', enhancedValue(candidate.baseArmor, candidate.plus));
  if (candidate.baseWeaponPower) map.set('weaponPower', enhancedValue(candidate.baseWeaponPower, candidate.plus));
  for (const st of candidate.stats) {
    map.set(st.stat, (map.get(st.stat) ?? 0) + enhancedValue(st.value, candidate.plus));
  }
  if (current) {
    if (current.baseArmor) map.set('armor', (map.get('armor') ?? 0) - enhancedValue(current.baseArmor, current.plus));
    if (current.baseWeaponPower) map.set('weaponPower', (map.get('weaponPower') ?? 0) - enhancedValue(current.baseWeaponPower, current.plus));
    for (const st of current.stats) {
      map.set(st.stat, (map.get(st.stat) ?? 0) - enhancedValue(st.value, current.plus));
    }
  }
  return Array.from(map.entries())
    .filter(([, d]) => Math.abs(d) > 1e-4)
    .map(([stat, delta]) => ({ stat, delta }));
}
