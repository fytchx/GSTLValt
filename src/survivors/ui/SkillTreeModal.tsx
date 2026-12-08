// Class Skill Tree: spend Talent Essence on 9 nodes in 3 tiers.

import React, { useState } from 'react';
import { CLASSES, CLASS_ORDER, TALENT_TREES, TIER_GATE, type ClassId, type TalentNode } from '../data/index';
import { canRankUp, pointsSpent, type SaveData } from '../engine/persistence';
import { CurrencyIcon, OrnatePanel } from './OrnateUI';

export const SkillTreeModal: React.FC<{
  save: SaveData;
  classId: ClassId;
  onRank: (node: TalentNode) => void;
  onReset: () => void;
  onSelectClass?: (classId: ClassId) => void;
  onClose?: () => void;
  embedded?: boolean;
}> = ({ save, classId, onRank, onReset, onSelectClass, onClose, embedded = false }) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const ranks = save.talents[classId];
  const tiers: (1 | 2 | 3)[] = [1, 2, 3];
  const totalSpent = Object.values(ranks).reduce((a, b) => a + b, 0);

  const content = (
    <>
      <div className="sv-section-header">
        <div>
          <h2 className="sv-section-title">{CLASSES[classId].name} Skill Tree</h2>
          <span className="sv-section-sub">
            {totalSpent} points invested ·{' '}
            <span className="sv-cur-te sv-inline-num">
              <CurrencyIcon kind="talentEssence" size={13} /> {save.talentEssence} TE available
            </span>
          </span>
        </div>
        {!embedded && onClose && (
          <button className="sv-x" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        )}
      </div>

      {onSelectClass && (
        <div className="sv-seg sv-seg-tight" role="tablist" aria-label="Skill Tree Class">
          {CLASS_ORDER.map((id) => (
            <button
              key={id}
              role="tab"
              aria-selected={id === classId}
              className={id === classId ? 'on' : ''}
              onClick={() => {
                setConfirmReset(false);
                onSelectClass(id);
              }}
            >
              {CLASSES[id].name}
            </button>
          ))}
        </div>
      )}

      {tiers.map((tier) => {
        const spentBelow = pointsSpent(ranks, classId, tier);
        const gate = TIER_GATE[tier];
        const open = spentBelow >= gate;
        return (
          <OrnatePanel key={tier} className={`sv-tier${open ? '' : ' locked'}`} simpleCorners>
            <div className="sv-tier-label">
              <span>Tier {tier}</span>
              {!open && (
                <span className="sv-tier-gate">
                  Requires {gate} pts below ({spentBelow}/{gate})
                </span>
              )}
            </div>
            <div className="sv-tier-nodes">
              {TALENT_TREES[classId]
                .filter((n) => n.tier === tier)
                .map((n) => {
                  const r = ranks[n.id] ?? 0;
                  const maxed = r >= n.maxRank;
                  const ok = canRankUp(save, classId, n);
                  return (
                    <button
                      key={n.id}
                      className={`sv-node${n.keystone ? ' key' : ''}${r > 0 ? ' some' : ''}${maxed ? ' maxed' : ''}`}
                      disabled={!ok}
                      onClick={() => {
                        setConfirmReset(false);
                        onRank(n);
                      }}
                    >
                      <span className="sv-node-head">
                        <span className="sv-node-name">{n.name}</span>
                        <span className="sv-node-rank">
                          {r}/{n.maxRank}
                        </span>
                      </span>
                      <span className="sv-node-text">{n.text}</span>
                      {!maxed ? (
                        <span className="sv-node-cost">
                          <CurrencyIcon kind="talentEssence" size={12} /> {n.cost}
                        </span>
                      ) : (
                        <span className="sv-node-max">MAX</span>
                      )}
                    </button>
                  );
                })}
            </div>
          </OrnatePanel>
        );
      })}

      <div className="sv-refund-bar">
        {!confirmReset ? (
          <button className="sv-btn" disabled={totalSpent === 0} onClick={() => setConfirmReset(true)}>
            Refund All Points ({totalSpent})
          </button>
        ) : (
          <div className="sv-confirm-row">
            <button
              className="sv-btn sv-btn-danger"
              onClick={() => {
                onReset();
                setConfirmReset(false);
              }}
            >
              Confirm Refund
            </button>
            <button className="sv-btn" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        )}
      </div>
    </>
  );

  if (embedded) return <div className="sv-tab-panel">{content}</div>;
  return <div className="sv-overlay">{content}</div>;
};
