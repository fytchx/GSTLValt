import { clamp } from './combatMath';
import { forgeModularKitForClass } from './loot';
import {
  resolveEffect,
  resolveItemInstance,
  resolveNeutralClass,
  resolveSpell,
} from './registry';
import {
  buildNeutralEnemyStats,
  computeHeadlessSpellPowerHit,
  computeLevelArmorDr,
  computeLevelCritChance,
  computeLevelEffectiveCooldown,
  evaluateNeutralPlayerStats,
  HEADLESS_CRIT_MULTIPLIER,
} from './statPipeline';
import type {
  EffectDef,
  EnemyArchetypeId,
  ItemInstance,
  LootRarity,
  NeutralClassId,
  OverrideStore,
  SpellDef,
  StatId,
  StatModifierEntry,
} from '../types/game';

export type GearLoadoutMode = 'neutral' | 'equipped' | 'forged';

export const HEADLESS_DT = 0.05;
export const HEADLESS_MAX_DURATION = 300.0;
export const DEFAULT_SWEEP_LEVELS = [1, 5, 10, 20, 30, 50] as const;

export const SENSITIVITY_STATS: {
  statId: StatId;
  label: string;
  delta: number;
}[] = [
  { statId: 'stat_might', label: 'Might', delta: 10 },
  { statId: 'stat_agility', label: 'Agi', delta: 10 },
  { statId: 'stat_intellect', label: 'Int', delta: 10 },
  { statId: 'stat_stamina', label: 'Stam', delta: 10 },
  { statId: 'stat_crit_rating', label: 'CritRating', delta: 10 },
  { statId: 'stat_haste_rating', label: 'HasteRating', delta: 10 },
  { statId: 'stat_armor', label: 'Armor', delta: 10 },
];

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DuelRunConfig {
  classId: NeutralClassId;
  enemyArchetype: EnemyArchetypeId;
  level: number;
  seed?: number;
  extraModifiers?: readonly StatModifierEntry[];
  overrides?: OverrideStore | null;
  gearMode?: GearLoadoutMode;
  gearItems?: readonly ItemInstance[];
  forgedRarity?: LootRarity;
  includeUniqueInForged?: boolean;
}

export interface DuelFightTelemetry {
  outcome: 'win' | 'loss' | 'timeout';
  duration: number;
  effectiveDamage: number;
  rawDamageDealt: number;
  overkillDamage: number;
  damageTaken: number;
  rawUnmitigatedIncoming: number;
  playerMaxHp: number;
  remainingHpPct: number;
  starvedChecks: number;
  gcdChecks: number;
  procCount: number;
}

export interface BatchBenchmarkConfig extends DuelRunConfig {
  iterations?: number;
  label?: string;
}

export interface BatchTelemetryRow {
  label: string;
  classId: NeutralClassId;
  className: string;
  enemyArchetype: EnemyArchetypeId;
  level: number;
  iterations: number;
  winCount: number;
  lossCount: number;
  timeoutCount: number;
  winRatePct: number;
  avgTtk: number;
  minTtk: number;
  maxTtk: number;
  eDps: number;
  dtps: number;
  remainingHpPct: number;
  overkillPct: number;
  resourceStarvationPct: number;
  survivalSeconds: number;
  playerMaxHp: number;
  enemyMaxHp: number;
}

export interface LevelSweepResult {
  classId: NeutralClassId;
  className: string;
  enemyArchetype: EnemyArchetypeId;
  iterations: number;
  seed: number;
  rows: BatchTelemetryRow[];
  ttkMinAvg: number;
  ttkMaxAvg: number;
  ttkSpreadPct: number;
}

export interface StatWeightRow {
  statId: StatId;
  label: string;
  delta: number;
  baselineEdps: number;
  variantEdps: number;
  dpsGainPct: number;
  baselineSurvivalSec: number;
  variantSurvivalSec: number;
  survivalGainPct: number;
  dpsWeight: number;
  survivalWeight: number;
}

export interface StatSensitivityResult {
  classId: NeutralClassId;
  className: string;
  enemyArchetype: EnemyArchetypeId;
  level: number;
  iterations: number;
  seed: number;
  baseline: BatchTelemetryRow;
  weights: StatWeightRow[];
}

