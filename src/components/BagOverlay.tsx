import React, { useMemo, useState } from 'react';
import { GEAR_SETS } from '../data/catalog';
import { slotToUiIcon, statToUiIcon } from '../data/uiIconCatalog';
import {
  formatItemBonusText,
  RARITY_MULTIPLIER,
  rarityColor,
  rarityLabel,
  SLOT_LABELS,
  SLOT_ORDER,
} from '../engine/loot';
import { EffectRegistry } from '../engine/registry';
import { UITokens } from '../theme/tokens';
import type { ItemInstance, LootSlot, PlayerSnapshot } from '../types/game';
import { useLongPressHandlers, useTooltip } from './TooltipProvider';
import { UiIcon } from './UiIcon';

interface BagOverlayProps {
  initialTab?: 'equip' | 'bag';
  player: PlayerSnapshot;
  bag: ItemInstance[];
  equipped: Partial<Record<LootSlot, ItemInstance>>;
  gold: number;
  onEquip: (item: ItemInstance) => void;
  onUnequip: (slot: LootSlot) => void;
  onSalvage: (itemId: string) => void;
  onSetGearTier: (tier: number) => void;
  onClose: () => void;
}

type BagFilter = 'all' | 'weapons' | 'armor' | 'jewelry' | 'rare_plus';
type BagSort = 'newest' | 'rarity' | 'ilevel' | 'slot';

const WEAPON_SLOTS = new Set<LootSlot>(['main_hand', 'off_hand']);
const ARMOR_SLOTS = new Set<LootSlot>(['helm', 'chest', 'legs', 'cloak']);
const JEWELRY_SLOTS = new Set<LootSlot>(['ring_1', 'ring_2', 'amulet', 'trinket']);

function isRarePlus(rarity: ItemInstance['rarity']): boolean {
  return rarity === 'rare' || rarity === 'epic' || rarity === 'unique';
}

