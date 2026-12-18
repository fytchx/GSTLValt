import React from 'react';
import { ABILITIES } from '../data/index';
import type { Choice } from '../engine/sim';
import { iconFor, TAG_ICON } from './icons';
import { CURRENCY_ICONS } from './uiTheme';

export interface LevelUpStats {
  crit: number;
  haste: number;
  attackSpeed: number;
  armorDr: number;
  movePct: number;
  multicast: number;
}

interface Props {
  level: number;
  choices: Choice[];
  rerolls: number;
  banishesLeft: number;
  pinnedId: string | null;
  stats?: LevelUpStats;
  onPick: (i: number) => void;
  onReroll: () => void;
  onBanish: (i: number) => void;
  onPin: (i: number) => void;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Pause-on-level-up draft reskinned with the gothic forged-iron & ley-crystal menu kit. */
export const LevelUpModal: React.FC<Props> = ({
  level,
  choices,
  rerolls,
  banishesLeft,
  pinnedId,
  stats,
  onPick,
  onReroll,
  onBanish,
  onPin,
}) => (
  <div className="sv-modal v2-modal-backdrop">
    <div className="hg-lu-win sv-enter-anim">
      <div className="hg-lu-head">
        <h2>Level {level}</h2>
        <p>{choices[0]?.type === 'stat' ? 'Choose a stat blessing' : 'Choose an ability or upgrade'}</p>
      </div>

      {stats && (
        <div className="hg-lu-stats" aria-label="Current run stats">
          <span>Crit <b>{pct(stats.crit)}</b></span>
          <span>Haste <b>{pct(stats.haste)}</b></span>
          <span>Atk <b>{pct(stats.attackSpeed)}</b></span>
          <span>DR <b>{pct(stats.armorDr)}</b></span>
          <span>Move <b>{stats.movePct >= 0 ? `+${pct(stats.movePct)}` : pct(stats.movePct)}</b></span>
          {stats.multicast > 0 && <span>Multi <b>{pct(stats.multicast)}</b></span>}
        </div>
      )}

      <div className="hg-divider" />

      <div className="hg-lu-grid">
        {choices.map((c, i) => {
          const isPinned = pinnedId === c.id;
          const canBanish = banishesLeft > 0 && (c.type === 'unlock' || c.type === 'upgrade');
          const badge =
            c.type === 'stat' && c.rarity
              ? c.rarity.toUpperCase()
              : c.type === 'unlock'
              ? 'NEW'
              : c.type === 'heal'
              ? 'HEAL'
              : `Lv ${c.level}`;

          return (
            <div
              key={c.type + c.id}
              className={`hg-lu-card${c.completesSynergy ? ' syn-ready' : ''}${isPinned ? ' pinned' : ''}`}
              onClick={() => onPick(i)}
            >
              <div
                role="button"
                tabIndex={0}
                className="v2-draft-card-inner"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onPick(i);
                  }
                }}
              >
                <div className="v2-draft-top">
                  <span className="v2-draft-glyph" style={{ borderColor: c.color, color: c.color }}>
                    {iconFor(c.id) ? <img src={iconFor(c.id)!} alt="" /> : c.glyph}
                  </span>
                  <span className="v2-draft-badge" style={{ color: c.color }}>{badge}</span>
                </div>

                <div className="v2-draft-name">{c.name}</div>
                {c.type === 'unlock' && (
                  <div className="v2-draft-pool">{ABILITIES[c.id]?.pool === 'neutral' ? 'Vault' : 'Class'}</div>
                )}

                <div className="v2-draft-text">{c.text}</div>

                {(c.type === 'unlock' || c.type === 'upgrade') && ABILITIES[c.id]?.tags?.length ? (
                  <div className="v2-draft-tags">
                    {ABILITIES[c.id].tags.map((t) =>
                      TAG_ICON[t] && iconFor(TAG_ICON[t]) ? <img key={t} src={iconFor(TAG_ICON[t])!} alt={t} title={t} /> : null,
                    )}
                  </div>
                ) : null}

                {c.completesSynergy ? (
                  <div className="v2-draft-syn ready">FUSION: {c.completesSynergy}</div>
                ) : (
                  c.synergyHint && <div className="v2-draft-syn">Fusion: {c.synergyHint}</div>
                )}

                <div className="v2-draft-acts">
                  <button
                    type="button"
                    className={`v2-draft-mini${isPinned ? ' on' : ''}`}
                    title="Pin this card in Slot 1 across a reroll"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPin(i);
                    }}
                  >
                    {isPinned ? 'Pinned' : 'Pin'}
                  </button>
                  {canBanish && (
                    <button
                      type="button"
                      className="v2-draft-mini banish"
                      title="Banish this ability from the current run"
                      onClick={(e) => {
                        e.stopPropagation();
                        onBanish(i);
                      }}
                    >
                      Banish ({banishesLeft})
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {rerolls > 0 && (
        <button type="button" className="hg-lu-reroll" onClick={onReroll}>
          <img src={CURRENCY_ICONS.rerollTokens.src} alt="" />
          <span>Reroll Draft ({rerolls})</span>
        </button>
      )}
    </div>
  </div>
);
