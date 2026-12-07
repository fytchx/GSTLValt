import React from 'react';
import type { RunSummary } from '../engine/sim';
import type { RunRewards } from '../engine/lootAndCraft';
import { GEAR_STATS, RARITY, SLOT_NAMES } from '../data/index';

function fmtTime(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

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
    <h2 className={won ? 'sv-win' : 'sv-lose'}>{won ? 'The Warden Falls' : 'You Have Fallen'}</h2>
    <div className="sv-summary">
      <div><span>Survived</span><b>{fmtTime(stats.time)}</b></div>
      <div><span>Level</span><b>{stats.level}</b></div>
      <div><span>Kills</span><b>{stats.kills}</b></div>
      <div><span>Damage</span><b>{Math.round(stats.damageDealt).toLocaleString()}</b></div>
    </div>
    {rewards && (
      <div className="sv-rewards">
        <div className="sv-rewards-row">
          <span className="sv-cur-gold">● {rewards.gold} Gold</span>
          <span className="sv-cur-te">✦ {rewards.talentEssence} Talent Essence</span>
        </div>
        {rewards.items.map((it) => (
          <div key={it.id} className="sv-reward-item" style={{ borderColor: RARITY[it.rarity].color }}>
            <b style={{ color: RARITY[it.rarity].color }}>{it.name}</b>
            <span> {RARITY[it.rarity].name} {SLOT_NAMES[it.slot]} · {it.stats.map((x) => GEAR_STATS[x.stat].name).join(', ')}</span>
          </div>
        ))}
        {rewards.items.length === 0 && <div className="sv-hint">Survive 1:00 or more for gear drops.</div>}
      </div>
    )}
    {synergies.length > 0 && <div className="sv-syn-own">{synergies.join(' · ')}</div>}
    <button className="sv-btn sv-btn-primary" onClick={onRestart}>Run Again</button>
    <button className="sv-btn" onClick={onCampfire}>Campfire</button>
  </div>
);
