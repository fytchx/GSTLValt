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
import { CurrencyIcon, GearIcon, OrnatePanel, SpritePreview, UiGlyph } from './OrnateUI';

export interface ArmoryActions {
  equip: (classId: ClassId, item: GearItem) => void;
  unequip: (classId: ClassId, item: GearItem) => void;
  enhance: (item: GearItem) => void;
  reforge?: (item: GearItem, statIndex: number) => void;
  salvage: (item: GearItem) => void;
  buyCache: (classId: ClassId) => GearItem | null;
}

const SLOT_ICONS: Record<GearSlot, string> = {
  weapon: 'slot_sword',
  helm: 'slot_helm',
  armor: 'slot_chest',
  boots: 'winged_boot',
  relic: 'slot_amulet',
  ring: 'slot_ring',
};

function totals(item: GearItem | null | undefined): Partial<Record<GearStat, number>> {
  const out: Partial<Record<GearStat, number>> = {};
  if (!item) return out;
  for (const s of item.stats) out[s.stat] = (out[s.stat] ?? 0) + enhancedValue(s.value, item.plus);
  return out;
}

const ItemCard: React.FC<{
  item: GearItem;
  selected?: boolean;
  equippedHere?: boolean;
  onClick?: () => void;
}> = ({ item, selected, equippedHere, onClick }) => {
  const r = RARITY[item.rarity];
  return (
    <button
      className={`sv-item${selected ? ' on' : ''}`}
      style={{ '--sv-rarity-color': r.color } as React.CSSProperties}
      onClick={onClick}
    >
      <div className="sv-item-icon-box" style={{ borderColor: r.color }}>
        <GearIcon slot={item.slot} seedKey={item.name + item.rarity} size={26} />
      </div>
      <div className="sv-item-copy">
        <span className="sv-item-name" style={{ color: r.color }}>
          {item.name}
          {item.plus > 0 && ` +${item.plus}`}
          {equippedHere && <em> E</em>}
        </span>
        <span className="sv-item-meta">
          {r.name} {SLOT_NAMES[item.slot]}
        </span>
      </div>
    </button>
  );
};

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

      {onSelectClass && (
        <div className="sv-seg sv-seg-tight" role="tablist" aria-label="Armory Class">
          {CLASS_ORDER.map((id) => (
            <button
              key={id}
              role="tab"
              aria-selected={id === classId}
              className={id === classId ? 'on' : ''}
              onClick={() => onSelectClass(id)}
            >
              {CLASSES[id].name}
            </button>
          ))}
        </div>
      )}

      <OrnatePanel className="sv-armory-slots-panel" simpleCorners>
        <div className="sv-paperdoll">
          <div className="sv-paperdoll-col">
            {(['weapon', 'helm', 'armor'] as GearSlot[]).map((slot) => {
              const it = save.inventory.find((i) => i.id === eq[slot]);
              return (
                <div key={slot} className="sv-slot">
                  <div className="sv-slot-label">{SLOT_NAMES[slot]}</div>
                  {it ? (
                    <ItemCard item={it} selected={it.id === selId} onClick={() => setSelId(it.id)} />
                  ) : (
                    <div className="sv-slot-empty">
                      <UiGlyph name={SLOT_ICONS[slot]} size={18} className="sv-slot-empty-icon" />
                      <span>Empty</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="sv-paperdoll-hero">
            <SpritePreview sheet={classId} size={92} glowColor={CLASSES[classId].color} />
            <div className="sv-paperdoll-name">{CLASSES[classId].name}</div>
          </div>
          <div className="sv-paperdoll-col">
            {(['boots', 'relic', 'ring'] as GearSlot[]).map((slot) => {
              const it = save.inventory.find((i) => i.id === eq[slot]);
              return (
                <div key={slot} className="sv-slot">
                  <div className="sv-slot-label">{SLOT_NAMES[slot]}</div>
                  {it ? (
                    <ItemCard item={it} selected={it.id === selId} onClick={() => setSelId(it.id)} />
                  ) : (
                    <div className="sv-slot-empty">
                      <UiGlyph name={SLOT_ICONS[slot]} size={18} className="sv-slot-empty-icon" />
                      <span>Empty</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </OrnatePanel>

      {sel && (
        <OrnatePanel className="sv-detail" accentColor={RARITY[sel.rarity].color} simpleCorners>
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
        </OrnatePanel>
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

      <div className="sv-inv">
        {inv.length === 0 && (
          <div className="sv-empty-card">
            No gear yet. Survive at least 1:00 in a run for a drop, or forge an Armory Cache above.
          </div>
        )}
        {inv.map((it) => (
          <ItemCard
            key={it.id}
            item={it}
            selected={it.id === selId}
            equippedHere={equippedIds.has(it.id)}
            onClick={() => setSelId(it.id)}
          />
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
