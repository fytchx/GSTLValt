import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  effectiveCooldown,
  effectiveCritChance,
  effectiveTime,
  primaryValue,
  scaleByPrimary,
} from '../engine/combatMath';
import {
  formatItemBonusText,
  rarityColor,
  rarityLabel,
  SLOT_LABELS,
  STAT_LABELS,
  STAT_ORDER,
} from '../engine/loot';
import { AspectRegistry, EffectRegistry, resolveSpell, StatRegistry } from '../engine/registry';
import { schoolColor, UITokens } from '../theme/tokens';
import { statToUiIcon, slotToUiIcon } from '../data/uiIconCatalog';
import type { AbilityData, ItemInstance, PlayerSnapshot, StatBlockData } from '../types/game';
import { UiIcon } from './UiIcon';

export interface SpellTooltipMetrics {
  name: string;
  school: string;
  description: string;
  costLabel: string;
  castLabel: string;
  cooldownLabel: string;
  rangeLabel: string;
  damageLabel: string | null;
  critPct: number;
  isToggle: boolean;
  isUltimate: boolean;
  requirement?: string;
}

export function computeSpellTooltipMetrics(
  ability: AbilityData,
  player: PlayerSnapshot,
  requirement?: string,
): SpellTooltipMetrics {
  const level = player.level ?? 1;
  const stats = player.stats;
  const aspect = AspectRegistry[player.specId] ?? null;
  const spellDef = resolveSpell(ability.spellId || ability.id, aspect);
  const resourceName = player.resourceKind === 'rage' ? 'Rage' : 'Mana';
  const costLabel = ability.cost > 0 ? `${ability.cost} ${resourceName}` : 'No Cost';
  const cdSec = effectiveCooldown(ability.cooldown, ability.haste_reduces_cd, stats, level);
  const cooldownLabel = cdSec > 0 ? `${cdSec.toFixed(1)}s` : 'None';
  const castSec = ability.cast_time > 0 ? effectiveTime(ability.cast_time, stats, level) : 0;
  const castLabel = ability.is_toggle ? 'Toggle' : castSec > 0 ? `${castSec.toFixed(2)}s` : 'Instant';
  const rangeTiles = ability.range_tiles || ability.radius_tiles || ability.distance_tiles || 0;
  const rangeLabel = rangeTiles > 0 ? `${rangeTiles.toFixed(1)} tiles` : 'Self';

  const primary = primaryValue(stats);
  let damageLabel: string | null = null;
  if (ability.damage_max > 0) {
    const minLive = Math.round(scaleByPrimary(ability.damage_min, primary));
    const maxLive = Math.round(scaleByPrimary(ability.damage_max, primary));
    damageLabel = `${minLive} – ${maxLive}`;
  } else if (spellDef?.targetEffectIds.length) {
    const eff = EffectRegistry[spellDef.targetEffectIds[0]];
    if (eff?.damageMax) {
      const minLive = Math.round(scaleByPrimary(eff.damageMin ?? 0, primary));
      const maxLive = Math.round(scaleByPrimary(eff.damageMax, primary));
      damageLabel = `${minLive} – ${maxLive} DoT`;
    }
  } else if (ability.magnitude > 0 && ability.kind === 'shield') {
    damageLabel = `${Math.round(ability.magnitude * player.maxHp)} Absorb`;
  }

  return {
    name: ability.name,
    school: ability.school,
    description: ability.description,
    costLabel,
    castLabel,
    cooldownLabel,
    rangeLabel,
    damageLabel,
    critPct: Math.round(effectiveCritChance(stats, 0, level) * 100),
    isToggle: ability.is_toggle,
    isUltimate: ability.is_ultimate,
    requirement,
  };
}