export const BagOverlay: React.FC<BagOverlayProps> = ({
  initialTab = 'equip',
  player,
  bag,
  equipped,
  gold,
  onEquip,
  onUnequip,
  onSalvage,
  onSetGearTier,
  onClose,
}) => {
  const { showTooltip } = useTooltip();
  const [tab, setTab] = useState<'equip' | 'bag'>(initialTab);
  const [filter, setFilter] = useState<BagFilter>('all');
  const [sortBy, setSortBy] = useState<BagSort>('newest');

  const statsCells = [
    { id: 'level', label: 'Level', value: `${player.level ?? 1}`, color: UITokens.ACCENT },
    { id: 'max_hp', label: 'Health', value: `${Math.ceil(player.hp)}/${Math.ceil(player.maxHp)}`, color: UITokens.TEXT },
    { id: 'armor', label: 'Armor', value: `${Math.round(player.stats.armor)}`, color: UITokens.TEXT },
    { id: 'strength', label: 'Strength', value: `${Math.round(player.stats.strength)}`, color: UITokens.TEXT },
    { id: 'intellect', label: 'Intellect', value: `${Math.round(player.stats.intellect)}`, color: UITokens.TEXT },
    { id: 'haste', label: 'Haste', value: `${Math.round(player.stats.haste * 100)}%`, color: UITokens.TEXT },
    { id: 'crit', label: 'Crit', value: `${Math.round(player.stats.crit_chance * 100)}%`, color: UITokens.TEXT },
    { id: 'move_speed', label: 'Move', value: `${Math.round(player.effectiveRunSpeed)}`, color: UITokens.READY },
    { id: 'weapon_dps', label: 'Wpn DPS', value: `${player.weaponDps.toFixed(1)}`, color: UITokens.ACCENT },
    {
      id: 'spell_power',
      label: 'SP / WP',
      value: `${Math.round(player.stats.spell_power ?? 0)}/${Math.round(player.stats.weapon_power ?? 0)}`,
      color: UITokens.TEXT,
    },
  ];

  const activeSet = GEAR_SETS[player.specId];
  const equippedSetPieces = ['helm', 'chest', 'legs', 'cloak'].filter(
    (s) => Boolean(equipped[s as LootSlot]),
  ).length;

  const visibleBag = useMemo(() => {
    const filtered = bag.filter((item) => {
      if (filter === 'weapons') return WEAPON_SLOTS.has(item.slot);
      if (filter === 'armor') return ARMOR_SLOTS.has(item.slot);
      if (filter === 'jewelry') return JEWELRY_SLOTS.has(item.slot);
      if (filter === 'rare_plus') return isRarePlus(item.rarity);
      return true;
    });
    const list = [...filtered];
    if (sortBy === 'rarity') {
      list.sort((a, b) => (RARITY_MULTIPLIER[b.rarity] ?? 1) - (RARITY_MULTIPLIER[a.rarity] ?? 1));
    } else if (sortBy === 'ilevel') {
      list.sort((a, b) => (b.iLevel ?? 1) - (a.iLevel ?? 1));
    } else if (sortBy === 'slot') {
      list.sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
    } else {
      list.reverse();
    }
    return list;
  }, [bag, filter, sortBy]);

  const cycleSort = () => {
    const order: BagSort[] = ['newest', 'rarity', 'ilevel', 'slot'];
    setSortBy(order[(order.indexOf(sortBy) + 1) % order.length]);
  };

  return (
    <div
      style={{
        position: 'absolute',
        inset: 8,
        backgroundColor: 'rgba(13, 14, 19, 0.94)',
        backdropFilter: 'blur(8px)',
        border: `1.5px solid rgba(217, 153, 71, 0.55)`,
        borderRadius: UITokens.RADIUS_LG,
        padding: '12px',
        zIndex: 55,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <button
            type="button"
            onClick={() => setTab('equip')}
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 10px',
              backgroundColor: tab === 'equip' ? 'rgba(217, 153, 71, 0.22)' : 'rgba(30, 32, 42, 0.75)',
              border: `1px solid ${tab === 'equip' ? UITokens.ACCENT : UITokens.BORDER}`,
              borderRadius: 8,
              color: tab === 'equip' ? UITokens.ACCENT : UITokens.TEXT_MUTED,
              fontSize: UITokens.FONT_BODY,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <UiIcon name="nav_character" size={16} />
            <span>Character</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('bag')}
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 10px',
              backgroundColor: tab === 'bag' ? 'rgba(217, 153, 71, 0.22)' : 'rgba(30, 32, 42, 0.75)',
              border: `1px solid ${tab === 'bag' ? UITokens.ACCENT : UITokens.BORDER}`,
              borderRadius: 8,
              color: tab === 'bag' ? UITokens.ACCENT : UITokens.TEXT_MUTED,
              fontSize: UITokens.FONT_BODY,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <UiIcon name="nav_inventory" size={16} />
            <span>Bag ({bag.length})</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <span
            className="dstlv-mono"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: UITokens.FONT_SMALL,
              fontWeight: 700,
              color: UITokens.ACCENT,
            }}
          >
            <UiIcon name="gold" size={14} color={UITokens.ACCENT} />
            {gold}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Character and Inventory"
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
      </div>

      <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
        {tab === 'equip'
          ? 'Character · Armor & Relics — Tap or hold any stat or slot for details'
          : 'Inventory · Reliquary — Tap an item to compare, equip, or salvage'}
      </div>

      {tab === 'equip' ? (
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 2 }}>
          {/* Stats Grid with Stencil Icons & Interactive Explanations */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {statsCells.map((st) => (
              <StatRowButton
                key={st.id}
                stat={st}
                onInspect={(el) =>
                  showTooltip(
                    { kind: 'stat', statId: st.id, label: st.label, value: st.value },
                    el,
                  )
                }
              />
            ))}
          </div>

          {/* Gear Set Bonuses */}
          {activeSet && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                backgroundColor: 'rgba(26, 28, 36, 0.72)',
                border: `1px solid rgba(140, 99, 48, 0.45)`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: UITokens.FONT_BODY, fontWeight: 700, color: UITokens.ACCENT }}>
                  {activeSet.name}
                </span>
                <span className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
                  {equippedSetPieces}/4 Armor Slots
                </span>
              </div>
              {activeSet.setBonuses?.map((b) => {
                const active = equippedSetPieces >= b.pieces;
                return (
                  <div
                    key={b.pieces}
                    style={{
                      fontSize: UITokens.FONT_SMALL,
                      color: active ? UITokens.READY : UITokens.TEXT_DIM,
                      marginTop: 4,
                    }}
                  >
                    ({b.pieces}) {b.label}
                  </div>
                );
              })}
            </div>
          )}

          {/* Cosmetic Tier */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.TEXT_MUTED }}>
              10 Equipment Slots · Visual Tier
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {[1, 2, 3].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onSetGearTier(t)}
                  style={{
                    minWidth: 44,
                    minHeight: 44,
                    padding: '0 10px',
                    fontSize: UITokens.FONT_SMALL,
                    fontWeight: 700,
                    backgroundColor:
                      player.gearTier === t ? 'rgba(217, 153, 71, 0.24)' : 'rgba(30, 32, 42, 0.75)',
                    border: `1px solid ${player.gearTier === t ? UITokens.ACCENT : UITokens.BORDER}`,
                    borderRadius: 8,
                    color: player.gearTier === t ? UITokens.ACCENT : UITokens.TEXT_MUTED,
                    cursor: 'pointer',
                  }}
                >
                  T{t}
                </button>
              ))}
            </div>
          </div>

          {/* 10 Equipment Slots with Stencil Slot Icons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {SLOT_ORDER.map((slot) => {
              const item = equipped[slot];
              const col = item ? rarityColor(item.rarity) : UITokens.TEXT_DIM;
              return (
                <EquippedSlotRow
                  key={slot}
                  slot={slot}
                  item={item}
                  color={col}
                  onInspect={(el) => {
                    if (!item) return;
                    showTooltip(
                      {
                        kind: 'item',
                        item,
                        mode: 'equipped',
                        onUnequip: (it) => onUnequip(it.slot),
                      },
                      el,
                    );
                  }}
                />
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {/* Filter + Sort Bar */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {(
              [
                ['all', 'All'],
                ['weapons', 'Weapons'],
                ['armor', 'Armor'],
                ['jewelry', 'Jewelry'],
                ['rare_plus', 'Rare+'],
              ] as [BagFilter, string][]
            ).map(([fId, fLabel]) => (
              <button
                key={fId}
                type="button"
                onClick={() => setFilter(fId)}
                style={{
                  minHeight: 44,
                  padding: '0 10px',
                  borderRadius: 8,
                  fontSize: UITokens.FONT_SMALL,
                  fontWeight: 700,
                  backgroundColor:
                    filter === fId ? 'rgba(217, 153, 71, 0.22)' : 'rgba(28, 30, 38, 0.8)',
                  border: `1px solid ${filter === fId ? UITokens.ACCENT : UITokens.BORDER}`,
                  color: filter === fId ? UITokens.ACCENT : UITokens.TEXT_MUTED,
                  cursor: 'pointer',
                }}
              >
                {fLabel}
              </button>
            ))}

            <button
              type="button"
              onClick={cycleSort}
              style={{
                marginLeft: 'auto',
                minHeight: 44,
                padding: '0 10px',
                borderRadius: 8,
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
                backgroundColor: 'rgba(30, 32, 42, 0.85)',
                border: `1px solid ${UITokens.BORDER}`,
                color: UITokens.TEXT,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <UiIcon name="sort" size={14} />
              <span>Sort: {sortBy === 'ilevel' ? 'iLv' : rarityLabel(sortBy as ItemInstance['rarity'])}</span>
            </button>
          </div>

          {/* 2-Column Inventory Grid */}
          <div style={{ flex: 1, overflowY: 'auto', paddingRight: 2 }}>
            {visibleBag.length === 0 ? (
              <div style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT_MUTED, padding: '16px 4px' }}>
                {bag.length === 0
                  ? 'Inventory is empty — defeat enemies or craft gear with Item Forge in Developer Settings.'
                  : 'No items match the current filter.'}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {visibleBag.map((item) => (
                  <BagGridCard
                    key={item.id}
                    item={item}
                    equippedCompare={equipped[item.slot] ?? null}
                    onInspect={(el) =>
                      showTooltip(
                        {
                          kind: 'item',
                          item,
                          equippedCompare: equipped[item.slot] ?? null,
                          mode: 'bag',
                          onEquip,
                          onSalvage: (it) => onSalvage(it.id),
                        },
                        el,
                      )
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const StatRowButton: React.FC<{
  stat: { id: string; label: string; value: string; color: string };
  onInspect: (el: HTMLElement) => void;
}> = ({ stat, onInspect }) => {
  const lp = useLongPressHandlers({
    onTap: () => {},
    onLongPress: onInspect,
  });
  return (
    <button
      type="button"
      {...lp}
      onClick={(e) => onInspect(e.currentTarget)}
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: 'rgba(26, 28, 36, 0.75)',
        border: '1px solid rgba(66, 70, 84, 0.5)',
        borderRadius: 8,
        padding: '0 10px',
        minHeight: UITokens.TOUCH_MIN,
        cursor: 'pointer',
        gap: 6,
      }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
        <UiIcon name={statToUiIcon(stat.id)} size={15} color={UITokens.ACCENT} />
        {stat.label}
      </span>
      <span className="dstlv-mono" style={{ fontSize: UITokens.FONT_BODY, fontWeight: 700, color: stat.color }}>
        {stat.value}
      </span>
    </button>
  );
};

const EquippedSlotRow: React.FC<{
  slot: LootSlot;
  item?: ItemInstance;
  color: string;
  onInspect: (el: HTMLElement) => void;
}> = ({ slot, item, color, onInspect }) => {
  const lp = useLongPressHandlers({
    onTap: () => {},
    onLongPress: onInspect,
  });
  return (
    <button
      type="button"
      disabled={!item}
      {...(item ? lp : {})}
      onClick={(e) => item && onInspect(e.currentTarget)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        backgroundColor: 'rgba(26, 28, 36, 0.72)',
        border: `1px solid ${item ? `${color}66` : 'rgba(66, 70, 84, 0.45)'}`,
        borderRadius: 8,
        padding: '6px 10px',
        minHeight: UITokens.TOUCH_MIN + 4,
        cursor: item ? 'pointer' : 'default',
        textAlign: 'left',
        width: '100%',
      }}
    >
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 6,
          backgroundColor: 'rgba(16, 18, 24, 0.8)',
          border: `1px solid ${item ? `${color}88` : 'rgba(66,70,84,0.4)'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <UiIcon name={slotToUiIcon(slot)} size={18} color={color} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
          <span
            style={{
              fontSize: UITokens.FONT_BODY,
              fontWeight: 700,
              color: item ? color : UITokens.TEXT_DIM,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {item ? item.display_name : `${SLOT_LABELS[slot]} · Empty`}
          </span>
          {item && (
            <span className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED, flexShrink: 0 }}>
              {SLOT_LABELS[slot]}
            </span>
          )}
        </div>
        {item && (
          <div className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
            {formatItemBonusText(item)}
          </div>
        )}
      </div>
    </button>
  );
};

const BagGridCard: React.FC<{
  item: ItemInstance;
  equippedCompare: ItemInstance | null;
  onInspect: (el: HTMLElement) => void;
}> = ({ item, onInspect }) => {
  const col = rarityColor(item.rarity);
  const effName = item.attachedEffectIds?.[0] ? EffectRegistry[item.attachedEffectIds[0]]?.name : null;
  const lp = useLongPressHandlers({
    onTap: () => {},
    onLongPress: onInspect,
  });

  return (
    <button
      type="button"
      {...lp}
      onClick={(e) => onInspect(e.currentTarget)}
      style={{
        minHeight: 94,
        padding: '10px',
        backgroundColor: 'rgba(26, 28, 36, 0.82)',
        border: `1.5px solid ${col}77`,
        borderRadius: 10,
        textAlign: 'left',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div
          style={{
            width: 30,
            height: 30,
            borderRadius: 6,
            backgroundColor: 'rgba(14, 16, 22, 0.85)',
            border: `1px solid ${col}88`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <UiIcon name={slotToUiIcon(item.slot)} size={17} color={col} />
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontSize: UITokens.FONT_BODY,
              fontWeight: 700,
              color: col,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {item.display_name}
          </div>
          <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
            {SLOT_LABELS[item.slot]} · iLv {item.iLevel ?? 1}
          </div>
        </div>
      </div>

      <div className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
        {formatItemBonusText(item) || rarityLabel(item.rarity)}
        {effName ? ` · ${effName}` : ''}
      </div>
    </button>
  );
};