interface ActiveBuffState {
  effect: EffectDef;
  remaining: number;
}

interface ActiveDotState {
  effectId: string;
  remaining: number;
  tickTimer: number;
  tickInterval: number;
  damagePerTick: number;
}

function resolveGearLoadout(config: {
  classId: NeutralClassId;
  level: number;
  seed?: number;
  overrides?: OverrideStore | null;
  gearMode?: GearLoadoutMode;
  gearItems?: readonly ItemInstance[];
  forgedRarity?: LootRarity;
  includeUniqueInForged?: boolean;
}): ItemInstance[] {
  const mode = config.gearMode ?? 'neutral';
  if (mode === 'equipped' && config.gearItems && config.gearItems.length > 0) {
    return config.gearItems.map((it) => resolveItemInstance(it, config.overrides));
  }
  if (mode === 'forged') {
    const kit = forgeModularKitForClass(
      config.classId,
      config.level,
      config.forgedRarity ?? 'rare',
      config.seed ?? 4242,
      Boolean(config.includeUniqueInForged || config.forgedRarity === 'unique'),
    );
    return kit.map((it) => resolveItemInstance(it, config.overrides));
  }
  return [];
}

export function runHeadlessDuel(config: DuelRunConfig): DuelFightTelemetry {
  const rng = mulberry32(config.seed ?? 0x51a7f00d);
  const classDef = resolveNeutralClass(config.classId, config.overrides);
  const enemyDef = buildNeutralEnemyStats(
    config.enemyArchetype,
    config.level,
    config.overrides,
  );
  const gearItems = resolveGearLoadout(config);

  const rotationSpells: SpellDef[] = [];
  for (const sId of classDef.rotationSpellIds) {
    const sp = resolveSpell(sId, null, config.overrides);
    if (sp) rotationSpells.push(sp);
  }

  let playerStats = evaluateNeutralPlayerStats(
    classDef,
    config.level,
    config.extraModifiers ?? [],
    [],
    config.overrides,
    gearItems,
  );

  let playerHp = playerStats.maxHp;
  let resource = classDef.resourceStart;
  let enemyHp = enemyDef.maxHp;

  const cooldowns: Record<string, number> = {};
  for (const sp of rotationSpells) cooldowns[sp.id] = 0;
  const procIcdUntil: Record<string, number> = {};

  let gcdTimer = 0;
  let enemyAttackTimer = Math.min(1.0, enemyDef.attackInterval * 0.5);
  const activeBuffs: ActiveBuffState[] = [];
  const activeDots: ActiveDotState[] = [];

  let effectiveDamage = 0;
  let rawDamageDealt = 0;
  let overkillDamage = 0;
  let damageTaken = 0;
  let mitigatedIncomingTotal = 0;
  let rawUnmitigatedIncoming = 0;
  let starvedChecks = 0;
  let gcdChecks = 0;
  let procCount = 0;

  const maxTicks = Math.round(HEADLESS_MAX_DURATION / HEADLESS_DT);
  let elapsed = 0;
  let outcome: 'win' | 'loss' | 'timeout' = 'timeout';

  const applyPlayerDamageToEnemy = (rawAmount: number) => {
    const enemyDr = computeLevelArmorDr(enemyDef.armor, playerStats.level);
    const mitigated = rawAmount * (1.0 - enemyDr);
    rawDamageDealt += mitigated;
    if (mitigated >= enemyHp) {
      effectiveDamage += enemyHp;
      overkillDamage += mitigated - enemyHp;
      enemyHp = 0;
    } else {
      effectiveDamage += mitigated;
      enemyHp -= mitigated;
    }
  };

  for (let tick = 0; tick < maxTicks; tick++) {
    elapsed = (tick + 1) * HEADLESS_DT;

    // 1. Regenerate player resource & tick timers
    if (classDef.resourceRegenPerSec > 0) {
      resource = Math.min(
        classDef.resourceMax,
        resource + classDef.resourceRegenPerSec * HEADLESS_DT,
      );
    }

    gcdTimer = Math.max(0, gcdTimer - HEADLESS_DT);
    for (const sp of rotationSpells) {
      if (cooldowns[sp.id] > 0) {
        cooldowns[sp.id] = Math.max(0, cooldowns[sp.id] - HEADLESS_DT);
      }
    }

    // 2. Expire buffs and recompute dynamic stats when buff state changes
    let buffsDirty = false;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      activeBuffs[i].remaining -= HEADLESS_DT;
      if (activeBuffs[i].remaining <= 0) {
        activeBuffs.splice(i, 1);
        buffsDirty = true;
      }
    }
    if (buffsDirty) {
      playerStats = evaluateNeutralPlayerStats(
        classDef,
        config.level,
        config.extraModifiers ?? [],
        activeBuffs.map((b) => b.effect),
        config.overrides,
        gearItems,
      );
    }

    // 3. Tick DoTs on Enemy
    for (let i = activeDots.length - 1; i >= 0; i--) {
      const dot = activeDots[i];
      dot.tickTimer -= HEADLESS_DT;
      dot.remaining -= HEADLESS_DT;
      if (dot.tickTimer <= 1e-6) {
        dot.tickTimer += dot.tickInterval;
        applyPlayerDamageToEnemy(dot.damagePerTick);
        if (enemyHp <= 0) break;
      }
      if (dot.remaining <= 1e-6) {
        activeDots.splice(i, 1);
      }
    }
    if (enemyHp <= 0) {
      outcome = 'win';
      break;
    }

    // 4. Player GCD / Rotation Decision
    if (gcdTimer <= 1e-6) {
      gcdChecks += 1;
      let chosenSpell: SpellDef | null = null;
      let starvedPreferred = false;

      for (const sp of rotationSpells) {
        const cdLeft = cooldowns[sp.id] ?? 0;
        if (cdLeft <= 1e-6) {
          if (resource >= sp.cost) {
            chosenSpell = sp;
            break;
          } else {
            starvedPreferred = true;
          }
        }
      }

      if (starvedPreferred) {
        starvedChecks += 1;
      }

      if (chosenSpell) {
        resource = clamp(
          resource - chosenSpell.cost + chosenSpell.resourceGain,
          0,
          classDef.resourceMax,
        );
        // Sub-tick carryover preserves exact continuous Haste GCD throughput at dt=0.05s
        gcdTimer += playerStats.gcd;

        if (chosenSpell.cooldown > 0) {
          const effCd = chosenSpell.hasteReducesCd
            ? computeLevelEffectiveCooldown(
                chosenSpell.cooldown,
                playerStats.hasteRating,
                playerStats.level,
                playerStats.flatHastePct,
              )
            : chosenSpell.cooldown;
          cooldowns[chosenSpell.id] = (cooldowns[chosenSpell.id] ?? 0) + effCd;
        }

        // Compute direct spell damage from WeaponPower or SpellPower
        let hitDamage = computeHeadlessSpellPowerHit(chosenSpell, playerStats, 1.0);

        const critChance = computeLevelCritChance(
          playerStats.critRating,
          playerStats.level,
          (chosenSpell.flatCritBonus ?? 0) + playerStats.flatCritPct,
        );
        const didCrit = rng() < critChance;
        if (didCrit) {
          hitDamage *= HEADLESS_CRIT_MULTIPLIER;
        }
        applyPlayerDamageToEnemy(hitDamage);

        // Trigger equipped item procs and crit-echo Unique hooks
        if (enemyHp > 0 && gearItems.length > 0) {
          for (const item of gearItems) {
            for (const effId of item.attachedEffectIds) {
              const eff = resolveEffect(effId, config.overrides);
              if (!eff || eff.kind !== 'on_hit_proc' || !eff.triggerSpellId) continue;
              if (elapsed < (procIcdUntil[eff.id] ?? 0)) continue;
              if (rng() < (eff.procChance ?? 0.25)) {
                procIcdUntil[eff.id] = elapsed + (eff.internalCooldown ?? 1.0);
                const procSpell = resolveSpell(eff.triggerSpellId, null, config.overrides);
                if (procSpell) {
                  procCount += 1;
                  applyPlayerDamageToEnemy(computeHeadlessSpellPowerHit(procSpell, playerStats, 1.0));
                }
              }
            }
            if (item.uniqueHook?.kind === 'crit_echo_proc' && didCrit && item.uniqueHook.triggerSpellId) {
              const key = `unique_crit_${item.id}`;
              if (elapsed >= (procIcdUntil[key] ?? 0)) {
                procIcdUntil[key] = elapsed + (item.uniqueHook.internalCooldown ?? 0.8);
                const procSpell = resolveSpell(item.uniqueHook.triggerSpellId, null, config.overrides);
                if (procSpell) {
                  procCount += 1;
                  applyPlayerDamageToEnemy(
                    computeHeadlessSpellPowerHit(procSpell, playerStats, item.uniqueHook.value || 1.0),
                  );
                }
              }
            }
            if (item.onHitSpellId && item.attachedEffectIds.length === 0) {
              const key = `item_proc_${item.id}`;
              if (elapsed >= (procIcdUntil[key] ?? 0) && rng() < 0.2) {
                procIcdUntil[key] = elapsed + 1.5;
                const procSpell = resolveSpell(item.onHitSpellId, null, config.overrides);
                if (procSpell) {
                  procCount += 1;
                  applyPlayerDamageToEnemy(computeHeadlessSpellPowerHit(procSpell, playerStats, 1.0));
                }
              }
            }
          }
        }

        // Apply self-buff effects (e.g. Shield Slam 20% DR)
        for (const effId of chosenSpell.applyEffectIds) {
          const eff = resolveEffect(effId, config.overrides);
          if (!eff || eff.duration <= 0) continue;
          const existing = activeBuffs.find((b) => b.effect.id === eff.id);
          if (existing) {
            existing.remaining = eff.duration;
          } else {
            activeBuffs.push({ effect: eff, remaining: eff.duration });
            playerStats = evaluateNeutralPlayerStats(
              classDef,
              config.level,
              config.extraModifiers ?? [],
              activeBuffs.map((b) => b.effect),
              config.overrides,
              gearItems,
            );
          }
        }

        // Apply target DoTs (e.g. Firebolt Burn 0.5x Spell Power over 3s)
        for (const effId of chosenSpell.targetEffectIds) {
          const eff = resolveEffect(effId, config.overrides);
          if (!eff || eff.kind !== 'dot' || eff.duration <= 0) continue;
          const tickInt = Math.max(0.25, eff.tickInterval ?? 1.0);
          const totalTicks = Math.max(1, Math.round(eff.duration / tickInt));
          const totalDotDamage =
            typeof eff.spellPowerCoeff === 'number'
              ? playerStats.spellPower * eff.spellPowerCoeff
              : ((eff.damageMin ?? 0) + (eff.damageMax ?? 0)) * 0.5 * totalTicks;
          const dmgPerTick = totalDotDamage / totalTicks;

          const existingDot = activeDots.find((d) => d.effectId === eff.id);
          if (existingDot) {
            existingDot.remaining = eff.duration;
            existingDot.tickTimer = tickInt;
            existingDot.damagePerTick = dmgPerTick;
          } else {
            activeDots.push({
              effectId: eff.id,
              remaining: eff.duration,
              tickTimer: tickInt,
              tickInterval: tickInt,
              damagePerTick: dmgPerTick,
            });
          }
        }

        if (enemyHp <= 0) {
          outcome = 'win';
          break;
        }
      }
    }

    // 5. Enemy Attack Cadence
    enemyAttackTimer -= HEADLESS_DT;
    if (enemyAttackTimer <= 1e-6) {
      enemyAttackTimer += enemyDef.attackInterval;
      rawUnmitigatedIncoming += enemyDef.damage;
      const playerArmorDr = computeLevelArmorDr(playerStats.armor, enemyDef.level);
      const mitigatedIncoming =
        enemyDef.damage * (1.0 - playerArmorDr) * playerStats.damageTakenMult;
      mitigatedIncomingTotal += mitigatedIncoming;
      const actualDmg = Math.min(playerHp, mitigatedIncoming);
      damageTaken += actualDmg;
      playerHp -= actualDmg;

      // Retaliate-on-hit Unique hooks (e.g. Sunfire Battleguard)
      if (playerHp > 0 && enemyHp > 0 && gearItems.length > 0) {
        for (const item of gearItems) {
          if (item.uniqueHook?.kind === 'retaliate_on_hit' && item.uniqueHook.triggerSpellId) {
            const key = `retaliate_${item.id}`;
            if (elapsed >= (procIcdUntil[key] ?? 0)) {
              procIcdUntil[key] = elapsed + (item.uniqueHook.internalCooldown ?? 1.5);
              const retSpell = resolveSpell(item.uniqueHook.triggerSpellId, null, config.overrides);
              if (retSpell) {
                procCount += 1;
                applyPlayerDamageToEnemy(
                  computeHeadlessSpellPowerHit(retSpell, playerStats, item.uniqueHook.value || 1.0),
                );
              }
            }
          }
        }
        if (enemyHp <= 0) {
          outcome = 'win';
          break;
        }
      }

      if (playerHp <= 0) {
        playerHp = 0;
        outcome = 'loss';
        break;
      }
    }
  }

  return {
    outcome,
    duration: elapsed,
    effectiveDamage,
    rawDamageDealt,
    overkillDamage,
    damageTaken: mitigatedIncomingTotal > 0 ? mitigatedIncomingTotal : damageTaken,
    rawUnmitigatedIncoming,
    playerMaxHp: playerStats.maxHp,
    remainingHpPct: (playerHp / Math.max(1, playerStats.maxHp)) * 100,
    starvedChecks,
    gcdChecks,
    procCount,
  };
}

