// Class Skill Tree: spend Talent Essence on 9 nodes in 3 tiers.

import React from 'react';
import { CLASSES, TALENT_TREES, TIER_GATE, type ClassId, type TalentNode } from '../data/index';
import { canRankUp, pointsSpent, type SaveData } from '../engine/persistence';

export const SkillTreeModal: React.FC<{
  save: SaveData;
  classId: ClassId;
  onRank: (node: TalentNode) => void;
  onReset: () => void;
  onClose: () => void;
}> = ({ save, classId, onRank, onReset, onClose }) => {
  const ranks = save.talents[classId];
  const tiers: (1 | 2 | 3)[] = [1, 2, 3];
  return (
    <div className="sv-overlay">
      <div className="sv-ov-head">
        <h2>{CLASSES[classId].name} Skill Tree</h2>
        <button className="sv-x" aria-label="Close" onClick={onClose}>✕</button>
      </div>
      <div className="sv-wallet">
        <span className="sv-cur-te">✦ {save.talentEssence} Talent Essence</span>
      </div>
      {tiers.map((tier) => {
        const open = pointsSpent(ranks, classId, tier) >= TIER_GATE[tier];
        return (
          <div key={tier} className={`sv-tier${open ? '' : ' locked'}`}>
            <div className="sv-tier-label">
              Tier {tier}{!open && ` · spend ${TIER_GATE[tier]} points below to unlock`}
            </div>
            <div className="sv-tier-nodes">
              {TALENT_TREES[classId].filter((n) => n.tier === tier).map((n) => {
                const r = ranks[n.id] ?? 0;
                const ok = canRankUp(save, classId, n);
                return (
                  <button
                    key={n.id}
                    className={`sv-node${n.keystone ? ' key' : ''}${r > 0 ? ' some' : ''}`}
                    disabled={!ok}
                    onClick={() => onRank(n)}
                  >
                    <span className="sv-node-name">{n.name}</span>
                    <span className="sv-node-rank">{r}/{n.maxRank}</span>
                    <span className="sv-node-text">{n.text}</span>
                    {r < n.maxRank && <span className="sv-node-cost">{n.cost} ✦</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <button className="sv-btn" onClick={onReset}>Refund all points</button>
    </div>
  );
};