export type TooltipPayload =
  | {
      kind: 'ability';
      ability: AbilityData;
      player: PlayerSnapshot;
      requirement?: string;
      slotIndex?: number;
      onAssignSlot?: (slotIndex: number) => void;
    }
  | {
      kind: 'item';
      item: ItemInstance;
      equippedCompare?: ItemInstance | null;
      mode?: 'bag' | 'equipped';
      onEquip?: (item: ItemInstance) => void;
      onUnequip?: (item: ItemInstance) => void;
      onSalvage?: (item: ItemInstance) => void;
    }
  | {
      kind: 'stat';
      statId: string;
      label: string;
      value: string;
      description?: string;
    }
  | {
      kind: 'buff';
      effectId: string;
      name: string;
      remaining: number;
      color: string;
      description?: string;
    }
  | {
      kind: 'globe';
      globeKind: 'hp' | 'resource' | 'omen';
      title: string;
      valueText: string;
      detail: string;
    };

interface AnchorRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

interface TooltipContextValue {
  active: { payload: TooltipPayload; anchor: AnchorRect } | null;
  showTooltip: (payload: TooltipPayload, elOrRect: HTMLElement | AnchorRect | null) => void;
  hideTooltip: () => void;
}

const TooltipContext = createContext<TooltipContextValue>({
  active: null,
  showTooltip: () => {},
  hideTooltip: () => {},
});

export function useTooltip(): TooltipContextValue {
  return useContext(TooltipContext);
}

/**
 * Unified mobile long-press + clean tap hook.
 * If pointer holds >= delayMs without moving >10px, triggers onLongPress and suppresses onTap release.
 */
export function useLongPressHandlers(options: {
  onTap?: () => void;
  onLongPress: (el: HTMLElement) => void;
  delayMs?: number;
}) {
  const { onTap, onLongPress, delayMs = 340 } = options;
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const firedLongRef = useRef(false);
  const elRef = useRef<HTMLElement | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      clearTimer();
      firedLongRef.current = false;
      startPosRef.current = { x: e.clientX, y: e.clientY };
      elRef.current = e.currentTarget;
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        firedLongRef.current = true;
        if (elRef.current) {
          onLongPress(elRef.current);
        }
      }, delayMs);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!startPosRef.current || timerRef.current === null) return;
      if (Math.hypot(e.clientX - startPosRef.current.x, e.clientY - startPosRef.current.y) > 10) {
        clearTimer();
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      clearTimer();
      const wasLong = firedLongRef.current;
      firedLongRef.current = false;
      startPosRef.current = null;
      if (!wasLong && onTap) {
        e.preventDefault();
        onTap();
      }
    },
    onPointerCancel: () => {
      clearTimer();
      firedLongRef.current = false;
      startPosRef.current = null;
    },
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => {
      e.preventDefault();
      clearTimer();
      firedLongRef.current = true;
      onLongPress(e.currentTarget);
    },
  };
}

function getStatDescription(statId: string, label: string): string {
  const direct = StatRegistry[statId] ?? StatRegistry[`stat_${statId}`];
  if (direct?.description) return direct.description;
  const fallbacks: Record<string, string> = {
    LEVEL: 'Character level scales baseline health, armor curve, and rating conversion.',
    HP: 'Current and maximum Health. Reach zero to fall and trigger the Death Recap.',
    ARMOR: 'Reduces incoming Physical damage using Armor / (Armor + 40 × Attacker Level).',
    STRENGTH: 'Increases Weapon Power & Physical melee damage by +1% per point.',
    INTELLECT: 'Increases Spell Power & Fire/Frost spell damage by +1% per point.',
    HASTE: 'Speeds up auto-attacks, cast times, global cooldown, and hasted ability cooldowns.',
    CRIT: 'Chance for attacks and spells to strike critically for 150% damage.',
    'MOVE SPEED': 'Effective horizontal movement speed in px/s including buffs & gear.',
    'WEAPON DPS': 'Effective weapon damage per second combining swing, stats, and Weapon Power.',
    'SPELL / WP': 'Bonus Spell Power and Weapon Power contributed by gear and active buffs.',
  };
  return fallbacks[label.toUpperCase()] ?? 'Derived character combat attribute.';
}

