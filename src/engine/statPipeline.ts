import { clamp } from './combatMath';
import {
  EnemyArchetypeRegistry,
  EnemyBaseFormula,
  StatRegistry,
} from './registry';
import type {
  EffectDef,
  EnemyArchetypeId,
  NeutralClassDef,
  OverrideStore,
  StatId,
  StatModifierEntry,
} from '../types/game';

export const HEADLESS_BASE_CRIT = 0.05;
export const HEADLESS_CRIT_MULTIPLIER = 1.5;

export function applyStatPipeline(
  baseValue: number,
  modifiers: readonly StatModifierEntry[],
  statId: StatId,
): number {
  let flatSum = 0;
  let percentAddSum = 0;
  let percentMultProduct = 1.0;

  for (const mod of modifiers) {
    if (mod.statId !== statId) continue;
    if (mod.stage === 'FLAT') {
      flatSum += mod.value;
    } else if (mod.stage === 'PERCENT_ADD') {
      percentAddSum += mod.value;
    } else if (mod.stage === 'PERCENT_MULT') {
      percentMultProduct *= 1.0 + mod.value;
    }
  }

  return (baseValue + flatSum) * (1.0 + percentAddSum) * percentMultProduct;
}

/** Armor DR = Armor / (Armor + 40 * AttackerLevel) */
export function computeLevelArmorDr(armor: number, attackerLevel: number): number {
  const safeArmor = Math.max(0, armor);
  const safeLvl = Math.max(1, attackerLevel);
  if (safeArmor === 0) return 0;
  return clamp(safeArmor / (safeArmor + 40 * safeLvl), 0, 0.9);
}

/** Crit Bonus % = CritRating / (CritRating + 25 * Level), added to 5% base */
export function computeLevelCritChance(
  critRating: number,
  level: number,
  flatCritBonus = 0,
): number {
  const safeRating = Math.max(0, critRating);
  const safeLvl = Math.max(1, level);
  const bonus = safeRating / (safeRating + 25 * safeLvl);
  return clamp(HEADLESS_BASE_CRIT + bonus + flatCritBonus, 0, 1.0);
}

/** Effective Cooldown = BaseCooldown / (1 + HasteRating / (25 * Level)) */
export function computeLevelEffectiveCooldown(
  baseCooldown: number,
  hasteRating: number,
  level: number,
): number {
  if (baseCooldown <= 0) return 0;
  const safeHaste = Math.max(0, hasteRating);
  const safeLvl = Math.max(1, level);
  const hasteFactor = 1.0 + safeHaste / (25 * safeLvl);
  return baseCooldown / Math.max(0.25, hasteFactor);
}

/** Effective GCD scales by HasteRating with a clean 0.5s minimum floor. */
export function computeLevelEffectiveGcd(
  baseGcd: number,
  hasteRating: number,
  level: number,
): number {
  const safeHaste = Math.max(0, hasteRating);
  const safeLvl = Math.max(1, level);
  const hasteFactor = 1.0 + safeHaste / (25 * safeLvl);
  return Math.max(0.5, baseGcd / Math.max(0.25, hasteFactor));
}

export interface EvaluatedNeutralStats {
  level: number;
  maxHp: number;
  armor: number;
  might: number;
  agility: number;
  intellect: number;
  stamina: number;
  critRating: number;
  hasteRating: number;
  weaponPower: number;
  spellPower: number;
  critChance: number;
  gcd: number;
  damageTakenMult: number;
}

export function allocateAttributePointsForLevel(
  classDef: NeutralClassDef,
  level: number,
): Record<string, number> {
  const result: Record<string, number> = {
    stat_might: classDef.startingAttributes.stat_might ?? 0,
    stat_agility: classDef.startingAttributes.stat_agility ?? 0,
    stat_intellect: classDef.startingAttributes.stat_intellect ?? 0,
    stat_stamina: classDef.startingAttributes.stat_stamina ?? 0,
  };

  const totalExtra = Math.max(0, Math.floor(level) - 1) * classDef.attributePointsPerLevel;
  if (totalExtra <= 0) return result;

  const entries = Object.entries(classDef.allocationWeights);
  const weightSum = entries.reduce((acc, [, w]) => acc + w, 0);
  if (weightSum <= 0) return result;

  let distributed = 0;
  for (let i = 0; i < entries.length; i++) {
    const [statId, weight] = entries[i];
    const pts =
      i === entries.length - 1
        ? totalExtra - distributed
        : Math.floor((totalExtra * weight) / weightSum);
    result[statId] = (result[statId] ?? 0) + pts;
    distributed += pts;
  }
  return result;
}

