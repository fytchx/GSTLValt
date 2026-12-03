import React, { useMemo, useState } from 'react';
import {
  DEFAULT_SWEEP_LEVELS,
  runBatchDuel,
  runLevelScalingSweep,
  runStatWeightSensitivity,
  statWeightsToCsv,
  telemetryRowsToCsv,
  type BatchTelemetryRow,
  type GearLoadoutMode,
  type LevelSweepResult,
  type StatSensitivityResult,
} from '../engine/headlessSim';
import { SLOT_ORDER } from '../engine/loot';
import { countActiveOverrides } from '../engine/registry';
import { UITokens } from '../theme/tokens';
import type {
  EnemyArchetypeId,
  ItemInstance,
  LootRarity,
  LootSlot,
  NeutralClassId,
  OverrideStore,
} from '../types/game';

interface BenchmarkTabProps {
  overrides: OverrideStore;
  equipped?: Partial<Record<LootSlot, ItemInstance>>;
  playerLevel?: number;
  onToast: (msg: string) => void;
}

type SimMode = 'duel' | 'sweep' | 'weights';
type ClassChoice = NeutralClassId | 'all';

const CLASSES: { id: NeutralClassId; label: string }[] = [
  { id: 'warrior', label: 'Warrior' },
  { id: 'rogue', label: 'Rogue' },
  { id: 'mage', label: 'Mage' },
];

const ARCHETYPES: EnemyArchetypeId[] = [
  'Swarm',
  'Standard',
  'Caster',
  'Brute',
  'Boss',
];

const ITER_PRESETS = [100, 500, 1000, 2500];

const numCellStyle: React.CSSProperties = {
  textAlign: 'right',
  fontFamily: 'monospace',
  fontVariantNumeric: 'tabular-nums',
  padding: '6px 8px',
  whiteSpace: 'nowrap',
};

const headerCellStyle: React.CSSProperties = {
  textAlign: 'right',
  fontSize: UITokens.FONT_SMALL,
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: UITokens.TEXT_MUTED,
  padding: '6px 8px',
  borderBottom: '1px solid rgba(66, 70, 84, 0.55)',
  whiteSpace: 'nowrap',
};

function winRateColor(pct: number): string {
  if (pct >= 80) return '#38c172';
  if (pct >= 40) return '#e8b44a';
  return '#e05252';
}

const GEAR_MODES: { id: GearLoadoutMode; label: string }[] = [
  { id: 'neutral', label: 'Neutral Baseline' },
  { id: 'equipped', label: 'Live Equipped' },
  { id: 'forged', label: 'Forged iLevel Kit' },
];

const FORGED_RARITIES: { id: LootRarity; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'magic', label: 'Magic' },
  { id: 'rare', label: 'Rare' },
  { id: 'epic', label: 'Epic' },
  { id: 'unique', label: 'Unique Kit' },
];

