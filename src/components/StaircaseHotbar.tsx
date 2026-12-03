import React from 'react';
import { resolveSpellIconPath } from '../data/iconCatalog';
import { schoolColor, UITokens } from '../theme/tokens';
import type { AbilityData, HudGroupLayout, PlayerSnapshot } from '../types/game';
import { useLongPressHandlers, useTooltip } from './TooltipProvider';

export interface HotbarTelemetryRefs {
  slotPathRefs: React.MutableRefObject<(SVGPathElement | null)[]>;
  slotTextRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
  slotBtnRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>;
  ultPathRef: React.MutableRefObject<SVGPathElement | null>;
  ultTextRef: React.MutableRefObject<HTMLDivElement | null>;
  ultBtnRef: React.MutableRefObject<HTMLButtonElement | null>;
}

interface ActionHotbarProps {
  player: PlayerSnapshot;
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
  gridLayout: HudGroupLayout;
  ultLayout: HudGroupLayout;
  telemetryRefs: HotbarTelemetryRefs;
  onActivate: (slotIndex: number) => void;
  onActivateUlt: () => void;
}

const SLOT_SIZE = 50;
const ULT_SIZE = 56;

export function wedgePath(cx: number, cy: number, r: number, fraction: number): string {
  if (fraction <= 0.001) return '';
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
  player,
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
  gridLayout,
  ultLayout,
  telemetryRefs,
  onActivate,
  onActivateUlt,
}) => {
  const { showTooltip } = useTooltip();
  const gridGap = Math.max(4, Math.min(12, Math.round(gridLayout.spacing)));
  const ultReady = Boolean(ultAbility) && ultCooldown <= 0.001;
  const ultColor = ultAbility ? schoolColor(ultAbility.school) : UITokens.ACCENT;
  const ultIconSrc = ultAbility ? resolveSpellIconPath(ultAbility.spellId, ultAbility.iconKind) : '';

  const ultLp = useLongPressHandlers({
    onTap: onActivateUlt,
    onLongPress: (el) => {
      if (ultAbility) {
        showTooltip({ kind: 'ability', ability: ultAbility, player }, el);
      }
    },
  });

  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      {/* Round ULT Button Above-Left of 3x2 Grid */}
      <div
        style={{
          alignSelf: 'flex-start',
          marginLeft: -18,
          marginBottom: Math.max(4, Math.round(ultLayout.spacing * 0.7)),
          transform: `translate(${ultLayout.x}px, ${ultLayout.y}px) scale(${ultLayout.scale})`,
          transformOrigin: 'center center',
          opacity: ultLayout.opacity,
          zIndex: ultLayout.z,
        }}
      >
        <button
          ref={telemetryRefs.ultBtnRef}
          type="button"
          aria-label={ultAbility ? `Ultimate: ${ultAbility.name}` : 'Ultimate Ability'}
          {...ultLp}
          style={{
            position: 'relative',
            width: ULT_SIZE,
            height: ULT_SIZE,
            borderRadius: '50%',
            backgroundColor: '#17161c',
            border: `2.5px solid ${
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
            boxShadow: ultReady ? `inset 0 0 12px ${ultColor}44` : 'none',
            touchAction: 'none',
          }}
        >
          {ultAbility && (
            <img
              src={ultIconSrc}
              alt={ultAbility.name}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                opacity: ultReady ? 0.65 : 0.36,
                filter: ultReady ? 'saturate(1.15)' : 'grayscale(0.5)',
                pointerEvents: 'none',
              }}
            />
          )}

          <svg
            width={28}
            height={28}
            viewBox="0 0 24 24"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none',
              zIndex: 3,
            }}
          >
            <polygon
              points="12,2.4 14.9,8.4 21.5,9.3 16.7,13.9 17.9,20.5 12,17.3 6.1,20.5 7.3,13.9 2.5,9.3 9.1,8.4"
              fill={ultReady ? 'rgba(255, 214, 118, 0.92)' : 'rgba(182, 164, 132, 0.48)'}
              stroke="#3a2812"
              strokeWidth={1.1}
              strokeLinejoin="round"
            />
          </svg>

          <svg
            width={ULT_SIZE}
            height={ULT_SIZE}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 4 }}
          >
            <path
              ref={telemetryRefs.ultPathRef}
              d={
                ultCooldownTotal > 0 && ultCooldown > 0
                  ? wedgePath(
                      ULT_SIZE * 0.5,
                      ULT_SIZE * 0.5,
                      ULT_SIZE * 0.8,
                      Math.max(0, Math.min(1, ultCooldown / ultCooldownTotal)),
                    )
                  : ''
              }
              fill="rgba(8, 9, 13, 0.72)"
            />
          </svg>

          <div
            ref={telemetryRefs.ultTextRef}
            className="dstlv-mono"
            style={{
              position: 'absolute',
              inset: 0,
              display: ultCooldown > 0 ? 'flex' : 'none',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f4f6fa',
              fontSize: 15,
              fontWeight: 800,
              textShadow: '0 1px 4px rgba(0,0,0,0.95)',
              pointerEvents: 'none',
              zIndex: 5,
            }}
          >
            {ultCooldown > 0
              ? ultCooldown < 10
                ? ultCooldown.toFixed(1)
                : Math.ceil(ultCooldown)
              : ''}
          </div>
        </button>
      </div>

      {/* 3x2 Ability Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(3, ${SLOT_SIZE}px)`,
          gap: gridGap,
          transform: `translate(${gridLayout.x}px, ${gridLayout.y}px) scale(${gridLayout.scale})`,
          transformOrigin: 'top right',
          opacity: gridLayout.opacity,
          zIndex: gridLayout.z,
        }}
      >
        {[0, 1, 2, 3, 4, 5].map((slotIndex) => (
          <SquareAbilitySlot
            key={slotIndex}
            slotIndex={slotIndex}
            player={player}
            ability={abilities[slotIndex] ?? null}
            cd={cooldowns[slotIndex] ?? 0}
            cdTotal={cooldownTotals[slotIndex] ?? 0}
            chargesLeft={abilityCharges[slotIndex] ?? 0}
            chargesMax={abilityChargeMaxes[slotIndex] ?? 0}
            resource={resource}
            isToggleOn={Boolean(
              abilities[slotIndex] && activeToggles.includes(abilities[slotIndex].spellId),
            )}
            isFlashing={flashSlot === slotIndex}
            btnRef={(el) => {
              telemetryRefs.slotBtnRefs.current[slotIndex] = el;
            }}
            pathRef={(el) => {
              telemetryRefs.slotPathRefs.current[slotIndex] = el;
            }}
            textRef={(el) => {
              telemetryRefs.slotTextRefs.current[slotIndex] = el;
            }}
            onActivate={() => onActivate(slotIndex)}
            onLongPress={(el) => {
              const ab = abilities[slotIndex];
              if (ab) showTooltip({ kind: 'ability', ability: ab, player }, el);
            }}
          />
        ))}
      </div>
    </div>
  );
};

