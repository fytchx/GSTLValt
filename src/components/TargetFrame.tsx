import React from 'react';
import { UITokens } from '../theme/tokens';
import type { EnemySnapshot } from '../types/game';
import { useLongPressHandlers, useTooltip } from './TooltipProvider';
import { UiIcon } from './UiIcon';

interface TargetFrameProps {
  target: EnemySnapshot | null;
  onClearTarget: () => void;
}

export const TargetFrame: React.FC<TargetFrameProps> = ({ target, onClearTarget }) => {
  const { showTooltip } = useTooltip();
  if (!target) return null;

  const hpFrac = Math.max(0, Math.min(1, target.hp / Math.max(1, target.maxHp)));
  const tierColor =
    target.tier === 'boss'
      ? UITokens.BOSS
      : target.tier === 'elite'
        ? UITokens.ELITE
        : UITokens.TEXT_MUTED;
  const tierLabel =
    target.tier === 'boss' ? 'BOSS' : target.tier === 'elite' ? 'ELITE' : 'NORMAL';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        backgroundColor: 'rgba(14, 15, 20, 0.84)',
        border: `1.5px solid ${
          target.tier === 'boss'
            ? UITokens.BOSS
            : target.tier === 'elite'
              ? UITokens.ELITE
              : 'rgba(140, 99, 48, 0.55)'
        }`,
        borderRadius: 10,
        padding: '6px 10px',
        backdropFilter: 'blur(4px)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span
            style={{
              fontSize: UITokens.FONT_SMALL,
              fontWeight: 800,
              color: tierColor,
              letterSpacing: '0.04em',
            }}
          >
            {tierLabel}
          </span>
          <span
            style={{
              fontSize: UITokens.FONT_BODY,
              fontWeight: 700,
              color: target.dead ? UITokens.TEXT_DIM : UITokens.TEXT,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {target.name}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <span className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT }}>
            {target.dead ? 'DOWN' : `${Math.ceil(target.hp)} / ${Math.round(target.maxHp)}`}
          </span>
          <button
            type="button"
            aria-label="Clear Target"
            onClick={onClearTarget}
            style={{
              minWidth: UITokens.TOUCH_MIN,
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 8px',
              borderRadius: 8,
              backgroundColor: 'rgba(34, 36, 44, 0.85)',
              border: `1px solid ${UITokens.BORDER}`,
              color: UITokens.TEXT_MUTED,
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>
      </div>

      {/* Health bar */}
      <div
        style={{
          height: 8,
          borderRadius: 4,
          backgroundColor: UITokens.HEALTH_MISS,
          overflow: 'hidden',
          border: '1px solid rgba(66,70,84,0.55)',
        }}
      >
        <div
          style={{
            width: `${hpFrac * 100}%`,
            height: '100%',
            backgroundColor: target.tier === 'boss' ? UITokens.BOSS : target.tier === 'elite' ? UITokens.ELITE : UITokens.HEALTH,
          }}
        />
      </div>

      {/* Enemy Cast Bar */}
      {target.isCasting && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.DANGER }}>
            {target.castLabel}
          </span>
          <div
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              backgroundColor: 'rgba(30, 22, 26, 0.9)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${Math.max(0, Math.min(1, target.castProgress)) * 100}%`,
                height: '100%',
                backgroundColor: UITokens.CAST_PURPLE,
              }}
            />
          </div>
        </div>
      )}

      {/* Enemy Debuffs */}
      {target.debuffs.length > 0 && !target.dead && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {target.debuffs.map((db) => (
            <DebuffChip key={db.id} db={db} onInspect={(el) => showTooltip({ kind: 'buff', effectId: db.id, name: db.name, remaining: db.remaining, color: db.color }, el)} />
          ))}
        </div>
      )}
    </div>
  );
};

const DebuffChip: React.FC<{
  db: { id: string; name: string; remaining: number; color: string };
  onInspect: (el: HTMLElement) => void;
}> = ({ db, onInspect }) => {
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
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        minHeight: UITokens.TOUCH_MIN,
        padding: '4px 10px',
        borderRadius: 8,
        backgroundColor: 'rgba(26, 28, 36, 0.85)',
        border: `1px solid ${db.color}88`,
        color: db.color,
        fontSize: UITokens.FONT_SMALL,
        fontWeight: 700,
        cursor: 'pointer',
      }}
    >
      <UiIcon name={db.id.includes('frost') || db.id.includes('chill') || db.id.includes('slow') ? 'snowflake' : 'flame'} size={12} color={db.color} />
      <span>{db.name}</span>
      <span className="dstlv-mono">{db.remaining.toFixed(1)}s</span>
    </button>
  );
};
