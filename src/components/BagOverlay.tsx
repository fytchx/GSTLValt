import React, { useState } from 'react';
import { formatItemBonusText, rarityColor, SLOT_LABELS, SLOT_ORDER } from '../engine/loot';
import { EffectRegistry } from '../engine/registry';
import { UITokens } from '../theme/tokens';
import type { ItemInstance, LootSlot, PlayerSnapshot } from '../types/game';

interface BagOverlayProps {
  initialTab?: 'equip' | 'bag';
  player: PlayerSnapshot;
  bag: ItemInstance[];
  equipped: Partial<Record<LootSlot, ItemInstance>>;
  gold: number;
  onEquip: (item: ItemInstance) => void;
  onUnequip: (slot: LootSlot) => void;
  onSetGearTier: (tier: number) => void;
  onClose: () => void;
}

export const BagOverlay: React.FC<BagOverlayProps> = ({
  initialTab = 'equip',
  player,
  bag,
  equipped,
  gold,
  onEquip,
  onUnequip,
  onSetGearTier,
  onClose,
}) => {
  const [tab, setTab] = useState<'equip' | 'bag'>(initialTab);

  const statsCells = [
    ['HP', `${Math.ceil(player.hp)} / ${Math.ceil(player.maxHp)}`, UITokens.TEXT],
    ['ARMOR', `${Math.round(player.stats.armor)}`, UITokens.TEXT],
    ['STRENGTH', `${Math.round(player.stats.strength)}`, UITokens.TEXT],
    ['INTELLECT', `${Math.round(player.stats.intellect)}`, UITokens.TEXT],
    ['HASTE', `${Math.round(player.stats.haste * 100)}%`, UITokens.TEXT],
    ['CRIT', `${Math.round(player.stats.crit_chance * 100)}%`, UITokens.TEXT],
    ['MOVE SPEED', `${Math.round(player.effectiveRunSpeed)} px/s`, UITokens.READY],
    ['WEAPON DPS', `${player.weaponDps.toFixed(1)}`, UITokens.ACCENT],
  ];

  return (
    <div
      style={{
        position: 'absolute',
        left: 24,
        top: 110,
        width: 672,
        height: 690,
        backgroundColor: 'rgba(13, 14, 19, 0.76)',
        backdropFilter: 'blur(7px)',
        border: `1.5px solid rgba(217, 153, 71, 0.55)`,
        borderRadius: UITokens.RADIUS_LG,
        padding: '14px 18px',
        zIndex: 55,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            onClick={() => setTab('equip')}
            style={{
              height: 36,
              padding: '0 14px',
              backgroundColor: tab === 'equip' ? 'rgba(217, 153, 71, 0.2)' : 'rgba(30, 32, 42, 0.65)',
              border: `1px solid ${tab === 'equip' ? UITokens.ACCENT : UITokens.BORDER}`,
              borderRadius: 8,
              color: tab === 'equip' ? UITokens.ACCENT : UITokens.TEXT_MUTED,
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Equipment & Stats
          </button>
          <button
            type="button"
            onClick={() => setTab('bag')}
            style={{
              height: 36,
              padding: '0 14px',
              backgroundColor: tab === 'bag' ? 'rgba(217, 153, 71, 0.2)' : 'rgba(30, 32, 42, 0.65)',
              border: `1px solid ${tab === 'bag' ? UITokens.ACCENT : UITokens.BORDER}`,
              borderRadius: 8,
              color: tab === 'bag' ? UITokens.ACCENT : UITokens.TEXT_MUTED,
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Bag ({bag.length})
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: UITokens.ACCENT,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {gold} Gold
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 40,
              height: 36,
              backgroundColor: 'rgba(37, 38, 47, 0.78)',
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: UITokens.RADIUS_SM,
              color: UITokens.TEXT,
              fontSize: 15,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>
      </div>

      {tab === 'equip' ? (
        <div style={{ flex: 1, overflowY: 'auto', marginTop: 12, paddingRight: 4 }}>
          {/* Tucked Combat Stats */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '6px 12px',
            }}
          >
            {statsCells.map(([label, value, color]) => (
              <div
                key={label}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: 'rgba(26, 28, 36, 0.62)',
                  border: '1px solid rgba(66, 70, 84, 0.4)',
                  borderRadius: 6,
                  padding: '4px 12px',
                  height: 30,
                }}
              >
                <span style={{ fontSize: 11, color: UITokens.TEXT_MUTED }}>{label}</span>
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {value}
                </span>
              </div>
            ))}
          </div>

          {/* Cosmetic Tier */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 14,
              marginBottom: 8,
            }}
          >
            <span style={{ fontSize: 12, fontWeight: 700, color: UITokens.TEXT_MUTED }}>
              10-Slot Loadout · Tier {player.gearTier}
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {[1, 2, 3].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onSetGearTier(t)}
                  style={{
                    padding: '4px 12px',
                    fontSize: 12,
                    fontWeight: 700,
                    backgroundColor:
                      player.gearTier === t
                        ? 'rgba(217, 153, 71, 0.24)'
                        : 'rgba(30, 32, 42, 0.7)',
                    border: `1px solid ${player.gearTier === t ? UITokens.ACCENT : UITokens.BORDER}`,
                    borderRadius: 6,
                    color: player.gearTier === t ? UITokens.ACCENT : UITokens.TEXT_MUTED,
                    cursor: 'pointer',
                  }}
                >
                  Tier {t}
                </button>
              ))}
            </div>
          </div>

          {/* All 10 Slots */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {SLOT_ORDER.map((slot) => {
              const item = equipped[slot];
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={!item}
                  onClick={() => item && onUnequip(slot)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: 'rgba(26, 28, 36, 0.62)',
                    border: '1px solid rgba(66, 70, 84, 0.45)',
                    borderRadius: 8,
                    padding: '6px 12px',
                    minHeight: 38,
                    cursor: item ? 'pointer' : 'default',
                    textAlign: 'left',
                    width: '100%',
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 700, color: UITokens.TEXT_MUTED, width: 100 }}>
                    {SLOT_LABELS[slot]}
                  </span>
                  {item ? (
                    <>
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: rarityColor(item.rarity),
                          flex: 1,
                        }}
                      >
                        {item.display_name}
                      </span>
                      <span style={{ fontSize: 11, color: UITokens.TEXT_MUTED }}>
                        {formatItemBonusText(item)}
                      </span>
                    </>
                  ) : (
                    <span style={{ fontSize: 12, color: UITokens.TEXT_DIM, flex: 1 }}>
                      Empty slot
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          style={{
            marginTop: 12,
            flex: 1,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            paddingRight: 4,
          }}
        >
          {bag.length === 0 ? (
            <div style={{ fontSize: 14, color: UITokens.TEXT_MUTED, padding: '20px 4px' }}>
              Bag is empty — defeat enemies or spawn test items from Dev to collect loot across all 10 slots.
            </div>
          ) : (
            bag.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onEquip(item)}
                style={{
                  minHeight: 54,
                  padding: '8px 14px',
                  backgroundColor: 'rgba(28, 30, 38, 0.72)',
                  border: `1px solid ${UITokens.BORDER}`,
                  borderRadius: UITokens.RADIUS_SM,
                  textAlign: 'left',
                  cursor: 'pointer',
                  flexShrink: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: rarityColor(item.rarity) }}>
                    {item.display_name}
                  </span>
                  <span style={{ fontSize: 11, color: UITokens.TEXT_MUTED }}>
                    {SLOT_LABELS[item.slot]} · Tap to equip
                  </span>
                </div>
                <div style={{ fontSize: 12, color: UITokens.TEXT_MUTED }}>
                  {formatItemBonusText(item)}
                  {item.onHitSpellId &&
                    ` · Proc: ${EffectRegistry[item.attachedEffectIds?.[0] ?? '']?.name ?? item.onHitSpellId}`}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};