function buildCompareLines(item: ItemInstance, equipped?: ItemInstance | null) {
  const lines: { key: string; label: string; itemVal: number; delta: number; isPct: boolean }[] = [];
  for (const key of STAT_ORDER) {
    const isPct = key === 'haste' || key === 'crit' || key === 'move_speed_pct';
    const vNew = item.bonuses[key] ?? 0;
    const vOld = equipped?.bonuses[key] ?? 0;
    if (vNew === 0 && vOld === 0) continue;
    lines.push({
      key,
      label: STAT_LABELS[key] ?? key.toUpperCase(),
      itemVal: vNew,
      delta: vNew - vOld,
      isPct,
    });
  }
  if (item.weapon_dps > 0 || (equipped?.weapon_dps ?? 0) > 0) {
    lines.unshift({
      key: 'weapon_dps',
      label: 'DPS',
      itemVal: item.weapon_dps,
      delta: item.weapon_dps - (equipped?.weapon_dps ?? 0),
      isPct: false,
    });
  }
  return lines;
}

export const TooltipProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [active, setActive] = useState<{ payload: TooltipPayload; anchor: AnchorRect } | null>(null);

  const hideTooltip = useCallback(() => setActive(null), []);

  const showTooltip = useCallback(
    (payload: TooltipPayload, elOrRect: HTMLElement | AnchorRect | null) => {
      if (!elOrRect) return;
      const rect: AnchorRect =
        'getBoundingClientRect' in elOrRect
          ? (() => {
              const r = elOrRect.getBoundingClientRect();
              return {
                left: r.left,
                top: r.top,
                right: r.right,
                bottom: r.bottom,
                width: r.width,
                height: r.height,
              };
            })()
          : elOrRect;
      setActive({ payload, anchor: rect });
    },
    [],
  );

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hideTooltip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, hideTooltip]);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 360;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 780;
  const cardW = Math.min(336, Math.max(260, vw - 24));
  const preferredLeft = active ? active.anchor.left + active.anchor.width * 0.5 - cardW * 0.5 : 12;
  const clampedLeft = Math.max(12, Math.min(vw - cardW - 12, preferredLeft));
  const placeAbove = active ? active.anchor.top > vh * 0.45 : true;
  const cardTop = active
    ? placeAbove
      ? Math.max(12, active.anchor.top - 10)
      : Math.min(vh - 180, active.anchor.bottom + 10)
    : 100;

  return (
    <TooltipContext.Provider value={{ active, showTooltip, hideTooltip }}>
      {children}
      {active && (
        <div
          role="dialog"
          aria-label="Details Tooltip"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) hideTooltip();
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 900,
            backgroundColor: 'rgba(6, 7, 10, 0.46)',
          }}
        >
          <div
            style={{
              position: 'fixed',
              left: clampedLeft,
              top: placeAbove ? undefined : cardTop,
              bottom: placeAbove ? Math.max(12, vh - active.anchor.top + 8) : undefined,
              width: cardW,
              maxHeight: Math.min(460, vh - 32),
              overflowY: 'auto',
              backgroundColor: 'rgba(18, 19, 25, 0.97)',
              border: `1.5px solid ${UITokens.BRONZE_BRIGHT}`,
              borderRadius: UITokens.RADIUS_MD,
              padding: '12px 14px',
              boxShadow: '0 16px 42px rgba(0, 0, 0, 0.85)',
              color: UITokens.TEXT,
              fontSize: UITokens.FONT_BODY,
            }}
          >
            {renderTooltipBody(active.payload, hideTooltip)}
          </div>
        </div>
      )}
    </TooltipContext.Provider>
  );
};

