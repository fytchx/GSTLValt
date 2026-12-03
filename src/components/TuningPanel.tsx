import React, { useState } from 'react';
import {
  countActiveOverrides,
  EffectRegistry,
  EnemyRegistry,
  ItemRegistry,
  resolveEffect,
  resolveEnemy,
  resolveItemTemplate,
  resolveSpell,
  SpellRegistry,
  StatRegistry,
} from '../engine/registry';
import { GameSimulation, SPAWN_MARKERS } from '../engine/simulation';
import { UITokens } from '../theme/tokens';
import type { OverrideStore, TuningEntry } from '../types/game';
import { BenchmarkTab } from './BenchmarkTab';
import { ItemForgeTab } from './ItemForgeTab';

interface TuningPanelProps {
  simRef: React.MutableRefObject<GameSimulation>;
  onForceRefresh: () => void;
  onClose: () => void;
}

type DevTab = 'registry' | 'spawner' | 'forge' | 'dps' | 'benchmark' | 'json';
type RegistryBucket = 'physics' | 'spells' | 'enemies' | 'effects' | 'stats' | 'items';

const STARTER_TEMPLATE_IDS = [
  'item_iron_broadsword',
  'item_guardian_bulwark',
  'item_helm_guardian',
  'item_chest_guard_guardian',
  'item_legs_guardian',
  'item_cloak_cinder',
  'item_ring_ember',
  'item_ring_iron',
  'item_amulet_ley',
  'item_trinket_brazier',
];

function formatTuningVal(entry: TuningEntry, raw: number): string {
  if (entry.format === 'pct') return `${Math.round(raw * 100)}%`;
  if (entry.format === 'sec') return `${raw.toFixed(2)} s`;
  return `${Math.round(raw)}`;
}

