// Gear generation (strict rarity stat counts), salvage, enhancement, Armory
// Caches and end-of-run rewards. Pure functions over an injected rng so they
// are deterministic in tests.

import { LEY_EMBER_SOURCES } from '../data/currencies';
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
  const item: GearItem = { id, slot, rarity, name: pick(SLOT_ITEM_NAMES[slot], rand), stats, plus: 0 };
  if (rarity === 'legendary') {
    const options = Object.values(ENHANCERS).filter((e) => !opts.classId || e.classId === opts.classId);
    item.enhancer = pick(options, rand).id;
  }
  return item;
}

export function salvageValue(item: GearItem): number {
  // Enhanced items return part of the Scrap that went into them.
  let spent = 0;
  for (let i = 0; i < item.plus; i++) spent += ENHANCE_COST[i].scrap;
  return RARITY[item.rarity].salvage + Math.floor(spent * 0.5);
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


/** Reforge is infinite but costs Ley Embers only (DECISIONS 12-09). */
export const REFORGE_COST = { leyEmbers: 1 };

/** Reroll one stat line on an item into a distinct stat from its rarity pool. Returns Embers left, or null. */
export function reforgeStat(item: GearItem, statIndex: number, leyEmbers: number, rand: Rng): number | null {
  if (statIndex < 0 || statIndex >= item.stats.length) return null;
  if (leyEmbers < REFORGE_COST.leyEmbers) return null;
  const pool: GearStat[] = [...CORE_STATS, ...(RARITIES.indexOf(item.rarity) >= 2 ? SECONDARY_STATS : [])];
  const used = new Set(item.stats.map((x) => x.stat));
  const candidates = pool.filter((st) => !used.has(st));
  if (candidates.length === 0) return null;
  const stat = pick(candidates, rand);
  const d = GEAR_STATS[stat];
  const rd = RARITY[item.rarity];
  item.stats[statIndex] = { stat, value: roundStat(stat, (d.min + rand() * (d.max - d.min)) * rd.power) };
  return leyEmbers - REFORGE_COST.leyEmbers;
}

export interface RunRewards {
  gold: number;
  talentEssence: number;
  /** Ley Embers: Act clear only (see LEY_EMBER_SOURCES). */
  leyEmbers: number;
  items: GearItem[];
}

/**
 * End-of-run payout. `goldFound` is what the player picked up in the run.
 * Every run pays something; surviving longer and winning pay more.
 */
export function runRewards(
  r: {
    time: number; level: number; kills: number; won: boolean; goldFound: number; classId: ClassId;
    /** Elite Gear Chests picked up (each opens into one item, Uncommon or better). */
    chests?: number;
    /** Talent Essence picked up in the run (elite clusters). */
    talentFound?: number;
  },
  rand: Rng,
  nextId: () => string,
): RunRewards {
  const minutes = r.time / 60;
  const gold = Math.round(r.goldFound + minutes * 16 + r.level * 4 + (r.won ? 200 : 0));
  const talentEssence = Math.max(r.time >= 90 ? 2 : 0, Math.floor(minutes / 1.5)) + Math.floor(r.level / 6) + (r.won ? 5 : 0) + (r.talentFound ?? 0);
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
  return { gold, talentEssence, leyEmbers: r.won ? LEY_EMBER_SOURCES.actClear : 0, items };
}