export function evaluateNeutralPlayerStats(
  classDef: NeutralClassDef,
  level: number,
  extraModifiers: readonly StatModifierEntry[] = [],
  activeEffects: readonly EffectDef[] = [],
  overrides?: OverrideStore | null,
): EvaluatedNeutralStats {
  const safeLevel = Math.max(1, Math.floor(level));
  const allocated = allocateAttributePointsForLevel(classDef, safeLevel);
  const modifiers: StatModifierEntry[] = [...extraModifiers];

  // Collect effect modifiers from StatRegistry-driven active buffs
  let damageTakenMult = 1.0;
  for (const eff of activeEffects) {
    if (typeof eff.damageTakenMult === 'number') {
      damageTakenMult *= eff.damageTakenMult;
    }
    if (eff.statModifiers) {
      for (const [statId, spec] of Object.entries(eff.statModifiers)) {
        modifiers.push({
          statId,
          stage: spec.mode === 'mul' ? 'PERCENT_MULT' : 'FLAT',
          value: spec.value,
          source: eff.id,
        });
      }
    }
  }

  // Stage 1: Evaluate primary attributes via FLAT -> PERCENT_ADD -> PERCENT_MULT
  const might = Math.max(0, applyStatPipeline(allocated.stat_might ?? 0, modifiers, 'stat_might'));
  const agility = Math.max(
    0,
    applyStatPipeline(allocated.stat_agility ?? 0, modifiers, 'stat_agility'),
  );
  const intellect = Math.max(
    0,
    applyStatPipeline(allocated.stat_intellect ?? 0, modifiers, 'stat_intellect'),
  );
  const stamina = Math.max(
    0,
    applyStatPipeline(allocated.stat_stamina ?? 0, modifiers, 'stat_stamina'),
  );

  // Stage 2: Convert attribute values into downstream stat modifiers
  const hpPerStam = StatRegistry.stat_stamina?.hpPerPoint ?? 10;
  modifiers.push({
    statId: 'stat_max_hp',
    stage: 'FLAT',
    value: stamina * hpPerStam,
    source: 'stamina_scaling',
  });

  if (classDef.statAffinities.mightWeaponPct > 0 && might > 0) {
    modifiers.push({
      statId: 'stat_weapon_power',
      stage: 'PERCENT_ADD',
      value: might * classDef.statAffinities.mightWeaponPct,
      source: 'might_affinity',
    });
  }
  if (classDef.statAffinities.agiWeaponPct > 0 && agility > 0) {
    modifiers.push({
      statId: 'stat_weapon_power',
      stage: 'PERCENT_ADD',
      value: agility * classDef.statAffinities.agiWeaponPct,
      source: 'agility_affinity',
    });
  }
  if (classDef.statAffinities.intSpellPct > 0 && intellect > 0) {
    modifiers.push({
      statId: 'stat_spell_power',
      stage: 'PERCENT_ADD',
      value: intellect * classDef.statAffinities.intSpellPct,
      source: 'intellect_affinity',
    });
  }
  if (classDef.statAffinities.agiCritRating > 0 && agility > 0) {
    modifiers.push({
      statId: 'stat_crit_rating',
      stage: 'FLAT',
      value: agility * classDef.statAffinities.agiCritRating,
      source: 'agility_crit',
    });
  }

  // Optional Dev Inspector StatRegistry overrides on base armor/crit/haste
  const baseMaxHp = classDef.baseHp + (safeLevel - 1) * classDef.hpPerLevel;
  const baseWeaponPower = classDef.weaponBasePower + (safeLevel - 1) * classDef.weaponPowerPerLevel;
  const baseSpellPower = classDef.spellBasePower + (safeLevel - 1) * classDef.spellPowerPerLevel;

  const overrideArmor = overrides?.stats?.stat_armor;
  const overrideCritRating = overrides?.stats?.stat_crit_rating;
  const overrideHasteRating = overrides?.stats?.stat_haste_rating;

  const baseArmor = typeof overrideArmor === 'number' ? overrideArmor : classDef.baseArmor;
  const baseCritRating =
    typeof overrideCritRating === 'number' ? overrideCritRating : classDef.baseCritRating;
  const baseHasteRating =
    typeof overrideHasteRating === 'number' ? overrideHasteRating : classDef.baseHasteRating;

  const maxHp = Math.max(1, applyStatPipeline(baseMaxHp, modifiers, 'stat_max_hp'));
  const armor = Math.max(0, applyStatPipeline(baseArmor, modifiers, 'stat_armor'));
  const critRating = Math.max(0, applyStatPipeline(baseCritRating, modifiers, 'stat_crit_rating'));
  const hasteRating = Math.max(
    0,
    applyStatPipeline(baseHasteRating, modifiers, 'stat_haste_rating'),
  );
  const weaponPower = Math.max(
    1,
    applyStatPipeline(baseWeaponPower, modifiers, 'stat_weapon_power'),
  );
  const spellPower = Math.max(1, applyStatPipeline(baseSpellPower, modifiers, 'stat_spell_power'));

  return {
    level: safeLevel,
    maxHp,
    armor,
    might,
    agility,
    intellect,
    stamina,
    critRating,
    hasteRating,
    weaponPower,
    spellPower,
    critChance: computeLevelCritChance(critRating, safeLevel),
    gcd: computeLevelEffectiveGcd(classDef.gcd, hasteRating, safeLevel),
    damageTakenMult,
  };
}

