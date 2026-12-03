import React from 'react';
import { schoolColor, UITokens } from '../theme/tokens';
import type { PlayerSnapshot } from '../types/game';

interface PassivesOverlayProps {
  player: PlayerSnapshot;
  onClose: () => void;
}

export const PassivesOverlay: React.FC<PassivesOverlayProps> = ({ player, onClose }) => {
  const allSpells = player.ultAbility
    ? [...player.abilities, player.ultAbility]
    : player.abilities;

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
        padding: '16px 20px',
        color: UITokens.TEXT,
        zIndex: 55,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>
            {player.specName} · {player.role} Spells & Effects
          </div>
          <div style={{ fontSize: 12, color: UITokens.TEXT_MUTED, marginTop: 2 }}>
            Aspect Points: {player.aspectPointLabel} ({player.charges} / {player.chargesMax})
          </div>
        </div>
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

      <div style={{ flex: 1, overflowY: 'auto', marginTop: 14, paddingRight: 4 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: UITokens.ACCENT, marginBottom: 8 }}>
          Active Kit (Registry Resolved)
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {allSpells.map((sp, i) => (
            <div
              key={sp.spellId}
              style={{
                backgroundColor: 'rgba(26, 28, 36, 0.64)',
                border: '1px solid rgba(66, 70, 84, 0.45)',
                borderRadius: 8,
                padding: '8px 12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: schoolColor(sp.school) }}>
                  {sp.is_ultimate ? '[ULT] ' : `${i + 1}. `}
                  {sp.name}
                </span>
                <span style={{ fontSize: 11, color: UITokens.TEXT_MUTED, fontVariantNumeric: 'tabular-nums' }}>
                  {sp.cast_time > 0 ? `${sp.cast_time.toFixed(2)}s cast` : 'Instant'}
                  {sp.cooldown > 0 ? ` · ${sp.cooldown.toFixed(1)}s CD` : ''}
                  {sp.cost > 0 ? ` · ${sp.cost} ${player.resourceKind === 'rage' ? 'Rage' : 'Mana'}` : ''}
                </span>
              </div>
              <div style={{ fontSize: 12, color: UITokens.TEXT_MUTED, marginTop: 4 }}>
                {sp.description}
              </div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 12, fontWeight: 700, color: UITokens.ACCENT, marginTop: 16, marginBottom: 6 }}>
          Aspect Passives
        </div>
        <ul style={{ margin: '0 0 0 18px', padding: 0, fontSize: 13, lineHeight: 1.6, color: UITokens.TEXT }}>
          {player.passives.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>

        <div style={{ fontSize: 12, fontWeight: 700, color: UITokens.ACCENT, marginTop: 16, marginBottom: 6 }}>
          Current Active Effects
        </div>
        {player.buffs.length === 0 && player.absorbRemaining <= 0 ? (
          <div style={{ fontSize: 13, color: UITokens.TEXT_DIM }}>No active effects.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            {player.buffs.map((b) => (
              <div key={b.id} style={{ color: b.color }}>
                {b.name} · {b.remaining >= 900 ? 'Toggle Active' : `${b.remaining.toFixed(1)}s`}
              </div>
            ))}
            {player.absorbRemaining > 0 && (
              <div style={{ color: '#73ccff' }}>
                Barrier Absorb: {Math.ceil(player.absorbRemaining)} / {Math.ceil(player.absorbMax)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
