// Gear generation (9 slots, smart class drops, 6-stat slot pools, no duplicate affixes),
// equip rules, auto-salvage loot filter, salvage, enhancement, and Forge crafting math.

import { BALANCE_CONFIG } from '../data/balanceConfig';
import { CLASSES, type ArmorFamily, type ClassId, type OffhandType, type WeaponType } from '../data/classes';
import { LEY_GEM_SOURCES } from '../data/currencies';
import {
  ARMOR_SLOTS,
  ENHANCERS,
  ENHANCE_COST,
  GEAR_SLOTS,
  GEAR_STATS,
  MAX_PLUS,
  OFFHAND_ARCHETYPES,
  RARITIES,
  RARITY,
  SLOT_AFFIX_POOLS,
  SLOT_ITEM_NAMES,
  WEAPON_ARCHETYPES,
  type GearSlot,
  type GearStat,
  type Rarity,
} from '../data/gear';

export interface GearItem {
  id: string;
  slot: GearSlot;
  rarity: Rarity;
  name: string;
  stats: { stat: GearStat; value: number }[];
  /** Legendary only. */
  enhancer?: string;
  plus: number;
  /** Always 1 under the overhaul (no rarity level gates). */
  requiredLevel: number;
  /** Armor family for helm/armor/gloves/boots. */
  armorFamily?: ArmorFamily;
  /** Weapon archetype for weapon (or dual-wield 1H in offhand). */
  weaponType?: WeaponType;
  /** Offhand archetype for offhand slot. */
  offhandType?: OffhandType;
  /** Base Armor before enhancement (armor slots & shields). */
  baseArmor?: number;
  /** Base Weapon Power before enhancement (weapons). */
  baseWeaponPower?: number;
  /** Number of Forge reroll operations applied (drives +50% compounding cost). */
  rerollCount?: number;
}

export interface LootFilterConfig {
  enabled: boolean;
  minRarity: Rarity;
}

export type Rng = () => number;

function pick<T>(arr: readonly T[], rand: Rng): T {
  return arr[Math.floor(rand() * arr.length) % arr.length];
}

export function rollRarity(rand: Rng, cache = false): Rarity {
  const w = RARITIES.map((r) => (cache ? RARITY[r].cacheWeight : RARITY[r].weight));
  let x = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < RARITIES.length; i++) {
    x -= w[i];
    if (x < 0) return RARITIES[i];
  }
  return RARITIES[RARITIES.length - 1];
}

function roundStat(stat: GearStat, v: number): number {
  return GEAR_STATS[stat].percent ? Math.round(v * 1000) / 1000 : Math.round(v);
}

/** Data-driven permitted mainhand/offhand types for a class + active spec(s). */
export function allowedEquipmentFor(classId: ClassId, specIds: string[] = []): {
  armorFamilies: ArmorFamily[];
  mainhandTypes: WeaponType[];
  offhandTypes: OffhandType[];
  allowDualWield: boolean;
} {
  const cls = CLASSES[classId];
  const mainhand = new Set<WeaponType>(cls.allowedMainhandTypes);
  const offhand = new Set<OffhandType>(cls.allowedOffhandTypes);
  let allowDualWield = false;
  if (cls.specWeaponUnlocks) {
    for (const sid of specIds) {
      const u = cls.specWeaponUnlocks[sid];
      if (!u) continue;
      if (u.mainhandTypes) for (const w of u.mainhandTypes) mainhand.add(w);
      if (u.offhandTypes) for (const o of u.offhandTypes) offhand.add(o);
      if (u.allowDualWield) allowDualWield = true;
    }
  }
  return {
    armorFamilies: [...cls.allowedArmorFamilies],
    mainhandTypes: [...mainhand],
    offhandTypes: [...offhand],
    allowDualWield,
  };
}

/** Whether a class (with active specIds) can equip `item`. */
export function canEquipItem(classId: ClassId, item: GearItem, specIds: string[] = []): boolean {
  const rules = allowedEquipmentFor(classId, specIds);
  if ((ARMOR_SLOTS as readonly string[]).includes(item.slot)) {
    return !item.armorFamily || rules.armorFamilies.includes(item.armorFamily);
  }
  if (item.slot === 'weapon') {
    return !item.weaponType || rules.mainhandTypes.includes(item.weaponType);
  }
  if (item.slot === 'offhand') {
    if (item.weaponType) {
      const arch = WEAPON_ARCHETYPES[item.weaponType];
      return rules.allowDualWield && !arch.isTwoHanded && rules.mainhandTypes.includes(item.weaponType);
    }
    return !item.offhandType || rules.offhandTypes.includes(item.offhandType);
  }
  return true;
}

