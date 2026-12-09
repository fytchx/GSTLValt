import React from 'react';
import { ABILITIES } from '../data/index';
import type { Choice } from '../engine/sim';
import { iconFor } from './icons';
import { CurrencyIcon, HeaderPlaque, OrnatePanel } from './OrnateUI';

interface Props {
  level: number;
  choices: Choice[];
  rerolls: number;
  onPick: (i: number) => void;
  onReroll: () => void;
}

/** Pause-on-level-up draft: pick 1 of 3, with synergy badges. */
export const LevelUpModal: React.FC<Props> = ({ level, choices, rerolls, onPick, onReroll }) => (
  <div className="sv-modal">
    <OrnatePanel className="sv-modal-box sv-enter-anim">
      <HeaderPlaque>
        <h2 className="sv-plaque-h2">Level {level}</h2>
      </HeaderPlaque>
      <p className="sv-modal-sub">{choices[0]?.type === 'stat' ? 'Choose a stat blessing' : 'Choose an ability or upgrade'}</p>

      <div className="sv-choice-list">
        {choices.map((c, i) => (
          <button
            key={c.type + c.id}
            className={`sv-card${c.completesSynergy ? ' sv-card-syn-ready' : ''}${c.rarity ? ` sv-rarity-${c.rarity}` : ''}`}
            onClick={() => onPick(i)}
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
              {c.completesSynergy ? (
                <span className="sv-card-badge">SYNERGY READY: {c.completesSynergy}</span>
              ) : (
                c.synergyHint && <span className="sv-card-syn">Synergy path: {c.synergyHint}</span>
              )}
            </span>
          </button>
        ))}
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
