// Aggregates a run's starting stats: class base + equipped gear + Class
// Skill Tree. gearBonus()/talentBonus() turn saved state into StatBonus.

import type { ClassDef, ClassId } from '../data/classes';
import { RUN } from '../data/enemies';
import { ENHANCERS, ENHANCE_STEP, type GearSlot } from '../data/gear';
import { TALENT_TREES } from '../data/talentTrees';
import type { GearItem } from './lootAndCraft';

/** Additive bonuses. Percent stats are fractions (0.1 = +10%). */
export interface StatBonus {
  haste: number;
  attackSpeed: number;
  multicast: number;
  mastery: number;
  crit: number;
  defense: number;
  maxHp: number; // flat
  moveSpeed: number; // percent
  pull: number; // percent Essence pickup radius
  damage: number; // percent
  dashCooldown: number; // percent reduction of movement-ability cooldown
  dashRange: number; // percent: Blink distance / Charge stun width
  synergyDamage: number; // percent, applied on top of mastery
  rerolls: number; // free level-up rerolls per run
  // --- class tree v3 (all percent fractions unless noted)
  physicalDamage: number;
  bleedDamage: number;
  fireDamage: number;
  frostDamage: number;
  radiantDamage: number;
  burnDuration: number;
  chillSlow: number; // chill/freeze duration on enemies
  aoeRadius: number;
  killHeal: number; // fraction of max HP per kill
  healingReceived: number;
  regenPct: number; // fraction of max HP per second
}

/** Tag -> StatBonus key for the per-element damage nodes. */
export const TAG_DAMAGE_KEYS: [string, keyof StatBonus][] = [
  ['physical', 'physicalDamage'],
  ['bleed', 'bleedDamage'],
  ['fire', 'fireDamage'],
  ['frost', 'frostDamage'],
  ['radiant', 'radiantDamage'],
];

export function emptyBonus(): StatBonus {
  return { haste: 0, attackSpeed: 0, multicast: 0, mastery: 0, crit: 0, defense: 0, maxHp: 0, moveSpeed: 0, pull: 0, damage: 0, dashCooldown: 0, dashRange: 0, synergyDamage: 0, rerolls: 0, physicalDamage: 0, bleedDamage: 0, fireDamage: 0, frostDamage: 0, radiantDamage: 0, burnDuration: 0, chillSlow: 0, aoeRadius: 0, killHeal: 0, healingReceived: 0, regenPct: 0 };
}

export function addBonus(a: StatBonus, b: Partial<StatBonus>): StatBonus {
  const out = { ...a };
  for (const k of Object.keys(b) as (keyof StatBonus)[]) out[k] += b[k] ?? 0;
  return out;
}

/** Final numbers the sim reads at run start. */
export interface RunStats {
  maxHp: number;
  defense: number; // 0..0.75
  speed: number;
  haste: number;
  attackSpeed: number;
  multicast: number;
  mastery: number;
  crit: number;
  damageMul: number;
  pullMul: number;
  dashCdMul: number;
  dashRangeMul: number;
  synergyMul: number;
  rerolls: number;
  /** Extra damage fraction per damage tag (physical, bleed, fire, frost, radiant). */
  tagDamage: Record<string, number>;
  burnDurMul: number;
  chillMul: number;
  aoeMul: number;
  killHeal: number;
  healMul: number;
  regenPct: number;
}

export function computeRunStats(cls: ClassDef, ...bonuses: Partial<StatBonus>[]): RunStats {
  let b = emptyBonus();
  for (const x of bonuses) b = addBonus(b, x);
  return {
    maxHp: cls.maxHp + b.maxHp,
    defense: Math.min(0.75, cls.defense + b.defense),
    speed: cls.speed * (1 + b.moveSpeed),
    haste: b.haste,
    attackSpeed: b.attackSpeed,
    multicast: Math.min(0.75, b.multicast),
    mastery: b.mastery,
    crit: Math.min(1, RUN.baseCrit + b.crit),
    damageMul: 1 + b.damage,
    pullMul: 1 + b.pull,
    dashCdMul: Math.max(0.4, 1 - b.dashCooldown),
    dashRangeMul: 1 + b.dashRange,
    synergyMul: 1 + b.synergyDamage,
    rerolls: b.rerolls,
    tagDamage: Object.fromEntries(TAG_DAMAGE_KEYS.map(([t, k]) => [t, b[k]])),
    burnDurMul: 1 + b.burnDuration,
    chillMul: 1 + b.chillSlow,
    aoeMul: 1 + b.aoeRadius,
    killHeal: b.killHeal,
    healMul: 1 + b.healingReceived,
    regenPct: b.regenPct,
  };
}

/** Value of one rolled stat after enhancement. */
export function enhancedValue(value: number, plus: number): number {
  return value * (1 + ENHANCE_STEP * plus);
}

/** Sum of every rolled stat on the given items, enhancement included. */
export function gearBonus(items: (GearItem | null | undefined)[]): Partial<StatBonus> {
  const out: Partial<StatBonus> = {};
  for (const it of items) {
    if (!it) continue;
    for (const st of it.stats) {
      const v = enhancedValue(st.value, it.plus);
      out[st.stat] = (out[st.stat] ?? 0) + v;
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

/** Skill Tree ranks -> bonus. */
export function talentBonus(classId: ClassId, ranks: Record<string, number>): Partial<StatBonus> {
  let b = emptyBonus();
  for (const node of TALENT_TREES[classId]) {
    const r = Math.min(node.maxRank, ranks[node.id] ?? 0);
    if (r <= 0) continue;
    const scaled: Partial<StatBonus> = {};
    for (const k of Object.keys(node.perRank) as (keyof StatBonus)[]) scaled[k] = (node.perRank[k] ?? 0) * r;
    b = addBonus(b, scaled);
  }
  return b;
}

export type Equipped = Record<GearSlot, string | null>;

const RARITY_POWER: Record<string, number> = {
  common: 10,
  uncommon: 25,
  rare: 50,
  epic: 85,
  legendary: 135,
};

const STAT_WEIGHTS: Record<keyof StatBonus, number> = {
  damage: 180,
  attackSpeed: 160,
  haste: 160,
  crit: 170,
  multicast: 200,
  mastery: 140,
  synergyDamage: 140,
  defense: 150,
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
  aoeRadius: 100,
  killHeal: 4000,
  healingReceived: 60,
  regenPct: 6000,
};

/** Centralized Item Power score weighting base stats, rarity, enhancement, and Legendary procs. */
export function estimateItemPower(item: GearItem | null | undefined): number {
  if (!item) return 0;
  let score = (RARITY_POWER[item.rarity] ?? 10) + item.plus * 14;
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
  for (const st of candidate.stats) {
    map.set(st.stat, (map.get(st.stat) ?? 0) + enhancedValue(st.value, candidate.plus));
  }
  if (current) {
    for (const st of current.stats) {
      map.set(st.stat, (map.get(st.stat) ?? 0) - enhancedValue(st.value, current.plus));
    }
  }
  return Array.from(map.entries())
    .filter(([, d]) => Math.abs(d) > 1e-4)
    .map(([stat, delta]) => ({ stat, delta }));
}
