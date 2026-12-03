import React from 'react';
import { schoolColor, UITokens } from '../theme/tokens';
import type { DeathRecapData } from '../types/game';
import { UiIcon } from './UiIcon';

interface DeathRecapOverlayProps {
  recap: DeathRecapData;
  onRespawn: () => void;
  onDismiss: () => void;
}

export const DeathRecapOverlay: React.FC<DeathRecapOverlayProps> = ({
  recap,
  onRespawn,
  onDismiss,
}) => {
  return (
    <div
      role="dialog"
      aria-label="Death Recap"
      style={{
        position: 'absolute',
        inset: 12,
        backgroundColor: 'rgba(13, 8, 11, 0.92)',
        backdropFilter: 'blur(6px)',
        border: `1.5px solid ${UITokens.DANGER}`,
        borderRadius: UITokens.RADIUS_LG,
        padding: '16px',
        zIndex: 65,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        color: UITokens.TEXT,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <UiIcon name="skull" size={26} color={UITokens.DANGER} />
          <div>
            <div className="dstlv-display" style={{ fontSize: 22, fontWeight: 800, color: UITokens.DANGER }}>
              FALLEN
            </div>
            <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
              Death Recap · Survived {recap.survivedSec.toFixed(1)}s
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss Death Recap"
          style={{
            minWidth: 44,
            minHeight: 44,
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

      {/* Killing Blow Highlight */}
      <div
        style={{
          padding: '10px 12px',
          borderRadius: 10,
          backgroundColor: 'rgba(207, 63, 52, 0.16)',
          border: `1px solid rgba(224, 79, 68, 0.65)`,
        }}
      >
        <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: '#ffada6' }}>
          KILLING BLOW
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
          <span style={{ fontSize: UITokens.FONT_LG, fontWeight: 800 }}>
            {recap.killerName} · {recap.killingAbility}
          </span>
          <span
            className="dstlv-mono"
            style={{
              fontSize: UITokens.FONT_TITLE,
              fontWeight: 800,
              color: schoolColor(recap.killingSchool),
            }}
          >
            -{recap.killingAmount}
          </span>
        </div>
      </div>

      {/* Recent Damage & Heal Log */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.ACCENT }}>
          RECENT COMBAT LOG
        </div>
        {recap.recentHits.length === 0 ? (
          <div style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT_MUTED }}>
            No prior combat hits recorded.
          </div>
        ) : (
          recap.recentHits.map((hit) => (
            <div
              key={hit.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 10px',
                borderRadius: 8,
                backgroundColor: 'rgba(24, 26, 33, 0.78)',
                border: '1px solid rgba(66, 70, 84, 0.45)',
                gap: 8,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: UITokens.FONT_BODY, fontWeight: 700, color: UITokens.TEXT }}>
                  {hit.abilityName}
                </div>
                <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
                  {hit.sourceName} · {hit.school}
                  {hit.absorbed > 0 ? ` (${hit.absorbed} absorbed)` : ''}
                </div>
              </div>
              <span
                className="dstlv-mono"
                style={{
                  fontSize: UITokens.FONT_MD,
                  fontWeight: 800,
                  color: hit.kind === 'heal' ? UITokens.HEAL : schoolColor(hit.school),
                  flexShrink: 0,
                }}
              >
                {hit.kind === 'heal' ? `+${hit.amount}` : `-${hit.amount}`}
              </span>
            </div>
          ))
        )}
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button
          type="button"
          className="dstlv-btn"
          onClick={onRespawn}
          style={{
            flex: 1,
            minHeight: 46,
            borderColor: UITokens.ACCENT,
            color: UITokens.ACCENT,
          }}
        >
          Respawn Now
        </button>
        <button
          type="button"
          className="dstlv-btn"
          onClick={onDismiss}
          style={{ minHeight: 46, padding: '0 16px' }}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
};
