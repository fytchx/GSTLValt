import React from 'react';
import type { RunSummary } from '../engine/sim';

function fmtTime(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface Props {
  won: boolean;
  stats: RunSummary;
  synergies: string[];
  onRestart: () => void;
  onCampfire: () => void;
}

/** Run summary. Chunk 4b adds Gold, Talent Essence and gear rewards here. */
export const RunEndModal: React.FC<Props> = ({ won, stats, synergies, onRestart, onCampfire }) => (
  <div className="sv-modal">
    <h2 className={won ? 'sv-win' : 'sv-lose'}>{won ? 'The Warden Falls' : 'You Have Fallen'}</h2>
    <div className="sv-summary">
      <div><span>Survived</span><b>{fmtTime(stats.time)}</b></div>
      <div><span>Level</span><b>{stats.level}</b></div>
      <div><span>Kills</span><b>{stats.kills}</b></div>
      <div><span>Damage</span><b>{Math.round(stats.damageDealt).toLocaleString()}</b></div>
    </div>
    {synergies.length > 0 && <div className="sv-syn-own">{synergies.join(' · ')}</div>}
    <button className="sv-btn sv-btn-primary" onClick={onRestart}>Run Again</button>
    <button className="sv-btn" onClick={onCampfire}>Campfire</button>
  </div>
);
