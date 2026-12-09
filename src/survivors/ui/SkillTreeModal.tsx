// Class Skill Tree: 9 talent nodes in 3 tiers on the class's carved backdrop.
// Tap a node to read it, then Learn to spend Talent Essence.

import React, { useState } from 'react';
import { CLASSES, CLASS_ORDER, TALENT_TREES, TIER_GATE, type ClassId, type TalentNode } from '../data/index';
import { canRankUp, pointsSpent, type SaveData } from '../engine/persistence';
import { iconFor } from './icons';
import { kit, kitBg } from './screenArt';
import { UiBadge, UiButton, UiCard, UiDivider, UiHeader, UiPanel, UiSlot, UiWindow } from './UiPrimitives';
import { CURRENCY_ICONS } from './uiTheme';

export const ClassCrests: React.FC<{ classId: ClassId; onSelect: (id: ClassId) => void }> = ({ classId, onSelect }) => (
  <div className="ui-class-crests" role="tablist" aria-label="Class">
    {CLASS_ORDER.map((id) => {
      const on = id === classId;
      const src = kit(on ? `crest_${id}` : `crest_${id}_dim`);
      return (
        <UiButton
          key={id}
          role="tab"
          aria-selected={on}
          variant={on ? 'gold' : 'dark'}
          className="ui-class-tab-btn"
          onClick={() => onSelect(id)}
        >
          {src ? <img src={src} alt="" width={18} height={18} draggable={false} /> : null}
          <span>{CLASSES[id].name}</span>
        </UiButton>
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

  const unlockedStarter2 = (save.starterSlots[classId] ?? 1) >= 2;
  const unlockedSpecsCount = (save.unlockedSpecs[classId] ?? []).length;
  const unlockedMovesCount = (save.unlockedMoves[classId] ?? []).length;

  const content = (
    <UiWindow variant="default" corners="ornateGoldGem" className="ui-subscreen-win">
      <div className="ui-subscreen-head">
        <UiHeader variant="bronze" className="ui-subscreen-banner">{CLASSES[classId].name} Talents</UiHeader>
        {!embedded && onClose && <UiButton variant="close" onClick={onClose} aria-label="Close Talents" />}
      </div>
      <div className="ui-talent-meta-row">
        <span>{totalSpent} invested</span>
        <span className="ui-inline-cur">
          <img src={CURRENCY_ICONS.talentEssence.src} alt="" width={14} height={14} className="ui-px" />
          <b>{save.talentEssence} TE</b>
        </span>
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

      {/* Class Progression Unlocks */}
      <UiPanel variant="dark" className="ui-prog-strip">
        <div className="ui-prog-pill">
          <UiBadge kind={unlockedStarter2 ? 'check' : 'lock'} size={13} />
          <span>2nd Starter Slot (2 pts)</span>
        </div>
        <div className="ui-prog-pill">
          <UiBadge kind={unlockedSpecsCount >= 2 ? 'check' : 'lock'} size={13} />
          <span>Spec &amp; Move II ({unlockedSpecsCount >= 2 ? 'Unlocked' : '3 pts'})</span>
        </div>
        <div className="ui-prog-pill">
          <UiBadge kind={unlockedMovesCount >= 3 ? 'check' : 'lock'} size={13} />
          <span>Spec &amp; Move III ({unlockedMovesCount >= 3 ? 'Unlocked' : '6 pts'})</span>
        </div>
      </UiPanel>

      <div className={`sv-tree sv-tree-${classId}`} style={{ backgroundImage: kitBg(`tree_${classId}`) }}>
        {tiers.map((tier) => {
          const open = tierOpen(tier);
          const spentBelow = pointsSpent(ranks, classId, tier);
          return (
            <React.Fragment key={tier}>
              {tier > 1 && <UiDivider variant="chain" />}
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
                      const can = canRankUp(save, classId, n);
                      const icon = iconFor(`tal_${classId}_${n.id}`);
                      const frameState = maxed ? 'goldGem' : open && (r > 0 || can) ? 'blueGlow' : 'grayDisabled';
                      const badge = maxed ? 'star' : !open ? 'lock' : can ? 'plus' : null;
                      return (
                        <div key={n.id} className={`ui-tnode-col${n.id === selId ? ' sel' : ''}`}>
                          <UiSlot
                            frame={{ type: 'square', state: frameState }}
                            size={n.keystone ? 62 : 54}
                            badge={badge}
                            onClick={() => {
                              setConfirmReset(false);
                              setSelId(n.id);
                            }}
                          >
                            {icon ? <img src={icon} alt={n.name} /> : <span>{n.name[0]}</span>}
                          </UiSlot>
                          <span className="sv-tnode-rank">
                            {r}/{n.maxRank}
                          </span>
                          <span className="sv-tnode-name">{n.name}</span>
                        </div>
                      );
                    })}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {sel && (
        <UiCard variant="ornate" className="ui-tdetail-card">
          <div className="sv-tdetail-head">
            <b>{sel.name}</b>
            <span>
              Rank {ranks[sel.id] ?? 0}/{sel.maxRank}
            </span>
          </div>
          <p className="ui-tdetail-desc">{sel.text}</p>
          {(ranks[sel.id] ?? 0) >= sel.maxRank ? (
            <div className="sv-tdetail-max">Mastered</div>
          ) : (
            <UiButton
              variant="gold"
              disabled={!canRankUp(save, classId, sel)}
              onClick={() => onRank(sel)}
            >
              <span>{tierOpen(sel.tier) ? 'Learn' : `Tier ${sel.tier} locked`}</span>
              <img src={CURRENCY_ICONS.talentEssence.src} alt="" width={13} height={13} className="ui-px" />
              <span>{sel.cost}</span>
            </UiButton>
          )}
        </UiCard>
      )}

      <div className="ui-refund-bar">
        {!confirmReset ? (
          <UiButton variant="dark" disabled={totalSpent === 0} onClick={() => setConfirmReset(true)}>
            Refund All Points ({totalSpent})
          </UiButton>
        ) : (
          <div className="ui-confirm-row">
            <UiButton
              variant="red"
              onClick={() => {
                onReset();
                setConfirmReset(false);
              }}
            >
              Confirm Refund
            </UiButton>
            <UiButton variant="dark" onClick={() => setConfirmReset(false)}>
              Cancel
            </UiButton>
          </div>
        )}
      </div>
    </UiWindow>
  );

  if (embedded) return <div className="sv-tab-panel">{content}</div>;
  return <div className="sv-overlay">{content}</div>;
};