const SquareAbilitySlot: React.FC<{
  slotIndex: number;
  player: PlayerSnapshot;
  ability: AbilityData | null;
  cd: number;
  cdTotal: number;
  chargesLeft: number;
  chargesMax: number;
  resource: number;
  isToggleOn: boolean;
  isFlashing: boolean;
  btnRef: (el: HTMLButtonElement | null) => void;
  pathRef: (el: SVGPathElement | null) => void;
  textRef: (el: HTMLDivElement | null) => void;
  onActivate: () => void;
  onLongPress: (el: HTMLElement) => void;
}> = ({
  slotIndex,
  ability,
  cd,
  cdTotal,
  chargesLeft,
  chargesMax,
  resource,
  isToggleOn,
  isFlashing,
  btnRef,
  pathRef,
  textRef,
  onActivate,
  onLongPress,
}) => {
  const unaffordable = Boolean(ability && ability.cost > 0 && resource < ability.cost);
  const noCharges = chargesMax > 0 && chargesLeft <= 0;
  const ready = Boolean(ability) && cd <= 0.001 && !unaffordable && !noCharges;
  const sColor = ability ? schoolColor(ability.school) : UITokens.BRONZE;
  const iconSrc = ability ? resolveSpellIconPath(ability.spellId, ability.iconKind) : '';

  const lp = useLongPressHandlers({
    onTap: onActivate,
    onLongPress,
  });

  return (
    <button
      ref={btnRef}
      type="button"
      aria-label={ability ? `${ability.name} (Slot ${slotIndex + 1})` : `Ability Slot ${slotIndex + 1}`}
      {...lp}
      style={{
        position: 'relative',
        width: SLOT_SIZE,
        height: SLOT_SIZE,
        minWidth: UITokens.TOUCH_MIN,
        minHeight: UITokens.TOUCH_MIN,
        backgroundColor: '#14151a',
        border: `2px solid ${
          isToggleOn || isFlashing
            ? UITokens.BRONZE_BRIGHT
            : ready
              ? '#9e7036'
              : '#5a4326'
        }`,
        borderRadius: 10,
        padding: 0,
        overflow: 'hidden',
        cursor: ability ? 'pointer' : 'default',
        outline: 'none',
        boxShadow: isToggleOn
          ? `inset 0 0 12px ${sColor}55`
          : ready
            ? `inset 0 0 10px ${sColor}28`
            : 'none',
        touchAction: 'none',
      }}
    >
      {ability && (
        <img
          src={iconSrc}
          alt={ability.name}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            filter: ready
              ? `saturate(1.18) brightness(1.06)`
              : 'saturate(0.55) brightness(0.65)',
            pointerEvents: 'none',
          }}
        />
      )}

      <svg
        width={SLOT_SIZE}
        height={SLOT_SIZE}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 3 }}
      >
        <path
          ref={pathRef}
          d={
            cdTotal > 0 && cd > 0
              ? wedgePath(
                  SLOT_SIZE * 0.5,
                  SLOT_SIZE * 0.5,
                  SLOT_SIZE * 0.85,
                  Math.max(0, Math.min(1, cd / cdTotal)),
                )
              : ''
          }
          fill="rgba(8, 9, 13, 0.72)"
        />
      </svg>

      <div
        ref={textRef}
        className="dstlv-mono"
        style={{
          position: 'absolute',
          inset: 0,
          display: cd > 0 ? 'flex' : 'none',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#f4f6fa',
          fontSize: 15,
          fontWeight: 800,
          textShadow: '0 1px 4px rgba(0,0,0,0.95)',
          pointerEvents: 'none',
          zIndex: 4,
        }}
      >
        {cd > 0 ? (cd < 10 ? cd.toFixed(1) : Math.ceil(cd)) : ''}
      </div>

      {chargesMax > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 4,
            display: 'flex',
            justifyContent: 'center',
            gap: 3,
            pointerEvents: 'none',
            zIndex: 4,
          }}
        >
          {Array.from({ length: chargesMax }, (_, i) => (
            <span
              key={i}
              style={{
                width: 6,
                height: 6,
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