export function runBatchDuel(config: BatchBenchmarkConfig): BatchTelemetryRow {
  const iterations = Math.max(1, Math.floor(config.iterations ?? 1000));
  const baseSeed = config.seed ?? 0x13572468;
  const classDef = resolveNeutralClass(config.classId, config.overrides);
  const enemyDef = buildNeutralEnemyStats(
    config.enemyArchetype,
    config.level,
    config.overrides,
  );
  const gearItems = resolveGearLoadout(config);
  const baseStats = evaluateNeutralPlayerStats(
    classDef,
    config.level,
    config.extraModifiers ?? [],
    [],
    config.overrides,
    gearItems,
  );

  let winCount = 0;
  let lossCount = 0;
  let timeoutCount = 0;
  let winTtkSum = 0;
  let minTtk = Number.POSITIVE_INFINITY;
  let maxTtk = 0;
  let allDurationSum = 0;
  let totalEffDmg = 0;
  let totalRawDmg = 0;
  let totalOverkill = 0;
  let totalDmgTaken = 0;
  let totalRawIncoming = 0;
  let winRemainingHpSum = 0;
  let totalStarvedChecks = 0;
  let totalGcdChecks = 0;

  for (let i = 0; i < iterations; i++) {
    const iterSeed = (baseSeed + Math.imul(i + 1, 0x9e3779b1)) >>> 0;
    const fight = runHeadlessDuel({
      ...config,
      seed: iterSeed,
    });

    allDurationSum += fight.duration;
    totalEffDmg += fight.effectiveDamage;
    totalRawDmg += fight.rawDamageDealt;
    totalOverkill += fight.overkillDamage;
    totalDmgTaken += fight.damageTaken;
    totalRawIncoming += fight.rawUnmitigatedIncoming;
    totalStarvedChecks += fight.starvedChecks;
    totalGcdChecks += fight.gcdChecks;

    if (fight.outcome === 'win') {
      winCount += 1;
      winTtkSum += fight.duration;
      winRemainingHpSum += fight.remainingHpPct;
      if (fight.duration < minTtk) minTtk = fight.duration;
      if (fight.duration > maxTtk) maxTtk = fight.duration;
    } else if (fight.outcome === 'loss') {
      lossCount += 1;
    } else {
      timeoutCount += 1;
    }
  }

  const avgTtk = winCount > 0 ? winTtkSum / winCount : allDurationSum / iterations;
  const eDps = totalEffDmg / Math.max(0.05, allDurationSum);
  const dtps = totalDmgTaken / Math.max(0.05, allDurationSum);
  const observedMitigationFactor =
    totalRawIncoming > 0
      ? totalDmgTaken / totalRawIncoming
      : 1.0 - computeLevelArmorDr(baseStats.armor, enemyDef.level);
  const steadyEnemyRawDps = enemyDef.damage / Math.max(0.25, enemyDef.attackInterval);
  const survivalSeconds =
    baseStats.maxHp / Math.max(0.1, steadyEnemyRawDps * observedMitigationFactor);

  const gearTag =
    config.gearMode === 'equipped'
      ? ' [Equipped]'
      : config.gearMode === 'forged'
        ? ` [Forged ${(config.forgedRarity ?? 'rare').toUpperCase()}]`
        : '';

  return {
    label:
      config.label ??
      `Lv.${config.level} ${classDef.displayName} vs ${enemyDef.displayName}${gearTag}`,
    classId: config.classId,
    className: classDef.displayName,
    enemyArchetype: config.enemyArchetype,
    level: config.level,
    iterations,
    winCount,
    lossCount,
    timeoutCount,
    winRatePct: (winCount / iterations) * 100,
    avgTtk,
    minTtk: winCount > 0 ? minTtk : 0,
    maxTtk: winCount > 0 ? maxTtk : 0,
    eDps,
    dtps,
    remainingHpPct: winCount > 0 ? winRemainingHpSum / winCount : 0,
    overkillPct: totalRawDmg > 0 ? (totalOverkill / totalRawDmg) * 100 : 0,
    resourceStarvationPct:
      totalGcdChecks > 0 ? (totalStarvedChecks / totalGcdChecks) * 100 : 0,
    survivalSeconds,
    playerMaxHp: baseStats.maxHp,
    enemyMaxHp: enemyDef.maxHp,
  };
}