export const BenchmarkTab: React.FC<BenchmarkTabProps> = ({
  overrides,
  equipped,
  playerLevel = 1,
  onToast,
}) => {
  const [mode, setMode] = useState<SimMode>('duel');
  const [classChoice, setClassChoice] = useState<ClassChoice>('all');
  const [enemyArchetype, setEnemyArchetype] = useState<EnemyArchetypeId>('Standard');
  const [level, setLevel] = useState<number>(Math.max(1, Math.min(50, playerLevel)));
  const [iterations, setIterations] = useState<number>(1000);
  const [seed, setSeed] = useState<number>(0x13572468);
  const [useOverrides, setUseOverrides] = useState<boolean>(true);
  const [gearMode, setGearMode] = useState<GearLoadoutMode>('neutral');
  const [forgedRarity, setForgedRarity] = useState<LootRarity>('rare');

  const [duelRows, setDuelRows] = useState<BatchTelemetryRow[] | null>(null);
  const [sweepResults, setSweepResults] = useState<LevelSweepResult[] | null>(null);
  const [sensitivityResult, setSensitivityResult] = useState<StatSensitivityResult | null>(null);
  const [lastElapsedMs, setLastElapsedMs] = useState<number | null>(null);

  const activeOverridesCount = countActiveOverrides(overrides);

  const equippedList = useMemo(() => {
    const out: ItemInstance[] = [];
    if (!equipped) return out;
    for (const slot of SLOT_ORDER) {
      const it = equipped[slot];
      if (it) out.push(it);
    }
    return out;
  }, [equipped]);

  const runSimulation = () => {
    const start = performance.now();
    const activeOvr = useOverrides ? overrides : null;
    const targetClasses: NeutralClassId[] =
      classChoice === 'all' ? ['warrior', 'rogue', 'mage'] : [classChoice];
    const effectiveGearMode: GearLoadoutMode =
      gearMode === 'equipped' && equippedList.length === 0 ? 'neutral' : gearMode;

    if (mode === 'duel') {
      const rows = targetClasses.map((cls) =>
        runBatchDuel({
          classId: cls,
          enemyArchetype,
          level,
          iterations,
          seed,
          overrides: activeOvr,
          gearMode: effectiveGearMode,
          gearItems: equippedList,
          forgedRarity,
          includeUniqueInForged: forgedRarity === 'unique',
        }),
      );
      setDuelRows(rows);
    } else if (mode === 'sweep') {
      const sweeps = targetClasses.map((cls) =>
        runLevelScalingSweep({
          classId: cls,
          enemyArchetype,
          levels: DEFAULT_SWEEP_LEVELS,
          iterations,
          seed,
          overrides: activeOvr,
          gearMode: effectiveGearMode,
          gearItems: equippedList,
          forgedRarity,
          includeUniqueInForged: forgedRarity === 'unique',
        }),
      );
      setSweepResults(sweeps);
    } else {
      const targetCls: NeutralClassId = classChoice === 'all' ? 'warrior' : classChoice;
      const res = runStatWeightSensitivity({
        classId: targetCls,
        enemyArchetype,
        level,
        iterations,
        seed,
        overrides: activeOvr,
        gearMode: effectiveGearMode,
        gearItems: equippedList,
        forgedRarity,
        includeUniqueInForged: forgedRarity === 'unique',
      });
      setSensitivityResult(res);
    }

    const elapsed = performance.now() - start;
    setLastElapsedMs(elapsed);
    const gearSuffix =
      gearMode === 'equipped' && equippedList.length === 0
        ? ' (no gear equipped, ran Neutral)'
        : ` (${effectiveGearMode})`;
    onToast(`Ran ${mode} benchmark${gearSuffix} in ${elapsed.toFixed(1)} ms.`);
  };

  const currentExportPayload = useMemo(() => {
    if (mode === 'duel' && duelRows) {
      return {
        csv: telemetryRowsToCsv(duelRows),
        json: JSON.stringify(duelRows, null, 2),
        filenameBase: `dstlv-duel-lv${level}-${enemyArchetype.toLowerCase()}`,
      };
    }
    if (mode === 'sweep' && sweepResults) {
      const allRows = sweepResults.flatMap((s) => s.rows);
      return {
        csv: telemetryRowsToCsv(allRows),
        json: JSON.stringify(sweepResults, null, 2),
        filenameBase: `dstlv-sweep-${enemyArchetype.toLowerCase()}`,
      };
    }
    if (mode === 'weights' && sensitivityResult) {
      return {
        csv: statWeightsToCsv(sensitivityResult),
        json: JSON.stringify(sensitivityResult, null, 2),
        filenameBase: `dstlv-weights-${sensitivityResult.classId}-lv${level}`,
      };
    }
    return null;
  }, [mode, duelRows, sweepResults, sensitivityResult, level, enemyArchetype]);

  const handleExport = async (kind: 'csv' | 'json') => {
    if (!currentExportPayload) {
      onToast('Run a benchmark first before exporting telemetry.');
      return;
    }
    const content = kind === 'csv' ? currentExportPayload.csv : currentExportPayload.json;
    const ext = kind === 'csv' ? 'csv' : 'json';
    try {
      const blob = new Blob([content], {
        type: kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${currentExportPayload.filenameBase}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Fallback to clipboard only in restricted environments
    }
    try {
      await navigator.clipboard.writeText(content);
      onToast(`Exported & copied ${kind.toUpperCase()} telemetry.`);
    } catch {
      onToast(`Downloaded ${currentExportPayload.filenameBase}.${ext}.`);
    }
  };

  const renderComparisonTable = (rows: BatchTelemetryRow[], subtitle?: string) => (
    <div
      style={{
        border: '1px solid rgba(66, 70, 84, 0.55)',
        borderRadius: 6,
        backgroundColor: 'rgba(14, 16, 22, 0.85)',
        overflowX: 'auto',
      }}
    >
      {subtitle && (
        <div
          style={{
            padding: '6px 10px',
            fontSize: UITokens.FONT_SMALL,
            fontWeight: 700,
            color: UITokens.ACCENT,
            borderBottom: '1px solid rgba(66, 70, 84, 0.45)',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>{subtitle}</span>
          <span style={{ fontFamily: 'monospace', color: UITokens.TEXT_MUTED }}>
            N={rows[0]?.iterations ?? iterations}
          </span>
        </div>
      )}
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize: 12,
          color: UITokens.TEXT,
        }}
      >
        <thead>
          <tr>
            <th style={{ ...headerCellStyle, textAlign: 'left' }}>Matchup</th>
            <th style={headerCellStyle}>Win %</th>
            <th style={headerCellStyle}>Avg TTK</th>
            <th style={headerCellStyle}>Min / Max</th>
            <th style={headerCellStyle}>eDPS</th>
            <th style={headerCellStyle}>DTPS</th>
            <th style={headerCellStyle}>Rem HP</th>
            <th style={headerCellStyle}>Overkill</th>
            <th style={headerCellStyle}>Starv %</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => (
            <tr
              key={`${r.label}-${idx}`}
              style={{
                borderBottom:
                  idx === rows.length - 1 ? 'none' : '1px solid rgba(66, 70, 84, 0.28)',
              }}
            >
              <td style={{ padding: '6px 8px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                {r.label}
              </td>
              <td
                style={{
                  ...numCellStyle,
                  fontWeight: 700,
                  color: winRateColor(r.winRatePct),
                }}
              >
                {r.winRatePct.toFixed(1)}%
              </td>
              <td style={numCellStyle}>{r.avgTtk.toFixed(2)}s</td>
              <td style={{ ...numCellStyle, color: UITokens.TEXT_MUTED }}>
                {r.minTtk.toFixed(1)}–{r.maxTtk.toFixed(1)}s
              </td>
              <td style={{ ...numCellStyle, color: '#64d2a3', fontWeight: 700 }}>
                {r.eDps.toFixed(1)}
              </td>
              <td style={numCellStyle}>{r.dtps.toFixed(1)}</td>
              <td style={numCellStyle}>{r.remainingHpPct.toFixed(1)}%</td>
              <td style={{ ...numCellStyle, color: UITokens.TEXT_MUTED }}>
                {r.overkillPct.toFixed(1)}%
              </td>
              <td
                style={{
                  ...numCellStyle,
                  color: r.resourceStarvationPct > 15 ? '#e8b44a' : UITokens.TEXT_MUTED,
                }}
              >
                {r.resourceStarvationPct.toFixed(1)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderSensitivityPanel = (res: StatSensitivityResult) => {
    const maxDps = Math.max(0.5, ...res.weights.map((w) => Math.abs(w.dpsGainPct)));
    const maxSurv = Math.max(0.5, ...res.weights.map((w) => Math.abs(w.survivalGainPct)));

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* Baseline KPI Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            border: '1px solid rgba(66, 70, 84, 0.55)',
            borderRadius: 6,
            backgroundColor: 'rgba(14, 16, 22, 0.85)',
          }}
        >
          {[
            ['Baseline', `Lv.${res.level} ${res.className}`],
            ['Win Rate', `${res.baseline.winRatePct.toFixed(1)}%`],
            ['Base eDPS', `${res.baseline.eDps.toFixed(2)}`],
            ['Survival Index', `${res.baseline.survivalSeconds.toFixed(1)}s`],
            ['Starvation', `${res.baseline.resourceStarvationPct.toFixed(1)}%`],
          ].map(([k, v], i) => (
            <div
              key={k}
              style={{
                padding: '7px 10px',
                borderBottom: i < 4 ? '1px solid rgba(66, 70, 84, 0.35)' : 'none',
              }}
            >
              <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED, textTransform: 'uppercase' }}>
                {k}
              </div>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: 'monospace',
                  fontVariantNumeric: 'tabular-nums',
                  color: UITokens.TEXT,
                  marginTop: 2,
                }}
              >
                {v}
              </div>
            </div>
          ))}
        </div>

        {/* Stat Weight Horizontal Bar Matrix */}
        <div
          style={{
            border: '1px solid rgba(66, 70, 84, 0.55)',
            borderRadius: 6,
            backgroundColor: 'rgba(14, 16, 22, 0.85)',
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            overflowX: 'auto',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '105px 1fr 70px 1fr 70px',
              minWidth: 460,
              gap: 10,
              fontSize: UITokens.FONT_SMALL,
              fontWeight: 700,
              textTransform: 'uppercase',
              color: UITokens.TEXT_MUTED,
              paddingBottom: 6,
              borderBottom: '1px solid rgba(66, 70, 84, 0.45)',
            }}
          >
            <span>+10 Stat</span>
            <span>% DPS Gain</span>
            <span style={{ textAlign: 'right' }}>DPS Wt</span>
            <span>% Survival Gain</span>
            <span style={{ textAlign: 'right' }}>Surv Wt</span>
          </div>

          {res.weights.map((w) => {
            const dpsPctWidth = Math.min(100, (Math.max(0, w.dpsGainPct) / maxDps) * 100);
            const survPctWidth = Math.min(
              100,
              (Math.max(0, w.survivalGainPct) / maxSurv) * 100,
            );
            return (
              <div
                key={w.statId}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '105px 1fr 70px 1fr 70px',
                  minWidth: 460,
                  gap: 10,
                  alignItems: 'center',
                  fontSize: UITokens.FONT_SMALL,
                }}
              >
                <span style={{ fontWeight: 700, color: UITokens.TEXT }}>{w.label}</span>

                {/* DPS Gain Bar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div
                    style={{
                      flex: 1,
                      height: 10,
                      backgroundColor: 'rgba(42, 46, 58, 0.7)',
                      borderRadius: 3,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${dpsPctWidth}%`,
                        height: '100%',
                        backgroundColor: '#d99947',
                      }}
                    />
                  </div>
                  <span
                    style={{
                      width: 58,
                      textAlign: 'right',
                      fontFamily: 'monospace',
                      fontVariantNumeric: 'tabular-nums',
                      color: w.dpsGainPct > 0.05 ? '#e8b44a' : UITokens.TEXT_MUTED,
                    }}
                  >
                    {w.dpsGainPct >= 0 ? '+' : ''}
                    {w.dpsGainPct.toFixed(2)}%
                  </span>
                </div>

                <span
                  style={{
                    textAlign: 'right',
                    fontFamily: 'monospace',
                    fontVariantNumeric: 'tabular-nums',
                    color: UITokens.TEXT,
                  }}
                >
                  {w.dpsWeight.toFixed(2)}x
                </span>

                {/* Survival Gain Bar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div
                    style={{
                      flex: 1,
                      height: 10,
                      backgroundColor: 'rgba(42, 46, 58, 0.7)',
                      borderRadius: 3,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${survPctWidth}%`,
                        height: '100%',
                        backgroundColor: '#4fa3e3',
                      }}
                    />
                  </div>
                  <span
                    style={{
                      width: 58,
                      textAlign: 'right',
                      fontFamily: 'monospace',
                      fontVariantNumeric: 'tabular-nums',
                      color: w.survivalGainPct > 0.05 ? '#6bb8f0' : UITokens.TEXT_MUTED,
                    }}
                  >
                    {w.survivalGainPct >= 0 ? '+' : ''}
                    {w.survivalGainPct.toFixed(2)}%
                  </span>
                </div>

                <span
                  style={{
                    textAlign: 'right',
                    fontFamily: 'monospace',
                    fontVariantNumeric: 'tabular-nums',
                    color: UITokens.TEXT,
                  }}
                >
                  {w.survivalWeight.toFixed(2)}x
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, gap: 10 }}>
      {/* Single-Line Top Control Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '8px 10px',
          border: '1px solid rgba(66, 70, 84, 0.5)',
          borderRadius: 6,
          backgroundColor: 'rgba(18, 20, 27, 0.82)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          {/* Mode Segmented Buttons */}
          {(
            [
              ['duel', 'Single Duel'],
              ['sweep', 'Level Sweep'],
              ['weights', 'Stat Sensitivity'],
            ] as [SimMode, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              style={{
                minHeight: UITokens.TOUCH_MIN,
                padding: '0 10px',
                borderRadius: 5,
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                backgroundColor:
                  mode === id ? 'rgba(217, 153, 71, 0.22)' : 'rgba(26, 28, 36, 0.85)',
                border: `1px solid ${mode === id ? UITokens.ACCENT : UITokens.BORDER}`,
                color: mode === id ? UITokens.ACCENT : UITokens.TEXT_MUTED,
              }}
            >
              {label}
            </button>
          ))}

          {/* Class Selector */}
          <select
            aria-label="Class Preset"
            value={mode === 'weights' && classChoice === 'all' ? 'warrior' : classChoice}
            onChange={(e) => setClassChoice(e.target.value as ClassChoice)}
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 8px',
              borderRadius: 5,
              fontSize: UITokens.FONT_SMALL,
              backgroundColor: 'rgba(12, 14, 19, 0.9)',
              color: UITokens.TEXT,
              border: `1px solid ${UITokens.BORDER}`,
            }}
          >
            {mode !== 'weights' && <option value="all">All Classes</option>}
            {CLASSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          {/* Enemy Archetype Selector */}
          <select
            aria-label="Enemy Archetype"
            value={enemyArchetype}
            onChange={(e) => setEnemyArchetype(e.target.value as EnemyArchetypeId)}
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 8px',
              borderRadius: 5,
              fontSize: UITokens.FONT_SMALL,
              backgroundColor: 'rgba(12, 14, 19, 0.9)',
              color: UITokens.TEXT,
              border: `1px solid ${UITokens.BORDER}`,
            }}
          >
            {ARCHETYPES.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          {/* Level Selector (hidden in Level Sweep) */}
          {mode !== 'sweep' && (
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: UITokens.FONT_SMALL,
                color: UITokens.TEXT_MUTED,
              }}
            >
              Lv
              <input
                type="number"
                min={1}
                max={50}
                value={level}
                onChange={(e) =>
                  setLevel(Math.max(1, Math.min(50, Number(e.target.value) || 1)))
                }
                style={{
                  width: 54,
                  minHeight: UITokens.TOUCH_MIN,
                  padding: '0 6px',
                  borderRadius: 5,
                  fontSize: UITokens.FONT_SMALL,
                  fontFamily: 'monospace',
                  backgroundColor: 'rgba(12, 14, 19, 0.9)',
                  color: UITokens.TEXT,
                  border: `1px solid ${UITokens.BORDER}`,
                }}
              />
            </label>
          )}

          {/* Iteration Count */}
          <select
            aria-label="Iteration Count"
            value={iterations}
            onChange={(e) => setIterations(Number(e.target.value))}
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 8px',
              borderRadius: 5,
              fontSize: UITokens.FONT_SMALL,
              fontFamily: 'monospace',
              backgroundColor: 'rgba(12, 14, 19, 0.9)',
              color: UITokens.TEXT,
              border: `1px solid ${UITokens.BORDER}`,
            }}
          >
            {ITER_PRESETS.map((n) => (
              <option key={n} value={n}>
                N={n}
              </option>
            ))}
          </select>

          {/* Seed Input */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              fontSize: UITokens.FONT_SMALL,
              color: UITokens.TEXT_MUTED,
            }}
          >
            Seed
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value) || 1)}
              style={{
                width: 88,
                minHeight: UITokens.TOUCH_MIN,
                padding: '0 6px',
                borderRadius: 5,
                fontSize: UITokens.FONT_SMALL,
                fontFamily: 'monospace',
                backgroundColor: 'rgba(12, 14, 19, 0.9)',
                color: UITokens.TEXT,
                border: `1px solid ${UITokens.BORDER}`,
              }}
            />
          </label>

          {/* Loadout Mode Selector */}
          <select
            aria-label="Gear Loadout Mode"
            value={gearMode}
            onChange={(e) => setGearMode(e.target.value as GearLoadoutMode)}
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 8px',
              borderRadius: 5,
              fontSize: UITokens.FONT_SMALL,
              backgroundColor: 'rgba(12, 14, 19, 0.9)',
              color: gearMode === 'neutral' ? UITokens.TEXT : UITokens.ACCENT,
              border: `1px solid ${gearMode === 'neutral' ? UITokens.BORDER : UITokens.ACCENT}`,
            }}
          >
            {GEAR_MODES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.id === 'equipped' ? `${g.label} (${equippedList.length}/10)` : g.label}
              </option>
            ))}
          </select>

          {gearMode === 'forged' && (
            <select
              aria-label="Forged Kit Rarity"
              value={forgedRarity}
              onChange={(e) => setForgedRarity(e.target.value as LootRarity)}
              style={{
                minHeight: UITokens.TOUCH_MIN,
                padding: '0 8px',
                borderRadius: 5,
                fontSize: UITokens.FONT_SMALL,
                backgroundColor: 'rgba(12, 14, 19, 0.9)',
                color: UITokens.TEXT,
                border: `1px solid ${UITokens.BORDER}`,
              }}
            >
              {FORGED_RARITIES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          )}

          {/* Apply Active Overrides Checkbox */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              minHeight: UITokens.TOUCH_MIN,
              fontSize: UITokens.FONT_SMALL,
              color: activeOverridesCount > 0 ? UITokens.ACCENT : UITokens.TEXT_MUTED,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <input
              type="checkbox"
              checked={useOverrides}
              onChange={(e) => setUseOverrides(e.target.checked)}
            />
            Overrides ({activeOverridesCount})
          </label>
        </div>

        {/* Right Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
          <button
            type="button"
            onClick={runSimulation}
            className="dstlv-btn"
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 12px',
              fontSize: UITokens.FONT_SMALL,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              color: '#11131a',
              backgroundColor: UITokens.ACCENT,
              borderColor: UITokens.ACCENT,
            }}
          >
            Run Benchmark
          </button>
          <button
            type="button"
            onClick={() => void handleExport('csv')}
            className="dstlv-btn"
            style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 10px', fontSize: UITokens.FONT_SMALL, whiteSpace: 'nowrap' }}
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void handleExport('json')}
            className="dstlv-btn"
            style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 10px', fontSize: UITokens.FONT_SMALL, whiteSpace: 'nowrap' }}
          >
            Export JSON
          </button>
        </div>
      </div>

      {/* Results Viewport */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {mode === 'duel' &&
          (duelRows ? (
            renderComparisonTable(
              duelRows,
              `Single Duel · Lv.${level} vs ${enemyArchetype}${lastElapsedMs !== null ? ` · ${lastElapsedMs.toFixed(1)} ms` : ''}`,
            )
          ) : (
            <EmptyBenchmarkState
              title="Single Duel Benchmark Ready"
              description={`Runs ${iterations} fixed-timestep (dt=0.05s) duels at Level ${level} against ${enemyArchetype} using neutral StatRegistry baselines.`}
              onRun={runSimulation}
            />
          ))}

        {mode === 'sweep' &&
          (sweepResults ? (
            sweepResults.map((sw) =>
              renderComparisonTable(
                sw.rows,
                `${sw.className} Level Scaling Sweep (Lv.1–50 vs ${sw.enemyArchetype}) · TTK Spread ${sw.ttkSpreadPct.toFixed(1)}%`,
              ),
            )
          ) : (
            <EmptyBenchmarkState
              title="Level 1–50 Scaling Sweep Ready"
              description={`Simulates Levels 1, 5, 10, 20, 30, and 50 (${iterations} fights/level) to verify neutral TTK and win-rate stability.`}
              onRun={runSimulation}
            />
          ))}

        {mode === 'weights' &&
          (sensitivityResult ? (
            renderSensitivityPanel(sensitivityResult)
          ) : (
            <EmptyBenchmarkState
              title="Stat Weight Sensitivity Ready"
              description={`Measures paired +10 Might, Agi, Int, Stam, CritRating, HasteRating, and Armor deltas over ${iterations} fights to derive % DPS and % Survival weights.`}
              onRun={runSimulation}
            />
          ))}
      </div>
    </div>
  );
};

const EmptyBenchmarkState: React.FC<{
  title: string;
  description: string;
  onRun: () => void;
}> = ({ title, description, onRun }) => (
  <div
    style={{
      border: '1px solid rgba(66, 70, 84, 0.5)',
      borderRadius: 6,
      backgroundColor: 'rgba(14, 16, 22, 0.72)',
      padding: 24,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      gap: 10,
      minHeight: 190,
    }}
  >
    <div style={{ fontSize: 14, fontWeight: 700, color: UITokens.TEXT }}>{title}</div>
    <div style={{ fontSize: 12, color: UITokens.TEXT_MUTED, maxWidth: 520, lineHeight: 1.5 }}>
      {description}
    </div>
    <button
      type="button"
      onClick={onRun}
      className="dstlv-btn"
      style={{
        minHeight: UITokens.TOUCH_MIN,
        padding: '0 14px',
        fontSize: UITokens.FONT_SMALL,
        fontWeight: 700,
        color: '#11131a',
        backgroundColor: UITokens.ACCENT,
        borderColor: UITokens.ACCENT,
      }}
    >
      Run Benchmark
    </button>
  </div>
);
