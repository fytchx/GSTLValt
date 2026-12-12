// Armory (UI v2, 3x3 Reliquary paperdoll + Forge Overhaul, no scrolling).
// Gear: 3x3 Reliquary (left: helm/armor/gloves, center plinths: ring1/relic/ring2, right: weapon/offhand/boots),
//       power line -> stats popover, paged 6x3 bag with Auto-Salvage filter, inspect popover with Ring 1/2 comparison.
// Forge: selected item on the anvil with 5 Scrap+Gold actions (Salvage, Reroll Values, Reroll Affix, Enhance, Attune).

import React, { useEffect, useMemo, useState } from 'react';
import {
  CLASSES,
  ENHANCERS,
  GEAR_SLOTS,
  MAX_PLUS,
  RARITIES,
  RARITY,
  SHOP,
  SLOT_NAMES,
  WEAPON_ARCHETYPES,
  type ClassId,
  type GearSlot,
  type GearStat,
  type Rarity,
} from '../data/index';
import {
  allowedEquipmentFor,
  attuneCost,
  canEquipItem,
  enhanceCost,
  isOffhandLocked,
  rerollAffixCost,
  rerollValuesCost,
  salvageValue,
  statRange,
  type GearItem,
  type LootFilterConfig,
} from '../engine/lootAndCraft';
import { type SaveData } from '../engine/persistence';
import { enhancedValue, estimateItemPower } from '../engine/statCalc';
import { fmtBaseDelta, fmtBaseStat, fmtDelta, fmtStat } from './format';
import { iconFor } from './icons';
import { heroFull } from './CampfireScene';
import { GearIcon, UiGlyph } from './OrnateUI';
import { ClassSelectorBar } from './ClassSelectorBar';
import { kit } from './screenArt';
import { CURRENCY_ICONS } from './uiTheme';
import { V2Button, V2Frame, V2IconButton, V2ItemSquare, V2Popover, V2SkullSlot } from './V2';

export interface ArmoryActions {
  equip: (classId: ClassId, item: GearItem, targetSlot?: GearSlot, specIds?: string[]) => void;
  unequip: (classId: ClassId, item: GearItem) => void;
  enhance: (item: GearItem) => void;
  rerollValues: (item: GearItem) => void;
  rerollAffix: (item: GearItem, statIndex: number) => void;
  attune: (item: GearItem, targetClassId: ClassId) => void;
  salvage: (item: GearItem) => void;
  setLootFilter: (filter: LootFilterConfig) => void;
  buyCache: (classId: ClassId) => GearItem | null;
}

const SLOT_SIL: Record<GearSlot, string> = {
  weapon: 'sil_weapon',
  offhand: 'slotOffhand',
  helm: 'sil_helm',
  armor: 'sil_armor',
  gloves: 'slotGloves',
  boots: 'sil_boots',
  ring1: 'sil_ring',
  ring2: 'sil_ring',
  relic: 'sil_relic',
};
const silhouette = (slot: GearSlot) => kit(SLOT_SIL[slot]) || iconFor(SLOT_SIL[slot]) || iconFor(`slot_${slot}`) || undefined;

/** 3x3 Reliquary layout: 3 left armor, 3 center plinths below hero, 3 right combat/mobility. */
const LEFT_COL: GearSlot[] = ['helm', 'armor', 'gloves'];
const PLINTHS: GearSlot[] = ['ring1', 'relic', 'ring2'];
const RIGHT_COL: GearSlot[] = ['weapon', 'offhand', 'boots'];

const STAT_ORDER: GearStat[] = ['haste', 'critChance', 'critDamage', 'multicast', 'aoeRange', 'elementDamage', 'armorPct', 'maxHp', 'moveSpeed', 'regenPct', 'resist', 'thorns', 'lifeOnKill'];

