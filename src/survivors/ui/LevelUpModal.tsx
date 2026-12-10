import React from 'react';
import { ABILITIES } from '../data/index';
import type { Choice } from '../engine/sim';
import { iconFor, TAG_ICON } from './icons';
import { CURRENCY_ICONS } from './uiTheme';
import { V2Button, V2Frame } from './V2';
import type { V2Key } from './uiV2.gen';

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

function tallCardFrame(c: Choice): V2Key {
  if (c.completesSynergy) return 'frame_card_tall_legendary';
  if (c.rarity === 'epic') return 'frame_card_tall_epic';
  if (c.rarity === 'rare' || c.type === 'unlock') return 'frame_card_tall_rare';
  return 'frame_card_tall_common';
}

/** Pause-on-level-up draft: pick 1 of 3 tall v2 cards, with synergy badges, Pin & Banish. */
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
  <div className="sv-modal v2-modal-backdrop">
    <V2Frame frame="frame_window_thin" className="v2-modal-win v2-draft-win sv-enter-anim">
      <div className="v2-modal-head">
        <h2>Level {level}</h2>
        <p>{choices[0]?.type === 'stat' ? 'Choose a stat blessing' : 'Choose an ability or upgrade'}</p>
      </div>

      <div className="v2-draft-grid">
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
            <V2Frame
              key={c.type + c.id}
              frame={tallCardFrame(c)}
              className={`v2-draft-card${c.completesSynergy ? ' syn-ready' : ''}${isPinned ? ' pinned' : ''}`}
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
                  <div className="v2-draft-syn ready">SYNERGY: {c.completesSynergy}</div>
                ) : (
                  c.synergyHint && <div className="v2-draft-syn">Synergy: {c.synergyHint}</div>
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
            </V2Frame>
          );
        })}
      </div>

      {rerolls > 0 && (
        <V2Button size="wide" tone="gold" className="v2-draft-reroll" onClick={onReroll}>
          <img src={CURRENCY_ICONS.rerollTokens.src} alt="" />
          <span>Reroll Draft ({rerolls})</span>
        </V2Button>
      )}
    </V2Frame>
  </div>
);
