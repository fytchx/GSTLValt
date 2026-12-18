import React from 'react';
import type { ReliquaryChoiceDef } from '../data/index';

interface Props {
  choices: ReliquaryChoiceDef[];
  onPick: (i: number) => void;
}

/** Choice-based Mini-Boss Reliquary Chest modal styled with the gothic menu kit. */
export const ReliquaryModal: React.FC<Props> = ({ choices, onPick }) => (
  <div className="sv-modal v2-modal-backdrop">
    <div className="hg-lu-win sv-enter-anim">
      <div className="hg-lu-head">
        <h2>Reliquary Chest</h2>
        <p>Choose your spoils from the fallen Champion</p>
      </div>
      <div className="hg-divider" />

      <div className="hg-reliq-list">
        {choices.map((c, i) => (
          <button
            key={c.id}
            type="button"
            className="hg-reliq-card"
            onClick={() => onPick(i)}
            style={{ '--hg-ac': c.color } as React.CSSProperties}
          >
            <span className="hg-reliq-glyph" style={{ color: c.color, borderColor: c.color }}>
              {c.glyph}
            </span>
            <span className="hg-reliq-body">
              <span className="hg-reliq-top">
                <b>{c.name}</b>
                <em>RELIC</em>
              </span>
              <span className="hg-reliq-desc">{c.desc}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  </div>
);
