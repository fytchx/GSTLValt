import React, { useState } from 'react';
import { resolveSpellIconPath } from '../data/iconCatalog';
import { schoolColor, UITokens } from '../theme/tokens';
import type { AbilityData, PlayerSnapshot } from '../types/game';
import { computeSpellTooltipMetrics, useLongPressHandlers, useTooltip } from './TooltipProvider';
import { UiIcon } from './UiIcon';

export interface SpellPoolEntry {
  group: 'base' | 'aspect' | 'ultimate';
  spellId: string;
  ability: AbilityData;
  unlocked: boolean;
  unlockLevel: number;
  requirement?: string;
  activeSlot: number | null;
}

interface PassivesOverlayProps {
  player: PlayerSnapshot;
  spellPool: SpellPoolEntry[];
  onAssignSlot: (slotIndex: number, spellId: string) => void;
  onResetLoadout: () => void;
  onClose: () => void;
}

const GROUP_META: { id: SpellPoolEntry['group']; title: string }[] = [
  { id: 'base', title: 'BASE SPELLS' },
  { id: 'aspect', title: 'ASPECT SPELLS' },
  { id: 'ultimate', title: 'ULTIMATE · APOTHEOSIS' },
];

export const PassivesOverlay: React.FC<PassivesOverlayProps> = ({
  player,
  spellPool,
  onAssignSlot,
  onResetLoadout,
  onClose,
}) => {
  const { showTooltip } = useTooltip();
  const [selectedSlot, setSelectedSlot] = useState<number>(0);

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
        color: UITokens.TEXT,
        zIndex: 55,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <UiIcon name="nav_powers" size={18} color={UITokens.ACCENT} />
            <span style={{ fontSize: UITokens.FONT_TITLE, fontWeight: 800 }}>
              {player.specName} · Powers
            </span>
          </div>
          <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED, marginTop: 2 }}>
            Litany · {player.aspectPointLabel} ({player.charges}/{player.chargesMax})
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            onClick={onResetLoadout}
            style={{
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 10px',
              backgroundColor: 'rgba(30, 32, 42, 0.85)',
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: 8,
              color: UITokens.TEXT_MUTED,
              fontSize: UITokens.FONT_SMALL,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Reset Slots
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Powers"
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

      {/* 6 Active Hotbar Slot Selector */}
      <div
        style={{
          padding: '8px',
          borderRadius: 10,
          backgroundColor: 'rgba(22, 24, 31, 0.85)',
          border: '1px solid rgba(140, 99, 48, 0.45)',
        }}
      >
        <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.ACCENT, marginBottom: 6 }}>
          Active Hotbar Slots · Tap a slot below, then tap an unlocked spell
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
          {[0, 1, 2, 3, 4, 5].map((slotIdx) => {
            const ab = player.abilities[slotIdx];
            const active = selectedSlot === slotIdx;
            return (
              <button
                key={slotIdx}
                type="button"
                aria-label={`Select Active Slot ${slotIdx + 1}`}
                onClick={() => setSelectedSlot(slotIdx)}
                style={{
                  minHeight: 48,
                  padding: 4,
                  borderRadius: 8,
                  backgroundColor: active ? 'rgba(217, 153, 71, 0.24)' : 'rgba(16, 18, 24, 0.85)',
                  border: `1.5px solid ${active ? UITokens.ACCENT : UITokens.BORDER}`,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                }}
              >
                {ab && (
                  <img
                    src={resolveSpellIconPath(ab.spellId, ab.iconKind)}
                    alt={ab.name}
                    style={{ width: 26, height: 26, borderRadius: 4, objectFit: 'cover' }}
                  />
                )}
                <span className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: active ? UITokens.ACCENT : UITokens.TEXT_MUTED }}>
                  S{slotIdx + 1}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped Spell Registry */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, paddingRight: 2 }}>
        {GROUP_META.map((grp) => {
          const entries = spellPool.filter((e) => e.group === grp.id);
          if (entries.length === 0) return null;
          return (
            <div key={grp.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 800, color: UITokens.ACCENT, letterSpacing: '0.05em' }}>
                {grp.title}
              </div>
              {entries.map((entry) => (
                <SpellCard
                  key={entry.spellId}
                  entry={entry}
                  player={player}
                  selectedSlot={selectedSlot}
                  onAssign={() => onAssignSlot(selectedSlot, entry.spellId)}
                  onInspect={(el) =>
                    showTooltip(
                      {
                        kind: 'ability',
                        ability: entry.ability,
                        player,
                        requirement: entry.requirement,
                      },
                      el,
                    )
                  }
                />
              ))}
            </div>
          );
        })}

        {/* Aspect Passives */}
        <div>
          <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 800, color: UITokens.ACCENT, marginBottom: 6 }}>
            ASPECT PASSIVES
          </div>
          <ul style={{ margin: '0 0 0 18px', padding: 0, fontSize: UITokens.FONT_BODY, lineHeight: 1.5, color: UITokens.TEXT }}>
            {player.passives.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

const SpellCard: React.FC<{
  entry: SpellPoolEntry;
  player: PlayerSnapshot;
  selectedSlot: number;
  onAssign: () => void;
  onInspect: (el: HTMLElement) => void;
}> = ({ entry, player, selectedSlot, onAssign, onInspect }) => {
  const { ability, unlocked, requirement, activeSlot, group } = entry;
  const sCol = schoolColor(ability.school);
  const metrics = computeSpellTooltipMetrics(ability, player, requirement);

  const lp = useLongPressHandlers({
    onTap: () => {
      if (unlocked && group !== 'ultimate') {
        onAssign();
      }
    },
    onLongPress: onInspect,
  });

  return (
    <div
      {...lp}
      style={{
        backgroundColor: unlocked ? 'rgba(26, 28, 36, 0.78)' : 'rgba(20, 21, 27, 0.65)',
        border: `1px solid ${
          activeSlot !== null ? UITokens.ACCENT : unlocked ? 'rgba(66, 70, 84, 0.55)' : 'rgba(66, 70, 84, 0.3)'
        }`,
        borderRadius: 10,
        padding: '10px',
        opacity: unlocked ? 1 : 0.74,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
          <img
            src={resolveSpellIconPath(ability.spellId, ability.iconKind)}
            alt={ability.name}
            style={{
              width: 38,
              height: 38,
              borderRadius: 8,
              border: `1.5px solid ${sCol}`,
              objectFit: 'cover',
              filter: unlocked ? 'none' : 'grayscale(0.75)',
              flexShrink: 0,
            }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: UITokens.FONT_BODY, fontWeight: 800, color: sCol }}>
              {ability.name}
              {activeSlot !== null ? ` · Slot ${activeSlot + 1}` : ''}
              {group === 'ultimate' ? ' · ULT' : ''}
            </div>
            <div className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
              {metrics.costLabel} · {metrics.castLabel}
              {metrics.cooldownLabel !== 'None' ? ` · ${metrics.cooldownLabel} CD` : ''}
              {metrics.damageLabel ? ` · ${metrics.damageLabel}` : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspect(e.currentTarget);
            }}
            aria-label={`Inspect ${ability.name}`}
            style={{
              minWidth: 44,
              minHeight: 44,
              padding: '0 8px',
              borderRadius: 8,
              backgroundColor: 'rgba(34, 36, 44, 0.88)',
              border: `1px solid ${UITokens.BORDER}`,
              color: UITokens.TEXT_MUTED,
              fontSize: UITokens.FONT_SMALL,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Info
          </button>

          {unlocked && group !== 'ultimate' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAssign();
              }}
              style={{
                minHeight: 44,
                padding: '0 10px',
                borderRadius: 8,
                backgroundColor:
                  activeSlot === selectedSlot ? 'rgba(111, 209, 130, 0.2)' : 'rgba(217, 153, 71, 0.18)',
                border: `1px solid ${activeSlot === selectedSlot ? UITokens.READY : UITokens.ACCENT}`,
                color: activeSlot === selectedSlot ? UITokens.READY : UITokens.ACCENT,
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {activeSlot === selectedSlot ? 'Equipped' : `-> S${selectedSlot + 1}`}
            </button>
          )}
        </div>
      </div>

      <div style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT_MUTED, lineHeight: 1.4 }}>
        {ability.description}
      </div>

      {!unlocked && requirement && (
        <div
          style={{
            fontSize: UITokens.FONT_SMALL,
            fontWeight: 700,
            color: '#ffada6',
            backgroundColor: 'rgba(224, 79, 68, 0.15)',
            border: `1px solid rgba(224, 79, 68, 0.45)`,
            borderRadius: 6,
            padding: '4px 8px',
            alignSelf: 'flex-start',
          }}
        >
          Locked · {requirement}
        </div>
      )}
    </div>
  );
};
