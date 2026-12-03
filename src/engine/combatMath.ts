import type { StatBlockData } from '../types/game';

export const TILE = 64.0;
export const CRIT_MULTIPLIER = 1.5;
export const TARGET_SCREEN_INSET = 40.0;
export const VIEW_WIDTH = 720.0;
export const ARENA_WIDTH = 1536.0;
export const ARENA_HEIGHT = 832.0;

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

export function rollRange(min: number, max: number, rng: () => number = Math.random): number {
  if (max <= min) return min;
  return min + rng() * (max - min);
}

export function primaryValue(stats: StatBlockData): number {
  if (stats.primary_stat === 'intellect') return stats.intellect;
  if (stats.primary_stat === 'agility') return stats.agility ?? stats.strength;
  return stats.strength;
}

/** Combined haste factor from percentage haste and level-normalized HasteRating / (25 * Level). */
export function effectiveHasteBonus(stats: StatBlockData, level = 1): number {
  const safeLvl = Math.max(1, level);
  const ratingBonus = Math.max(0, stats.haste_rating ?? 0) / (25.0 * safeLvl);
  return Math.max(-0.5, stats.haste + ratingBonus);
}

/** Combined crit chance from base spec crit + level-normalized CritRating / (CritRating + 25 * Level). */
export function effectiveCritChance(
  stats: StatBlockData | null,
  flatCritBonus = 0,
  level = 1,
): number {
  if (!stats) return clamp(flatCritBonus, 0, 1);
  const safeLvl = Math.max(1, level);
  const rating = Math.max(0, stats.crit_rating ?? 0);
  const ratingBonus = rating > 0 ? rating / (rating + 25.0 * safeLvl) : 0;
  return clamp(stats.crit_chance + ratingBonus + flatCritBonus, 0.0, 1.0);
}

export function effectiveAps(baseAps: number, stats: StatBlockData, level = 1): number {
  return baseAps * (1.0 + effectiveHasteBonus(stats, level));
}

export function effectiveTime(baseTime: number, stats: StatBlockData, level = 1): number {
  return baseTime / (1.0 + effectiveHasteBonus(stats, level));
}

export function effectiveCooldown(
  baseCooldown: number,
  hasteReducesCd: boolean,
  stats: StatBlockData,
  level = 1,
): number {
  if (!hasteReducesCd) return baseCooldown;
  return baseCooldown / (1.0 + effectiveHasteBonus(stats, level));
}

export function effectiveGcd(baseGcd: number, stats: StatBlockData, level = 1): number {
  return Math.max(0.5, baseGcd / (1.0 + effectiveHasteBonus(stats, level)));
}

/** Primary stat adds 1% damage per point, matching the pocket-MMO curve. */
export function scaleByPrimary(baseDamage: number, primary: number): number {
  return baseDamage * (1.0 + primary / 100.0);
}

/** Unified Level-Normalized Armor Mitigation: DR% = Armor / (Armor + 40 * AttackerLevel). */
export function armorMitigation(amount: number, armor: number, attackerLevel = 1): number {
  const safeArmor = Math.max(armor, 0.0);
  const safeLvl = Math.max(1, attackerLevel);
  const dr = safeArmor / (safeArmor + 40.0 * safeLvl);
  return amount * (1.0 - clamp(dr, 0.0, 0.9));
}

export function rollHit(
  minDamage: number,
  maxDamage: number,
  stats: StatBlockData | null,
  flatCritBonus = 0.0,
  rng: () => number = Math.random,
  level = 1,
): { amount: number; crit: boolean } {
  let amount = rollRange(minDamage, maxDamage, rng);
  amount = scaleByPrimary(amount, stats ? primaryValue(stats) : 0.0);
  const critChance = effectiveCritChance(stats, flatCritBonus, level);
  const crit = rng() < critChance;
  if (crit) {
    amount *= CRIT_MULTIPLIER;
  }
  return { amount, crit };
}

/**
 * T35 Run Speed Formula:
 * speed = base_run_speed * clamp((1 + sum of speed bonuses) * (1 - strongest slow), 0.3, 3.0)
 * Bonuses add together (class passives, buffs such as Blazing Trail at +60%, gear).
 * Slows do not stack: only the strongest applies.
 */
export function computeRunSpeed(
  baseRunSpeed: number,
  speedBonuses: number[] = [],
  slows: number[] = [],
): number {
  const bonusSum = speedBonuses.reduce((acc, b) => acc + b, 0);
  const strongestSlow = slows.reduce((max, s) => Math.max(max, clamp(s, 0, 1)), 0);
  const multiplier = clamp((1.0 + bonusSum) * (1.0 - strongestSlow), 0.3, 3.0);
  return baseRunSpeed * multiplier;
}

export function isOnScreen(nodeX: number, nodeY: number, cameraX: number): boolean {
  const halfW = VIEW_WIDTH * 0.5;
  const left = cameraX - halfW + TARGET_SCREEN_INSET;
  const right = cameraX + halfW - TARGET_SCREEN_INSET;
  const top = TARGET_SCREEN_INSET;
  const bottom = ARENA_HEIGHT - TARGET_SCREEN_INSET;
  return nodeX >= left && nodeX <= right && nodeY >= top && nodeY <= bottom;
}
