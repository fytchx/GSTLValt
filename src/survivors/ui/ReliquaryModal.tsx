import React from 'react';
import type { ReliquaryChoiceDef } from '../data/index';
import { HeaderPlaque, OrnatePanel } from './OrnateUI';

interface Props {
  choices: ReliquaryChoiceDef[];
  onPick: (i: number) => void;
}

/** Choice-based Mini-Boss Reliquary Chest modal (Chunk 3). */
export const ReliquaryModal: React.FC<Props> = ({ choices, onPick }) => (
  <div className="sv-modal">
    <OrnatePanel className="sv-modal-box sv-enter-anim" accentColor="#e0a040">
      <HeaderPlaque>
        <h2 className="sv-plaque-h2">Reliquary Chest</h2>
      </HeaderPlaque>
      <p className="sv-modal-sub">Choose your spoils from the fallen Champion</p>

      <div className="sv-choice-list">
        {choices.map((c, i) => (
          <button
            key={c.id}
            className="sv-card"
            onClick={() => onPick(i)}
            style={{ borderColor: c.color, animationDelay: `${i * 45}ms` }}
          >
            <span className="sv-card-glyph" style={{ color: c.color, borderColor: c.color }}>
              {c.glyph}
            </span>
            <span className="sv-card-body">
              <span className="sv-card-name">
                <span>{c.name}</span>
                <em>RELIC</em>
              </span>
              <span className="sv-card-text">{c.desc}</span>
            </span>
          </button>
        ))}
      </div>
    </OrnatePanel>
  </div>
);
