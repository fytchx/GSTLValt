import React, { useMemo, useState } from 'react';
import {
  filterEligibleAffixes,
  forgeModularItem,
  forgeModularKitForClass,
  formatItemBonusText,
  rarityColor,
  rarityLabel,
  SLOT_LABELS,
  SLOT_ORDER,
} from '../engine/loot';
import { BaseItemRegistry, UniqueRegistry } from '../engine/registry';
import { GameSimulation } from '../engine/simulation';
import { UITokens } from '../theme/tokens';
import type { LootRarity, LootSlot } from '../types/game';

interface ItemForgeTabProps {
  sim: GameSimulation;
  onForceRefresh: () => void;
  onToast: (msg: string) => void;
}

const RARITIES: LootRarity[] = ['normal', 'magic', 'rare', 'epic', 'unique'];

export const ItemForgeTab: React.FC<ItemForgeTabProps> = ({ sim, onForceRefresh, onToast }) => {
  const [slot, setSlot] = useState<LootSlot>('main_hand');
  const [rarity, setRarity] = useState<LootRarity>('rare');
  const [iLevel, setILevel] = useState<number>(Math.max(1, sim.level));
  const [seed, setSeed] = useState<number>(4242);
  const [hybridOverride, setHybridOverride] = useState<boolean>(false);

  const slotBases = useMemo(
    () => Object.values(BaseItemRegistry).filter((b) => b.slot === slot),
    [slot],
  );
  const slotUniques = useMemo(
    () => Object.values(UniqueRegistry).filter((u) => u.slot === slot),
    [slot],
  );

  const [baseItemId, setBaseItemId] = useState<string>(slotBases[0]?.id ?? 'base_longsword');
  const [uniqueId, setUniqueId] = useState<string>(slotUniques[0]?.id ?? '');

  const activeBaseId = slotBases.some((b) => b.id === baseItemId)
    ? baseItemId
    : slotBases[0]?.id ?? 'base_longsword';
  const activeUniqueId =
    rarity === 'unique'
      ? slotUniques.some((u) => u.id === uniqueId)
        ? uniqueId
        : slotUniques[0]?.id ?? ''
      : '';

  const previewItem = useMemo(
    () =>
      forgeModularItem({
        slot,
        baseItemId: activeBaseId,
        uniqueId: rarity === 'unique' && activeUniqueId ? activeUniqueId : undefined,
        iLevel,
        rarity,
        seed,
        hybridSpecOverride: hybridOverride,
        instanceSeq: 9000 + (seed % 1000),
      }),
    [activeBaseId, activeUniqueId, hybridOverride, iLevel, rarity, seed, slot],
  );

  const activeBase = BaseItemRegistry[activeBaseId];
  const eligibleAffixCount = activeBase
    ? filterEligibleAffixes(activeBase.tags, hybridOverride).length
    : 0;
  const budgetPct =
    previewItem.budgetMax && previewItem.budgetMax > 0
      ? Math.min(100, Math.round(((previewItem.budgetUsed ?? 0) / previewItem.budgetMax) * 100))
      : 100;

  return (
    <div
      style={{
        flex: 1,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        paddingRight: 4,
      }}
    >
      {/* Top Selectors */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.TEXT_MUTED }}>Slot</span>
          <select
            value={slot}
            onChange={(e) => {
              const nextSlot = e.target.value as LootSlot;
              setSlot(nextSlot);
              const firstBase = Object.values(BaseItemRegistry).find((b) => b.slot === nextSlot);
              if (firstBase) setBaseItemId(firstBase.id);
              const firstUniq = Object.values(UniqueRegistry).find((u) => u.slot === nextSlot);
              setUniqueId(firstUniq?.id ?? '');
            }}
            style={{
              minHeight: UITokens.TOUCH_MIN,
              backgroundColor: 'rgba(18, 20, 27, 0.92)',
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: 6,
              color: UITokens.TEXT,
              padding: '0 8px',
              fontSize: UITokens.FONT_SMALL,
              fontWeight: 700,
            }}
          >
            {SLOT_ORDER.map((s) => (
              <option key={s} value={s}>
                {SLOT_LABELS[s]}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.TEXT_MUTED }}>
            {rarity === 'unique' ? 'Unique Blueprint' : 'Base Item'}
          </span>
          {rarity === 'unique' ? (
            <select
              value={activeUniqueId}
              onChange={(e) => setUniqueId(e.target.value)}
              style={{
                minHeight: UITokens.TOUCH_MIN,
                backgroundColor: 'rgba(18, 20, 27, 0.92)',
                border: `1px solid #ff8b3d`,
                borderRadius: 6,
                color: '#ff8b3d',
                padding: '0 8px',
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
              }}
            >
              {(slotUniques.length > 0 ? slotUniques : Object.values(UniqueRegistry)).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({SLOT_LABELS[u.slot]})
                </option>
              ))}
            </select>
          ) : (
            <select
              value={activeBaseId}
              onChange={(e) => setBaseItemId(e.target.value)}
              style={{
                minHeight: UITokens.TOUCH_MIN,
                backgroundColor: 'rgba(18, 20, 27, 0.92)',
                border: `1px solid ${UITokens.BORDER}`,
                borderRadius: 6,
                color: UITokens.TEXT,
                padding: '0 8px',
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
              }}
            >
              {slotBases.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </label>
      </div>

      {/* Rarity Buttons */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {RARITIES.map((r) => {
          const active = rarity === r;
          const rCol = rarityColor(r);
          return (
            <button
              key={r}
              type="button"
              onClick={() => setRarity(r)}
              style={{
                flex: '1 1 56px',
                minHeight: UITokens.TOUCH_MIN,
                borderRadius: 6,
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                backgroundColor: active ? 'rgba(217, 153, 71, 0.16)' : 'rgba(24, 26, 34, 0.72)',
                border: `1px solid ${active ? rCol : UITokens.BORDER}`,
                color: active ? rCol : UITokens.TEXT_MUTED,
                cursor: 'pointer',
              }}
            >
              {rarityLabel(r)}
            </button>
          );
        })}
      </div>

      {/* iLevel, Seed & Hybrid-Spec Override */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.TEXT_MUTED }}>
            <span>Item Level</span>
            <span style={{ color: UITokens.ACCENT, fontVariantNumeric: 'tabular-nums' }}>{iLevel}</span>
          </div>
          <input
            type="range"
            min={1}
            max={50}
            step={1}
            value={iLevel}
            onChange={(e) => setILevel(Number(e.target.value))}
            style={{ accentColor: UITokens.ACCENT }}
          />
        </label>

        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <label style={{ flex: 1, minWidth: 110, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.TEXT_MUTED }}>Seed</span>
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(Math.max(1, Number(e.target.value) || 1))}
              style={{
                width: '100%',
                minHeight: UITokens.TOUCH_MIN,
                backgroundColor: 'rgba(10, 11, 16, 0.85)',
                border: `1px solid ${UITokens.BORDER}`,
                borderRadius: 6,
                color: UITokens.TEXT,
                padding: '0 8px',
                fontSize: UITokens.FONT_SMALL,
                fontVariantNumeric: 'tabular-nums',
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => setSeed(Math.floor(1000 + Math.random() * 89000))}
            className="dstlv-btn"
            style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL, whiteSpace: 'nowrap' }}
          >
            Reroll
          </button>
          <button
            type="button"
            onClick={() => setHybridOverride((v) => !v)}
            className="dstlv-btn"
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 10px',
              fontSize: UITokens.FONT_SMALL,
              whiteSpace: 'nowrap',
              borderColor: hybridOverride ? UITokens.ACCENT : UITokens.BORDER,
              color: hybridOverride ? UITokens.ACCENT : UITokens.TEXT_MUTED,
            }}
          >
            Hybrid: {hybridOverride ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Live Preview Card (Single-level elevation) */}
      <div
        style={{
          backgroundColor: 'rgba(20, 22, 29, 0.88)',
          border: `1px solid ${rarityColor(previewItem.rarity)}`,
          borderRadius: 8,
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: rarityColor(previewItem.rarity) }}>
            {previewItem.display_name}
          </span>
          <span style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED, fontVariantNumeric: 'tabular-nums' }}>
            {SLOT_LABELS[previewItem.slot]} · iLvl {previewItem.iLevel} · {rarityLabel(previewItem.rarity)}
          </span>
        </div>

        {/* iLevel Budget Gauge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED, whiteSpace: 'nowrap' }}>
            iLevel Budget
          </span>
          <div
            style={{
              flex: 1,
              height: 6,
              backgroundColor: '#101218',
              borderRadius: 3,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${budgetPct}%`,
                height: '100%',
                backgroundColor: rarityColor(previewItem.rarity),
              }}
            />
          </div>
          <span style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT, fontVariantNumeric: 'tabular-nums' }}>
            {previewItem.budgetUsed ?? 0} / {previewItem.budgetMax ?? 0}
          </span>
        </div>

        <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT, fontVariantNumeric: 'tabular-nums' }}>
          {formatItemBonusText(previewItem)}
        </div>

        {previewItem.affixes && previewItem.affixes.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, borderTop: `1px solid rgba(66,70,84,0.35)`, paddingTop: 6 }}>
            {previewItem.affixes.map((af, idx) => (
              <div
                key={`${af.affixId}-${idx}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: UITokens.FONT_SMALL,
                  color: UITokens.TEXT_MUTED,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span>
                  [{af.kind === 'prefix' ? 'Prefix' : 'Suffix'}] {af.name} ({af.statId.replace('stat_', '')})
                </span>
                <span style={{ color: UITokens.ACCENT }}>
                  +{af.value < 1 ? `${Math.round(af.value * 100)}%` : af.value} ({af.budgetCost} pts)
                </span>
              </div>
            ))}
          </div>
        )}

        {previewItem.uniqueHook && (
          <div style={{ fontSize: UITokens.FONT_SMALL, color: '#ff8b3d', borderTop: `1px solid rgba(255,139,61,0.35)`, paddingTop: 6 }}>
            {previewItem.uniqueHook.description}
          </div>
        )}

        <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_DIM }}>
          Tags: {(previewItem.tags ?? []).join(' · ')} · Eligible Pool: {eligibleAffixCount} affixes
        </div>
      </div>

      {/* Forge Action Row */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => {
            sim.bag.push(structuredClone(previewItem));
            onForceRefresh();
            onToast(`Forged ${previewItem.display_name} to Bag.`);
          }}
          className="dstlv-btn"
          style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL }}
        >
          Forge to Bag
        </button>
        <button
          type="button"
          onClick={() => {
            sim.equipItem(structuredClone(previewItem));
            onForceRefresh();
            onToast(`Forged and equipped ${previewItem.display_name}.`);
          }}
          className="dstlv-btn"
          style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL, color: UITokens.ACCENT, borderColor: UITokens.ACCENT }}
        >
          Forge & Equip
        </button>
        <button
          type="button"
          onClick={() => {
            const kit = forgeModularKitForClass(
              sim.spec.classId || sim.spec.id,
              iLevel,
              rarity,
              seed,
              rarity === 'unique' || rarity === 'epic',
            );
            for (const item of kit) {
              sim.equipItem(item);
            }
            onForceRefresh();
            onToast(`Equipped 10-slot iLvl ${iLevel} ${rarityLabel(rarity)} kit for ${sim.spec.display_name}.`);
          }}
          className="dstlv-btn"
          style={{ minHeight: UITokens.TOUCH_MIN, padding: '0 12px', fontSize: UITokens.FONT_SMALL, color: UITokens.READY }}
        >
          Equip 10-Slot iLvl {iLevel} Kit
        </button>
      </div>
    </div>
  );
};
