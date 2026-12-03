import {
  DEFAULT_SWEEP_LEVELS,
  runBatchDuel,
  runLevelScalingSweep,
  runStatWeightSensitivity,
  statWeightsToCsv,
  telemetryRowsToCsv,
  type BatchTelemetryRow,
  type GearLoadoutMode,
  type StatSensitivityResult,
} from '../src/engine/headlessSim';
import type { EnemyArchetypeId, LootRarity, NeutralClassId } from '../src/types/game';

type CliMode = 'duel' | 'sweep' | 'weights' | 'all';
type CliFormat = 'table' | 'json' | 'csv';

const ALL_CLASSES: NeutralClassId[] = ['warrior', 'rogue', 'mage'];
const VALID_ARCHETYPES: EnemyArchetypeId[] = [
  'Swarm',
  'Standard',
  'Caster',
  'Brute',
  'Boss',
];

function parseArg(name: string, fallback: string): string {
  const prefix = `--${name}=`;
  const hit = process.argv.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

function padLeft(str: string, width: number): string {
  return str.length >= width ? str : ' '.repeat(width - str.length) + str;
}

function padRight(str: string, width: number): string {
  return str.length >= width ? str : str + ' '.repeat(width - str.length);
}

function renderBar(pct: number, maxAbs: number, width = 18): string {
  const norm = maxAbs > 0 ? Math.min(1, Math.max(0, Math.abs(pct) / maxAbs)) : 0;
  const filled = Math.round(norm * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

function printTelemetryTable(title: string, rows: BatchTelemetryRow[]): void {
  console.log(`\n=== ${title} ===`);
  const header = [
    padRight('Matchup', 34),
    padLeft('Win%', 7),
    padLeft('AvgTTK', 8),
    padLeft('Min/Max', 12),
    padLeft('eDPS', 8),
    padLeft('DTPS', 8),
    padLeft('RemHP%', 8),
    padLeft('Ovkl%', 7),
    padLeft('Starv%', 8),
  ].join(' | ');
  console.log(header);
  console.log('-'.repeat(header.length));

  for (const r of rows) {
    const minMax = `${r.minTtk.toFixed(1)}/${r.maxTtk.toFixed(1)}s`;
    console.log(
      [
        padRight(r.label, 34),
        padLeft(`${r.winRatePct.toFixed(1)}%`, 7),
        padLeft(`${r.avgTtk.toFixed(2)}s`, 8),
        padLeft(minMax, 12),
        padLeft(r.eDps.toFixed(1), 8),
        padLeft(r.dtps.toFixed(1), 8),
        padLeft(`${r.remainingHpPct.toFixed(1)}%`, 8),
        padLeft(`${r.overkillPct.toFixed(1)}%`, 7),
        padLeft(`${r.resourceStarvationPct.toFixed(1)}%`, 8),
      ].join(' | '),
    );
  }
}

function printSensitivityTable(res: StatSensitivityResult): void {
  console.log(
    `\n=== Stat Weight Sensitivity (+10) · Lv.${res.level} ${res.className} vs ${res.enemyArchetype} (N=${res.iterations}) ===`,
  );
  console.log(
    `Baseline: Win ${res.baseline.winRatePct.toFixed(1)}% | eDPS ${res.baseline.eDps.toFixed(2)} | DTPS ${res.baseline.dtps.toFixed(2)} | Survival ${res.baseline.survivalSeconds.toFixed(2)}s | Starv ${res.baseline.resourceStarvationPct.toFixed(1)}%`,
  );
  const maxDps = Math.max(1, ...res.weights.map((w) => Math.abs(w.dpsGainPct)));
  const maxSurv = Math.max(1, ...res.weights.map((w) => Math.abs(w.survivalGainPct)));

  const header = [
    padRight('Stat (+10)', 13),
    padLeft('DPS Gain', 10),
    padRight('DPS Bar', 18),
    padLeft('Wt', 6),
    padLeft('Surv Gain', 10),
    padRight('Surv Bar', 18),
  ].join(' | ');
  console.log(header);
  console.log('-'.repeat(header.length));

  for (const w of res.weights) {
    console.log(
      [
        padRight(w.label, 13),
        padLeft(`${w.dpsGainPct >= 0 ? '+' : ''}${w.dpsGainPct.toFixed(2)}%`, 10),
        renderBar(w.dpsGainPct, maxDps, 18),
        padLeft(w.dpsWeight.toFixed(2), 6),
        padLeft(`${w.survivalGainPct >= 0 ? '+' : ''}${w.survivalGainPct.toFixed(2)}%`, 10),
        renderBar(w.survivalGainPct, maxSurv, 18),
      ].join(' | '),
    );
  }
}

function main(): void {
  const mode = parseArg('mode', 'all') as CliMode;
  const classArg = parseArg('class', 'all');
  const enemyArg = parseArg('enemy', 'Standard') as EnemyArchetypeId;
  const level = Math.max(1, Math.min(50, Number(parseArg('level', '1')) || 1));
  const iterations = Math.max(1, Number(parseArg('iterations', '1000')) || 1000);
  const seed = Number(parseArg('seed', String(0x13572468))) || 0x13572468;
  const format = parseArg('format', 'table') as CliFormat;
  const gearArg = parseArg('gear', 'neutral');
  const rarityArg = parseArg('rarity', 'rare') as LootRarity;

  const gearMode: GearLoadoutMode = gearArg === 'forged' ? 'forged' : 'neutral';
  const validRarities: LootRarity[] = ['normal', 'magic', 'rare', 'epic', 'unique'];
  const forgedRarity: LootRarity = validRarities.includes(rarityArg) ? rarityArg : 'rare';

  const enemyArchetype: EnemyArchetypeId = VALID_ARCHETYPES.includes(enemyArg)
    ? enemyArg
    : 'Standard';
  const classes: NeutralClassId[] =
    classArg === 'all'
      ? ALL_CLASSES
      : ALL_CLASSES.includes(classArg as NeutralClassId)
        ? [classArg as NeutralClassId]
        : ['warrior'];

  const duelRows: BatchTelemetryRow[] = [];
  const sweepResults = [];
  const sensitivityResults: StatSensitivityResult[] = [];

  if (mode === 'duel' || mode === 'all') {
    for (const cls of classes) {
      duelRows.push(
        runBatchDuel({
          classId: cls,
          enemyArchetype,
          level,
          iterations,
          seed,
          gearMode,
          forgedRarity,
          includeUniqueInForged: forgedRarity === 'unique',
        }),
      );
    }
  }

  if (mode === 'sweep' || mode === 'all') {
    for (const cls of classes) {
      sweepResults.push(
        runLevelScalingSweep({
          classId: cls,
          enemyArchetype,
          levels: DEFAULT_SWEEP_LEVELS,
          iterations,
          seed,
          gearMode,
          forgedRarity,
          includeUniqueInForged: forgedRarity === 'unique',
        }),
      );
    }
  }

  if (mode === 'weights' || mode === 'all') {
    for (const cls of classes) {
      sensitivityResults.push(
        runStatWeightSensitivity({
          classId: cls,
          enemyArchetype,
          level,
          iterations,
          seed,
          gearMode,
          forgedRarity,
          includeUniqueInForged: forgedRarity === 'unique',
        }),
      );
    }
  }

  if (format === 'json') {
    console.log(
      JSON.stringify(
        {
          mode,
          enemyArchetype,
          level,
          iterations,
          seed,
          gearMode,
          forgedRarity,
          duels: duelRows,
          sweeps: sweepResults,
          statWeights: sensitivityResults,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (format === 'csv') {
    const sections: string[] = [];
    if (duelRows.length > 0) sections.push(telemetryRowsToCsv(duelRows));
    for (const sw of sweepResults) sections.push(telemetryRowsToCsv(sw.rows));
    for (const sr of sensitivityResults) sections.push(statWeightsToCsv(sr));
    console.log(sections.join('\n\n'));
    return;
  }

  if (duelRows.length > 0) {
    printTelemetryTable(
      `Single Duel Benchmark · Lv.${level} vs ${enemyArchetype} (N=${iterations})`,
      duelRows,
    );
  }
  for (const sw of sweepResults) {
    printTelemetryTable(
      `Level Scaling Sweep · ${sw.className} vs ${sw.enemyArchetype} (Spread ${sw.ttkSpreadPct.toFixed(1)}%)`,
      sw.rows,
    );
  }
  for (const sr of sensitivityResults) {
    printSensitivityTable(sr);
  }
}

main();
