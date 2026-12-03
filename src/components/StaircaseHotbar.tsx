import React from 'react';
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
  gcdLeft: number;
  resource: number;
  aspectPoints: number;
  aspectPointsMax: number;
  aspectPointLabel: string;
  aspectPointColor: string;
  activeToggles: string[];
  flashSlot: number | null;
  leftOffset?: number;
  onActivate: (slotIndex: number) => void;
  onActivateUlt: () => void;
}

const SLOT_SIZE = 68;
const GAP = 6;
const GRID_W = 3 * SLOT_SIZE + 2 * GAP; // 216
const ULT_W = 84;
const ULT_H = 2 * SLOT_SIZE + GAP; // 142
const TOTAL_W = GRID_W + 8 + ULT_W; // 308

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

function renderAbilityGlyph(iconKind: string, color: string, size = 24): React.ReactNode {
  const half = size / 2;
  switch (iconKind) {
    case 'flame':
    case 'fireball':
    case 'blast':
    case 'zone':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path
            d="M12 3C13.8 6.4 17 8.4 17 12.6C17 16.4 14.8 19.5 12 20.5C9.2 19.5 7 16.4 7 12.6C7 9.9 8.6 7.8 10.2 6.2C10.5 7.9 11.4 9 12.4 9.5C12 7.5 11.7 5.2 12 3Z"
            fill={`${color}44`}
            stroke={color}
            strokeWidth={1.8}
          />
        </svg>
      );
    case 'barrier':
    case 'shield':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path
            d="M12 3L19 6.2V11.8C19 16.2 16 19.6 12 21C8 19.6 5 16.2 5 11.8V6.2L12 3Z"
            fill={`${color}44`}
            stroke={color}
            strokeWidth={1.8}
          />
        </svg>
      );
    case 'dash':
    case 'speed':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path
            d="M4 14H14L11 18M6 9H18L15 5"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ult':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <polygon
            points="12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9"
            fill={`${color}44`}
            stroke={color}
            strokeWidth={1.8}
          />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <circle cx={half} cy={half} r={7.5} fill={`${color}38`} stroke={color} strokeWidth={1.8} />
          <path d="M8 16L16 8" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </svg>
      );
  }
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
  gcdLeft,
  resource,
  aspectPoints,
  aspectPointsMax,
  aspectPointLabel,
  aspectPointColor,
  activeToggles,
  flashSlot,
  leftOffset = 398,
  onActivate,
  onActivateUlt,
}) => {
  const renderSlot = (
    ability: AbilityData | null,
    slotIndex: number,
    cd: number,
    cdTotal: number,
    w: number,
    h: number,
    x: number,
    y: number,
    keyHint: string,
    isUlt = false,
  ) => {
    const chargesLeft = isUlt ? 0 : abilityCharges[slotIndex] ?? 0;
    const chargesMax = isUlt ? 0 : abilityChargeMaxes[slotIndex] ?? 0;
    const unaffordable = Boolean(ability && ability.cost > 0 && resource < ability.cost);
    const noCharges = chargesMax > 0 && chargesLeft <= 0;
    const isToggleOn = Boolean(ability && activeToggles.includes(ability.spellId));
    const ready = Boolean(ability) && cd <= 0.001 && !unaffordable && !noCharges;
    const isFlashing = flashSlot === slotIndex;
    const sColor = ability ? schoolColor(ability.school) : UITokens.BORDER;

    return (
      <button
        key={isUlt ? 'ult' : slotIndex}
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          if (isUlt) onActivateUlt();
          else onActivate(slotIndex);
        }}
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: w,
          height: h,
          pointerEvents: 'auto',
          backgroundColor: isToggleOn
            ? 'rgba(242, 122, 46, 0.24)'
            : ready
              ? UITokens.SURFACE_RAISED
              : '#191a22',
          border: `2px solid ${
            isToggleOn || isFlashing
              ? UITokens.ACCENT
              : isUlt && ready
                ? '#c78a3b'
                : UITokens.BORDER
          }`,
          borderRadius: isUlt ? 14 : 11,
          padding: 0,
          overflow: 'hidden',
          cursor: ability ? 'pointer' : 'default',
          outline: 'none',
          boxShadow: isToggleOn ? '0 0 12px rgba(242, 122, 46, 0.35)' : 'none',
        }}
        title={ability ? `${ability.name}: ${ability.description}` : ''}
      >
        {ready && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              right: 0,
              height: 3,
              backgroundColor: isUlt ? '#ffcc4d' : UITokens.ACCENT,
            }}
          />
        )}

        {ability && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: isUlt ? 34 : 10,
              display: 'flex',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            {renderAbilityGlyph(ability.iconKind, sColor, isUlt ? 34 : 24)}
          </div>
        )}

        {cdTotal > 0 && cd > 0 && (
          <svg
            width={w}
            height={h}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
          >
            <path
              d={wedgePath(
                w * 0.5,
                h * 0.5,
                Math.max(w, h) * 0.85,
                Math.max(0, Math.min(1, cd / cdTotal)),
              )}
              fill={UITokens.COOLDOWN_VEIL}
            />
          </svg>
        )}

        {cd > 0 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: UITokens.TEXT,
              fontSize: isUlt ? 20 : 15,
              fontWeight: 800,
              fontVariantNumeric: 'tabular-nums',
              pointerEvents: 'none',
            }}
          >
            {cd < 10 ? cd.toFixed(1) : Math.ceil(cd)}
          </div>
        )}

        {!isUlt && cd <= 0 && gcdLeft > 0 && !ability?.off_gcd && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              bottom: 0,
              height: 3,
              width: `${Math.min(1, gcdLeft / 1.5) * 100}%`,
              backgroundColor: 'rgba(217, 153, 71, 0.65)',
            }}
          />
        )}

        {chargesMax > 0 && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 20,
              display: 'flex',
              justifyContent: 'center',
              gap: 4,
              pointerEvents: 'none',
            }}
          >
            {Array.from({ length: chargesMax }, (_, i) => (
              <span
                key={i}
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: '50%',
                  backgroundColor: i < chargesLeft ? UITokens.ACCENT : 'transparent',
                  border: i < chargesLeft ? 'none' : `1px solid ${UITokens.TEXT_MUTED}`,
                }}
              />
            ))}
          </div>
        )}

        {ability && (
          <div
            style={{
              position: 'absolute',
              left: 2,
              right: 2,
              bottom: isUlt ? 12 : 5,
              textAlign: 'center',
              fontSize: isUlt ? 12 : 10,
              fontWeight: 700,
              color: isToggleOn ? '#ffcc4d' : ready ? UITokens.TEXT : UITokens.TEXT_MUTED,
              letterSpacing: 0.2,
              pointerEvents: 'none',
            }}
          >
            {isToggleOn ? 'ACTIVE' : ability.short}
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            left: 5,
            top: 5,
            minWidth: 16,
            height: 16,
            padding: '0 4px',
            borderRadius: 6,
            backgroundColor: 'rgba(10, 10, 15, 0.85)',
            color: UITokens.TEXT_MUTED,
            fontSize: 10,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          {keyHint}
        </div>

        {(unaffordable || noCharges) && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'rgba(8, 8, 13, 0.45)',
              pointerEvents: 'none',
            }}
          />
        )}
      </button>
    );
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: leftOffset,
        top: 916,
        width: TOTAL_W,
        height: 196,
        zIndex: 25,
        pointerEvents: 'none',
      }}
    >
      {/* 3-Point Aspect Points / Combo Ramp directly above the 2x3 grid */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: GRID_W,
          height: 26,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 4px',
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: UITokens.TEXT_MUTED,
            letterSpacing: 0.4,
          }}
        >
          {aspectPointLabel}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {Array.from({ length: aspectPointsMax }, (_, i) => {
            const lit = i < aspectPoints;
            return (
              <div
                key={i}
                style={{
                  width: 30,
                  height: 10,
                  borderRadius: 4,
                  backgroundColor: lit ? aspectPointColor : 'rgba(24, 25, 34, 0.9)',
                  border: `1px solid ${lit ? '#ffe29c' : UITokens.BORDER}`,
                  boxShadow: lit ? `0 0 8px ${aspectPointColor}88` : 'none',
                  transition: 'background-color 120ms ease',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* 2x3 Ability Grid (6 slots) */}
      {[0, 1, 2, 3, 4, 5].map((slotIndex) => {
        const col = slotIndex % 3;
        const row = Math.floor(slotIndex / 3);
        const x = col * (SLOT_SIZE + GAP);
        const y = 32 + row * (SLOT_SIZE + GAP);
        return renderSlot(
          abilities[slotIndex] ?? null,
          slotIndex,
          cooldowns[slotIndex] ?? 0,
          cooldownTotals[slotIndex] ?? 0,
          SLOT_SIZE,
          SLOT_SIZE,
          x,
          y,
          String(slotIndex + 1),
          false,
        );
      })}

      {/* Larger Ult Button on the right */}
      {renderSlot(
        ultAbility,
        -1,
        ultCooldown,
        ultCooldownTotal,
        ULT_W,
        ULT_H,
        GRID_W + 8,
        32,
        'ULT',
        true,
      )}
    </div>
  );
};