/** Whether the offhand slot is locked by the equipped mainhand weapon (standard 2H). */
export function isOffhandLocked(mainhand: GearItem | null | undefined): boolean {
  if (!mainhand?.weaponType) return false;
  return WEAPON_ARCHETYPES[mainhand.weaponType]?.locksOffhand ?? false;
}

function rollAffixCount(rarity: Rarity, rand: Rng, bonusAffixes = 0): number {
  const rd = RARITY[rarity];
  let count = rd.minStats;
  if (rarity === 'common') {
    count = rand() < 0.6 ? 1 : 2;
  } else if (rarity === 'uncommon') {
    const r = rand();
    count = r < 0.2 ? 1 : r < 0.8 ? 2 : 3;
  } else if (rarity === 'rare') {
    count = rand() < 0.55 ? 2 : 3;
  } else {
    count = rd.maxStats;
  }
  return count + bonusAffixes;
}

function itemAffixPool(item: Pick<GearItem, 'slot' | 'offhandType' | 'weaponType'>): readonly GearStat[] {
  if (item.slot === 'offhand') {
    if (item.weaponType) return SLOT_AFFIX_POOLS.weapon;
    if (item.offhandType) return OFFHAND_ARCHETYPES[item.offhandType].affixPool;
  }
  return SLOT_AFFIX_POOLS[item.slot];
}

/**
 * Make one item using Smart Class Drops when `classId` is provided.
 * Strictly draws from the slot's 6-stat pool with zero duplicate affixes.
 */
export function generateGear(
  id: string,
  rand: Rng,
  opts: { slot?: GearSlot; rarity?: Rarity; classId?: ClassId; specIds?: string[] } = {},
): GearItem {
  const clsId = opts.classId;
  const rules = clsId ? allowedEquipmentFor(clsId, opts.specIds ?? []) : null;

  // Smart drop slot selection: skip offhand if class cannot use any offhand or dual-wield
  let slot = opts.slot;
  if (!slot) {
    const validSlots = rules && rules.offhandTypes.length === 0 && !rules.allowDualWield
      ? GEAR_SLOTS.filter((s) => s !== 'offhand')
      : GEAR_SLOTS;
    slot = pick(validSlots, rand);
  }

  const rarity = opts.rarity ?? rollRarity(rand);
  const rd = RARITY[rarity];

  let armorFamily: ArmorFamily | undefined;
  let weaponType: WeaponType | undefined;
  let offhandType: OffhandType | undefined;
  let baseArmor: number | undefined;
  let baseWeaponPower: number | undefined;
  let bonusAffixes = 0;

  if ((ARMOR_SLOTS as readonly string[]).includes(slot)) {
    armorFamily = rules ? pick(rules.armorFamilies, rand) : 'heavy';
    const fam = BALANCE_CONFIG.armorFamilies[armorFamily];
    const weight = fam.slotWeights[slot as 'helm' | 'armor' | 'gloves' | 'boots'];
    baseArmor = Math.max(1, Math.round(fam.commonSetArmor * weight * rd.power));
  } else if (slot === 'weapon') {
    weaponType = rules ? pick(rules.mainhandTypes, rand) : '2h_greatsword';
    const arch = WEAPON_ARCHETYPES[weaponType];
    bonusAffixes = arch.bonusAffixes;
    baseWeaponPower = Math.round(BALANCE_CONFIG.weaponScaling.commonBasePower * arch.powerMul * rd.power);
  } else if (slot === 'offhand') {
    if (rules && rules.offhandTypes.length > 0) {
      offhandType = pick(rules.offhandTypes, rand);
    } else if (rules && rules.allowDualWield) {
      const oneHanders = rules.mainhandTypes.filter((w) => !WEAPON_ARCHETYPES[w].isTwoHanded);
      weaponType = oneHanders.length > 0 ? pick(oneHanders, rand) : '1h_mace';
      baseWeaponPower = Math.round(BALANCE_CONFIG.weaponScaling.commonBasePower * rd.power);
    } else {
      offhandType = 'shield';
    }
    if (offhandType && OFFHAND_ARCHETYPES[offhandType].grantsBaseArmor) {
      baseArmor = Math.round(BALANCE_CONFIG.shieldCommonArmor * rd.power);
    }
  }

  const pool = itemAffixPool({ slot, offhandType, weaponType });
  const targetCount = Math.min(pool.length, rollAffixCount(rarity, rand, bonusAffixes));
  const chosen: GearStat[] = [];
  while (chosen.length < targetCount) {
    const left = pool.filter((s) => !chosen.includes(s));
    if (left.length === 0) break;
    chosen.push(pick(left, rand));
  }

  const stats = chosen.map((stat) => {
    const d = GEAR_STATS[stat];
    return { stat, value: roundStat(stat, (d.min + rand() * (d.max - d.min)) * rd.power) };
  });

  const item: GearItem = {
    id,
    slot,
    rarity,
    name: pick(SLOT_ITEM_NAMES[slot], rand),
    stats,
    plus: 0,
    requiredLevel: 1,
    ...(armorFamily ? { armorFamily } : {}),
    ...(weaponType ? { weaponType } : {}),
    ...(offhandType ? { offhandType } : {}),
    ...(baseArmor !== undefined ? { baseArmor } : {}),
    ...(baseWeaponPower !== undefined ? { baseWeaponPower } : {}),
    rerollCount: 0,
  };

  if (rarity === 'legendary') {
    const options = Object.values(ENHANCERS).filter((e) => !clsId || e.classId === clsId);
    if (options.length > 0) item.enhancer = pick(options, rand).id;
  }
  return item;
}

