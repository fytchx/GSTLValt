import React from 'react';
import { ABILITIES } from '../data/index';
import type { Choice } from '../engine/sim';
import { iconFor, TAG_ICON } from './icons';
import { CurrencyIcon, HeaderPlaque, OrnatePanel } from './OrnateUI';

interface Props {
  level: number;
  choices: Choice[];
  rerolls: number;
  banishesLeft: number;
  pinnedId: string | null;
  onPick: (i: number) => void;
  onReroll: () => void;
  onBanish: (i: number) => void;
  onPin: (i: number) => void;
}

/** Pause-on-level-up draft: pick 1 of 3, with synergy badges, Pin & Banish. */
export const LevelUpModal: React.FC<Props> = ({
  level,
  choices,
  rerolls,
  banishesLeft,
  pinnedId,
  onPick,
  onReroll,
  onBanish,
  onPin,
}) => (
  <div className="sv-modal">
    <OrnatePanel className="sv-modal-box sv-enter-anim">
      <HeaderPlaque>
        <h2 className="sv-plaque-h2">Level {level}</h2>
      </HeaderPlaque>
      <p className="sv-modal-sub">{choices[0]?.type === 'stat' ? 'Choose a stat blessing' : 'Choose an ability or upgrade'}</p>

      <div className="sv-choice-list">
        {choices.map((c, i) => {
          const isPinned = pinnedId === c.id;
          const canBanish = banishesLeft > 0 && (c.type === 'unlock' || c.type === 'upgrade');
          return (
            <div
              key={c.type + c.id}
              role="button"
              tabIndex={0}
              className={`sv-card${c.completesSynergy ? ' sv-card-syn-ready' : ''}${c.rarity ? ` sv-rarity-${c.rarity}` : ''}${isPinned ? ' sv-card-pinned' : ''}`}
              onClick={() => onPick(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onPick(i);
                }
              }}
              style={{ borderColor: c.color, animationDelay: `${i * 45}ms` }}
            >
              <span className="sv-card-glyph" style={{ color: c.color, borderColor: c.color }}>
                {iconFor(c.id) ? <img src={iconFor(c.id)!} alt="" /> : c.glyph}
              </span>
              <span className="sv-card-body">
                <span className="sv-card-name">
                  <span>{c.name}{c.type === 'unlock' ? (ABILITIES[c.id]?.pool === 'neutral' ? ' · Vault' : ' · Class') : ''}</span>
                  <em>{c.type === 'stat' && c.rarity ? c.rarity.toUpperCase() : c.type === 'unlock' ? 'NEW' : c.type === 'heal' ? 'HEAL' : `Lv ${c.level}`}</em>
                </span>
                <span className="sv-card-text">{c.text}</span>
                {(c.type === 'unlock' || c.type === 'upgrade') && ABILITIES[c.id]?.tags?.length ? (
                  <span className="sv-card-tags">
                    {ABILITIES[c.id].tags.map((t) =>
                      TAG_ICON[t] && iconFor(TAG_ICON[t]) ? <img key={t} src={iconFor(TAG_ICON[t])!} alt={t} title={t} /> : null,
                    )}
                  </span>
                ) : null}
                {c.completesSynergy ? (
                  <span className="sv-card-badge">SYNERGY READY: {c.completesSynergy}</span>
                ) : (
                  c.synergyHint && <span className="sv-card-syn">Synergy path: {c.synergyHint}</span>
                )}
                <span className="sv-card-actions">
                  <button
                    type="button"
                    className={`sv-card-act-btn${isPinned ? ' on' : ''}`}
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
                      className="sv-card-act-btn banish"
                      title="Permanently remove this ability from the current run's draft pool"
                      onClick={(e) => {
                        e.stopPropagation();
                        onBanish(i);
                      }}
                    >
                      Banish ({banishesLeft})
                    </button>
                  )}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      {rerolls > 0 && (
        <button className="sv-btn sv-btn-reroll" onClick={onReroll}>
          <span className="sv-btn-inline">
            <CurrencyIcon kind="rerollTokens" size={16} />
            <span>Reroll Draft ({rerolls})</span>
          </span>
        </button>
      )}
    </OrnatePanel>
  </div>
);