function renderTooltipBody(payload: TooltipPayload, close: () => void) {
  if (payload.kind === 'ability') {
    const m = computeSpellTooltipMetrics(payload.ability, payload.player, payload.requirement);
    const sCol = schoolColor(m.school);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <div style={{ fontSize: UITokens.FONT_LG, fontWeight: 800, color: sCol }}>
              {m.isUltimate ? '[ULT] ' : ''}
              {m.name}
            </div>
            <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
              {m.school} · {m.isToggle ? 'Toggle Aura' : m.isUltimate ? 'Ultimate · Apotheosis' : 'Active Power'}
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close tooltip"
            style={{
              minWidth: 44,
              minHeight: 44,
              borderRadius: 8,
              backgroundColor: UITokens.SURFACE_RAISED,
              border: `1px solid ${UITokens.BORDER}`,
              color: UITokens.TEXT,
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        <div
          className="dstlv-mono"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px 10px',
            padding: '8px 10px',
            backgroundColor: 'rgba(28, 30, 38, 0.8)',
            borderRadius: 8,
            fontSize: UITokens.FONT_SMALL,
          }}
        >
          <div>
            <span style={{ color: UITokens.TEXT_DIM }}>Cost: </span>
            <span style={{ color: UITokens.TEXT, fontWeight: 700 }}>{m.costLabel}</span>
          </div>
          <div>
            <span style={{ color: UITokens.TEXT_DIM }}>Cooldown: </span>
            <span style={{ color: UITokens.TEXT, fontWeight: 700 }}>{m.cooldownLabel}</span>
          </div>
          <div>
            <span style={{ color: UITokens.TEXT_DIM }}>Cast: </span>
            <span style={{ color: UITokens.TEXT, fontWeight: 700 }}>{m.castLabel}</span>
          </div>
          <div>
            <span style={{ color: UITokens.TEXT_DIM }}>Range: </span>
            <span style={{ color: UITokens.TEXT, fontWeight: 700 }}>{m.rangeLabel}</span>
          </div>
          {m.damageLabel && (
            <div style={{ gridColumn: '1 / -1', borderTop: '1px solid rgba(66,70,84,0.45)', paddingTop: 6 }}>
              <span style={{ color: UITokens.TEXT_DIM }}>Live Output: </span>
              <span style={{ color: sCol, fontWeight: 800, fontSize: UITokens.FONT_BODY }}>
                {m.damageLabel}
              </span>
              <span style={{ color: UITokens.TEXT_MUTED }}> ({m.critPct}% Crit)</span>
            </div>
          )}
        </div>

        <div style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT, lineHeight: 1.45 }}>
          {m.description}
        </div>

        {m.requirement && (
          <div
            style={{
              padding: '6px 10px',
              borderRadius: 6,
              backgroundColor: 'rgba(224, 79, 68, 0.16)',
              border: `1px solid ${UITokens.DANGER}`,
              color: '#ffada6',
              fontSize: UITokens.FONT_SMALL,
              fontWeight: 700,
            }}
          >
            Locked · {m.requirement}
          </div>
        )}
      </div>
    );
  }

  if (payload.kind === 'item') {
    const item = payload.item;
    const col = rarityColor(item.rarity);
    const eff = item.attachedEffectIds?.[0] ? EffectRegistry[item.attachedEffectIds[0]] : null;
    const compareLines = payload.mode === 'bag' ? buildCompareLines(item, payload.equippedCompare) : [];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 8,
                backgroundColor: 'rgba(30, 32, 42, 0.9)',
                border: `1.5px solid ${col}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <UiIcon name={slotToUiIcon(item.slot)} size={22} color={col} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: UITokens.FONT_LG, fontWeight: 800, color: col }}>
                {item.display_name}
              </div>
              <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
                {rarityLabel(item.rarity)} · {SLOT_LABELS[item.slot]} · iLv {item.iLevel ?? 1}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close tooltip"
            style={{
              minWidth: 44,
              minHeight: 44,
              borderRadius: 8,
              backgroundColor: UITokens.SURFACE_RAISED,
              border: `1px solid ${UITokens.BORDER}`,
              color: UITokens.TEXT,
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        <div
          className="dstlv-mono"
          style={{
            padding: '8px 10px',
            borderRadius: 8,
            backgroundColor: 'rgba(26, 28, 36, 0.85)',
            fontSize: UITokens.FONT_BODY,
            color: UITokens.TEXT,
          }}
        >
          {formatItemBonusText(item) || 'No base stats'}
        </div>

        {eff && (
          <div style={{ fontSize: UITokens.FONT_SMALL, color: '#84c9ff' }}>
            Proc Effect: {eff.name} — {eff.description}
          </div>
        )}

        {item.uniqueHook && (
          <div style={{ fontSize: UITokens.FONT_SMALL, color: '#ff9c57', fontWeight: 700 }}>
            Aspect Hook: {item.uniqueHook.description}
          </div>
        )}

        {payload.mode === 'bag' && (
          <div
            style={{
              padding: '8px 10px',
              borderRadius: 8,
              backgroundColor: 'rgba(20, 22, 29, 0.9)',
              border: '1px solid rgba(66, 70, 84, 0.5)',
            }}
          >
            <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.ACCENT, marginBottom: 4 }}>
              Compare vs Equipped ({payload.equippedCompare?.display_name ?? 'Empty'})
            </div>
            {compareLines.length === 0 ? (
              <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
                No stat differences.
              </div>
            ) : (
              <div className="dstlv-mono" style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: UITokens.FONT_SMALL }}>
                {compareLines.map((ln) => {
                  const fmtVal = (v: number) =>
                    ln.isPct ? `${Math.round(v * 100)}%` : `${Number.isInteger(v) ? v : v.toFixed(1)}`;
                  const dCol =
                    ln.delta > 0.001
                      ? UITokens.READY
                      : ln.delta < -0.001
                        ? UITokens.DANGER
                        : UITokens.TEXT_MUTED;
                  return (
                    <div key={ln.key} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{ln.label}: {fmtVal(ln.itemVal)}</span>
                      <span style={{ color: dCol, fontWeight: 700 }}>
                        {ln.delta > 0.001 ? `+${fmtVal(ln.delta)}` : ln.delta < -0.001 ? fmtVal(ln.delta) : '±0'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {(payload.onEquip || payload.onUnequip || payload.onSalvage) && (
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            {payload.onEquip && (
              <button
                type="button"
                className="dstlv-btn"
                onClick={() => {
                  payload.onEquip?.(item);
                  close();
                }}
                style={{ flex: 1, minHeight: 44 }}
              >
                Equip
              </button>
            )}
            {payload.onUnequip && (
              <button
                type="button"
                className="dstlv-btn"
                onClick={() => {
                  payload.onUnequip?.(item);
                  close();
                }}
                style={{ flex: 1, minHeight: 44 }}
              >
                Unequip
              </button>
            )}
            {payload.onSalvage && (
              <button
                type="button"
                className="dstlv-btn"
                onClick={() => {
                  payload.onSalvage?.(item);
                  close();
                }}
                style={{
                  flex: 1,
                  minHeight: 44,
                  borderColor: 'rgba(224, 79, 68, 0.65)',
                  color: '#ffb0a8',
                }}
              >
                <UiIcon name="salvage" size={16} />
                Salvage
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (payload.kind === 'stat') {
    const desc = payload.description || getStatDescription(payload.statId, payload.label);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <UiIcon name={statToUiIcon(payload.statId)} size={20} color={UITokens.ACCENT} />
            <span style={{ fontSize: UITokens.FONT_LG, fontWeight: 800, color: UITokens.ACCENT }}>
              {payload.label}
            </span>
          </div>
          <span className="dstlv-mono" style={{ fontSize: UITokens.FONT_MD, fontWeight: 800 }}>
            {payload.value}
          </span>
        </div>
        <div style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT, lineHeight: 1.45 }}>{desc}</div>
      </div>
    );
  }

  if (payload.kind === 'buff') {
    const eff = EffectRegistry[payload.effectId];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: UITokens.FONT_LG, fontWeight: 800, color: payload.color }}>
            {payload.name}
          </span>
          <span className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
            {payload.remaining >= 900 ? 'Active Toggle' : `${payload.remaining.toFixed(1)}s left`}
          </span>
        </div>
        <div style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT, lineHeight: 1.45 }}>
          {payload.description ?? eff?.description ?? 'Active combat status effect.'}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: UITokens.FONT_LG, fontWeight: 800, color: UITokens.ACCENT }}>
          {payload.title}
        </span>
        <span className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
          {payload.valueText}
        </span>
      </div>
      <div style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT, lineHeight: 1.45 }}>
        {payload.detail}
      </div>
    </div>
  );
}