export function shouldAutoSalvage(item: GearItem, filter?: LootFilterConfig): boolean {
  if (!filter?.enabled) return false;
  return RARITIES.indexOf(item.rarity) < RARITIES.indexOf(filter.minRarity);
}

export function salvageValue(item: GearItem): { scrap: number; leyGems: number } {
  let spent = 0;
  for (let i = 0; i < item.plus; i++) spent += ENHANCE_COST[i].scrap;
  const leyGems =
    item.rarity === 'legendary' ? (item.plus >= 3 ? LEY_GEM_SOURCES.legendarySalvagePlus3 : LEY_GEM_SOURCES.legendarySalvage) : 0;
  return { scrap: RARITY[item.rarity].salvage + Math.floor(spent * 0.5), leyGems };
}

/** No rarity level gates: every dropped item can be equipped at Class Level 1. */
export function meetsLevel(_item: GearItem, _classLevel: number): boolean {
  return true;
}

/** Cost of the next enhancement, or null at +5. */
export function enhanceCost(item: GearItem): { gold: number; scrap: number } | null {
  return item.plus >= MAX_PLUS ? null : ENHANCE_COST[item.plus];
}

export interface Wallet {
  gold: number;
  scrap: number;
}

/** Enhance in place if affordable; returns the new wallet or null. */
export function enhance(item: GearItem, wallet: Wallet): Wallet | null {
  const c = enhanceCost(item);
  if (!c || wallet.gold < c.gold || wallet.scrap < c.scrap) return null;
  item.plus++;
  return { gold: wallet.gold - c.gold, scrap: wallet.scrap - c.scrap };
}

// ---- Forge (Systems Overhaul: Scrap + Gold 4x, +50% compounding reroll escalation)

export function forgeEscalatedCost(baseScrap: number, rerollCount = 0): { scrap: number; gold: number } {
  const mult = Math.pow(1 + BALANCE_CONFIG.forge.rerollEscalationStep, Math.max(0, rerollCount));
  const scrap = Math.round(baseScrap * mult);
  return { scrap, gold: scrap * BALANCE_CONFIG.forge.goldPerScrap };
}

export function rerollValuesCost(item: GearItem): { scrap: number; gold: number } {
  return forgeEscalatedCost(RARITY[item.rarity].salvage, item.rerollCount ?? 0);
}

export function rerollAffixCost(item: GearItem): { scrap: number; gold: number } {
  return forgeEscalatedCost(RARITY[item.rarity].salvage * 2, item.rerollCount ?? 0);
}

