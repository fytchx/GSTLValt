// Aggregates a run's starting stats: class base + gear + Class Skill Tree.
// Chunk 4a: gear/talent bonuses are an empty StatBonus; chunk 4b plugs real
// gear and trees in here without touching the sim.

import type { ClassDef } from '../data/classes';
import { RUN } from '../data/enemies';

/** Additive bonuses. Percent stats are fractions (0.1 = +10%). */
export interface StatBonus {
  haste: number;
  mastery: number;
  crit: number;
  defense: number;
  maxHp: number; // flat
  moveSpeed: number; // percent
  pull: number; // percent Essence pickup radius
  damage: number; // percent
  dashCooldown: number; // percent reduction of movement-ability cooldown
  synergyDamage: number; // percent, applied on top of mastery
  rerolls: number; // free level-up rerolls per run
}

export function emptyBonus(): StatBonus {
  return { haste: 0, mastery: 0, crit: 0, defense: 0, maxHp: 0, moveSpeed: 0, pull: 0, damage: 0, dashCooldown: 0, synergyDamage: 0, rerolls: 0 };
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
  mastery: number;
  crit: number;
  damageMul: number;
  pullMul: number;
  dashCdMul: number;
  synergyMul: number;
  rerolls: number;
}

export function computeRunStats(cls: ClassDef, ...bonuses: Partial<StatBonus>[]): RunStats {
  let b = emptyBonus();
  for (const x of bonuses) b = addBonus(b, x);
  return {
    maxHp: cls.maxHp + b.maxHp,
    defense: Math.min(0.75, cls.defense + b.defense),
    speed: cls.speed * (1 + b.moveSpeed),
    haste: b.haste,
    mastery: b.mastery,
    crit: Math.min(1, RUN.baseCrit + b.crit),
    damageMul: 1 + b.damage,
    pullMul: 1 + b.pull,
    dashCdMul: Math.max(0.4, 1 - b.dashCooldown),
    synergyMul: 1 + b.synergyDamage,
    rerolls: b.rerolls,
  };
}