export function runLevelScalingSweep(params: {
  classId: NeutralClassId;
  enemyArchetype: EnemyArchetypeId;
  levels?: readonly number[];
  iterations?: number;
  seed?: number;
  extraModifiers?: readonly StatModifierEntry[];
  overrides?: OverrideStore | null;
  gearMode?: GearLoadoutMode;
  gearItems?: readonly ItemInstance[];
  forgedRarity?: LootRarity;
  includeUniqueInForged?: boolean;
}): LevelSweepResult {
  const levels = params.levels ?? DEFAULT_SWEEP_LEVELS;
  const iterations = params.iterations ?? 1000;
  const seed = params.seed ?? 0x13572468;
  const classDef = resolveNeutralClass(params.classId, params.overrides);

  const rows = levels.map((lvl) =>
    runBatchDuel({
      classId: params.classId,
      enemyArchetype: params.enemyArchetype,
      level: lvl,
      iterations,
      seed,
      extraModifiers: params.extraModifiers,
      overrides: params.overrides,
      gearMode: params.gearMode,
      gearItems: params.gearItems,
      forgedRarity: params.forgedRarity,
      includeUniqueInForged: params.includeUniqueInForged,
      label: `Lv.${lvl}`,
    }),
  );

  const avgTtks = rows.map((r) => r.avgTtk);
  const ttkMinAvg = Math.min(...avgTtks);
  const ttkMaxAvg = Math.max(...avgTtks);
  const meanTtk = avgTtks.reduce((a, b) => a + b, 0) / Math.max(1, avgTtks.length);
  const ttkSpreadPct = meanTtk > 0 ? ((ttkMaxAvg - ttkMinAvg) / meanTtk) * 100 : 0;

  return {
    classId: params.classId,
    className: classDef.displayName,
    enemyArchetype: params.enemyArchetype,
    iterations,
    seed,
    rows,
    ttkMinAvg,
    ttkMaxAvg,
    ttkSpreadPct,
  };
}

