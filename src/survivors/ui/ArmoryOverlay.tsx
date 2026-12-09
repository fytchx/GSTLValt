// Armory: 6 equipped slots for the chosen class, inventory, compare deltas,
// Equip / Enhance (Gold + Scrap) / Reforge / Salvage (-> Scrap), and Armory Caches.

import { iconFor } from './icons';
import React, { useMemo, useState } from 'react';
import {
  CLASSES,
  ENHANCERS,
  GEAR_SLOTS,
  GEAR_STATS,
  MAX_PLUS,
  RARITIES,
  RARITY,
  SHOP,
  SLOT_NAMES,
  type ClassId,
  type GearSlot,
  type GearStat,
} from '../data/index';
import { enhanceCost, REFORGE_COST, type GearItem } from '../engine/lootAndCraft';
import type { SaveData } from '../engine/persistence';
import { enhancedValue, estimateItemPower } from '../engine/statCalc';
import { fmtDelta, fmtStat } from './format';
import { GearIcon, SpritePreview, UiGlyph } from './OrnateUI';
import { kit } from './screenArt';
import { ClassCrests } from './SkillTreeModal';
import {
  UiButton,
  UiCard,
  UiDivider,
  UiHeader,
  UiPanel,
  UiSlot,
  UiWindow,
} from './UiPrimitives';
import { CURRENCY_ICONS } from './uiTheme';

export interface ArmoryActions {
  equip: (classId: ClassId, item: GearItem) => void;
  unequip: (classId: ClassId, item: GearItem) => void;
  enhance: (item: GearItem) => void;
  reforge?: (item: GearItem, statIndex: number) => void;
  salvage: (item: GearItem) => void;
  buyCache: (classId: ClassId) => GearItem | null;
}

const SLOT_SIL: Record<GearSlot, string> = {
  weapon: 'sil_weapon',
  offhand: 'slotOffhand',
  helm: 'sil_helm',
  armor: 'sil_armor',
  gloves: 'slotGloves',
  boots: 'sil_boots',
  ring: 'sil_ring',
  relic: 'sil_relic',
};
const silhouette = (slot: GearSlot) => kit(SLOT_SIL[slot]) ?? iconFor(SLOT_SIL[slot]) ?? undefined;

function totals(item: GearItem | null | undefined): Partial<Record<GearStat, number>> {
  const out: Partial<Record<GearStat, number>> = {};
  if (!item) return out;
  for (const s of item.stats) out[s.stat] = (out[s.stat] ?? 0) + enhancedValue(s.value, item.plus);
  return out;
}

const ItemSquare: React.FC<{
  item?: GearItem | null;
  slot?: GearSlot;
  kind: 'slot' | 'bag';
  selected?: boolean;
  equipped?: boolean;
  onClick?: () => void;
}> = ({ item, slot, kind, selected, equipped, onClick }) => (
  <UiSlot
    frame={{ type: 'rarity', rarity: item?.rarity ?? null }}
    size={kind === 'slot' ? 46 : 48}
    badge={equipped ? 'check' : null}
    className={`${selected ? 'ui-slot-active' : ''}`}
    title={item ? `${item.name}${item.plus > 0 ? ` +${item.plus}` : ''}` : slot ? `${SLOT_NAMES[slot]} (empty)` : 'Empty'}
    onClick={onClick}
    disabled={!onClick}
  >
    {item ? (
      <GearIcon slot={item.slot} seedKey={item.name + item.rarity} size={kind === 'slot' ? 30 : 28} />
    ) : slot && silhouette(slot) ? (
      <img src={silhouette(slot)} alt="" draggable={false} style={{ opacity: 0.4 }} />
    ) : null}
    {item && item.plus > 0 && <span className="ui-sq-plus">+{item.plus}</span>}
  </UiSlot>
);

const STAT_ORDER: GearStat[] = ['haste', 'attackSpeed', 'mastery', 'crit', 'defense', 'maxHp', 'moveSpeed', 'multicast', 'pull'];

