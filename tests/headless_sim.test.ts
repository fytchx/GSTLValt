import assert from 'node:assert/strict';
import {
  DEFAULT_SWEEP_LEVELS,
  runBatchDuel,
  runHeadlessDuel,
  runLevelScalingSweep,
  runStatWeightSensitivity,
  statWeightsToCsv,
  telemetryRowsToCsv,
} from '../src/engine/headlessSim';
import {
  createEmptyOverrides,
  EnemyArchetypeRegistry,
  NeutralClassRegistry,
  SpellRegistry,
} from '../src/engine/registry';
import {
  allocateAttributePointsForLevel,
  applyStatPipeline,
  buildNeutralEnemyStats,
  computeLevelArmorDr,
  computeLevelCritChance,
  computeLevelEffectiveCooldown,
} from '../src/engine/statPipeline';

function runTest(name: string, fn: () => void): void {
  fn();
  console.log(`PASS ${name}`);
}

runTest('stat pipeline enforces FLAT -> PERCENT_ADD -> PERCENT_MULT order', () => {
  const result = applyStatPipeline(
    100,
    [
      { statId: 'stat_weapon_power', stage: 'FLAT', value: 20 },
      { statId: 'stat_weapon_power', stage: 'FLAT', value: 30 },
      { statId: 'stat_weapon_power', stage: 'PERCENT_ADD', value: 0.1 },
      { statId: 'stat_weapon_power', stage: 'PERCENT_ADD', value: 0.15 },
      { statId: 'stat_weapon_power', stage: 'PERCENT_MULT', value: 0.2 },
      { statId: 'stat_weapon_power', stage: 'PERCENT_MULT', value: 0.1 },
    ],
    'stat_weapon_power',
  );
  // (100 + 50) * (1 + 0.25) * 1.2 * 1.1 = 150 * 1.25 * 1.32 = 247.5
  assert.ok(Math.abs(result - 247.5) < 1e-6, `expected 247.5, got ${result}`);
});

runTest('level-normalized Armor DR, Crit %, and Haste Cooldown formulas match spec', () => {
  // Armor DR = Armor / (Armor + 40 * AttackerLevel)
  assert.ok(Math.abs(computeLevelArmorDr(40, 1) - 0.5) < 1e-6);
  assert.ok(Math.abs(computeLevelArmorDr(500, 50) - 0.2) < 1e-6);

  // Crit Bonus % = CritRating / (CritRating + 25 * Level), added to 5% base
  assert.ok(Math.abs(computeLevelCritChance(25, 1) - 0.55) < 1e-6);
  assert.ok(Math.abs(computeLevelCritChance(1250, 50) - 0.55) < 1e-6);

  // Effective Cooldown = BaseCooldown / (1 + HasteRating / (25 * Level))
  assert.ok(Math.abs(computeLevelEffectiveCooldown(4.0, 25, 1) - 2.0) < 1e-6);
  assert.ok(Math.abs(computeLevelEffectiveCooldown(4.0, 500, 20) - 2.0) < 1e-6);
});

runTest('neutral baselines and enemy generator scale deterministically from Level 1 to 50', () => {
  assert.ok(Object.isFrozen(NeutralClassRegistry));
  assert.ok(Object.isFrozen(EnemyArchetypeRegistry));

  const w1 = allocateAttributePointsForLevel(NeutralClassRegistry.warrior, 1);
  assert.deepEqual(w1, {
    stat_might: 8,
    stat_agility: 3,
    stat_intellect: 1,
    stat_stamina: 3,
  });

  const w50 = allocateAttributePointsForLevel(NeutralClassRegistry.warrior, 50);
  // +49 * 3 = 147 pts -> +98 Might, +49 Stam
  assert.equal(w50.stat_might, 106);
  assert.equal(w50.stat_stamina, 52);

  const stdLv1 = buildNeutralEnemyStats('Standard', 1);
  assert.equal(stdLv1.maxHp, 55);
  assert.equal(stdLv1.damage, 8.5);
  assert.equal(stdLv1.armor, 10);

  const bossLv50 = buildNeutralEnemyStats('Boss', 50);
  // Base Lv50: HP = 790, DMG = 131, Armor = 500; Boss mults: 4x HP, 1.6x DMG, 1.8x Armor
  assert.equal(bossLv50.maxHp, 3160);
  assert.equal(bossLv50.damage, 209.6);
  assert.equal(bossLv50.armor, 900);
});

