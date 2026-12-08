import React from 'react';
import type { TraderOffer } from '../engine/sim';
import { CurrencyIcon, HeaderPlaque, OrnatePanel } from './OrnateUI';

interface Props {
  gold: number;
  offers: TraderOffer[];
  onBuy: (i: number) => void;
  onClose: () => void;
}

/** Chunk 6: Dark Trader modal — 3 offers paid with run Gold. */
export const TraderModal: React.FC<Props> = ({ gold, offers, onBuy, onClose }) => (
  <div className="sv-modal">
    <OrnatePanel className="sv-modal-box sv-enter-anim">
      <HeaderPlaque>
        <h2 className="sv-plaque-h2">Dark Trader</h2>
      </HeaderPlaque>
      <p className="sv-modal-sub sv-trader-gold">
        <CurrencyIcon kind="gold" size={16} />
        <span>Run Gold: <strong>{gold}</strong></span>
      </p>

      <div className="sv-choice-list">
        {offers.map((o, i) => {
          const canAfford = !o.bought && gold >= o.cost;
          return (
            <button
              key={o.id}
              className={`sv-card${!canAfford ? ' sv-card-disabled' : ''}`}
              disabled={!canAfford}
              onClick={() => onBuy(i)}
              style={{ borderColor: o.bought ? '#3c3e4a' : o.color }}
            >
              <span
                className="sv-card-glyph"
                style={{ color: o.color, borderColor: o.bought ? '#3c3e4a' : o.color }}
              >
                {o.glyph}
              </span>
              <span className="sv-card-body">
                <span className="sv-card-name">
                  <span>{o.name}</span>
                  <em className="sv-trader-cost">
                    {o.bought ? (
                      'SOLD'
                    ) : (
                      <>
                        <CurrencyIcon kind="gold" size={13} />
                        <span>{o.cost}</span>
                      </>
                    )}
                  </em>
                </span>
                <span className="sv-card-text">{o.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      <button className="sv-btn sv-btn-secondary" onClick={onClose}>
        Leave Trader
      </button>
    </OrnatePanel>
  </div>
);
