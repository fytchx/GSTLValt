import React from 'react';
import type { RunSummary } from '../engine/sim';
import type { RunRewards } from '../engine/lootAndCraft';
import { GEAR_STATS, RARITY, SLOT_NAMES, type GearSlot } from '../data/index';
import { fmtTime } from './format';
import { CurrencyIcon, HeaderPlaque, OrnateDivider, OrnatePanel, UiGlyph } from './OrnateUI';

const SLOT_ICONS: Record<GearSlot, string> = {
  weapon: 'slot_sword',
  helm: 'slot_helm',
  armor: 'slot_chest',
  boots: 'winged_boot',
  relic: 'slot_amulet',
  ring: 'slot_ring',
};

interface Props {
  won: boolean;
  stats: RunSummary;
  rewards: RunRewards | null;
  synergies: string[];
  onRestart: () => void;
  onCampfire: () => void;
}

/** Run summary + persistent rewards (already saved when this shows). */
export const RunEndModal: React.FC<Props> = ({ won, stats, rewards, synergies, onRestart, onCampfire }) => (
  <div className="sv-modal">
    <OrnatePanel className="sv-modal-box sv-enter-anim" accentColor={won ? '#ffd147' : '#cf3f34'}>
      <HeaderPlaque>
        <h2 className={`sv-plaque-h2 ${won ? 'sv-win' : 'sv-lose'}`}>
          {won ? 'The Warden Falls' : 'You Have Fallen'}
        </h2>
      </HeaderPlaque>

      <div className="sv-summary">
        <div>
          <span>Survived</span>
          <b>{fmtTime(stats.time)}</b>
        </div>
        <div>
          <span>Level</span>
          <b>{stats.level}</b>
        </div>
        <div>
          <span>Kills</span>
          <b>{stats.kills.toLocaleString()}</b>
        </div>
        <div>
          <span>Damage</span>
          <b>{Math.round(stats.damageDealt).toLocaleString()}</b>
        </div>
      </div>

      {synergies.length > 0 && (
        <div className="sv-syn-own">Synergies: {synergies.join(' · ')}</div>
      )}

      {rewards && (
        <>
          <OrnateDivider />
          <div className="sv-rewards">
            <div className="sv-rewards-row">
              <span className="sv-wallet-item sv-cur-gold">
                <CurrencyIcon kind="gold" size={16} />
                <span>+{rewards.gold.toLocaleString()} Gold</span>
              </span>
              <span className="sv-wallet-item sv-cur-te">
                <CurrencyIcon kind="talentEssence" size={16} />
                <span>+{rewards.talentEssence} TE</span>
              </span>
            </div>

            {rewards.items.map((it) => (
              <div
                key={it.id}
                className="sv-reward-item"
                style={{ borderColor: RARITY[it.rarity].color }}
              >
                <div className="sv-item-icon-box" style={{ borderColor: RARITY[it.rarity].color }}>
                  <UiGlyph name={SLOT_ICONS[it.slot]} size={18} />
                </div>
                <div className="sv-reward-copy">
                  <b style={{ color: RARITY[it.rarity].color }}>{it.name}</b>
                  <span>
                    {RARITY[it.rarity].name} {SLOT_NAMES[it.slot]} ·{' '}
                    {it.stats.map((x) => GEAR_STATS[x.stat].name).join(', ')}
                  </span>
                </div>
              </div>
            ))}
            {rewards.items.length === 0 && (
              <div className="sv-hint">Survive 1:00 or longer to recover gear from the Prison.</div>
            )}
          </div>
        </>
      )}

      <div className="sv-modal-actions">
        <button className="sv-btn sv-btn-primary" onClick={onRestart}>
          Run Again
        </button>
        <button className="sv-btn" onClick={onCampfire}>
          Campfire
        </button>
      </div>
    </OrnatePanel>
  </div>
);