runTest('headless duel is bit-identical for same seed and respects non-mutating overrides', () => {
  const a = runHeadlessDuel({
    classId: 'mage',
    enemyArchetype: 'Brute',
    level: 10,
    seed: 0xdeadbeef,
  });
  const b = runHeadlessDuel({
    classId: 'mage',
    enemyArchetype: 'Brute',
    level: 10,
    seed: 0xdeadbeef,
  });
  assert.deepEqual(a, b);
  assert.ok(a.duration > 0 && a.duration <= 300);

  const overrides = createEmptyOverrides();
  const baseCoeff = SpellRegistry.spell_neutral_firebolt.powerCoeff ?? 1.75;
  overrides.spells.spell_neutral_firebolt = { powerCoeff: 3.5 };
  const buffed = runHeadlessDuel({
    classId: 'mage',
    enemyArchetype: 'Brute',
    level: 10,
    seed: 0xdeadbeef,
    overrides,
  });
  assert.equal(SpellRegistry.spell_neutral_firebolt.powerCoeff, baseCoeff);
  assert.ok(buffed.effectiveDamage / buffed.duration > a.effectiveDamage / a.duration);
});

runTest('batch runner executes 1,000-fight sweep and stat weight sensitivity across classes', () => {
  const sweep = runLevelScalingSweep({
    classId: 'warrior',
    enemyArchetype: 'Standard',
    levels: DEFAULT_SWEEP_LEVELS,
    iterations: 200,
    seed: 4242,
  });
  assert.equal(sweep.rows.length, 6);
  for (const row of sweep.rows) {
    assert.ok(row.winRatePct >= 90, `Lv.${row.level} warrior should defeat Standard enemy`);
    assert.ok(row.avgTtk > 1 && row.avgTtk < 20, `TTK out of range: ${row.avgTtk}`);
  }

  // Sensitivity check for Mage at Lv.1 vs Brute (where +10 rating = +40% Crit/Haste) & Lv.10 vs Boss
  const mageSensLv1 = runStatWeightSensitivity({
    classId: 'mage',
    enemyArchetype: 'Brute',
    level: 1,
    iterations: 300,
    seed: 9999,
  });
  const mageInt = mageSensLv1.weights.find((w) => w.label === 'Int')!;
  const mageMight = mageSensLv1.weights.find((w) => w.label === 'Might')!;
  const mageArmor = mageSensLv1.weights.find((w) => w.label === 'Armor')!;
  const mageStam = mageSensLv1.weights.find((w) => w.label === 'Stam')!;
  const mageCrit = mageSensLv1.weights.find((w) => w.label === 'CritRating')!;
  const mageHaste = mageSensLv1.weights.find((w) => w.label === 'HasteRating')!;

  assert.ok(mageInt.dpsGainPct > 5, `Mage +10 Int DPS gain should be significant (${mageInt.dpsGainPct})`);
  assert.ok(Math.abs(mageMight.dpsGainPct) < 0.01, 'Mage +10 Might adds 0% Spell DPS');
  assert.ok(mageCrit.dpsGainPct > 1, `Mage +10 CritRating increases DPS (${mageCrit.dpsGainPct})`);
  assert.ok(mageHaste.dpsGainPct > 5, `Mage +10 HasteRating increases DPS (${mageHaste.dpsGainPct})`);
  assert.ok(mageStam.survivalGainPct > 10, `Mage +10 Stam increases Survival (${mageStam.survivalGainPct})`);
  assert.ok(mageArmor.survivalGainPct > 10, `Mage +10 Armor increases Survival (${mageArmor.survivalGainPct})`);

  const rogueBatch = runBatchDuel({
    classId: 'rogue',
    enemyArchetype: 'Standard',
    level: 20,
    iterations: 1000,
    seed: 1234,
  });
  assert.equal(rogueBatch.iterations, 1000);
  assert.ok(rogueBatch.winRatePct > 95);

  const csvSweep = telemetryRowsToCsv(sweep.rows);
  assert.ok(csvSweep.includes('WinRatePct') && csvSweep.includes('Lv.50'));
  const csvWeights = statWeightsToCsv(mageSensLv1);
  assert.ok(csvWeights.includes('DpsGainPct') && csvWeights.includes('CritRating'));
});

runTest('10-slot forged modular & Unique gear increases headless eDPS and fires item procs', () => {
  const neutral = runHeadlessDuel({
    classId: 'warrior',
    enemyArchetype: 'Boss',
    level: 20,
    seed: 0x2026,
    gearMode: 'neutral',
  });
  const geared = runHeadlessDuel({
    classId: 'warrior',
    enemyArchetype: 'Boss',
    level: 20,
    seed: 0x2026,
    gearMode: 'forged',
    forgedRarity: 'unique',
    includeUniqueInForged: true,
  });
  assert.ok(geared.playerMaxHp > neutral.playerMaxHp, '10-slot Unique kit raises Max HP');
  assert.ok(
    geared.effectiveDamage / geared.duration > neutral.effectiveDamage / neutral.duration,
    '10-slot Unique kit raises headless eDPS',
  );
  assert.ok(geared.procCount > 0, 'Unique retaliate/crit/on-hit procs fire inside headless duels');
});