export function runStatWeightSensitivity(params: {
  classId: NeutralClassId;
  enemyArchetype: EnemyArchetypeId;
  level: number;
  iterations?: number;
  seed?: number;
  overrides?: OverrideStore | null;
  gearMode?: GearLoadoutMode;
  gearItems?: readonly ItemInstance[];
  forgedRarity?: LootRarity;
  includeUniqueInForged?: boolean;
}): StatSensitivityResult {
  const iterations = params.iterations ?? 1000;
  const seed = params.seed ?? 0x13572468;
  const classDef = resolveNeutralClass(params.classId, params.overrides);

  const baseline = runBatchDuel({
    classId: params.classId,
    enemyArchetype: params.enemyArchetype,
    level: params.level,
    iterations,
    seed,
    overrides: params.overrides,
    gearMode: params.gearMode,
    gearItems: params.gearItems,
    forgedRarity: params.forgedRarity,
    includeUniqueInForged: params.includeUniqueInForged,
    label: 'Baseline',
  });

  const rawRows = SENSITIVITY_STATS.map((spec) => {
    const variant = runBatchDuel({
      classId: params.classId,
      enemyArchetype: params.enemyArchetype,
      level: params.level,
      iterations,
      seed,
      extraModifiers: [
        {
          statId: spec.statId,
          stage: 'FLAT',
          value: spec.delta,
          source: 'sensitivity_probe',
        },
      ],
      overrides: params.overrides,
      gearMode: params.gearMode,
      gearItems: params.gearItems,
      forgedRarity: params.forgedRarity,
      includeUniqueInForged: params.includeUniqueInForged,
      label: `+${spec.delta} ${spec.label}`,
    });

    const dpsGainPct =
      baseline.eDps > 0 ? ((variant.eDps - baseline.eDps) / baseline.eDps) * 100 : 0;
    const survivalGainPct =
      baseline.survivalSeconds > 0
        ? ((variant.survivalSeconds - baseline.survivalSeconds) / baseline.survivalSeconds) * 100
        : 0;

    return {
      statId: spec.statId,
      label: spec.label,
      delta: spec.delta,
      baselineEdps: baseline.eDps,
      variantEdps: variant.eDps,
      dpsGainPct,
      baselineSurvivalSec: baseline.survivalSeconds,
      variantSurvivalSec: variant.survivalSeconds,
      survivalGainPct,
    };
  });

  const primaryRow = rawRows.find((r) => r.statId === classDef.primaryStatId);
  const primaryDpsRef = Math.max(0.001, primaryRow?.dpsGainPct ?? 1);
  const stamRow = rawRows.find((r) => r.statId === 'stat_stamina');
  const stamSurvRef = Math.max(0.001, stamRow?.survivalGainPct ?? 1);

  const weights: StatWeightRow[] = rawRows.map((r) => ({
    ...r,
    dpsWeight: Math.max(0, r.dpsGainPct / primaryDpsRef),
    survivalWeight: Math.max(0, r.survivalGainPct / stamSurvRef),
  }));

  return {
    classId: params.classId,
    className: classDef.displayName,
    enemyArchetype: params.enemyArchetype,
    level: params.level,
    iterations,
    seed,
    baseline,
    weights,
  };
}