export function attuneCost(item: GearItem): { scrap: number; gold: number } {
  const scrap = RARITY[item.rarity].salvage * 3;
  return { scrap, gold: scrap * BALANCE_CONFIG.forge.goldPerScrap };
}

/** Legacy exports kept for UI compatibility until Batch 3 Forge UI update. */
export const REROLL_VALUE_COST: Record<Rarity, number> = { common: 20, uncommon: 48, rare: 100, epic: 200, legendary: 400 };
export const REROLL_AFFIX_COST = { gold: 80, scrap: 20 };
export const REROLL_ENCHANT_COST = { leyGems: 2 };

/** Possible roll range of a stat line on this item (before enhancement). */
export function statRange(item: GearItem, statIndex: number): { min: number; max: number } | null {
  const line = item.stats[statIndex];
  if (!line) return null;
  const d = GEAR_STATS[line.stat];
  const p = RARITY[item.rarity].power;
  return { min: roundStat(line.stat, d.min * p), max: roundStat(line.stat, d.max * p) };
}

/** Re-roll magnitude of ALL existing affixes on the item (stats preserved). */
export function rerollAllValues(item: GearItem, wallet: Wallet, rand: Rng): Wallet | null {
  const cost = rerollValuesCost(item);
  if (item.stats.length === 0 || wallet.scrap < cost.scrap || wallet.gold < cost.gold) return null;
  const p = RARITY[item.rarity].power;
  for (const line of item.stats) {
    const d = GEAR_STATS[line.stat];
    line.value = roundStat(line.stat, (d.min + rand() * (d.max - d.min)) * p);
  }
  item.rerollCount = (item.rerollCount ?? 0) + 1;
  return { scrap: wallet.scrap - cost.scrap, gold: wallet.gold - cost.gold };
}

/** Legacy single-line reroll wrapper (calls escalated cost). */
export function rerollValue(item: GearItem, statIndex: number, gold: number, rand: Rng): number | null {
  const line = item.stats[statIndex];
  const cost = REROLL_VALUE_COST[item.rarity];
  if (!line || gold < cost) return null;
  const d = GEAR_STATS[line.stat];
  line.value = roundStat(line.stat, (d.min + rand() * (d.max - d.min)) * RARITY[item.rarity].power);
  return gold - cost;
}

/** Swap one line for a different unused stat from the item's slot pool. */
export function rerollAffix(item: GearItem, statIndex: number, wallet: Wallet, rand: Rng): Wallet | null {
  if (statIndex < 0 || statIndex >= item.stats.length) return null;
  const cost = rerollAffixCost(item);
  if (wallet.gold < cost.gold || wallet.scrap < cost.scrap) return null;
  const used = new Set(item.stats.map((x) => x.stat));
  const candidates = itemAffixPool(item).filter((st) => !used.has(st));
  if (candidates.length === 0) return null;
  const stat = pick(candidates, rand);
  const d = GEAR_STATS[stat];
  item.stats[statIndex] = { stat, value: roundStat(stat, (d.min + rand() * (d.max - d.min)) * RARITY[item.rarity].power) };
  item.rerollCount = (item.rerollCount ?? 0) + 1;
  return { gold: wallet.gold - cost.gold, scrap: wallet.scrap - cost.scrap };
}

/** Attune (Legendary only): swap Legendary power to another class in the same armor family (or same class). */
export function attuneLegendary(item: GearItem, targetClassId: ClassId, wallet: Wallet, rand: Rng): Wallet | null {
  if (item.rarity !== 'legendary') return null;
  const cost = attuneCost(item);
  if (wallet.scrap < cost.scrap || wallet.gold < cost.gold) return null;
  const options = Object.values(ENHANCERS).filter((e) => e.classId === targetClassId && e.id !== item.enhancer);
  if (options.length === 0) return null;
  item.enhancer = pick(options, rand).id;
  return { scrap: wallet.scrap - cost.scrap, gold: wallet.gold - cost.gold };
}

/** Legacy enchant reroll kept for UI compatibility until Batch 3. */
export function rerollEnchant(item: GearItem, leyGems: number, rand: Rng): number | null {
  if (item.rarity !== 'legendary' || !item.enhancer || leyGems < REROLL_ENCHANT_COST.leyGems) return null;
  const cur = ENHANCERS[item.enhancer];
  const options = Object.values(ENHANCERS).filter((e) => e.id !== item.enhancer && (!cur || e.classId === cur.classId));
  if (options.length === 0) return null;
  item.enhancer = pick(options, rand).id;
  return leyGems - REROLL_ENCHANT_COST.leyGems;
}

