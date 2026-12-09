// Class Skill Tree: 9 talent nodes in 3 tiers on the class's carved backdrop.
// Tap a node to read it, then Learn to spend Talent Essence.

import React, { useState } from 'react';
import { CLASSES, CLASS_ORDER, TALENT_TREES, TIER_GATE, type ClassId, type TalentNode } from '../data/index';
import { canRankUp, pointsSpent, type SaveData } from '../engine/persistence';
import { iconFor } from './icons';
import { CurrencyIcon } from './OrnateUI';
import { kit, kitBg } from './screenArt';

export const ClassCrests: React.FC<{ classId: ClassId; onSelect: (id: ClassId) => void }> = ({ classId, onSelect }) => (
  <div className="sv-crests" role="tablist" aria-label="Class">
    {CLASS_ORDER.map((id) => {
      const on = id === classId;
      const src = kit(on ? `crest_${id}` : `crest_${id}_dim`);
      return (
        <button key={id} role="tab" aria-selected={on} className={`sv-crest${on ? ' on' : ''}`} onClick={() => onSelect(id)}>
          {src ? <img src={src} alt="" draggable={false} /> : null}
          <span>{CLASSES[id].name}</span>
        </button>
      );
    })}
  </div>
);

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
  const [selId, setSelId] = useState<string | null>(null);
  const ranks = save.talents[classId];
  const tiers: (1 | 2 | 3)[] = [1, 2, 3];
  const totalSpent = Object.values(ranks).reduce((a, b) => a + b, 0);
  const nodes = TALENT_TREES[classId];
  const sel = nodes.find((n) => n.id === selId) ?? null;
  const tierOpen = (tier: 1 | 2 | 3) => pointsSpent(ranks, classId, tier) >= TIER_GATE[tier];

  const content = (
    <>
      <div className="sv-section-header">
        <div>
          <h2 className="sv-section-title">{CLASSES[classId].name} Talents</h2>
          <span className="sv-section-sub">
            {totalSpent} invested ·{' '}
            <span className="sv-cur-te sv-inline-num">
              <CurrencyIcon kind="talentEssence" size={13} /> {save.talentEssence} TE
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
        <ClassCrests
          classId={classId}
          onSelect={(id) => {
            setConfirmReset(false);
            setSelId(null);
            onSelectClass(id);
          }}
        />
      )}

      <div className={`sv-tree sv-tree-${classId}`} style={{ backgroundImage: kitBg(`tree_${classId}`) }}>
        {tiers.map((tier) => {
          const open = tierOpen(tier);
          const spentBelow = pointsSpent(ranks, classId, tier);
          return (
            <React.Fragment key={tier}>
              {tier > 1 && (
                <div className={`sv-tree-link${open ? ' open' : ''}`} style={{ backgroundImage: kitBg('linkChain') }} />
              )}
              <div className={`sv-tree-tier${open ? '' : ' locked'}`}>
                <div className="sv-tree-tier-label">
                  Tier {tier}
                  {!open && (
                    <em>
                      {' '}
                      · {spentBelow}/{TIER_GATE[tier]} pts
                    </em>
                  )}
                </div>
                <div className="sv-tree-row">
                  {nodes
                    .filter((n) => n.tier === tier)
                    .map((n) => {
                      const r = ranks[n.id] ?? 0;
                      const maxed = r >= n.maxRank;
                      const frame = n.keystone ? 'nodeKeystone' : tier === 1 ? 'nodeMinor' : 'nodeNotable';
                      const icon = iconFor(`tal_${classId}_${n.id}`);
                      return (
                        <button
                          key={n.id}
                          className={`sv-tnode${n.keystone ? ' key' : ''}${r > 0 ? ' some' : ''}${maxed ? ' maxed' : ''}${
                            n.id === selId ? ' sel' : ''
                          }${canRankUp(save, classId, n) ? ' can' : ''}`}
                          onClick={() => {
                            setConfirmReset(false);
                            setSelId(n.id);
                          }}
                        >
                          <span className="sv-tnode-art">
                            {icon && <img className="sv-tnode-icon" src={icon} alt="" draggable={false} />}
                            <img className="sv-tnode-frame" src={kit(frame)} alt="" draggable={false} />
                          </span>
                          <span className="sv-tnode-rank">
                            {r}/{n.maxRank}
                          </span>
                          <span className="sv-tnode-name">{n.name}</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {sel && (
        <div className="sv-tdetail" style={{ borderImageSource: kitBg('tooltip') }}>
          <div className="sv-tdetail-head">
            <b>{sel.name}</b>
            <span>
              Rank {ranks[sel.id] ?? 0}/{sel.maxRank}
            </span>
          </div>
          <p>{sel.text}</p>
          {(ranks[sel.id] ?? 0) >= sel.maxRank ? (
            <div className="sv-tdetail-max">Mastered</div>
          ) : (
            <button
              className="sv-btn sv-btn-primary"
              disabled={!canRankUp(save, classId, sel)}
              onClick={() => onRank(sel)}
            >
              <span className="sv-btn-inline">
                <span>{tierOpen(sel.tier) ? 'Learn' : `Tier ${sel.tier} locked`}</span>
                <CurrencyIcon kind="talentEssence" size={13} />
                <span>{sel.cost}</span>
              </span>
            </button>
          )}
        </div>
      )}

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
