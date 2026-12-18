// Centralized balance, pacing, XP curve, stat caps, armor families, and drop-weight configuration.
// Tune numbers here without digging through sim.ts or lootAndCraft.ts.

import type { ArmorFamily, ClassId } from './classes';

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
  /** Act-by-act Armor DR constant K in DR = min(0.75, Armor / (Armor + K)). */
  armorMitigationK: [100, 150, 210, 280, 360] as readonly number[],
  /** Post-total global stat caps evaluated in statCalc.ts after all bonuses sum. */
  statCaps: {
    armorDr: 0.75,
    haste: 0.60,
    multicast: 1.00,
    critChance: 0.75,
    critDamage: 1.00,
    aoeRange: 0.50,
    moveSpeed: 0.35,
    bonusProjectiles: 3,
    thorns: 1.00,
    resist: 0.75,
  },
  /** Armor family baseline (Common full-set Armor) & per-slot distribution weights. */
  armorFamilies: {
    light: { commonSetArmor: 30, slotWeights: { helm: 0.25, armor: 0.35, gloves: 0.20, boots: 0.20 } },
    medium: { commonSetArmor: 60, slotWeights: { helm: 0.25, armor: 0.35, gloves: 0.20, boots: 0.20 } },
    heavy: { commonSetArmor: 100, slotWeights: { helm: 0.25, armor: 0.35, gloves: 0.20, boots: 0.20 } },
  } as Record<ArmorFamily, { commonSetArmor: number; slotWeights: { helm: number; armor: number; gloves: number; boots: number } }>,
  /** Shield common base armor. */
  shieldCommonArmor: 20,
  /** Weapon power multipliers & dual-wield scaling. */
  weaponScaling: {
    commonBasePower: 10,
    oneHandPowerMul: 1.0,
    twoHandPowerMul: 1.6,
    twoHandBonusAffixes: 1,
    dualWieldMainhandMul: 1.0,
    dualWieldOffhandMul: 0.6,
  },
  /** Forge anti-power-creep compounding reroll escalation (+50% per reroll on same item). */
  forge: {
    rerollEscalationStep: 0.50,
    goldPerScrap: 4,
  },
  /** Glass-cannon compensation: squishier armor families receive higher damage multipliers. */
  classScalars: {
    warrior: { hpMul: 1.0, damageMul: 1.30, cooldownMul: 0.85 },
    mage: { hpMul: 1.0, damageMul: 0.78, cooldownMul: 1.10 },
    paladin: { hpMul: 1.0, damageMul: 1.08, cooldownMul: 0.96 },
    hunter: { hpMul: 1.0, damageMul: 1.0, cooldownMul: 1.0 },
  } as Record<ClassId, ClassBalanceScalar>,
  enemyCurve: {
    hpScalePerMinute: 0.28,
    spawnBase: 0.6,
    spawnLinear: 0.45,
    spawnQuad: 0.04,
  },
  dropWeights: {
    goldChance: {
      thrall: 0.12,
      stalker: 0.2,
      hexer: 0.45,
      brute: 0.38,
      volatile: 0.28,
      imp: 0.14,
    },
    bossLeyPrismChance: 1.0,
    eliteLeyPrismChance: 0.18,
    legendarySalvageLeyPrisms: 1,
  },
} as const;

export function actArmorK(actIndex = 1): number {
  const arr = BALANCE_CONFIG.armorMitigationK;
  return arr[Math.max(0, Math.min(arr.length - 1, actIndex - 1))] ?? 100;
}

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
