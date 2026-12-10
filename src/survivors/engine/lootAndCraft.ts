// Gear generation (strict rarity stat counts), salvage, enhancement, Armory
// Caches and end-of-run rewards. Pure functions over an injected rng so they
// are deterministic in tests.

import { LEY_GEM_SOURCES } from '../data/currencies';
import type { ClassId } from '../data/classes';
import {
  CORE_STATS,
  ENHANCERS,
  ENHANCE_COST,
  GEAR_SLOTS,
  GEAR_STATS,
  MAX_PLUS,
  RARITIES,
  RARITY,
  SECONDARY_STATS,
  SLOT_ITEM_NAMES,
  SLOT_THEME,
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
  /** Class level needed to equip (from rarity). */
  requiredLevel: number;
}

export type Rng = () => number;

function pick<T>(arr: T[], rand: Rng): T {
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

/**
 * Make one item. Stat count is EXACTLY RARITY[rarity].stats, all distinct.
 * Legendary also gets one class enhancer (for `classId` when given).
 */
export function generateGear(id: string, rand: Rng, opts: { slot?: GearSlot; rarity?: Rarity; classId?: ClassId } = {}): GearItem {
  const slot = opts.slot ?? pick(GEAR_SLOTS, rand);
  const rarity = opts.rarity ?? rollRarity(rand);
  const rd = RARITY[rarity];
  const pool: GearStat[] = [...CORE_STATS, ...(RARITIES.indexOf(rarity) >= 2 ? SECONDARY_STATS : [])];
  const chosen: GearStat[] = [pick(SLOT_THEME[slot].filter((s) => pool.includes(s)), rand)];
  while (chosen.length < rd.stats) {
    const left = pool.filter((s) => !chosen.includes(s));
    chosen.push(pick(left, rand));
  }
  const stats = chosen.map((stat) => {
    const d = GEAR_STATS[stat];
    return { stat, value: roundStat(stat, (d.min + rand() * (d.max - d.min)) * rd.power) };
  });
  const item: GearItem = { id, slot, rarity, name: pick(SLOT_ITEM_NAMES[slot], rand), stats, plus: 0, requiredLevel: rd.requiredLevel };
  if (rarity === 'legendary') {
    const options = Object.values(ENHANCERS).filter((e) => !opts.classId || e.classId === opts.classId);
    item.enhancer = pick(options, rand).id;
  }
  return item;
}

export function salvageValue(item: GearItem): { scrap: number; leyGems: number } {
  // Enhanced items return part of the Scrap that went into them.
  let spent = 0;
  for (let i = 0; i < item.plus; i++) spent += ENHANCE_COST[i].scrap;
  const leyGems =
    item.rarity === 'legendary' ? (item.plus >= 3 ? LEY_GEM_SOURCES.legendarySalvagePlus3 : LEY_GEM_SOURCES.legendarySalvage) : 0;
  return { scrap: RARITY[item.rarity].salvage + Math.floor(spent * 0.5), leyGems };
}

/** Can a class at `classLevel` equip this item? */
export function meetsLevel(item: GearItem, classLevel: number): boolean {
  return classLevel >= (item.requiredLevel ?? RARITY[item.rarity].requiredLevel);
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


// ---- Forge (SAVE_VERSION 3): five actions on the selected item.

/** Reroll Value: Gold by rarity (common..legendary). */
export const REROLL_VALUE_COST: Record<Rarity, number> = { common: 35, uncommon: 60, rare: 100, epic: 160, legendary: 240 };
/** Reroll Affix: swap a line for a different unused stat. */
export const REROLL_AFFIX_COST = { gold: 60, scrap: 15 };
/** Reroll Enchant: Legendary only, a different enhancer of the same class. */
export const REROLL_ENCHANT_COST = { leyGems: 2 };

function statPool(rarity: Rarity): GearStat[] {
  return [...CORE_STATS, ...(RARITIES.indexOf(rarity) >= 2 ? SECONDARY_STATS : [])];
}

/** Possible roll range of a stat line on this item (before enhancement). */
export function statRange(item: GearItem, statIndex: number): { min: number; max: number } | null {
  const line = item.stats[statIndex];
  if (!line) return null;
  const d = GEAR_STATS[line.stat];
  const p = RARITY[item.rarity].power;
  return { min: roundStat(line.stat, d.min * p), max: roundStat(line.stat, d.max * p) };
}

/** Re-roll one line's number within its range. Returns Gold left, or null. */
export function rerollValue(item: GearItem, statIndex: number, gold: number, rand: Rng): number | null {
  const line = item.stats[statIndex];
  const cost = REROLL_VALUE_COST[item.rarity];
  if (!line || gold < cost) return null;
  const d = GEAR_STATS[line.stat];
  line.value = roundStat(line.stat, (d.min + rand() * (d.max - d.min)) * RARITY[item.rarity].power);
  return gold - cost;
}

/** Swap one line for a different unused stat from the rarity's pool. Returns the wallet left, or null. */
export function rerollAffix(item: GearItem, statIndex: number, wallet: Wallet, rand: Rng): Wallet | null {
  if (statIndex < 0 || statIndex >= item.stats.length) return null;
  if (wallet.gold < REROLL_AFFIX_COST.gold || wallet.scrap < REROLL_AFFIX_COST.scrap) return null;
  const used = new Set(item.stats.map((x) => x.stat));
  const candidates = statPool(item.rarity).filter((st) => !used.has(st));
  if (candidates.length === 0) return null;
  const stat = pick(candidates, rand);
  const d = GEAR_STATS[stat];
  item.stats[statIndex] = { stat, value: roundStat(stat, (d.min + rand() * (d.max - d.min)) * RARITY[item.rarity].power) };
  return { gold: wallet.gold - REROLL_AFFIX_COST.gold, scrap: wallet.scrap - REROLL_AFFIX_COST.scrap };
}

/** Legendary only: roll a different enhancer for the same class. Returns Ley Gems left, or null. */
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
  /** Ley Gems: act clear, survival milestones, gems found in the run, Endless milestones. */
  leyGems: number;
  items: GearItem[];
  /** Descent Score and the Class XP it pays (25%). */
  runScore: number;
  classXpEarned: number;
  /** Score parts for the results screen. */
  score: { base: number; actMul: number; endlessMul: number };
  /** Optional post-run class XP total and class display name for RunEndModal. */
  classXpAfter?: number;
  className?: string;
}

export interface RunSummary {
  time: number; level: number; kills: number; won: boolean; goldFound: number; classId: ClassId;
  /** Elite Gear Chests picked up (each opens into one item, Uncommon or better). */
  chests?: number;
  /** Ley Gems picked up in the run (elites, mimics, veins). */
  leyGemsFound?: number;
  elitesSlain?: number;
  mimicsSlain?: number;
  /** 1..5 */
  actIndex?: number;
  /** Seconds until the Act boss (endless time counts past it). */
  actDuration?: number;
}

/** Descent Score: what a run was worth. Class XP is 25% of it. */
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

/** Ley Gems a finished run pays (excluding Altar discoveries, paid on discovery). */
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

/**
 * End-of-run payout. `goldFound` is what the player picked up in the run.
 * Every run pays something; surviving longer and winning pay more.
 */
export function runRewards(r: RunSummary, rand: Rng, nextId: () => string): RunRewards {
  const minutes = r.time / 60;
  const gold = Math.round(r.goldFound + minutes * 16 + r.level * 4 + (r.won ? 200 : 0));
  const drops = (r.time >= 60 ? 1 : 0) + Math.floor(r.time / 180) + (r.won ? 2 : 0);
  const items: GearItem[] = [];
  for (let i = 0; i < drops; i++) {
    // a win guarantees its last drop is Rare or better
    let rarity = rollRarity(rand);
    if (r.won && i === drops - 1 && RARITIES.indexOf(rarity) < 2) rarity = 'rare';
    items.push(generateGear(nextId(), rand, { rarity, classId: r.classId }));
  }
  // Gear Chests: the main gear source from elites (and chunk 6 events)
  for (let i = 0; i < (r.chests ?? 0); i++) {
    let rarity = rollRarity(rand);
    if (RARITIES.indexOf(rarity) < 1) rarity = RARITIES[1];
    items.push(generateGear(nextId(), rand, { rarity, classId: r.classId }));
  }
  const sc = descentScore(r);
  return {
    gold,
    leyGems: runLeyGems(r),
    items,
    runScore: sc.runScore,
    classXpEarned: sc.classXpEarned,
    score: { base: sc.base, actMul: sc.actMul, endlessMul: sc.endlessMul },
  };
}
