import React from 'react';
import type { Choice } from '../engine/sim';
import { iconFor } from './icons';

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
    <h2>Level {level}</h2>
    <p className="sv-modal-sub">Choose one</p>
    {choices.map((c, i) => (
      <button
        key={c.type + c.id}
        className={`sv-card${c.completesSynergy ? ' sv-card-syn-ready' : ''}`}
        onClick={() => onPick(i)}
        style={{ borderColor: c.color }}
      >
        <span className="sv-card-glyph" style={{ color: c.color, borderColor: c.color }}>
          {iconFor(c.id) ? <img src={iconFor(c.id)!} alt="" /> : c.glyph}
        </span>
        <span className="sv-card-body">
          <span className="sv-card-name">
            {c.name}
            <em>{c.type === 'unlock' ? 'NEW' : c.type === 'heal' ? '' : `Lv ${c.level}`}</em>
          </span>
          <span className="sv-card-text">{c.text}</span>
          {c.completesSynergy ? (
            <span className="sv-card-badge">SYNERGY: {c.completesSynergy}</span>
          ) : (
            c.synergyHint && <span className="sv-card-syn">Synergy path: {c.synergyHint}</span>
          )}
        </span>
      </button>
    ))}
    {rerolls > 0 && (
      <button className="sv-btn" onClick={onReroll}>Reroll ({rerolls})</button>
    )}
  </div>
);