export const TuningPanel: React.FC<TuningPanelProps> = ({
  simRef,
  onForceRefresh,
  onClose,
}) => {
  const [tab, setTab] = useState<DevTab>('registry');
  const [bucket, setBucket] = useState<RegistryBucket>('physics');
  const [search, setSearch] = useState('');
  const [selectedSpellId, setSelectedSpellId] = useState('spell_fireball');
  const [selectedEnemyId, setSelectedEnemyId] = useState('enemy_vault_grunt');
  const [selectedEffectId, setSelectedEffectId] = useState('effect_frost_shield');
  const [selectedItemId, setSelectedItemId] = useState('item_iron_broadsword');
  const [markerId, setMarkerId] = useState<string>('');
  const [toast, setToast] = useState('');
  const [pasteText, setPasteText] = useState<string | null>(null);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [pasteBundle, setPasteBundle] = useState<Partial<OverrideStore> | null>(null);

  const sim = simRef.current;
  const activeCount = countActiveOverrides(sim.overrides);
  const q = search.trim().toLowerCase();

  const showMsg = (msg: string) => setToast(msg);

  const renderNumberControl = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    isDirty: boolean,
    onChange: (val: number) => void,
    unit = '',
  ) => (
    <div
      key={label}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: UITokens.TOUCH_MIN,
        padding: '4px 10px',
        backgroundColor: 'rgba(26, 28, 36, 0.78)',
        border: `1px solid ${isDirty ? 'rgba(217, 153, 71, 0.55)' : 'rgba(66, 70, 84, 0.35)'}`,
        borderRadius: 8,
        gap: 8,
      }}
    >
      <span style={{ flex: 1, minWidth: 0, fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT }}>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          onChange(Number(e.target.value));
          onForceRefresh();
        }}
        style={{ width: 96, flexShrink: 0, accentColor: UITokens.ACCENT }}
      />
      <span
        className="dstlv-mono"
        style={{
          width: 56,
          textAlign: 'right',
          fontSize: UITokens.FONT_SMALL,
          fontWeight: 700,
          flexShrink: 0,
          color: isDirty ? UITokens.ACCENT : UITokens.TEXT_MUTED,
        }}
      >
        {step < 1 ? value.toFixed(2) : Math.round(value)}
        {unit}
      </span>
    </div>
  );

  const handleCopyOverrides = async () => {
    const json = sim.exportOverridesJson();
    try {
      await navigator.clipboard.writeText(json);
      showMsg(`Copied OverrideStore (${activeCount} active overrides).`);
    } catch {
      showMsg(json.slice(0, 110));
    }
  };

  const handleCopyFullReport = async () => {
    const report = {
      specId: sim.spec.id,
      tick: sim.tick,
      dps: sim.getDpsMetrics(),
      overrides: sim.overrides,
    };
    const json = JSON.stringify(report, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      showMsg('Copied full combat telemetry + overrides JSON.');
    } catch {
      showMsg('Clipboard blocked — view JSON inside export tab.');
    }
  };

  const previewPasteJson = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as Partial<OverrideStore>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setPasteError('Root must be an OverrideStore JSON object.');
        setPasteBundle(null);
        return;
      }
      setPasteError(null);
      setPasteBundle(parsed);
    } catch {
      setPasteError('Invalid JSON syntax.');
      setPasteBundle(null);
    }
  };

  const renderRegistryTab = () => {
    const physicsEntries = sim
      .tuningEntries()
      .filter((e) => e.group === 'Movement' || e.group === 'Performance')
      .filter((e) => !q || e.label.toLowerCase().includes(q));

    const spellIds = Object.keys(SpellRegistry).filter(
      (id) => !q || id.includes(q) || SpellRegistry[id].name.toLowerCase().includes(q),
    );
    const enemyIds = Object.keys(EnemyRegistry).filter(
      (id) => !q || id.includes(q) || EnemyRegistry[id].name.toLowerCase().includes(q),
    );
    const effectIds = Object.keys(EffectRegistry).filter(
      (id) => !q || id.includes(q) || EffectRegistry[id].name.toLowerCase().includes(q),
    );
    const itemIds = Object.keys(ItemRegistry).filter(
      (id) => !q || id.includes(q) || ItemRegistry[id].name.toLowerCase().includes(q),
    );

    const activeSpell = resolveSpell(selectedSpellId, null, sim.overrides) ?? resolveSpell(spellIds[0] ?? 'spell_fireball', null, sim.overrides);
    const masterSpell = activeSpell ? SpellRegistry[activeSpell.id] : null;

    const activeEnemy = resolveEnemy(selectedEnemyId, sim.overrides) ?? resolveEnemy(enemyIds[0] ?? 'enemy_vault_grunt', sim.overrides);
    const masterEnemy = activeEnemy ? EnemyRegistry[activeEnemy.id] : null;

    const activeEffect = resolveEffect(selectedEffectId, sim.overrides) ?? resolveEffect(effectIds[0] ?? 'effect_frost_shield', sim.overrides);
    const masterEffect = activeEffect ? EffectRegistry[activeEffect.id] : null;

    const activeItem = resolveItemTemplate(selectedItemId, sim.overrides) ?? resolveItemTemplate(itemIds[0] ?? 'item_iron_broadsword', sim.overrides);
    const masterItem = activeItem ? ItemRegistry[activeItem.id] : null;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, minHeight: 0 }}>
        {/* Sub-filters & Search */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {(
            [
              ['physics', 'Physics'],
              ['spells', 'Spells'],
              ['enemies', 'Enemies'],
              ['effects', 'Effects'],
              ['stats', 'Stats'],
              ['items', 'Items'],
            ] as [RegistryBucket, string][]
          ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBucket(id)}
                style={{
                  minHeight: UITokens.TOUCH_MIN,
                  padding: '0 10px',
                  borderRadius: 6,
                  fontSize: UITokens.FONT_SMALL,
                  fontWeight: 700,
                  backgroundColor:
                    bucket === id ? 'rgba(217, 153, 71, 0.24)' : 'rgba(26, 28, 36, 0.75)',
                  border: `1px solid ${bucket === id ? UITokens.ACCENT : UITokens.BORDER}`,
                  color: bucket === id ? UITokens.ACCENT : UITokens.TEXT_MUTED,
                  cursor: 'pointer',
                }}
              >
                {label}
              </button>
            ))}
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter ID / name..."
            style={{
              flex: 1,
              minWidth: 140,
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 10px',
              backgroundColor: 'rgba(10, 11, 16, 0.8)',
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: 6,
              color: UITokens.TEXT,
              fontSize: UITokens.FONT_SMALL,
            }}
          />
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 4 }}>
          {bucket === 'physics' &&
            physicsEntries.map((entry) => {
              const val = entry.get();
              const isDirty = Math.abs(val - entry.defaultValue) > 0.0001;
              return (
                <div
                  key={entry.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: UITokens.TOUCH_MIN,
                    padding: '4px 10px',
                    backgroundColor: 'rgba(26, 28, 36, 0.7)',
                    border: `1px solid ${isDirty ? 'rgba(217, 153, 71, 0.55)' : 'rgba(66, 70, 84, 0.35)'}`,
                    borderRadius: 6,
                    gap: 8,
                  }}
                >
                  <span style={{ flex: 1, minWidth: 0, fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT }}>{entry.label}</span>
                  <input
                    type="range"
                    min={entry.min}
                    max={entry.max}
                    step={entry.step}
                    value={val}
                    onChange={(e) => {
                      sim.setTuningValue(entry.id, Number(e.target.value));
                      onForceRefresh();
                    }}
                    style={{ width: 96, flexShrink: 0, accentColor: UITokens.ACCENT }}
                  />
                  <span
                    style={{
                      width: 60,
                      textAlign: 'right',
                      fontSize: UITokens.FONT_SMALL,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      flexShrink: 0,
                      color: isDirty ? UITokens.ACCENT : UITokens.TEXT_MUTED,
                    }}
                  >
                    {formatTuningVal(entry, val)}
                  </span>
                </div>
              );
            })}

          {bucket === 'spells' && activeSpell && masterSpell && (
            <>
              <select
                value={activeSpell.id}
                onChange={(e) => setSelectedSpellId(e.target.value)}
                style={{
                  minHeight: UITokens.TOUCH_MIN,
                  backgroundColor: 'rgba(18, 20, 27, 0.9)',
                  border: `1px solid ${UITokens.BORDER}`,
                  borderRadius: 6,
                  color: UITokens.TEXT,
                  padding: '0 10px',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {spellIds.map((id) => (
                  <option key={id} value={id}>
                    {SpellRegistry[id].name} ({id})
                  </option>
                ))}
              </select>
              {renderNumberControl('Mana / Rage Cost', activeSpell.cost, 0, 100, 1, activeSpell.cost !== masterSpell.cost, (v) => sim.setSpellOverride(activeSpell.id, 'cost', v))}
              {renderNumberControl('Cast Time (s)', activeSpell.castTime, 0, 3.0, 0.05, Math.abs(activeSpell.castTime - masterSpell.castTime) > 0.001, (v) => sim.setSpellOverride(activeSpell.id, 'castTime', v), ' s')}
              {renderNumberControl('Cooldown (s)', activeSpell.cooldown, 0, 45, 0.25, Math.abs(activeSpell.cooldown - masterSpell.cooldown) > 0.001, (v) => sim.setSpellOverride(activeSpell.id, 'cooldown', v), ' s')}
              {renderNumberControl('Damage Min', activeSpell.damageMin, 0, 250, 1, activeSpell.damageMin !== masterSpell.damageMin, (v) => sim.setSpellOverride(activeSpell.id, 'damageMin', v))}
              {renderNumberControl('Damage Max', activeSpell.damageMax, 0, 350, 1, activeSpell.damageMax !== masterSpell.damageMax, (v) => sim.setSpellOverride(activeSpell.id, 'damageMax', v))}
              {renderNumberControl('Range (tiles)', activeSpell.rangeTiles, 0.5, 16, 0.25, Math.abs(activeSpell.rangeTiles - masterSpell.rangeTiles) > 0.01, (v) => sim.setSpellOverride(activeSpell.id, 'rangeTiles', v))}
              {renderNumberControl('Radius (tiles)', activeSpell.radiusTiles, 0, 10, 0.25, Math.abs(activeSpell.radiusTiles - masterSpell.radiusTiles) > 0.01, (v) => sim.setSpellOverride(activeSpell.id, 'radiusTiles', v))}
              {renderNumberControl('Knockback (px)', activeSpell.knockbackPx, 0, 320, 8, activeSpell.knockbackPx !== masterSpell.knockbackPx, (v) => sim.setSpellOverride(activeSpell.id, 'knockbackPx', v), ' px')}
              <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                {(
                  [
                    ['canCastWhileMoving', 'Move Cast'],
                    ['offGcd', 'Off-GCD'],
                    ['hasteReducesCd', 'Haste CD'],
                    ['consumesAspectPointsForInstant', 'Aspect Instant'],
                  ] as [keyof typeof activeSpell, string][]
                ).map(([field, label]) => {
                  const val = Boolean(activeSpell[field]);
                  return (
                    <button
                      key={String(field)}
                      type="button"
                      onClick={() => {
                        sim.setSpellOverride(activeSpell.id, String(field), !val);
                        onForceRefresh();
                      }}
                      style={{
                        minHeight: UITokens.TOUCH_MIN,
                        padding: '0 10px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 700,
                        backgroundColor: val ? 'rgba(117, 199, 133, 0.2)' : 'rgba(26, 28, 36, 0.7)',
                        border: `1px solid ${val ? UITokens.READY : UITokens.BORDER}`,
                        color: val ? UITokens.READY : UITokens.TEXT_MUTED,
                        cursor: 'pointer',
                      }}
                    >
                      {label}: {val ? 'ON' : 'OFF'}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {bucket === 'enemies' && activeEnemy && masterEnemy && (
            <>
              <select
                value={activeEnemy.id}
                onChange={(e) => setSelectedEnemyId(e.target.value)}
                style={{
                  minHeight: UITokens.TOUCH_MIN,
                  backgroundColor: 'rgba(18, 20, 27, 0.9)',
                  border: `1px solid ${UITokens.BORDER}`,
                  borderRadius: 6,
                  color: UITokens.TEXT,
                  padding: '0 10px',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {enemyIds.map((id) => (
                  <option key={id} value={id}>
                    {EnemyRegistry[id].name} ({id})
                  </option>
                ))}
              </select>
              {renderNumberControl('Max HP', activeEnemy.maxHp, 25, 2500, 10, activeEnemy.maxHp !== masterEnemy.maxHp, (v) => sim.setEnemyOverride(activeEnemy.id, 'maxHp', v))}
              {renderNumberControl('Armor', activeEnemy.armor, 0, 600, 5, activeEnemy.armor !== masterEnemy.armor, (v) => sim.setEnemyOverride(activeEnemy.id, 'armor', v))}
              {renderNumberControl('Move Speed', activeEnemy.moveSpeed, 0, 320, 5, activeEnemy.moveSpeed !== masterEnemy.moveSpeed, (v) => sim.setEnemyOverride(activeEnemy.id, 'moveSpeed', v))}
              {renderNumberControl('Aggro Range', activeEnemy.aggroRange, 0, 900, 16, activeEnemy.aggroRange !== masterEnemy.aggroRange, (v) => sim.setEnemyOverride(activeEnemy.id, 'aggroRange', v), ' px')}
              {renderNumberControl('Attack Range', activeEnemy.attackRange, 32, 700, 8, activeEnemy.attackRange !== masterEnemy.attackRange, (v) => sim.setEnemyOverride(activeEnemy.id, 'attackRange', v), ' px')}
              {renderNumberControl('Cast Time (s)', activeEnemy.castTime, 0.1, 4.0, 0.05, Math.abs(activeEnemy.castTime - masterEnemy.castTime) > 0.01, (v) => sim.setEnemyOverride(activeEnemy.id, 'castTime', v), ' s')}
              {renderNumberControl('Attack Interval', activeEnemy.attackInterval, 0.4, 8.0, 0.1, Math.abs(activeEnemy.attackInterval - masterEnemy.attackInterval) > 0.01, (v) => sim.setEnemyOverride(activeEnemy.id, 'attackInterval', v), ' s')}
            </>
          )}

          {bucket === 'effects' && activeEffect && masterEffect && (
            <>
              <select
                value={activeEffect.id}
                onChange={(e) => setSelectedEffectId(e.target.value)}
                style={{
                  minHeight: UITokens.TOUCH_MIN,
                  backgroundColor: 'rgba(18, 20, 27, 0.9)',
                  border: `1px solid ${UITokens.BORDER}`,
                  borderRadius: 6,
                  color: UITokens.TEXT,
                  padding: '0 10px',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {effectIds.map((id) => (
                  <option key={id} value={id}>
                    {EffectRegistry[id].name} ({id})
                  </option>
                ))}
              </select>
              {renderNumberControl('Duration (s)', activeEffect.duration, 0, 30, 0.5, Math.abs(activeEffect.duration - masterEffect.duration) > 0.01, (v) => sim.setEffectOverride(activeEffect.id, 'duration', v), ' s')}
              {typeof activeEffect.slowAmount === 'number' &&
                renderNumberControl('Slow Amount', activeEffect.slowAmount, 0, 0.85, 0.05, Math.abs(activeEffect.slowAmount - (masterEffect.slowAmount ?? 0)) > 0.01, (v) => sim.setEffectOverride(activeEffect.id, 'slowAmount', v))}
              {typeof activeEffect.absorbPctMaxHp === 'number' &&
                renderNumberControl('Absorb % Max HP', activeEffect.absorbPctMaxHp, 0.05, 1.0, 0.05, Math.abs(activeEffect.absorbPctMaxHp - (masterEffect.absorbPctMaxHp ?? 0)) > 0.01, (v) => sim.setEffectOverride(activeEffect.id, 'absorbPctMaxHp', v))}
              {typeof activeEffect.damageTakenMult === 'number' &&
                renderNumberControl('Damage Taken Mult', activeEffect.damageTakenMult, 0.1, 1.5, 0.05, Math.abs(activeEffect.damageTakenMult - (masterEffect.damageTakenMult ?? 1)) > 0.01, (v) => sim.setEffectOverride(activeEffect.id, 'damageTakenMult', v))}
              {typeof activeEffect.drainPctMaxHpPerSec === 'number' &&
                renderNumberControl('Drain % HP/s', activeEffect.drainPctMaxHpPerSec, 0, 0.1, 0.005, Math.abs(activeEffect.drainPctMaxHpPerSec - (masterEffect.drainPctMaxHpPerSec ?? 0)) > 0.001, (v) => sim.setEffectOverride(activeEffect.id, 'drainPctMaxHpPerSec', v))}
              {typeof activeEffect.procChance === 'number' &&
                renderNumberControl('Proc Chance', activeEffect.procChance, 0, 1, 0.05, Math.abs(activeEffect.procChance - (masterEffect.procChance ?? 0)) > 0.01, (v) => sim.setEffectOverride(activeEffect.id, 'procChance', v))}
            </>
          )}

          {bucket === 'stats' && (
            <>
              {renderNumberControl('Character Level', sim.level, 1, 50, 1, sim.level !== 1, (v) => sim.setLevel(v))}
              {renderNumberControl('Max HP Base', sim.stats.max_hp, 80, 1200, 10, typeof sim.overrides.stats.stat_max_hp === 'number', (v) => sim.setStatOverride('stat_max_hp', v))}
              {renderNumberControl('Armor Base', sim.stats.armor, 0, 400, 4, typeof sim.overrides.stats.stat_armor === 'number', (v) => sim.setStatOverride('stat_armor', v))}
              {renderNumberControl('Strength Base', sim.stats.strength, 0, 200, 2, typeof sim.overrides.stats.stat_strength === 'number', (v) => sim.setStatOverride('stat_strength', v))}
              {renderNumberControl('Intellect Base', sim.stats.intellect, 0, 200, 2, typeof sim.overrides.stats.stat_intellect === 'number', (v) => sim.setStatOverride('stat_intellect', v))}
              {renderNumberControl('Haste Rating', sim.stats.haste, 0, 1.2, 0.02, typeof sim.overrides.stats.stat_haste === 'number', (v) => sim.setStatOverride('stat_haste', v))}
              {renderNumberControl('Crit Chance', sim.stats.crit_chance, 0, 0.9, 0.02, typeof sim.overrides.stats.stat_crit === 'number', (v) => sim.setStatOverride('stat_crit', v))}
              <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED, marginTop: 4 }}>
                Registry Stats Loaded: {Object.keys(StatRegistry).length}
              </div>
            </>
          )}

          {bucket === 'items' && activeItem && masterItem && (
            <>
              <select
                value={activeItem.id}
                onChange={(e) => setSelectedItemId(e.target.value)}
                style={{
                  minHeight: UITokens.TOUCH_MIN,
                  backgroundColor: 'rgba(18, 20, 27, 0.9)',
                  border: `1px solid ${UITokens.BORDER}`,
                  borderRadius: 6,
                  color: UITokens.TEXT,
                  padding: '0 10px',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {itemIds.map((id) => (
                  <option key={id} value={id}>
                    {ItemRegistry[id].name} ({ItemRegistry[id].slot})
                  </option>
                ))}
              </select>
              {renderNumberControl('Weapon DPS Bonus', activeItem.weaponDps, 0, 60, 1, activeItem.weaponDps !== masterItem.weaponDps, (v) => sim.setItemOverride(activeItem.id, 'weaponDps', v))}
              {Object.entries(activeItem.baseStats).map(([statKey, statVal]) =>
                renderNumberControl(
                  `Stat: ${statKey}`,
                  statVal,
                  0,
                  statKey === 'haste' || statKey === 'crit' || statKey === 'move_speed_pct' ? 0.5 : 80,
                  statKey === 'haste' || statKey === 'crit' || statKey === 'move_speed_pct' ? 0.01 : 1,
                  statVal !== (masterItem.baseStats[statKey] ?? 0),
                  (v) => sim.setItemOverride(activeItem.id, `stat:${statKey}`, v),
                ),
              )}
              <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED, marginTop: 4 }}>
                On-Hit Spell: {activeItem.onHitSpellId ?? 'None'} · Effects:{' '}
                {activeItem.attachedEffectIds.join(', ') || 'None'}
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderSpawnerTab = () => (
    <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, paddingRight: 4 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: UITokens.TEXT_MUTED }}>Spawn Marker:</span>
        <select
          value={markerId}
          onChange={(e) => setMarkerId(e.target.value)}
          style={{
            flex: 1,
            minHeight: UITokens.TOUCH_MIN,
            backgroundColor: 'rgba(18, 20, 27, 0.9)',
            border: `1px solid ${UITokens.BORDER}`,
            borderRadius: 6,
            color: UITokens.TEXT,
            padding: '0 8px',
            fontSize: UITokens.FONT_SMALL,
          }}
        >
          <option value="">Auto (Rotate Markers)</option>
          {SPAWN_MARKERS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.id} ({m.onLedge ? 'Ledge' : 'Ground'}, x={m.x})
            </option>
          ))}
        </select>
      </div>

      <div>
        <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.ACCENT, marginBottom: 6 }}>
          SPAWN ENEMY ARCHETYPES
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {Object.values(EnemyRegistry).map((arch) => (
            <button
              key={arch.id}
              type="button"
              onClick={() => {
                const count = sim.spawnArchetype(arch.id, markerId || undefined);
                onForceRefresh();
                showMsg(count > 0 ? `Spawned ${count}x ${arch.name}.` : 'Max live enemy cap reached.');
              }}
              style={{
                minHeight: UITokens.TOUCH_MIN + 6,
                padding: '6px 10px',
                backgroundColor: 'rgba(28, 30, 38, 0.78)',
                border: `1px solid ${UITokens.BORDER}`,
                borderRadius: 8,
                color: UITokens.TEXT,
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <div>{arch.name}{arch.packSize > 1 ? ` (${arch.packSize}x)` : ''}</div>
              <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 500, color: UITokens.TEXT_MUTED }}>
                HP {arch.maxHp} · {arch.behavior}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.ACCENT, marginBottom: 6 }}>
          SANDBOX & TEST LOOT
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              sim.clearNonDummyEnemies();
              onForceRefresh();
              showMsg('Cleared all non-dummy enemies.');
            }}
            className="dstlv-btn"
            style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL }}
          >
            Clear Non-Dummies
          </button>
          <button
            type="button"
            onClick={() => {
              sim.respawnEncounterDefault();
              onForceRefresh();
              showMsg('Reset vestibule encounter.');
            }}
            className="dstlv-btn"
            style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL }}
          >
            Reset Encounter
          </button>
          <button
            type="button"
            onClick={() => {
              sim.teleportNext();
              onForceRefresh();
              showMsg('Teleported to next marker.');
            }}
            className="dstlv-btn"
            style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL }}
          >
            Teleport Marker
          </button>
          <button
            type="button"
            onClick={() => {
              const god = sim.toggleGodMode();
              onForceRefresh();
              showMsg(god ? 'God Mode ON.' : 'God Mode OFF.');
            }}
            className="dstlv-btn"
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 12px',
              fontSize: UITokens.FONT_SMALL,
              borderColor: sim.godMode ? UITokens.DANGER : UITokens.BORDER,
              color: sim.godMode ? UITokens.DANGER : UITokens.TEXT,
            }}
          >
            God Mode: {sim.godMode ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => {
              const item = sim.spawnTestLoot('rare');
              onForceRefresh();
              showMsg(`Rolled ${item.display_name}.`);
            }}
            className="dstlv-btn"
            style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL, color: '#69b3ff' }}
          >
            + Roll Rare Item
          </button>
          <button
            type="button"
            onClick={() => {
              const item = sim.spawnTestLoot('epic');
              onForceRefresh();
              showMsg(`Rolled ${item.display_name}.`);
            }}
            className="dstlv-btn"
            style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL, color: '#d178ff' }}
          >
            + Roll Epic Item
          </button>
          <button
            type="button"
            onClick={() => {
              let equipped = 0;
              for (const tplId of STARTER_TEMPLATE_IDS) {
                if (sim.equipTemplateInSlot(tplId)) equipped += 1;
              }
              onForceRefresh();
              showMsg(`Equipped ${equipped} registry templates across all 10 slots.`);
            }}
            className="dstlv-btn"
            style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL, color: UITokens.ACCENT }}
          >
            Equip Full 10-Slot Kit
          </button>
        </div>
      </div>
    </div>
  );

  const renderDpsTab = () => {
    const dps = sim.getDpsMetrics();
    const total = Math.max(dps.totalDamage, 1);
    return (
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
          {[
            ['ROLLING DPS', dps.rollingDps.toFixed(1), UITokens.ACCENT],
            ['ENCOUNTER DPS', dps.encounterDps.toFixed(1), UITokens.TEXT],
            ['PEAK DPS', dps.peakDps.toFixed(1), UITokens.CRIT],
            ['TOTAL DMG', `${Math.round(dps.totalDamage)}`, UITokens.READY],
          ].map(([lbl, val, col]) => (
            <div
              key={lbl}
              style={{
                backgroundColor: 'rgba(26, 28, 36, 0.72)',
                border: `1px solid ${UITokens.BORDER}`,
                borderRadius: 8,
                padding: '8px 10px',
              }}
            >
              <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.TEXT_MUTED }}>{lbl}</div>
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 800,
                  color: col,
                  fontVariantNumeric: 'tabular-nums',
                  marginTop: 2,
                }}
              >
                {val}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
          <span>
            Elapsed {dps.combatElapsed.toFixed(1)}s · Casts {dps.castsCompleted}/{dps.castsStarted} (Int:{' '}
            {dps.castsInterrupted})
          </span>
          <button
            type="button"
            onClick={() => {
              sim.resetDpsMeter();
              onForceRefresh();
              showMsg('Reset DPS meter.');
            }}
            className="dstlv-btn"
            style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 10px', fontSize: UITokens.FONT_SMALL, flexShrink: 0 }}
          >
            Reset Meter
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1.6fr 0.6fr 0.7fr 0.7fr 0.8fr 0.7fr',
              fontSize: UITokens.FONT_SMALL,
              fontWeight: 700,
              color: UITokens.TEXT_MUTED,
              padding: '0 8px',
            }}
          >
            <span>Spell</span>
            <span style={{ textAlign: 'right' }}>Hits</span>
            <span style={{ textAlign: 'right' }}>Crit%</span>
            <span style={{ textAlign: 'right' }}>Max</span>
            <span style={{ textAlign: 'right' }}>Total</span>
            <span style={{ textAlign: 'right' }}>Share</span>
          </div>
          {dps.breakdown.length === 0 ? (
            <div style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT_DIM, padding: '14px 8px' }}>
              No damage recorded yet — attack an enemy or Dummy to capture spell breakdown.
            </div>
          ) : (
            dps.breakdown.map((row) => {
              const critPct = row.hits > 0 ? Math.round((row.crits / row.hits) * 100) : 0;
              const sharePct = ((row.totalDamage / total) * 100).toFixed(1);
              return (
                <div
                  key={row.spellId}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.6fr 0.6fr 0.7fr 0.7fr 0.8fr 0.7fr',
                    alignItems: 'center',
                    padding: '6px 8px',
                    backgroundColor: 'rgba(26, 28, 36, 0.68)',
                    borderRadius: 6,
                    fontSize: UITokens.FONT_SMALL,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  <span style={{ fontWeight: 700, color: UITokens.TEXT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.spellName}</span>
                  <span style={{ textAlign: 'right', color: UITokens.TEXT_MUTED }}>{row.hits}</span>
                  <span style={{ textAlign: 'right', color: UITokens.CRIT }}>{critPct}%</span>
                  <span style={{ textAlign: 'right', color: UITokens.TEXT_MUTED }}>
                    {Math.round(row.maxHit)}
                  </span>
                  <span style={{ textAlign: 'right', fontWeight: 700, color: UITokens.ACCENT }}>
                    {Math.round(row.totalDamage)}
                  </span>
                  <span style={{ textAlign: 'right', color: UITokens.TEXT_MUTED }}>{sharePct}%</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  const renderJsonTab = () => (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={handleCopyOverrides}
          className="dstlv-btn"
          style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL }}
        >
          Copy Overrides JSON
        </button>
        <button
          type="button"
          onClick={handleCopyFullReport}
          className="dstlv-btn"
          style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL }}
        >
          Copy Telemetry Report
        </button>
        <button
          type="button"
          onClick={() => {
            setPasteText(sim.exportOverridesJson());
            setPasteError(null);
            setPasteBundle(sim.overrides);
          }}
          className="dstlv-btn"
          style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL }}
        >
          Paste / Edit JSON
        </button>
        <button
          type="button"
          onClick={() => {
            sim.resetOverrides();
            onForceRefresh();
            showMsg('Reset all registry & physics overrides to master defaults.');
          }}
          className="dstlv-btn"
          style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL, color: UITokens.DANGER }}
        >
          Reset All Overrides
        </button>
      </div>

      <pre
        style={{
          flex: 1,
          margin: 0,
          padding: 12,
          overflowY: 'auto',
          backgroundColor: 'rgba(9, 10, 14, 0.85)',
          border: `1px solid ${UITokens.BORDER}`,
          borderRadius: 8,
          fontSize: 12,
          color: UITokens.TEXT_MUTED,
          fontFamily: 'monospace',
        }}
      >
        {sim.exportOverridesJson()}
      </pre>
    </div>
  );

  return (
    <div
      style={{
        position: 'absolute',
        inset: 8,
        backgroundColor: 'rgba(13, 14, 19, 0.94)',
        backdropFilter: 'blur(8px)',
        border: `1.5px solid rgba(217, 153, 71, 0.6)`,
        borderRadius: UITokens.RADIUS_LG,
        padding: '12px',
        zIndex: 70,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: UITokens.FONT_TITLE, fontWeight: 700, color: UITokens.TEXT }}>
            Dev Inspector · {activeCount} Overrides
          </div>
          <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
            Lv.{sim.level} {sim.spec.display_name} · Non-mutating Layer
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Dev Inspector"
          style={{
            minWidth: UITokens.TOUCH_MIN,
            minHeight: UITokens.TOUCH_MIN,
            backgroundColor: 'rgba(37, 38, 47, 0.85)',
            border: `1px solid ${UITokens.BORDER}`,
            borderRadius: UITokens.RADIUS_SM,
            color: UITokens.TEXT,
            fontSize: 16,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          ✕
        </button>
      </div>

      {/* Main Tabs */}
      <div style={{ display: 'flex', gap: 6, marginTop: 10, marginBottom: 10, overflowX: 'auto', flexShrink: 0 }}>
        {(
          [
            ['registry', 'Registry'],
            ['spawner', 'Spawner'],
            ['forge', 'Item Forge'],
            ['dps', 'DPS'],
            ['benchmark', 'Benchmark'],
            ['json', 'JSON'],
          ] as [DevTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 10px',
              borderRadius: 8,
              fontSize: UITokens.FONT_SMALL,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              flexShrink: 0,
              backgroundColor: tab === id ? 'rgba(217, 153, 71, 0.22)' : 'rgba(26, 28, 36, 0.8)',
              border: `1px solid ${tab === id ? UITokens.ACCENT : UITokens.BORDER}`,
              color: tab === id ? UITokens.ACCENT : UITokens.TEXT_MUTED,
              cursor: 'pointer',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'registry' && renderRegistryTab()}
      {tab === 'spawner' && renderSpawnerTab()}
      {tab === 'forge' && (
        <ItemForgeTab sim={sim} onForceRefresh={onForceRefresh} onToast={showMsg} />
      )}
      {tab === 'dps' && renderDpsTab()}
      {tab === 'benchmark' && (
        <BenchmarkTab
          overrides={sim.overrides}
          equipped={sim.equipped}
          playerLevel={sim.level}
          onToast={showMsg}
        />
      )}
      {tab === 'json' && renderJsonTab()}

      {toast && (
        <div
          style={{
            fontSize: 12,
            color: UITokens.READY,
            marginTop: 8,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {toast}
        </div>
      )}

      {/* Paste OverrideStore Modal */}
      {pasteText !== null && (
        <div
          style={{
            position: 'absolute',
            inset: 30,
            backgroundColor: 'rgba(13, 15, 20, 0.96)',
            border: `2px solid ${UITokens.ACCENT}`,
            borderRadius: UITokens.RADIUS_LG,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            zIndex: 80,
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 700, color: UITokens.TEXT }}>
            Paste OverrideStore JSON
          </div>
          <textarea
            value={pasteText}
            onChange={(e) => {
              setPasteText(e.target.value);
              previewPasteJson(e.target.value);
            }}
            style={{
              flex: 1,
              backgroundColor: '#090a0e',
              color: UITokens.TEXT,
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: 8,
              padding: 10,
              fontFamily: 'monospace',
              fontSize: 12,
            }}
          />
          {pasteError && <div style={{ fontSize: 12, color: UITokens.DANGER }}>{pasteError}</div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              onClick={() => {
                setPasteText(null);
                setPasteError(null);
              }}
              className="dstlv-btn"
              style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 14px', fontSize: UITokens.FONT_SMALL }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!pasteBundle || Boolean(pasteError)}
              onClick={() => {
                if (!pasteBundle) return;
                sim.applyOverridesBundle(pasteBundle, true);
                setPasteText(null);
                onForceRefresh();
                showMsg('Merged JSON overrides into simulation.');
              }}
              className="dstlv-btn"
              style={{
                minHeight: UITokens.TOUCH_MIN,
                padding: '0 14px',
                fontSize: UITokens.FONT_SMALL,
                color: UITokens.ACCENT,
                borderColor: UITokens.ACCENT,
              }}
            >
              Merge Apply
            </button>
            <button
              type="button"
              disabled={!pasteBundle || Boolean(pasteError)}
              onClick={() => {
                if (!pasteBundle) return;
                sim.applyOverridesBundle(pasteBundle, false);
                setPasteText(null);
                onForceRefresh();
                showMsg('Replaced simulation overrides from JSON.');
              }}
              className="dstlv-btn"
              style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 14px', fontSize: UITokens.FONT_SMALL, color: UITokens.READY }}
            >
              Replace All
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