export interface GeneratedEnemyStats {
  archetypeId: EnemyArchetypeId;
  displayName: string;
  level: number;
  maxHp: number;
  damage: number;
  armor: number;
  attackInterval: number;
}

/** Generates enemy archetype stats at Level L:
 * HP = (40 + 15*L) * coeff, DMG = (6 + 2.5*L) * coeff, Armor = (10*L) * coeff */
export function buildNeutralEnemyStats(
  archetypeId: EnemyArchetypeId,
  level: number,
  overrides?: OverrideStore | null,
): GeneratedEnemyStats {
  const safeLvl = Math.max(1, Math.floor(level));
  const arch = EnemyArchetypeRegistry[archetypeId];
  const baseHp = EnemyBaseFormula.hpBase + EnemyBaseFormula.hpPerLevel * safeLvl;
  const baseDmg = EnemyBaseFormula.dmgBase + EnemyBaseFormula.dmgPerLevel * safeLvl;
  const baseArmor = EnemyBaseFormula.armorPerLevel * safeLvl;

  const overrideEnemy = overrides?.enemies?.[archetypeId];
  const hpMult =
    typeof overrideEnemy?.hpMult === 'number' ? overrideEnemy.hpMult : arch.hpMult;
  const dmgMult =
    typeof overrideEnemy?.dmgMult === 'number' ? overrideEnemy.dmgMult : arch.dmgMult;
  const armorMult =
    typeof overrideEnemy?.armorMult === 'number' ? overrideEnemy.armorMult : arch.armorMult;
  const attackInterval =
    typeof overrideEnemy?.attackInterval === 'number'
      ? Math.max(0.4, overrideEnemy.attackInterval)
      : arch.attackInterval;

  return {
    archetypeId,
    displayName: arch.displayName,
    level: safeLvl,
    maxHp: Math.round(baseHp * hpMult * 100) / 100,
    damage: Math.round(baseDmg * dmgMult * 100) / 100,
    armor: Math.round(baseArmor * armorMult * 100) / 100,
    attackInterval,
  };
}