const FILTER_CYCLE: LootFilterConfig[] = [
  { enabled: false, minRarity: 'common' },
  { enabled: true, minRarity: 'uncommon' },
  { enabled: true, minRarity: 'rare' },
  { enabled: true, minRarity: 'epic' },
  { enabled: true, minRarity: 'legendary' },
];

function filterLabel(filter?: LootFilterConfig): string {
  if (!filter?.enabled) return 'Filter: Off';
  const map: Record<Rarity, string> = {
    common: 'Filter: Off',
    uncommon: 'Keep: Unc+',
    rare: 'Keep: Rare+',
    epic: 'Keep: Epic+',
    legendary: 'Keep: Leg',
  };
  return map[filter.minRarity] ?? 'Filter: Off';
}

function nextFilter(cur?: LootFilterConfig): LootFilterConfig {
  if (!cur?.enabled) return FILTER_CYCLE[1];
  const idx = FILTER_CYCLE.findIndex((f) => f.enabled && f.minRarity === cur.minRarity);
  return FILTER_CYCLE[(idx + 1) % FILTER_CYCLE.length];
}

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
  specIds?: string[];
  actions: ArmoryActions;
  onSelectClass?: (classId: ClassId) => void;
  onClose?: () => void;
  embedded?: boolean;
  mode?: 'gear' | 'forge';
}> = ({ save, classId, specIds = [], actions, onSelectClass, mode = 'gear' }) => {
  const forge = mode === 'forge';
  const [selId, setSelId] = useState<string | null>(null);
  const [inspect, setInspect] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [sort, setSort] = useState<SortMode>('rarity');
  const [ringTarget, setRingTarget] = useState<'ring1' | 'ring2'>('ring1');
  const [weaponTarget, setWeaponTarget] = useState<'weapon' | 'offhand'>('weapon');

  const eq = save.equipped[classId];
  const sel = save.inventory.find((i) => i.id === selId) ?? null;
  const equippedIds = new Set(Object.values(eq).filter(Boolean) as string[]);
  const mainhandItem = save.inventory.find((x) => x.id === eq.weapon) ?? null;
  const offhandLocked = isOffhandLocked(mainhandItem);
  const equipRules = useMemo(() => allowedEquipmentFor(classId, specIds), [classId, specIds]);

  const inv = useMemo(() => {
    const r = (it: GearItem) => RARITIES.indexOf(it.rarity);
    return [...save.inventory].sort((a, b) =>
      sort === 'slot'
        ? GEAR_SLOTS.indexOf(a.slot) - GEAR_SLOTS.indexOf(b.slot) || r(b) - r(a) || b.plus - a.plus
        : r(b) - r(a) || b.plus - a.plus,
    );
  }, [save.inventory, sort]);
  const cells = Math.max(forge ? 12 : 18, Math.ceil(inv.length / 6) * 6);

  const isEquipped = !!sel && equippedIds.has(sel.id);
  const isRingSel = !!sel && (sel.slot === 'ring1' || sel.slot === 'ring2');
  const canDualWieldSel =
    !!sel &&
    !isEquipped &&
    sel.slot === 'weapon' &&
    equipRules.allowDualWield &&
    !offhandLocked &&
    !!sel.weaponType &&
    !WEAPON_ARCHETYPES[sel.weaponType]?.isTwoHanded;

  // Reset default comparison target when picking a new unequipped ring or weapon
  useEffect(() => {
    if (!sel || isEquipped) return;
    if (sel.slot === 'ring1' || sel.slot === 'ring2') {
      const r1 = save.inventory.find((i) => i.id === eq.ring1) ?? null;
      const r2 = save.inventory.find((i) => i.id === eq.ring2) ?? null;
      const p1 = estimateItemPower(r1);
      const p2 = estimateItemPower(r2);
      setRingTarget(p1 <= p2 ? 'ring1' : 'ring2');
    } else if (sel.slot === 'weapon') {
      setWeaponTarget('weapon');
    }
  }, [sel?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const targetSlot: GearSlot | null = !sel
    ? null
    : isRingSel && !isEquipped
      ? ringTarget
      : canDualWieldSel
        ? weaponTarget
        : sel.slot;

  const current = targetSlot ? save.inventory.find((i) => i.id === eq[targetSlot]) ?? null : null;

  const deltas = useMemo(() => {
    if (!sel || current?.id === sel.id) return [];
    const a = totals(sel);
    const b = totals(current);
    const keys = new Set([...Object.keys(a), ...Object.keys(b)] as GearStat[]);
    return [...keys].map((k) => ({ stat: k, d: (a[k] ?? 0) - (b[k] ?? 0) })).filter((x) => Math.abs(x.d) > 1e-6);
  }, [sel, current]);

  const baseArmorDelta = sel && current?.id !== sel.id
    ? (sel.baseArmor ? enhancedValue(sel.baseArmor, sel.plus) : 0) - (current?.baseArmor ? enhancedValue(current.baseArmor, current.plus) : 0)
    : 0;
  const baseWpDelta = sel && current?.id !== sel.id
    ? (sel.baseWeaponPower ? enhancedValue(sel.baseWeaponPower, sel.plus) : 0) - (current?.baseWeaponPower ? enhancedValue(current.baseWeaponPower, current.plus) : 0)
    : 0;

  const sum = useMemo(() => {
    const out: Partial<Record<GearStat, number>> = {};
    let totalArmor = 0;
    let totalWeaponPower = 0;
    for (const slot of GEAR_SLOTS) {
      const item = save.inventory.find((x) => x.id === eq[slot]);
      if (!item) continue;
      if (item.baseArmor) totalArmor += enhancedValue(item.baseArmor, item.plus);
      if (item.baseWeaponPower) {
        const mul = slot === 'offhand' && item.weaponType ? 0.6 : 1;
        totalWeaponPower += enhancedValue(item.baseWeaponPower, item.plus) * mul;
      }
      const t = totals(item);
      for (const k in t) out[k as GearStat] = (out[k as GearStat] ?? 0) + (t[k as GearStat] ?? 0);
    }
    return { stats: out, totalArmor: Math.round(totalArmor), totalWeaponPower: Math.round(totalWeaponPower) };
  }, [save.inventory, eq]);

  const power = GEAR_SLOTS.reduce((n, s) => n + estimateItemPower(save.inventory.find((x) => x.id === eq[s]) ?? null), 0);

  const cost = sel ? enhanceCost(sel) : null;
  const canEnhance = !!cost && save.gold >= cost.gold && save.scrap >= cost.scrap;
  const usedElsewhere = (item: GearItem) =>
    (Object.keys(save.equipped) as ClassId[]).some((c) => c !== classId && Object.values(save.equipped[c]).includes(item.id));
  const selEquippable = !!sel && (targetSlot === 'offhand'
    ? !offhandLocked && canEquipItem(classId, { ...sel, slot: 'offhand' }, specIds)
    : canEquipItem(classId, sel, specIds));

  const pick = (it: GearItem) => {
    setSelId(it.id);
    if (!forge) setInspect(true);
  };

  const icon = (it: GearItem) => (
    <GearIcon
      slot={it.slot}
      seedKey={it.name + it.rarity}
      armorFamily={it.armorFamily}
      weaponType={it.weaponType}
      offhandType={it.offhandType}
      size={40}
    />
  );

  const slotEl = (slot: GearSlot) => {
    const locked = slot === 'offhand' && offhandLocked;
    const it = locked ? undefined : save.inventory.find((x) => x.id === eq[slot]);
    const sil = locked ? iconFor('slotLocked') || silhouette(slot) : silhouette(slot);
    return (
      <V2SkullSlot
        key={slot}
        rarity={it?.rarity ?? null}
        label={locked ? '2H Locked' : SLOT_NAMES[slot]}
        selected={!!it && it.id === selId}
        locked={locked}
        badge={locked ? '🔒' : it && it.plus > 0 ? `+${it.plus}` : undefined}
        onClick={it ? () => pick(it) : undefined}
      >
        {it ? icon(it) : sil ? <img src={sil} alt="" style={{ opacity: locked ? 0.5 : 0.35 }} draggable={false} /> : null}
      </V2SkullSlot>
    );
  };

  const nameplate = (
    <V2Frame frame="frame_window_thin" className="mn-selector-panel">
      {onSelectClass && (
        <ClassSelectorBar
          save={save}
          selectedClassId={classId}
          onSelectClass={onSelectClass}
          compact
        />
      )}
      <div className="mn-selector-meta">
        <b style={{ color: CLASSES[classId].color }}>{CLASSES[classId].name}</b>
        <span className="mn-selector-sub">{forge ? 'The Forge' : 'The Reliquary'} · gear is shared</span>
      </div>
    </V2Frame>
  );

  const bagHead = (
    <div className="v2-bag-head">
      <span>Bag {save.inventory.length}/{SHOP.inventoryCap}</span>
      <span className="v2-sp" />
      <V2Button
        tone={save.lootFilter?.enabled ? 'gold' : 'dark'}
        title="Auto-salvage drops below selected rarity"
        onClick={() => actions.setLootFilter(nextFilter(save.lootFilter))}
      >
        {filterLabel(save.lootFilter)}
      </V2Button>
      <V2Button tone="dark" onClick={() => setSort(sort === 'rarity' ? 'slot' : 'rarity')}>
        Sort: {sort === 'rarity' ? 'Rarity' : 'Slot'}
      </V2Button>
    </div>
  );

  const bagGrid = (
    <div className="v2-bottom-scroll">
    <V2Frame frame="frame_window_thin" className="v2-bag">
      <div className="v2-bag-grid">
        {Array.from({ length: cells }, (_, i) => {
          const it = inv[i];
          if (!it) return <V2ItemSquare key={'e' + i} />;
          const usable = canEquipItem(classId, it, specIds);
          return (
            <V2ItemSquare
              key={it.id}
              rarity={it.rarity}
              selected={it.id === selId}
              check={equippedIds.has(it.id)}
              badge={it.plus > 0 ? `+${it.plus}` : !usable ? '✕' : undefined}
              title={usable ? it.name : `${it.name} (Incompatible with ${CLASSES[classId].name})`}
              onClick={() => pick(it)}
            >
              {icon(it)}
            </V2ItemSquare>
          );
        })}
      </div>
    </V2Frame>
    </div>
  );

  const deltaLine = (deltas.length > 0 || Math.abs(baseArmorDelta) >= 1 || Math.abs(baseWpDelta) >= 1) && (
    <div className="sv-deltas">
      <span>{current ? `vs ${SLOT_NAMES[targetSlot ?? sel!.slot]}: ` : `${SLOT_NAMES[targetSlot ?? sel!.slot]} empty: `}</span>
      {Math.abs(baseArmorDelta) >= 1 && (
        <span className={baseArmorDelta >= 0 ? 'up' : 'down'}>{fmtBaseDelta('armor', baseArmorDelta)} </span>
      )}
      {Math.abs(baseWpDelta) >= 1 && (
        <span className={baseWpDelta >= 0 ? 'up' : 'down'}>{fmtBaseDelta('weaponPower', baseWpDelta)} </span>
      )}
      {deltas.map((x) => (
        <span key={x.stat} className={x.d >= 0 ? 'up' : 'down'}>
          {fmtDelta(x.stat, x.d)}{' '}
        </span>
      ))}
    </div>
  );

  if (forge) {
    const valCost = sel ? rerollValuesCost(sel) : null;
    const valOk = !!valCost && save.scrap >= valCost.scrap && save.gold >= valCost.gold;
    const afxCost = sel ? rerollAffixCost(sel) : null;
    const afxOk = !!afxCost && save.scrap >= afxCost.scrap && save.gold >= afxCost.gold;
    const attCost = sel && sel.rarity === 'legendary' ? attuneCost(sel) : null;
    const attOk = !!attCost && save.scrap >= attCost.scrap && save.gold >= attCost.gold;
    const rerolls = sel?.rerollCount ?? 0;

    return (
      <div className="v2-armory">
        {nameplate}
        <div className="v2-forge-stage">
          {!sel ? (
            <div className="v2-forge-empty">Pick an item from the bag to salvage, reroll values, reroll an affix, enhance, or attune.</div>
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
                {sel.baseArmor ? ` · ${fmtBaseStat('armor', enhancedValue(sel.baseArmor, sel.plus))}` : ''}
                {sel.baseWeaponPower ? ` · ${fmtBaseStat('weaponPower', enhancedValue(sel.baseWeaponPower, sel.plus))}` : ''}
                {rerolls > 0 ? ` · Rerolls ${rerolls} (+${Math.round((Math.pow(1.5, rerolls) - 1) * 100)}%)` : ''}
              </div>
              <div className="v2-forge-lines">
                {sel.stats.map((st, idx) => {
                  const rg = statRange(sel, idx);
                  const pct = rg && rg.max > rg.min ? Math.max(0, Math.min(1, (st.value - rg.min) / (rg.max - rg.min))) : 1;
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
                        disabled={!afxOk}
                        title={`Reroll this affix (${afxCost!.scrap} Scrap + ${afxCost!.gold} Gold)`}
                        onClick={() => actions.rerollAffix(sel, idx)}
                      >
                        <img src="/assets/ui-pixel/icons/forge/forge_reroll_affix.png" alt="" /> <img src={CURRENCY_ICONS.scrap.src} alt="" /> {afxCost!.scrap} <img src={CURRENCY_ICONS.gold.src} alt="" /> {afxCost!.gold}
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
                      disabled={!attOk}
                      title={`Attune Legendary power to ${CLASSES[classId].name} (${attCost!.scrap} Scrap + ${attCost!.gold} Gold)`}
                      onClick={() => actions.attune(sel, classId)}
                    >
                      <img src="/assets/ui-pixel/icons/forge/forge_attune.png" alt="" /> <img src={CURRENCY_ICONS.scrap.src} alt="" /> {attCost!.scrap} <img src={CURRENCY_ICONS.gold.src} alt="" /> {attCost!.gold}
                    </V2Button>
                  </V2Frame>
                )}
              </div>
              <div className="v2-forge-btns">
                <V2Button
                  tone="dark"
                  size="wide"
                  disabled={!valOk}
                  title={`Reroll all affix values (${valCost!.scrap} Scrap + ${valCost!.gold} Gold)`}
                  onClick={() => actions.rerollValues(sel)}
                >
                  <img src="/assets/ui-pixel/icons/forge/forge_reroll_values.png" alt="" /> Values <img src={CURRENCY_ICONS.scrap.src} alt="" /> {valCost!.scrap} <img src={CURRENCY_ICONS.gold.src} alt="" /> {valCost!.gold}
                </V2Button>
                <V2Button tone="gold" size="wide" disabled={!canEnhance} onClick={() => actions.enhance(sel)}>
                  {cost ? (
                    <>
                      <img src="/assets/ui-pixel/icons/forge/forge_enhance.png" alt="" /> +{sel.plus + 1} <img src={CURRENCY_ICONS.scrap.src} alt="" /> {cost.scrap} <img src={CURRENCY_ICONS.gold.src} alt="" /> {cost.gold}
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
                  <img src="/assets/ui-pixel/icons/forge/forge_salvage.png" alt="" /> +{salvageValue(sel).scrap}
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

  const statKeys = STAT_ORDER.filter((k) => (sum.stats[k] ?? 0) !== 0);
  const bonusCount = statKeys.length + (sum.totalArmor > 0 ? 1 : 0) + (sum.totalWeaponPower > 0 ? 1 : 0);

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
        <em>{bonusCount ? `${bonusCount} gear bonuses · tap for stats` : 'No gear bonuses yet'}</em>
      </button>
      {bagHead}
      {bagGrid}

      <V2Popover open={showStats} onClose={() => setShowStats(false)}>
        <div className="v2-pop-head">
          <div className="v2-pop-name v2-gold">Gear Bonuses · {CLASSES[classId].name}</div>
          <V2IconButton className="v2-pop-close" glyph="✕" aria-label="Close" onClick={() => setShowStats(false)} />
        </div>
        {bonusCount ? (
          <div className="v2-stats-grid">
            {sum.totalArmor > 0 && (
              <span>
                <UiGlyph name="armor" size={13} /> {fmtBaseStat('armor', sum.totalArmor)}
              </span>
            )}
            {sum.totalWeaponPower > 0 && (
              <span>
                <UiGlyph name="weaponPower" size={13} /> {fmtBaseStat('weaponPower', sum.totalWeaponPower)}
              </span>
            )}
            {statKeys.map((k) => (
              <span key={k}>
                <UiGlyph name={k} size={13} /> {fmtStat(k, sum.stats[k]!)}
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
                </div>
              </div>
              <V2IconButton className="v2-pop-close" glyph="✕" aria-label="Close" onClick={() => setInspect(false)} />
            </div>

            {isRingSel && !isEquipped && (
              <div className="v2-slot-toggle">
                <span>Compare / Equip:</span>
                <V2Button tone={ringTarget === 'ring1' ? 'gold' : 'dark'} onClick={() => setRingTarget('ring1')}>
                  Ring 1
                </V2Button>
                <V2Button tone={ringTarget === 'ring2' ? 'gold' : 'dark'} onClick={() => setRingTarget('ring2')}>
                  Ring 2
                </V2Button>
              </div>
            )}

            {canDualWieldSel && (
              <div className="v2-slot-toggle">
                <span>Equip Slot:</span>
                <V2Button tone={weaponTarget === 'weapon' ? 'gold' : 'dark'} onClick={() => setWeaponTarget('weapon')}>
                  Mainhand
                </V2Button>
                <V2Button tone={weaponTarget === 'offhand' ? 'gold' : 'dark'} onClick={() => setWeaponTarget('offhand')}>
                  Offhand (60%)
                </V2Button>
              </div>
            )}

            <div className="v2-stats-grid">
              {sel.baseArmor ? (
                <span>
                  <UiGlyph name="armor" size={13} /> {fmtBaseStat('armor', enhancedValue(sel.baseArmor, sel.plus))}
                </span>
              ) : null}
              {sel.baseWeaponPower ? (
                <span>
                  <UiGlyph name="weaponPower" size={13} /> {fmtBaseStat('weaponPower', enhancedValue(sel.baseWeaponPower, sel.plus))}
                </span>
              ) : null}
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
                  disabled={!selEquippable}
                  onClick={() => {
                    if (!selEquippable) return;
                    actions.equip(classId, sel, targetSlot ?? sel.slot, specIds);
                    setInspect(false);
                  }}
                >
                  {selEquippable
                    ? isRingSel
                      ? `Equip ${SLOT_NAMES[ringTarget]}`
                      : canDualWieldSel && weaponTarget === 'offhand'
                        ? 'Equip Offhand'
                        : 'Equip'
                    : targetSlot === 'offhand' && offhandLocked
                      ? 'Offhand Locked (2H)'
                      : `Cannot Equip (${CLASSES[classId].name})`}
                </V2Button>
              )}
            </div>
          </>
        )}
      </V2Popover>
    </div>
  );
};