export interface RunRewards {
  gold: number;
  scrap: number;
  leyGems: number;
  items: GearItem[];
  autoSalvagedCount: number;
  runScore: number;
  classXpEarned: number;
  score: { base: number; actMul: number; endlessMul: number };
  classXpAfter?: number;
  className?: string;
}

export interface RunSummary {
  time: number;
  level: number;
  kills: number;
  won: boolean;
  goldFound: number;
  classId: ClassId;
  chests?: number;
  leyGemsFound?: number;
  elitesSlain?: number;
  mimicsSlain?: number;
  actIndex?: number;
  actDuration?: number;
}

export function descentScore(r: RunSummary): { runScore: number; classXpEarned: number; base: number; actMul: number; endlessMul: number } {
  const actIndex = r.actIndex ?? 1;
  const actDuration = r.actDuration ?? 600;
  const base =
    Math.floor(r.time * 1.5) +
    Math.floor(r.kills * 0.6) +
    r.level * 18 +
    (r.elitesSlain ?? 0) * 80 +
    (r.mimicsSlain ?? 0) * 60 +
    (r.won ? 600 * actIndex : 0);
  const actMul = 1 + 0.45 * (actIndex - 1);
  const endlessMul = 1 + 0.05 * Math.max(0, (r.time - actDuration) / 60);
  const runScore = Math.round(base * actMul * endlessMul);
  return { runScore, classXpEarned: Math.round(runScore * 0.25), base, actMul, endlessMul };
}

export function runLeyGems(r: RunSummary): number {
  const actIndex = r.actIndex ?? 1;
  const actDuration = r.actDuration ?? 600;
  let g = r.leyGemsFound ?? 0;
  if (r.won) g += actIndex >= 2 ? LEY_GEM_SOURCES.actClearLater : LEY_GEM_SOURCES.actClear;
  else for (const m of LEY_GEM_SOURCES.survival) if (r.time >= m.at) g += m.gems;
  const from = Math.max(LEY_GEM_SOURCES.endlessFrom, actDuration);
  if (r.time > from) g += Math.floor((r.time - from) / LEY_GEM_SOURCES.endlessEvery) * LEY_GEM_SOURCES.endlessMilestone;
  return g;
}

export function runRewards(r: RunSummary, rand: Rng, nextId: () => string, lootFilter?: LootFilterConfig): RunRewards {
  const minutes = r.time / 60;
  const gold = Math.round(r.goldFound + minutes * 16 + r.level * 4 + (r.won ? 200 : 0));
  const drops = (r.time >= 60 ? 1 : 0) + Math.floor(r.time / 180) + (r.won ? 2 : 0);
  const rawItems: GearItem[] = [];
  for (let i = 0; i < drops; i++) {
    let rarity = rollRarity(rand);
    if (r.won && i === drops - 1 && RARITIES.indexOf(rarity) < 2) rarity = 'rare';
    rawItems.push(generateGear(nextId(), rand, { rarity, classId: r.classId }));
  }
  for (let i = 0; i < (r.chests ?? 0); i++) {
    let rarity = rollRarity(rand);
    if (RARITIES.indexOf(rarity) < 1) rarity = RARITIES[1];
    rawItems.push(generateGear(nextId(), rand, { rarity, classId: r.classId }));
  }

  let scrap = 0;
  let extraGems = 0;
  let autoSalvagedCount = 0;
  const items: GearItem[] = [];
  for (const it of rawItems) {
    if (shouldAutoSalvage(it, lootFilter)) {
      const sv = salvageValue(it);
      scrap += sv.scrap;
      extraGems += sv.leyGems;
      autoSalvagedCount++;
    } else {
      items.push(it);
    }
  }

  const sc = descentScore(r);
  return {
    gold,
    scrap,
    leyGems: runLeyGems(r) + extraGems,
    items,
    autoSalvagedCount,
    runScore: sc.runScore,
    classXpEarned: sc.classXpEarned,
    score: { base: sc.base, actMul: sc.actMul, endlessMul: sc.endlessMul },
  };
}
