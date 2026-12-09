// Armory (UI v2, no scrolling).
// Gear: Reliquary paper doll (8 skull slots, weapon/offhand plinths), power line -> stats popover,
//       paged 6x3 bag, item inspect popover with Equip/Unequip.
// Forge: selected item on the anvil, stat lines with Reforge (Ley Gems), Enhance, Salvage, paged bag.

import React, { useMemo, useState } from 'react';
import {
  CLASS_ORDER,
  CLASSES,
  ENHANCERS,
  GEAR_SLOTS,
  MAX_PLUS,
  RARITIES,
  RARITY,
  SHOP,
  SLOT_NAMES,
  type ClassId,
  type GearSlot,
  type GearStat,
} from '../data/index';
import {
  enhanceCost,
  meetsLevel,
  REROLL_AFFIX_COST,
  REROLL_ENCHANT_COST,
  REROLL_VALUE_COST,
  salvageValue,
  statRange,
  type GearItem,
} from '../engine/lootAndCraft';
import { classLevel, type SaveData } from '../engine/persistence';
import { enhancedValue, estimateItemPower } from '../engine/statCalc';
import { fmtDelta, fmtStat } from './format';
import { iconFor } from './icons';
import { heroFull } from './CampfireScene';
import { GearIcon, HeroPortrait, UiGlyph } from './OrnateUI';
import { kit } from './screenArt';
import { CURRENCY_ICONS } from './uiTheme';
import { usePaged, V2Button, V2Frame, V2IconButton, V2ItemSquare, V2Pager, V2Popover, V2SkullSlot } from './V2';

