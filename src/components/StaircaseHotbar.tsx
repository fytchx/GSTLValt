import React from 'react';
import { resolveSpellIconPath } from '../data/iconCatalog';
import { schoolColor, UITokens } from '../theme/tokens';
import type { AbilityData } from '../types/game';

interface ActionHotbarProps {
  abilities: AbilityData[];
  ultAbility: AbilityData | null;
  cooldowns: number[];
  cooldownTotals: number[];
  ultCooldown: number;
  ultCooldownTotal: number;
  abilityCharges: number[];
  abilityChargeMaxes: number[];
  resource: number;
  activeToggles: string[];
  flashSlot: number | null;
  onActivate: (slotIndex: number) => void;
  onActivateUlt: () => void;
}

const SLOT_SIZE = 144;
const GAP = 14;
const GRID_W = 3 * SLOT_SIZE + 2 * GAP; // 460
const GRID_H = 2 * SLOT_SIZE + GAP; // 302
const GRID_LEFT = 594;
const GRID_TOP = 1832;

const ULT_SIZE = 166;
const ULT_LEFT = 486;
const ULT_TOP = 1624;

function wedgePath(cx: number, cy: number, r: number, fraction: number): string {
  if (fraction >= 0.999) {
    return `M ${cx - r} ${cy - r} H ${cx + r} V ${cy + r} H ${cx - r} Z`;
  }
  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + Math.PI * 2 * fraction;
  const x1 = cx + Math.cos(startAngle) * r;
  const y1 = cy + Math.sin(startAngle) * r;
  const x2 = cx + Math.cos(endAngle) * r;
  const y2 = cy + Math.sin(endAngle) * r;
  const largeArc = fraction > 0.5 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

export const StaircaseHotbar: React.FC<ActionHotbarProps> = ({
  abilities,
  ultAbility,
  cooldowns,
  cooldownTotals,
  ultCooldown,
  ultCooldownTotal,
  abilityCharges,
  abilityChargeMaxes,
  resource,
  activeToggles,
  flashSlot,
  onActivate,
  onActivateUlt,
}) => {
  const renderSquareSlot = (ability: AbilityData | null, slotIndex: number) => {
    const col = slotIndex % 3;
    const row = Math.floor(slotIndex / 3);
    const x = GRID_LEFT + col * (SLOT_SIZE + GAP);
    const y = GRID_TOP + row * (SLOT_SIZE + GAP);

    const cd = cooldowns[slotIndex] ?? 0;
    const cdTotal = cooldownTotals[slotIndex] ?? 0;
    const chargesLeft = abilityCharges[slotIndex] ?? 0;
    const chargesMax = abilityChargeMaxes[slotIndex] ?? 0;
    const unaffordable = Boolean(ability && ability.cost > 0 && resource < ability.cost);
    const noCharges = chargesMax > 0 && chargesLeft <= 0;
    const isToggleOn = Boolean(ability && activeToggles.includes(ability.spellId));
    const ready = Boolean(ability) && cd <= 0.001 && !unaffordable && !noCharges;
    const isFlashing = flashSlot === slotIndex;
    const sColor = ability ? schoolColor(ability.school) : UITokens.BRONZE;
    const iconSrc = ability ? resolveSpellIconPath(ability.spellId, ability.iconKind) : '';

    return (
      <button
        key={slotIndex}
        type="button"
        aria-label={ability ? `${ability.name} (Slot ${slotIndex + 1})` : `Ability Slot ${slotIndex + 1}`}
        onPointerDown={(e) => {
          e.preventDefault();
          onActivate(slotIndex);
        }}
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: SLOT_SIZE,
          height: SLOT_SIZE,
          backgroundColor: '#14151a',
          border: `3px solid ${
            isToggleOn || isFlashing
              ? UITokens.BRONZE_BRIGHT
              : ready
                ? '#9e7036'
                : '#5a4326'
          }`,
          borderRadius: 12,
          padding: 0,
          overflow: 'hidden',
          cursor: ability ? 'pointer' : 'default',
          outline: 'none',
          boxShadow: isToggleOn
            ? `inset 0 0 18px ${sColor}55`
            : ready
              ? `inset 0 0 16px ${sColor}24`
              : 'none',
          zIndex: 25,
          touchAction: 'none',
        }}
        title={ability ? `${ability.name}: ${ability.description}` : ''}
      >
        {ability && (
          <>
            {/* Inner subtle bronze bevel hairline */}
            <div
              style={{
                position: 'absolute',
                inset: 3,
                borderRadius: 8,
                border: `1px solid ${ready ? 'rgba(217, 153, 71, 0.35)' : 'rgba(140, 99, 48, 0.18)'}`,
                pointerEvents: 'none',
                zIndex: 2,
              }}
            />

            {/* Extracted Ability Icon */}
            <img
              src={iconSrc}
              alt={ability.name}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                filter: ready
                  ? `saturate(1.18) brightness(1.06) drop-shadow(0 0 8px ${sColor}66)`
                  : 'saturate(0.55) brightness(0.65)',
                pointerEvents: 'none',
              }}
            />
          </>
        )}

        {/* Radial Cooldown Veil */}
        {cdTotal > 0 && cd > 0 && (
          <svg
            width={SLOT_SIZE}
            height={SLOT_SIZE}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 3 }}
          >
            <path
              d={wedgePath(
                SLOT_SIZE * 0.5,
                SLOT_SIZE * 0.5,
                SLOT_SIZE * 0.85,
                Math.max(0, Math.min(1, cd / cdTotal)),
              )}
              fill="rgba(8, 9, 13, 0.72)"
            />
          </svg>
        )}

        {/* Cooldown Timer */}
        {cd > 0 && (
          <div
            className="dstlv-mono"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f4f6fa',
              fontSize: 32,
              fontWeight: 800,
              textShadow: '0 2px 6px rgba(0,0,0,0.95)',
              pointerEvents: 'none',
              zIndex: 4,
            }}
          >
            {cd < 10 ? cd.toFixed(1) : Math.ceil(cd)}
          </div>
        )}

        {/* Charge Pips */}
        {chargesMax > 0 && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 10,
              display: 'flex',
              justifyContent: 'center',
              gap: 6,
              pointerEvents: 'none',
              zIndex: 4,
            }}
          >
            {Array.from({ length: chargesMax }, (_, i) => (
              <span
                key={i}
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  backgroundColor: i < chargesLeft ? UITokens.ACCENT : 'rgba(18, 20, 26, 0.85)',
                  border: `1px solid ${i < chargesLeft ? '#ffe4a8' : '#7a6345'}`,
                }}
              />
            ))}
          </div>
        )}

        {(unaffordable || noCharges) && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'rgba(10, 10, 14, 0.44)',
              pointerEvents: 'none',
              zIndex: 2,
            }}
          />
        )}
      </button>
    );
  };

  const ultReady = Boolean(ultAbility) && ultCooldown <= 0.001;
  const ultColor = ultAbility ? schoolColor(ultAbility.school) : UITokens.ACCENT;
  const ultIconSrc = ultAbility ? resolveSpellIconPath(ultAbility.spellId, ultAbility.iconKind) : '';

  return (
    <>
      {/* Larger Round ULT Button Above-Left of the 3x2 Grid */}
      <button
        type="button"
        aria-label={ultAbility ? `Ultimate: ${ultAbility.name}` : 'Ultimate Ability'}
        onPointerDown={(e) => {
          e.preventDefault();
          onActivateUlt();
        }}
        style={{
          position: 'absolute',
          left: ULT_LEFT,
          top: ULT_TOP,
          width: ULT_SIZE,
          height: ULT_SIZE,
          borderRadius: '50%',
          backgroundColor: '#17161c',
          border: `3.5px solid ${
            flashSlot === -1
              ? UITokens.BRONZE_BRIGHT
              : ultReady
                ? '#c98e3b'
                : '#60492b'
          }`,
          padding: 0,
          overflow: 'hidden',
          cursor: ultAbility ? 'pointer' : 'default',
          outline: 'none',
          boxShadow: ultReady ? `inset 0 0 22px ${ultColor}44` : 'none',
          zIndex: 26,
          touchAction: 'none',
        }}
        title={ultAbility ? `${ultAbility.name}: ${ultAbility.description}` : ''}
      >
        {ultAbility && (
          <img
            src={ultIconSrc}
            alt={ultAbility.name}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: ultReady ? 0.58 : 0.34,
              filter: ultReady ? 'saturate(1.15)' : 'grayscale(0.5)',
              pointerEvents: 'none',
            }}
          />
        )}

        {/* Prominent Star Icon */}
        <svg
          width={86}
          height={86}
          viewBox="0 0 24 24"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
            zIndex: 3,
            filter: ultReady ? `drop-shadow(0 0 8px rgba(255, 208, 108, 0.72))` : 'none',
          }}
        >
          <polygon
            points="12,2.4 14.9,8.4 21.5,9.3 16.7,13.9 17.9,20.5 12,17.3 6.1,20.5 7.3,13.9 2.5,9.3 9.1,8.4"
            fill={ultReady ? 'rgba(255, 214, 118, 0.9)' : 'rgba(182, 164, 132, 0.45)'}
            stroke="#3a2812"
            strokeWidth={1.1}
            strokeLinejoin="round"
          />
        </svg>

        {ultCooldownTotal > 0 && ultCooldown > 0 && (
          <svg
            width={ULT_SIZE}
            height={ULT_SIZE}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 4 }}
          >
            <path
              d={wedgePath(
                ULT_SIZE * 0.5,
                ULT_SIZE * 0.5,
                ULT_SIZE * 0.8,
                Math.max(0, Math.min(1, ultCooldown / ultCooldownTotal)),
              )}
              fill="rgba(8, 9, 13, 0.72)"
            />
          </svg>
        )}

        {ultCooldown > 0 && (
          <div
            className="dstlv-mono"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f4f6fa',
              fontSize: 34,
              fontWeight: 800,
              textShadow: '0 2px 6px rgba(0,0,0,0.95)',
              pointerEvents: 'none',
              zIndex: 5,
            }}
          >
            {ultCooldown < 10 ? ultCooldown.toFixed(1) : Math.ceil(ultCooldown)}
          </div>
        )}
      </button>

      {/* 3x2 Square Ability Grid (6 Slots) */}
      {[0, 1, 2, 3, 4, 5].map((slotIndex) =>
        renderSquareSlot(abilities[slotIndex] ?? null, slotIndex),
      )}

      {/* Hidden geometry anchor reference check: grid bounds GRID_W x GRID_H */}
      <div
        style={{
          position: 'absolute',
          left: GRID_LEFT,
          top: GRID_TOP,
          width: GRID_W,
          height: GRID_H,
          pointerEvents: 'none',
        }}
      />
    </>
  );
};
