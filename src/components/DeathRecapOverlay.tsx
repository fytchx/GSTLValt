import React from 'react';
import { schoolColor, UITokens } from '../theme/tokens';
import type { DeathRecapData } from '../types/game';
import {
  OrnateButton,
  OrnateCloseButton,
  OrnateDivider,
  OrnateHeaderPlaque,
  OrnateModalFrame,
} from './OrnateChrome';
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
    <OrnateModalFrame
      role="dialog"
      ariaLabel="Death Recap"
      zIndex={65}
      inset={12}
      padding={16}
      gap={12}
      borderColor={UITokens.DANGER}
      backgroundColor="#120b0e"
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <OrnateHeaderPlaque>
          <UiIcon name="skull" size={20} color={UITokens.DANGER} />
          <span className="dstlv-display" style={{ fontSize: 19, fontWeight: 800, color: UITokens.DANGER }}>
            FALLEN
          </span>
        </OrnateHeaderPlaque>
        <OrnateCloseButton onClick={onDismiss} ariaLabel="Dismiss Death Recap" />
      </div>

      <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
        Death Recap · Survived {recap.survivedSec.toFixed(1)}s
      </div>

      <OrnateDivider />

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
        <OrnateButton variant="primary" onClick={onRespawn} style={{ flex: 1, minHeight: 46 }}>
          Respawn Now
        </OrnateButton>
        <OrnateButton variant="secondary" onClick={onDismiss} style={{ minHeight: 46, padding: '0 16px' }}>
          Dismiss
        </OrnateButton>
      </div>
    </OrnateModalFrame>
  );
};