export interface ArmoryActions {
  equip: (classId: ClassId, item: GearItem) => void;
  unequip: (classId: ClassId, item: GearItem) => void;
  enhance: (item: GearItem) => void;
  rerollValue: (item: GearItem, statIndex: number) => void;
  rerollAffix: (item: GearItem, statIndex: number) => void;
  rerollEnchant: (item: GearItem) => void;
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
const silhouette = (slot: GearSlot) => kit(SLOT_SIL[slot]) || iconFor(SLOT_SIL[slot]) || iconFor(`slot_${slot}`) || undefined;

/** Reliquary layout (DECISIONS 12-09: 8 slots). */
const LEFT_COL: GearSlot[] = ['helm', 'armor', 'gloves', 'boots'];
const RIGHT_COL: GearSlot[] = ['ring', 'relic'];
const PLINTHS: GearSlot[] = ['weapon', 'offhand'];

const STAT_ORDER: GearStat[] = ['haste', 'attackSpeed', 'mastery', 'crit', 'defense', 'maxHp', 'moveSpeed', 'multicast', 'pull'];

function totals(item: GearItem | null | undefined): Partial<Record<GearStat, number>> {
  const out: Partial<Record<GearStat, number>> = {};
  if (!item) return out;
  for (const s of item.stats) out[s.stat] = (out[s.stat] ?? 0) + enhancedValue(s.value, item.plus);
  return out;
}

type SortMode = 'rarity' | 'slot';

export const ArmoryOverlay: React.FC<{
  save: SaveData;
  classId: ClassId;
  actions: ArmoryActions;
  onSelectClass?: (classId: ClassId) => void;
  onClose?: () => void;
  embedded?: boolean;
  mode?: 'gear' | 'forge';
}> = ({ save, classId, actions, onSelectClass, mode = 'gear' }) => {
  const forge = mode === 'forge';
  const [selId, setSelId] = useState<string | null>(null);
  const [inspect, setInspect] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [sort, setSort] = useState<SortMode>('rarity');
  const eq = save.equipped[classId];
  const lv = classLevel(save, classId);
  const sel = save.inventory.find((i) => i.id === selId) ?? null;
  const equippedIds = new Set(Object.values(eq).filter(Boolean) as string[]);
  const inv = useMemo(() => {
    const r = (it: GearItem) => RARITIES.indexOf(it.rarity);
    return [...save.inventory].sort((a, b) =>
      sort === 'slot'
        ? GEAR_SLOTS.indexOf(a.slot) - GEAR_SLOTS.indexOf(b.slot) || r(b) - r(a) || b.plus - a.plus
        : r(b) - r(a) || b.plus - a.plus,
    );
  }, [save.inventory, sort]);
  const perPage = forge ? 12 : 18;
  const bag = usePaged(inv, perPage);

  const current = sel ? save.inventory.find((i) => i.id === eq[sel.slot]) ?? null : null;
  const deltas = useMemo(() => {
    if (!sel || current?.id === sel.id) return [];
    const a = totals(sel);
    const b = totals(current);
    const keys = new Set([...Object.keys(a), ...Object.keys(b)] as GearStat[]);
    return [...keys].map((k) => ({ stat: k, d: (a[k] ?? 0) - (b[k] ?? 0) })).filter((x) => Math.abs(x.d) > 1e-6);
  }, [sel, current]);

  const sum = useMemo(() => {
    const out: Partial<Record<GearStat, number>> = {};
    for (const slot of GEAR_SLOTS) {
      const t = totals(save.inventory.find((x) => x.id === eq[slot]));
      for (const k in t) out[k as GearStat] = (out[k as GearStat] ?? 0) + (t[k as GearStat] ?? 0);
    }
    return out;
  }, [save.inventory, eq]);
  const power = GEAR_SLOTS.reduce((n, s) => n + estimateItemPower(save.inventory.find((x) => x.id === eq[s]) ?? null), 0);

  const cost = sel ? enhanceCost(sel) : null;
  const canEnhance = !!cost && save.gold >= cost.gold && save.scrap >= cost.scrap;
  const isEquipped = !!sel && equippedIds.has(sel.id);
  const usedElsewhere = (item: GearItem) =>
    (Object.keys(save.equipped) as ClassId[]).some((c) => c !== classId && Object.values(save.equipped[c]).includes(item.id));

  const pick = (it: GearItem) => {
    setSelId(it.id);
    if (!forge) setInspect(true);
  };

  const cycleClass = (dir: number) => {
    if (!onSelectClass) return;
    const i = CLASS_ORDER.indexOf(classId);
    onSelectClass(CLASS_ORDER[(i + dir + CLASS_ORDER.length) % CLASS_ORDER.length]);
  };

  const icon = (it: GearItem) => <GearIcon slot={it.slot} seedKey={it.name + it.rarity} size={40} />;

  const slotEl = (slot: GearSlot) => {
    const it = save.inventory.find((x) => x.id === eq[slot]);
    const sil = silhouette(slot);
    return (
      <V2SkullSlot
        key={slot}
        rarity={it?.rarity ?? null}
        label={SLOT_NAMES[slot]}
        selected={!!it && it.id === selId}
        badge={it && it.plus > 0 ? `+${it.plus}` : undefined}
        onClick={it ? () => pick(it) : undefined}
      >
        {it ? icon(it) : sil ? <img src={sil} alt="" style={{ opacity: 0.35 }} draggable={false} /> : null}
      </V2SkullSlot>
    );
  };

  const nameplate = (
    <V2Frame frame="frame_nameplate_portrait" className="v2-nameplate">
      <span className="v2-np-portrait">
        <HeroPortrait classId={classId} size={40} />
      </span>
      <div className="v2-np-text">
        {onSelectClass && <button type="button" className="v2-np-arrow v2-page-arrow-left" aria-label="Previous hero" onClick={() => cycleClass(-1)} />}
        <div>
          <div className="v2-np-name" style={{ color: CLASSES[classId].color }}>{CLASSES[classId].name}</div>
          <div className="v2-np-sub">{forge ? 'The Forge' : 'The Reliquary'} · gear is shared</div>
        </div>
        <div className="v2-np-right">
          {onSelectClass && <button type="button" className="v2-np-arrow v2-page-arrow-right" aria-label="Next hero" onClick={() => cycleClass(1)} />}
        </div>
      </div>
    </V2Frame>
  );

  const bagHead = (
    <div className="v2-bag-head">
      <span>Bag {save.inventory.length}/{SHOP.inventoryCap}</span>
      <span className="v2-sp" />
      <V2Button tone="dark" onClick={() => setSort(sort === 'rarity' ? 'slot' : 'rarity')}>
        Sort: {sort === 'rarity' ? 'Rarity' : 'Slot'}
      </V2Button>
    </div>
  );

  const bagGrid = (
    <V2Frame frame="frame_window_thin" className="v2-bag">
      <div className="v2-bag-grid">
        {Array.from({ length: perPage }, (_, i) => {
          const it = bag.slice[i];
          if (!it) return <V2ItemSquare key={'e' + i} />;
          return (
            <V2ItemSquare
              key={it.id}
              rarity={it.rarity}
              selected={it.id === selId}
              check={equippedIds.has(it.id)}
              badge={!meetsLevel(it, lv) ? `Lv${it.requiredLevel}` : it.plus > 0 ? `+${it.plus}` : undefined}
              title={meetsLevel(it, lv) ? it.name : `${it.name} (Req. Lv ${it.requiredLevel})`}
              onClick={() => pick(it)}
            >
              {icon(it)}
            </V2ItemSquare>
          );
        })}
      </div>
      <V2Pager page={bag.page} pages={bag.pages} onPage={bag.setPage} />
    </V2Frame>
  );

  const deltaLine = deltas.length > 0 && (
    <div className="sv-deltas">
      <span>{current ? 'vs equipped: ' : 'Slot empty: '}</span>
      {deltas.map((x) => (
        <span key={x.stat} className={x.d >= 0 ? 'up' : 'down'}>
          {fmtDelta(x.stat, x.d)}{' '}
        </span>
      ))}
    </div>
  );

  if (forge) {
    return (
      <div className="v2-armory">
        {nameplate}
        <div className="v2-forge-stage">
          {!sel ? (
            <div className="v2-forge-empty">Pick an item from the bag to enhance, reforge or salvage. Each + adds 10% to every stat.</div>
          ) : (
            <>
              <div className="v2-forge-item">
                <V2ItemSquare rarity={sel.rarity} badge={sel.plus > 0 ? `+${sel.plus}` : undefined}>
                  {icon(sel)}
                </V2ItemSquare>
              </div>
              <div className="v2-forge-name" style={{ color: RARITY[sel.rarity].color }}>
                {sel.name}
                {sel.plus > 0 && ` +${sel.plus}`}
              </div>
              <div className="v2-forge-sub">
                {RARITY[sel.rarity].name} {SLOT_NAMES[sel.slot]} · Pwr {estimateItemPower(sel)}
              </div>
              <div className="v2-forge-lines">
                {sel.stats.map((st, idx) => {
                  const rg = statRange(sel, idx);
                  const pct = rg && rg.max > rg.min ? Math.max(0, Math.min(1, (st.value - rg.min) / (rg.max - rg.min))) : 1;
                  const vCost = REROLL_VALUE_COST[sel.rarity];
                  const aOk = save.gold >= REROLL_AFFIX_COST.gold && save.scrap >= REROLL_AFFIX_COST.scrap;
                  return (
                    <V2Frame key={st.stat + idx} frame="frame_list_row" className="v2-forge-line">
                      <UiGlyph name={st.stat} size={14} />
                      <span className="v2-sp">
                        {fmtStat(st.stat, enhancedValue(st.value, sel.plus))}
                        {rg && (
                          <span className="v2-rollbar" title={`${fmtStat(st.stat, rg.min)} to ${fmtStat(st.stat, rg.max)}`}>
                            <i style={{ width: `${Math.round(pct * 100)}%` }} />
                          </span>
                        )}
                      </span>
                      <V2Button
                        tone="dark"
                        disabled={save.gold < vCost}
                        title={`Reroll value (${vCost} Gold)`}
                        onClick={() => actions.rerollValue(sel, idx)}
                      >
                        # <img src={CURRENCY_ICONS.gold.src} alt="" /> {vCost}
                      </V2Button>
                      <V2Button
                        tone="dark"
                        disabled={!aOk}
                        title={`Reroll affix (${REROLL_AFFIX_COST.gold} Gold + ${REROLL_AFFIX_COST.scrap} Scrap)`}
                        onClick={() => actions.rerollAffix(sel, idx)}
                      >
                        ↻ <img src={CURRENCY_ICONS.scrap.src} alt="" /> {REROLL_AFFIX_COST.scrap}
                      </V2Button>
                    </V2Frame>
                  );
                })}
                {sel.enhancer && ENHANCERS[sel.enhancer] && (
                  <V2Frame frame="frame_list_row" className="v2-forge-line v2-forge-enchant">
                    <span className="v2-sp">
                      <b className="v2-gold">{ENHANCERS[sel.enhancer].name}</b> {ENHANCERS[sel.enhancer].description}
                    </span>
                    <V2Button
                      tone="dark"
                      disabled={save.leyGems < REROLL_ENCHANT_COST.leyGems}
                      title={`Reroll enchant (${REROLL_ENCHANT_COST.leyGems} Ley Gems)`}
                      onClick={() => actions.rerollEnchant(sel)}
                    >
                      ✦ <img src={CURRENCY_ICONS.leyGems.src} alt="" /> {REROLL_ENCHANT_COST.leyGems}
                    </V2Button>
                  </V2Frame>
                )}
              </div>
              <div className="v2-forge-btns">
                <V2Button tone="gold" size="wide" disabled={!canEnhance} onClick={() => actions.enhance(sel)}>
                  {cost ? (
                    <>
                      +{sel.plus + 1} <img src={CURRENCY_ICONS.gold.src} alt="" /> {cost.gold} <img src={CURRENCY_ICONS.scrap.src} alt="" /> {cost.scrap}
                    </>
                  ) : (
                    `Max +${MAX_PLUS}`
                  )}
                </V2Button>
                <V2Button
                  tone="red"
                  size="wide"
                  disabled={isEquipped || usedElsewhere(sel)}
                  onClick={() => {
                    actions.salvage(sel);
                    setSelId(null);
                  }}
                >
                  Salvage +{salvageValue(sel).scrap}
                  {salvageValue(sel).leyGems > 0 && <> <img src={CURRENCY_ICONS.leyGems.src} alt="" /> {salvageValue(sel).leyGems}</>}
                </V2Button>
              </div>
            </>
          )}
        </div>
        {bagHead}
        {bagGrid}
      </div>
    );
  }

  const statKeys = STAT_ORDER.filter((k) => (sum[k] ?? 0) !== 0);

  return (
    <div className="v2-armory">
      {nameplate}
      <div className="v2-doll">
        <div className="v2-doll-art" aria-hidden="true">
          <img key={classId} className="v2-hero-art v2-show-enter" src={heroFull(classId)} alt="" draggable={false} />
        </div>
        <div className="v2-doll-col">{LEFT_COL.map(slotEl)}</div>
        <div className="v2-doll-mid">
          <div className="v2-doll-hero" />
          <div className="v2-doll-plinths">{PLINTHS.map(slotEl)}</div>
        </div>
        <div className="v2-doll-col">{RIGHT_COL.map(slotEl)}</div>
      </div>
      <button type="button" className="v2-power" onClick={() => setShowStats(true)}>
        <span>
          Power <span className="v2-gold">{power}</span>
        </span>
        <em>{statKeys.length ? `${statKeys.length} gear bonuses · tap for stats` : 'No gear bonuses yet'}</em>
      </button>
      {bagHead}
      {bagGrid}

      <V2Popover open={showStats} onClose={() => setShowStats(false)}>
        <div className="v2-pop-head">
          <div className="v2-pop-name v2-gold">Gear Bonuses · {CLASSES[classId].name}</div>
          <V2IconButton className="v2-pop-close" glyph="✕" aria-label="Close" onClick={() => setShowStats(false)} />
        </div>
        {statKeys.length ? (
          <div className="v2-stats-grid">
            {statKeys.map((k) => (
              <span key={k}>
                <UiGlyph name={k} size={13} /> {fmtStat(k, sum[k]!)}
              </span>
            ))}
          </div>
        ) : (
          <div className="v2-muted">Survive a minute in a run for your first drop, or buy an Armory Cache from the Merchant.</div>
        )}
      </V2Popover>

      <V2Popover open={inspect && !!sel} onClose={() => setInspect(false)}>
        {sel && (
          <>
            <div className="v2-pop-head">
              <V2ItemSquare rarity={sel.rarity} badge={sel.plus > 0 ? `+${sel.plus}` : undefined}>
                {icon(sel)}
              </V2ItemSquare>
              <div>
                <div className="v2-pop-name" style={{ color: RARITY[sel.rarity].color }}>
                  {sel.name}
                  {sel.plus > 0 && ` +${sel.plus}`}
                </div>
                <div className="v2-pop-sub">
                  {RARITY[sel.rarity].name} {SLOT_NAMES[sel.slot]} · Pwr {estimateItemPower(sel)}
                  {sel.requiredLevel > 0 && (
                    <span className={`v2-req${meetsLevel(sel, lv) ? '' : ' bad'}`}> · Req. Lv {sel.requiredLevel}</span>
                  )}
                </div>
              </div>
              <V2IconButton className="v2-pop-close" glyph="✕" aria-label="Close" onClick={() => setInspect(false)} />
            </div>
            <div className="v2-stats-grid">
              {sel.stats.map((st, idx) => (
                <span key={st.stat + idx}>
                  <UiGlyph name={st.stat} size={13} /> {fmtStat(st.stat, enhancedValue(st.value, sel.plus))}
                </span>
              ))}
            </div>
            {sel.enhancer && (
              <div className="sv-detail-enh">
                <b>{ENHANCERS[sel.enhancer].name}</b> ({CLASSES[ENHANCERS[sel.enhancer].classId].name}): {ENHANCERS[sel.enhancer].description}
              </div>
            )}
            {deltaLine}
            <div className="v2-pop-btns">
              {isEquipped ? (
                <V2Button tone="dark" size="wide" onClick={() => actions.unequip(classId, sel)}>
                  Unequip
                </V2Button>
              ) : (
                <V2Button
                  tone="gold"
                  size="wide"
                  disabled={!meetsLevel(sel, lv)}
                  onClick={() => {
                    if (!meetsLevel(sel, lv)) return;
                    actions.equip(classId, sel);
                    setInspect(false);
                  }}
                >
                  {meetsLevel(sel, lv) ? 'Equip' : `Req. Lv ${sel.requiredLevel}`}
                </V2Button>
              )}
            </div>
          </>
        )}
      </V2Popover>
    </div>
  );
};