export function telemetryRowsToCsv(rows: readonly BatchTelemetryRow[]): string {
  const headers = [
    'Label',
    'Class',
    'Enemy',
    'Level',
    'Iterations',
    'WinRatePct',
    'AvgTTKs',
    'MinTTKs',
    'MaxTTKs',
    'eDPS',
    'DTPS',
    'RemainingHpPct',
    'OverkillPct',
    'StarvationPct',
    'SurvivalSeconds',
  ];
  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(
      [
        `"${r.label.replace(/"/g, '""')}"`,
        r.className,
        r.enemyArchetype,
        r.level,
        r.iterations,
        r.winRatePct.toFixed(2),
        r.avgTtk.toFixed(2),
        r.minTtk.toFixed(2),
        r.maxTtk.toFixed(2),
        r.eDps.toFixed(2),
        r.dtps.toFixed(2),
        r.remainingHpPct.toFixed(2),
        r.overkillPct.toFixed(2),
        r.resourceStarvationPct.toFixed(2),
        r.survivalSeconds.toFixed(2),
      ].join(','),
    );
  }
  return lines.join('\n');
}

export function statWeightsToCsv(res: StatSensitivityResult): string {
  const headers = [
    'Class',
    'Enemy',
    'Level',
    'Stat',
    'Delta',
    'BaseEDPS',
    'VariantEDPS',
    'DpsGainPct',
    'DpsWeight',
    'BaseSurvivalSec',
    'VariantSurvivalSec',
    'SurvivalGainPct',
    'SurvivalWeight',
  ];
  const lines = [headers.join(',')];
  for (const w of res.weights) {
    lines.push(
      [
        res.className,
        res.enemyArchetype,
        res.level,
        w.label,
        w.delta,
        w.baselineEdps.toFixed(2),
        w.variantEdps.toFixed(2),
        w.dpsGainPct.toFixed(2),
        w.dpsWeight.toFixed(3),
        w.baselineSurvivalSec.toFixed(2),
        w.variantSurvivalSec.toFixed(2),
        w.survivalGainPct.toFixed(2),
        w.survivalWeight.toFixed(3),
      ].join(','),
    );
  }
  return lines.join('\n');
}
