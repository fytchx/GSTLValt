import React from 'react';
import { ALTAR_SEALS, type AltarCost } from '../data/index';
import type { SaveData } from '../engine/persistence';
import { CurrencyIcon, HeaderPlaque, OrnatePanel } from './OrnateUI';

interface Props {
  save: SaveData;
  onOffer: (sealId: string) => void;
}

function canAfford(save: SaveData, c: AltarCost): boolean {
  return (
    save.gold >= (c.gold ?? 0) &&
    save.scrap >= (c.scrap ?? 0) &&
    save.talentEssence >= (c.talentEssence ?? 0)
  );
}

export const AltarTab: React.FC<Props> = ({ save, onOffer }) => {
  const awakened = new Set(save.awakenedSeals);
  const sealed = ALTAR_SEALS.filter((s) => !awakened.has(s.id));
  const revealed = ALTAR_SEALS.filter((s) => awakened.has(s.id));

  return (
    <div className="sv-altar">
      <OrnatePanel className="sv-altar-head">
        <HeaderPlaque>
          <h2 className="sv-plaque-h2">The Blood Altar</h2>
        </HeaderPlaque>
        <p className="sv-altar-intro">
          Secrets stir in the dark as you climb. Pay the Altar&apos;s tithe to break a seal early,
          or uncover its truth inside the Vaults.
        </p>
        <div className="sv-altar-tally">
          <span>Awakened</span>
          <strong>{revealed.length} / {ALTAR_SEALS.length}</strong>
        </div>
      </OrnatePanel>

      {sealed.length > 0 && (
        <div className="sv-altar-section">
          <h3 className="sv-altar-h3">Sealed Whispers</h3>
          <div className="sv-altar-list">
            {sealed.map((seal) => {
              const ok = canAfford(save, seal.cost);
              return (
                <OrnatePanel key={seal.id} className="sv-altar-card sv-altar-sealed">
                  <div className="sv-altar-card-top">
                    <span className="sv-altar-title">??? · {seal.title}</span>
                    <span className="sv-altar-tag">{seal.kind === 'lore' ? 'Chronicle' : seal.kind === 'shared' ? 'Vault Relic' : 'Class Secret'}</span>
                  </div>
                  <p className="sv-altar-whisper">&ldquo;{seal.whisper}&rdquo;</p>
                  <button
                    className={`sv-btn sv-altar-offer${ok ? '' : ' sv-card-disabled'}`}
                    disabled={!ok}
                    onClick={() => onOffer(seal.id)}
                  >
                    <span>Offer</span>
                    {(seal.cost.gold ?? 0) > 0 && (
                      <span className="sv-trader-cost"><CurrencyIcon kind="gold" size={13} />{seal.cost.gold}</span>
                    )}
                    {(seal.cost.scrap ?? 0) > 0 && (
                      <span className="sv-trader-cost"><CurrencyIcon kind="scrap" size={13} />{seal.cost.scrap}</span>
                    )}
                    {(seal.cost.talentEssence ?? 0) > 0 && (
                      <span className="sv-trader-cost"><CurrencyIcon kind="talentEssence" size={13} />{seal.cost.talentEssence}</span>
                    )}
                  </button>
                </OrnatePanel>
              );
            })}
          </div>
        </div>
      )}

      {revealed.length > 0 && (
        <div className="sv-altar-section">
          <h3 className="sv-altar-h3">Awakened</h3>
          <div className="sv-altar-list">
            {revealed.map((seal) => (
              <OrnatePanel key={seal.id} className="sv-altar-card sv-altar-open">
                <div className="sv-altar-card-top">
                  <span className="sv-altar-title">{seal.title}</span>
                  <span className="sv-altar-tag sv-altar-tag-open">Awakened</span>
                </div>
                <p className="sv-altar-lore">{seal.lore}</p>
                <div className="sv-altar-reward">{seal.rewardText}</div>
              </OrnatePanel>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
