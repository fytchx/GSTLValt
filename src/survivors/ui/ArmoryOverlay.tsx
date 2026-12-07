// Armory: 4 equipped slots for the chosen class, inventory, compare deltas,
// Equip / Enhance (Gold + Scrap) / Salvage (-> Scrap), and Armory Caches.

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
  type GearStat,
} from '../data/index';
import { enhanceCost, type GearItem } from '../engine/lootAndCraft';
import type { SaveData } from '../engine/persistence';
import { enhancedValue } from '../engine/statCalc';
import { fmtDelta, fmtStat } from './format';

export interface ArmoryActions {
  equip: (classId: ClassId, item: GearItem) => void;
  unequip: (classId: ClassId, item: GearItem) => void;
  enhance: (item: GearItem) => void;
  salvage: (item: GearItem) => void;
  buyCache: (classId: ClassId) => GearItem | null;
}

function totals(item: GearItem | null | undefined): Partial<Record<GearStat, number>> {
  const out: Partial<Record<GearStat, number>> = {};
  if (!item) return out;
  for (const s of item.stats) out[s.stat] = (out[s.stat] ?? 0) + enhancedValue(s.value, item.plus);
  return out;
}

const ItemCard: React.FC<{ item: GearItem; selected?: boolean; equippedHere?: boolean; onClick?: () => void }> = ({ item, selected, equippedHere, onClick }) => {
  const r = RARITY[item.rarity];
  return (
    <button className={`sv-item${selected ? ' on' : ''}`} style={{ borderColor: r.color }} onClick={onClick}>
      <span className="sv-item-name" style={{ color: r.color }}>
        {item.name}
        {item.plus > 0 && ` +${item.plus}`}
        {equippedHere && <em> E</em>}
      </span>
      <span className="sv-item-meta">{r.name} {SLOT_NAMES[item.slot]}</span>
    </button>
  );
};

export const ArmoryOverlay: React.FC<{
  save: SaveData;
  classId: ClassId;
  actions: ArmoryActions;
  onClose: () => void;
}> = ({ save, classId, actions, onClose }) => {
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

  return (
    <div className="sv-overlay">
      <div className="sv-ov-head">
        <h2>Armory · {CLASSES[classId].name}</h2>
        <button className="sv-x" aria-label="Close" onClick={onClose}>✕</button>
      </div>
      <div className="sv-wallet">
        <span className="sv-cur-gold">● {save.gold}</span>
        <span className="sv-cur-scrap">⚙ {save.scrap}</span>
        <span className="sv-hint">{save.inventory.length}/{SHOP.inventoryCap}</span>
      </div>

      <div className="sv-slots">
        {GEAR_SLOTS.map((slot) => {
          const it = save.inventory.find((i) => i.id === eq[slot]);
          return (
            <div key={slot} className="sv-slot">
              <div className="sv-slot-label">{SLOT_NAMES[slot]}</div>
              {it ? <ItemCard item={it} selected={it.id === selId} onClick={() => setSelId(it.id)} /> : <div className="sv-slot-empty">Empty</div>}
            </div>
          );
        })}
      </div>

      {sel && (
        <div className="sv-detail" style={{ borderColor: RARITY[sel.rarity].color }}>
          <div className="sv-detail-name" style={{ color: RARITY[sel.rarity].color }}>
            {sel.name}{sel.plus > 0 && ` +${sel.plus}`} <span>{RARITY[sel.rarity].name} {SLOT_NAMES[sel.slot]}</span>
          </div>
          {sel.stats.map((st) => (
            <div key={st.stat} className="sv-detail-stat">{fmtStat(st.stat, enhancedValue(st.value, sel.plus))}</div>
          ))}
          {sel.enhancer && (
            <div className="sv-detail-enh">
              <b>{ENHANCERS[sel.enhancer].name}</b> ({CLASSES[ENHANCERS[sel.enhancer].classId].name}): {ENHANCERS[sel.enhancer].description}
            </div>
          )}
          {deltas.length > 0 && (
            <div className="sv-deltas">
              {current ? 'vs equipped: ' : 'Slot empty: '}
              {deltas.map((x) => (
                <span key={x.stat} className={x.d >= 0 ? 'up' : 'down'}>{fmtDelta(x.stat, x.d)} </span>
              ))}
            </div>
          )}
          <div className="sv-detail-btns">
            {isEquipped ? (
              <button className="sv-btn" onClick={() => actions.unequip(classId, sel)}>Unequip</button>
            ) : (
              <button className="sv-btn sv-btn-primary" onClick={() => actions.equip(classId, sel)}>Equip</button>
            )}
            <button className="sv-btn" disabled={!canEnhance} onClick={() => actions.enhance(sel)}>
              {cost ? `+${sel.plus + 1}: ${cost.gold}● ${cost.scrap}⚙` : `Max +${MAX_PLUS}`}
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

      <div className="sv-camp-row">
        <button
          className="sv-btn"
          disabled={save.gold < SHOP.cacheCost || save.inventory.length >= SHOP.inventoryCap}
          onClick={() => {
            const it = actions.buyCache(classId);
            if (it) {
              setSelId(it.id);
              setNote(`Cache: ${RARITY[it.rarity].name} ${it.name}`);
            }
          }}
        >
          Armory Cache {SHOP.cacheCost}●
        </button>
        {note && <span className="sv-hint">{note}</span>}
      </div>

      <div className="sv-inv">
        {inv.length === 0 && <div className="sv-hint">No gear yet. Survive a minute for your first drop, or buy a Cache.</div>}
        {inv.map((it) => (
          <ItemCard key={it.id} item={it} selected={it.id === selId} equippedHere={equippedIds.has(it.id)} onClick={() => setSelId(it.id)} />
        ))}
      </div>
      <p className="sv-hint">Stats: {(['haste', 'mastery', 'crit', 'defense'] as GearStat[]).map((k) => GEAR_STATS[k].name).join(' · ')}. Each + adds 10% to every stat.</p>
    </div>
  );
};