export const ArmoryOverlay: React.FC<{
  save: SaveData;
  classId: ClassId;
  actions: ArmoryActions;
  onSelectClass?: (classId: ClassId) => void;
  onClose?: () => void;
  embedded?: boolean;
  /** gear: paper doll + equip. forge: enhance, reforge (Ley Embers), salvage. */
  mode?: 'gear' | 'forge';
}> = ({ save, classId, actions, onSelectClass, onClose, embedded = false, mode = 'gear' }) => {
  const forge = mode === 'forge';
  const [selId, setSelId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const eq = save.equipped[classId];
  const sel = save.inventory.find((i) => i.id === selId) ?? null;
  const equippedIds = new Set(Object.values(eq).filter(Boolean) as string[]);
  const inv = useMemo(
    () => [...save.inventory].sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || b.plus - a.plus),
    [save.inventory],
  );

  const current = sel ? save.inventory.find((i) => i.id === eq[sel.slot]) ?? null : null;
  const deltas = useMemo(() => {
    if (!sel || current?.id === sel.id) return [];
    const a = totals(sel);
    const b = totals(current);
    const keys = new Set([...Object.keys(a), ...Object.keys(b)] as GearStat[]);
    return [...keys].map((k) => ({ stat: k, d: (a[k] ?? 0) - (b[k] ?? 0) })).filter((x) => Math.abs(x.d) > 1e-6);
  }, [sel, current]);

  const cost = sel ? enhanceCost(sel) : null;
  const canEnhance = !!cost && save.gold >= cost.gold && save.scrap >= cost.scrap;
  const isEquipped = !!sel && equippedIds.has(sel.id);
  const usedElsewhere = (item: GearItem) =>
    (Object.keys(save.equipped) as ClassId[]).some((c) => c !== classId && Object.values(save.equipped[c]).includes(item.id));

  const content = (
    <UiWindow variant="default" corners="ornateGoldGem" className="ui-subscreen-win">
      <div className="ui-subscreen-head">
        <UiHeader variant="bronze" className="ui-subscreen-banner">{forge ? 'Forge' : `Gear · ${CLASSES[classId].name}`}</UiHeader>
        {!embedded && onClose && <UiButton variant="close" onClick={onClose} aria-label="Close Armory" />}
      </div>
      <div className="ui-subscreen-sub">
        {forge
          ? `Pick an item below · Each + adds 10% to all stats · Reforge costs ${REFORGE_COST.leyEmbers} Ley Ember`
          : `Bag ${save.inventory.length}/${SHOP.inventoryCap} · Gear is shared by every hero`}
      </div>

      {!forge && onSelectClass && <ClassCrests classId={classId} onSelect={onSelectClass} />}

      {/* 8-Slot Paper Doll */}
      {!forge && (
      <UiPanel variant="square" className="ui-armory-doll-panel">
        <div className="ui-armory-doll-grid">
          <div className="ui-armory-col">
            {GEAR_SLOTS.slice(0, 4).map((slot) => {
              const it = save.inventory.find((x) => x.id === eq[slot]);
              return (
                <div key={slot} className="ui-armory-slot-wrap">
                  <ItemSquare item={it} slot={slot} kind="slot" selected={!!it && it.id === selId} onClick={it ? () => setSelId(it.id) : undefined} />
                  <span className="ui-armory-slot-lbl">{SLOT_NAMES[slot]}</span>
                </div>
              );
            })}
          </div>
          <div className="ui-armory-hero-preview">
            <SpritePreview sheet={classId} size={116} glowColor={CLASSES[classId].color} />
          </div>
          <div className="ui-armory-col">
            {GEAR_SLOTS.slice(4, 8).map((slot) => {
              const it = save.inventory.find((x) => x.id === eq[slot]);
              return (
                <div key={slot} className="ui-armory-slot-wrap">
                  <ItemSquare item={it} slot={slot} kind="slot" selected={!!it && it.id === selId} onClick={it ? () => setSelId(it.id) : undefined} />
                  <span className="ui-armory-slot-lbl">{SLOT_NAMES[slot]}</span>
                </div>
              );
            })}
          </div>
        </div>
      </UiPanel>
      )}

      {/* Total Gear Bonuses */}
      {!forge && (
      <UiPanel variant="dark" className="ui-armory-stats-panel">
        {(() => {
          const sum: Partial<Record<GearStat, number>> = {};
          for (const slot of GEAR_SLOTS) {
            const t = totals(save.inventory.find((x) => x.id === eq[slot]));
            for (const k in t) sum[k as GearStat] = (sum[k as GearStat] ?? 0) + (t[k as GearStat] ?? 0);
          }
          const keys = STAT_ORDER.filter((k) => (sum[k] ?? 0) !== 0);
          if (!keys.length) return <span className="ui-qs-empty">No gear bonuses equipped yet</span>;
          return (
            <div className="ui-armory-stat-chips">
              {keys.map((k) => (
                <span key={k} className="sv-statplaque-row">
                  <UiGlyph name={k} size={13} /> {fmtStat(k, sum[k]!)}
                </span>
              ))}
            </div>
          );
        })()}
      </UiPanel>
      )}

      {/* Selected Item Detail */}
      {sel && (
        <UiCard variant="ornate" className="ui-armory-detail">
          <div className="sv-detail-head">
            <UiSlot frame={{ type: 'rarity', rarity: sel.rarity }} size={42}>
              <GearIcon slot={sel.slot} seedKey={sel.name + sel.rarity} size={26} />
            </UiSlot>
            <div>
              <div className="sv-detail-name" style={{ color: RARITY[sel.rarity].color }}>
                {sel.name}
                {sel.plus > 0 && ` +${sel.plus}`}
              </div>
              <div className="sv-detail-sub">
                {RARITY[sel.rarity].name} {SLOT_NAMES[sel.slot]} · Pwr {estimateItemPower(sel)}
              </div>
            </div>
          </div>

          <div className="sv-detail-stats">
            {sel.stats.map((st, idx) => {
              const canReforge = !!actions.reforge && save.leyEmbers >= REFORGE_COST.leyEmbers;
              return (
                <div key={st.stat + idx} className="sv-detail-stat sv-stat-row">
                  <span>
                    <UiGlyph name={st.stat} size={15} /> {fmtStat(st.stat, enhancedValue(st.value, sel.plus))}
                  </span>
                  {forge && actions.reforge && (
                    <UiButton
                      variant="dark"
                      className="ui-reforge-btn"
                      title={`Reforge this line (${REFORGE_COST.leyEmbers} Ley Ember)`}
                      disabled={!canReforge}
                      onClick={() => actions.reforge!(sel, idx)}
                    >
                      <span className="sv-btn-inline">
                        <span>↻</span>
                        <img src={CURRENCY_ICONS.leyEmbers.src} alt="" width={10} height={13} className="ui-px" />
                        <span>{REFORGE_COST.leyEmbers}</span>
                      </span>
                    </UiButton>
                  )}
                </div>
              );
            })}
          </div>

          {sel.enhancer && (
            <div className="sv-detail-enh">
              <b>{ENHANCERS[sel.enhancer].name}</b> ({CLASSES[ENHANCERS[sel.enhancer].classId].name}):{' '}
              {ENHANCERS[sel.enhancer].description}
            </div>
          )}

          {deltas.length > 0 && (
            <div className="sv-deltas">
              <span>{current ? 'vs equipped: ' : 'Slot empty: '}</span>
              {deltas.map((x) => (
                <span key={x.stat} className={x.d >= 0 ? 'up' : 'down'}>
                  {fmtDelta(x.stat, x.d)}{' '}
                </span>
              ))}
            </div>
          )}

          <div className="ui-armory-btn-row">
            {!forge && (isEquipped ? (
              <UiButton variant="dark" onClick={() => actions.unequip(classId, sel)}>
                Unequip
              </UiButton>
            ) : (
              <UiButton variant="gold" onClick={() => actions.equip(classId, sel)}>
                Equip
              </UiButton>
            ))}
            {forge && (
            <UiButton variant="dark" disabled={!canEnhance} onClick={() => actions.enhance(sel)}>
              {cost ? (
                <span className="sv-btn-inline">
                  <span>+{sel.plus + 1}</span>
                  <img src={CURRENCY_ICONS.gold.src} alt="" width={12} height={12} className="ui-px" />
                  <span>{cost.gold}</span>
                  <img src={CURRENCY_ICONS.scrap.src} alt="" width={12} height={12} className="ui-px" />
                  <span>{cost.scrap}</span>
                </span>
              ) : (
                `Max +${MAX_PLUS}`
              )}
            </UiButton>
            )}
            {forge && (
            <UiButton
              variant="red"
              disabled={isEquipped || usedElsewhere(sel)}
              onClick={() => {
                actions.salvage(sel);
                setSelId(null);
              }}
            >
              Salvage
            </UiButton>
            )}
          </div>
        </UiCard>
      )}

      <UiDivider variant="ornateScroll" />

      <div className="sv-bag-head">
        <span>Stash Bag</span>
        <span>
          {save.inventory.length}/{SHOP.inventoryCap}
        </span>
      </div>
      {inv.length === 0 && (
        <UiPanel variant="dark" className="ui-qs-empty">
          No gear yet. Survive at least 1:00 in a run for a drop, or buy an Armory Cache from the Merchant.
        </UiPanel>
      )}
      <UiPanel variant="dark" className="ui-armory-bag-panel">
        <div className="ui-armory-bag-grid">
          {inv.map((it) => (
            <ItemSquare
              key={it.id}
              item={it}
              kind="bag"
              selected={it.id === selId}
              equipped={equippedIds.has(it.id)}
              onClick={() => setSelId(it.id)}
            />
          ))}
          {Array.from(
            { length: Math.max(0, Math.min(SHOP.inventoryCap, Math.ceil((inv.length + 1) / 5) * 5) - inv.length) },
            (_, i) => (
              <ItemSquare key={'e' + i} kind="bag" />
            ),
          )}
        </div>
      </UiPanel>
      <p className="sv-hint">
        Core stats: {(['haste', 'mastery', 'crit', 'defense'] as GearStat[]).map((k) => GEAR_STATS[k].name).join(' · ')}.
      </p>
    </UiWindow>
  );

  if (embedded) return <div className="sv-tab-panel">{content}</div>;
  return <div className="sv-overlay">{content}</div>;
};
