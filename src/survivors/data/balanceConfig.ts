// Centralized balance, pacing, XP curve, and drop-weight configuration.
// Tune numbers here without digging through sim.ts or lootAndCraft.ts.

import type { ClassId } from './classes';

export interface ClassBalanceScalar {
  hpMul: number;
  damageMul: number;
  cooldownMul: number;
}

export const BALANCE_CONFIG = {
  xpCurve: {
    base: 3,
    step: 3,
    exponent: 1.15,
  },
  draft: {
    banishCharges: 2,
    pinSlots: 1,
  },
  classScalars: {
    warrior: { hpMul: 1.0, damageMul: 1.0, cooldownMul: 1.0 },
    mage: { hpMul: 1.0, damageMul: 1.0, cooldownMul: 1.0 },
    paladin: { hpMul: 1.0, damageMul: 1.0, cooldownMul: 1.0 },
  } as Record<ClassId, ClassBalanceScalar>,
  enemyCurve: {
    hpScalePerMinute: 0.24,
    dmgScalePerMinute: 0.12,
    spawnBase: 0.6,
    spawnLinear: 0.45,
    spawnQuad: 0.04,
  },
  dropWeights: {
    goldChance: {
      thrall: 0.12,
      stalker: 0.2,
      hexer: 0.45,
    },
    bossLeyPrismChance: 1.0,
    eliteLeyPrismChance: 0.18,
    legendarySalvageLeyPrisms: 1,
  },
} as const;

/**
 * XP required to advance from `level` to `level + 1`:
 * Base + ((L - 1) * Step) + floor((L - 1)^1.15)
 */
export function xpToNextBalanced(level: number): number {
  const l = Math.max(0, level - 1);
  const { base, step, exponent } = BALANCE_CONFIG.xpCurve;
  return base + l * step + Math.floor(Math.pow(l, exponent));
}

/** Enemies spawned per second at a given run time (in seconds). */
export function spawnRateBalanced(timeSeconds: number): number {
  const m = timeSeconds / 60;
  const { spawnBase, spawnLinear, spawnQuad } = BALANCE_CONFIG.enemyCurve;
  return spawnBase + m * spawnLinear + m * m * spawnQuad;
}
