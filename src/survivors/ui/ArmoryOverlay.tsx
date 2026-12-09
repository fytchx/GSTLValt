// Armory: 4 equipped slots for the chosen class, inventory, compare deltas,
// Equip / Enhance (Gold + Scrap) / Salvage (-> Scrap), and Armory Caches.

import React, { useMemo, useState } from 'react';
import {
  CLASSES,
  CLASS_ORDER,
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
import { enhancedValue } from '../engine/statCalc';
import { fmtDelta, fmtStat } from './format';
import { CurrencyIcon, GearIcon, SpritePreview, UiGlyph } from './OrnateUI';
import { kit, kitBg } from './screenArt';
import { ClassCrests } from './SkillTreeModal';

export interface ArmoryActions {
  equip: (classId: ClassId, item: GearItem) => void;
  unequip: (classId: ClassId, item: GearItem) => void;
  enhance: (item: GearItem) => void;
  reforge?: (item: GearItem, statIndex: number) => void;
  salvage: (item: GearItem) => void;
  buyCache: (classId: ClassId) => GearItem | null;
}

/** Empty-slot silhouette per gear slot (ui/kit/screens/sil_*.png). */
const SLOT_SIL: Record<GearSlot, string> = {
  weapon: 'sil_weapon',
  helm: 'sil_helm',
  armor: 'sil_armor',
  boots: 'sil_boots',
  relic: 'sil_relic',
  ring: 'sil_ring',
};

function totals(item: GearItem | null | undefined): Partial<Record<GearStat, number>> {
  const out: Partial<Record<GearStat, number>> = {};
  if (!item) return out;
  for (const s of item.stats) out[s.stat] = (out[s.stat] ?? 0) + enhancedValue(s.value, item.plus);
  return out;
}

/** One square: an equipped slot on the paper doll or a bag cell. */
const ItemSquare: React.FC<{
  item?: GearItem | null;
  slot?: GearSlot;
  kind: 'slot' | 'bag';
  selected?: boolean;
  equipped?: boolean;
  onClick?: () => void;
}> = ({ item, slot, kind, selected, equipped, onClick }) => {
  const r = item ? RARITY[item.rarity] : null;
  return (
    <button
      className={`sv-sq sv-sq-${kind}${item ? ' has' : ''}${selected ? ' on' : ''}${item ? ' r-' + item.rarity : ''}`}
      style={{ '--sv-rarity-color': r?.color ?? 'transparent', backgroundImage: kitBg(kind === 'slot' ? 'slotM' : 'bagCell') } as React.CSSProperties}
      onClick={onClick}
      disabled={!onClick}
      aria-label={item ? item.name : slot ? SLOT_NAMES[slot] + ' (empty)' : 'Empty'}
    >
      {item ? (
        <GearIcon slot={item.slot} seedKey={item.name + item.rarity} size={kind === 'slot' ? 34 : 30} className="sv-sq-icon" />
      ) : slot && kit(SLOT_SIL[slot]) ? (
        <img className="sv-sq-sil" src={kit(SLOT_SIL[slot])} alt="" draggable={false} />
      ) : null}
      {item && item.plus > 0 && <span className="sv-sq-plus">+{item.plus}</span>}
      {equipped && <span className="sv-sq-eq">E</span>}
    </button>
  );
};

const STAT_ORDER: GearStat[] = ['haste', 'attackSpeed', 'mastery', 'crit', 'defense', 'maxHp', 'moveSpeed', 'multicast', 'pull'];

export const ArmoryOverlay: React.FC<{
  save: SaveData;
  classId: ClassId;
  actions: ArmoryActions;
  onSelectClass?: (classId: ClassId) => void;
  onClose?: () => void;
  embedded?: boolean;
}> = ({ save, classId, actions, onSelectClass, onClose, embedded = false }) => {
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
    <>
      <div className="sv-section-header">
        <div>
          <h2 className="sv-section-title">Armory · {CLASSES[classId].name}</h2>
          <span className="sv-section-sub">
            Bag {save.inventory.length}/{SHOP.inventoryCap} · Each + adds 10% to all stats
          </span>
        </div>
        {!embedded && onClose && (
          <button className="sv-x" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        )}
      </div>

      {onSelectClass && <ClassCrests classId={classId} onSelect={onSelectClass} />}

      <div className="sv-doll" style={{ backgroundImage: kitBg('doll') }}>
        {GEAR_SLOTS.map((slot, i) => {
          const it = save.inventory.find((x) => x.id === eq[slot]);
          return (
            <div key={slot} className={`sv-doll-slot sv-doll-${i < 3 ? 'l' : 'r'}${i % 3}`}>
              <ItemSquare item={it} slot={slot} kind="slot" selected={!!it && it.id === selId} onClick={it ? () => setSelId(it.id) : undefined} />
              <span className="sv-doll-label">{SLOT_NAMES[slot]}</span>
            </div>
          );
        })}
        <div className="sv-doll-hero">
          <SpritePreview sheet={classId} size={128} glowColor={CLASSES[classId].color} />
        </div>
      </div>

      <div className="sv-statplaque" style={{ borderImageSource: kitBg('statPlaque') }}>
        {(() => {
          const sum: Partial<Record<GearStat, number>> = {};
          for (const slot of GEAR_SLOTS) {
            const t = totals(save.inventory.find((x) => x.id === eq[slot]));
            for (const k in t) sum[k as GearStat] = (sum[k as GearStat] ?? 0) + (t[k as GearStat] ?? 0);
          }
          const keys = STAT_ORDER.filter((k) => (sum[k] ?? 0) !== 0);
          if (!keys.length) return <span className="sv-statplaque-empty">No gear bonuses yet</span>;
          return keys.map((k) => (
            <span key={k} className="sv-statplaque-row">
              <UiGlyph name={k} size={14} /> {fmtStat(k, sum[k]!)}
            </span>
          ));
        })()}
      </div>

      {sel && (
        <div className="sv-detail sv-tooltip" style={{ borderImageSource: kitBg('tooltip'), '--sv-rarity-color': RARITY[sel.rarity].color } as React.CSSProperties}>
          <div className="sv-detail-head">
            <div className="sv-item-icon-box" style={{ borderColor: RARITY[sel.rarity].color }}>
              <GearIcon slot={sel.slot} seedKey={sel.name + sel.rarity} size={28} />
            </div>
            <div>
              <div className="sv-detail-name" style={{ color: RARITY[sel.rarity].color }}>
                {sel.name}
                {sel.plus > 0 && ` +${sel.plus}`}
              </div>
              <div className="sv-detail-sub">
                {RARITY[sel.rarity].name} {SLOT_NAMES[sel.slot]}
              </div>
            </div>
          </div>

          <div className="sv-detail-stats">
            {sel.stats.map((st, idx) => {
              const canReforge = !!actions.reforge && save.gold >= REFORGE_COST.gold && save.scrap >= REFORGE_COST.scrap;
              return (
                <div key={st.stat + idx} className="sv-detail-stat sv-stat-row">
                  <span><UiGlyph name={st.stat} size={16} /> {fmtStat(st.stat, enhancedValue(st.value, sel.plus))}</span>
                  {actions.reforge && (
                    <button
                      className="sv-reforge-btn"
                      title={`Reforge (${REFORGE_COST.gold}G + ${REFORGE_COST.scrap} Scrap)`}
                      disabled={!canReforge}
                      onClick={() => actions.reforge!(sel, idx)}
                    >
                      ↻ {REFORGE_COST.gold}G/{REFORGE_COST.scrap}S
                    </button>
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
                  <img className="sv-cmp" src={kit(x.d >= 0 ? 'cmpUp' : 'cmpDown')} alt="" />
                  {fmtDelta(x.stat, x.d)}{' '}
                </span>
              ))}
            </div>
          )}

          <div className="sv-detail-btns">
            {isEquipped ? (
              <button className="sv-btn" onClick={() => actions.unequip(classId, sel)}>
                Unequip
              </button>
            ) : (
              <button className="sv-btn sv-btn-primary" onClick={() => actions.equip(classId, sel)}>
                Equip
              </button>
            )}
            <button className="sv-btn" disabled={!canEnhance} onClick={() => actions.enhance(sel)}>
              {cost ? (
                <span className="sv-btn-inline">
                  <span>+{sel.plus + 1}</span>
                  <CurrencyIcon kind="gold" size={13} />
                  <span>{cost.gold}</span>
                  <CurrencyIcon kind="scrap" size={13} />
                  <span>{cost.scrap}</span>
                </span>
              ) : (
                `Max +${MAX_PLUS}`
              )}
            </button>
            <button
              className="sv-btn sv-btn-danger"
              disabled={isEquipped || usedElsewhere(sel)}
              onClick={() => {
                actions.salvage(sel);
                setSelId(null);
              }}
            >
              Salvage
            </button>
          </div>
        </div>
      )}

      <div className="sv-cache-bar">
        <button
          className="sv-btn sv-btn-cache"
          disabled={save.gold < SHOP.cacheCost || save.inventory.length >= SHOP.inventoryCap}
          onClick={() => {
            const it = actions.buyCache(classId);
            if (it) {
              setSelId(it.id);
              setNote(`Forged: ${RARITY[it.rarity].name} ${it.name}`);
            }
          }}
        >
          <span className="sv-btn-inline">
            <span>Armory Cache</span>
            <CurrencyIcon kind="gold" size={14} />
            <span>{SHOP.cacheCost}</span>
          </span>
        </button>
        {note && <span className="sv-cache-note">{note}</span>}
      </div>

      <div className="sv-bag-head">
        <span>Bag</span>
        <span>
          {save.inventory.length}/{SHOP.inventoryCap}
        </span>
      </div>
      {inv.length === 0 && (
        <div className="sv-empty-card">No gear yet. Survive at least 1:00 in a run for a drop, or forge an Armory Cache above.</div>
      )}
      <div className="sv-bag" style={{ borderImageSource: kitBg('bagBack') }}>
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
        {Array.from({ length: Math.max(0, Math.min(SHOP.inventoryCap, Math.ceil((inv.length + 1) / 5) * 5) - inv.length) }, (_, i) => (
          <ItemSquare key={'e' + i} kind="bag" />
        ))}
      </div>
      <p className="sv-hint">
        Core stats: {(['haste', 'mastery', 'crit', 'defense'] as GearStat[]).map((k) => GEAR_STATS[k].name).join(' · ')}.
      </p>
    </>
  );

  if (embedded) return <div className="sv-tab-panel">{content}</div>;
  return <div className="sv-overlay">{content}</div>;
};
