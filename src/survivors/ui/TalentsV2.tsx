// Altar > Talents (UI v2, SAVE_VERSION 5): Vault Core (Tier 0) +
// 3-tier mutually exclusive Class Spec Tree (Lv 1 / 10 / 20), Free Respec.

import React, { useState } from 'react';
import {
  CLASSES,
  SPEC_TREE_TIER_LEVELS,
  TALENT_TREES,
  exclusiveConflict,
  nextRankCost,
  type ClassId,
  type TalentNode,
  type TalentTier,
} from '../data/index';
import { canRankUp, classLevel, type SaveData } from '../engine/persistence';
import { iconFor } from './icons';
import { ClassSelectorBar } from './ClassSelectorBar';
import { CURRENCY_ICONS } from './uiTheme';
import { V2Button, V2Frame, V2ItemSquare } from './V2';

const TIERS: readonly TalentTier[] = [0, 1, 2, 3];

export const TalentsV2: React.FC<{
  save: SaveData;
  classId: ClassId;
  onRank: (node: TalentNode) => void;
  onReset: () => void;
  onSelectClass?: (classId: ClassId) => void;
}> = ({ save, classId, onRank, onReset, onSelectClass }) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const ranks = save.talents[classId];
  const nodes = TALENT_TREES[classId];
  const lv = classLevel(save, classId);
  const totalSpent = Object.values(ranks).reduce((a, b) => a + b, 0);
  const nodeIcon = (n: TalentNode) => iconFor(`tal_${classId}_${n.id}`) ?? iconFor(n.icon);

  const Cost: React.FC<{ n: TalentNode }> = ({ n }) => {
    const c = nextRankCost(n, ranks[n.id] ?? 0);
    if (!c) return <span className="v2-gold">Max</span>;
    return (
      <span className="v2-tcost" style={{ marginLeft: 0 }}>
        <img src={CURRENCY_ICONS.gold.src} alt="" className="ui-px" /> {c.gold}
        <img src={CURRENCY_ICONS.leyGems.src} alt="" className="ui-px" /> {c.leyGems}
      </span>
    );
  };

  const tierTitle = (tier: TalentTier) => {
    if (tier === 0) return 'Vault Core · all classes';
    const reqLv = SPEC_TREE_TIER_LEVELS[tier];
    const open = lv >= reqLv;
    return `Tier ${tier} · Lv ${reqLv} · Pick 1${open ? '' : ` (Locked · Lv ${reqLv})`}`;
  };

  return (
    <div className="v2-altar">
      <V2Frame frame="frame_window_thin" className="mn-selector-panel">
        <ClassSelectorBar
          save={save}
          selectedClassId={classId}
          onSelectClass={(id) => {
            setConfirmReset(false);
            onSelectClass?.(id);
          }}
          compact
        />
        <div className="mn-selector-meta">
          <b style={{ color: CLASSES[classId].color }}>{CLASSES[classId].name}</b>
          <span className="mn-selector-sub">Lv {lv} · {totalSpent} ranks · Free Respec</span>
          <span className="v2-gold mn-selector-right">
            <img src={CURRENCY_ICONS.leyGems.src} alt="" width={12} height={12} className="ui-px" /> {save.leyGems}
          </span>
        </div>
      </V2Frame>
      <V2Frame frame="frame_window_thin" className="v2-window">
        <div className="v2-tlist">
          {TIERS.map((tier) => {
            const tierNodes = nodes.filter((n) => n.tier === tier);
            if (!tierNodes.length) return null;
            const reqLv = SPEC_TREE_TIER_LEVELS[tier];
            const levelMet = lv >= reqLv;
            return (
              <React.Fragment key={tier}>
                <div className="v2-tsec">{tierTitle(tier)}</div>
                {tierNodes.map((n) => {
                  const r = ranks[n.id] ?? 0;
                  const maxed = r >= n.maxRank;
                  const conflict = exclusiveConflict(ranks, nodes, n);
                  const can = canRankUp(save, classId, n);
                  const icon = nodeIcon(n);
                  const locked = !levelMet || !!conflict;
                  return (
                    <V2Frame key={n.id} frame="frame_list_row" className={`v2-trow${locked && r === 0 ? ' locked' : ''}`}>
                      <V2ItemSquare rarity={maxed ? 'legendary' : r > 0 ? 'rare' : null} check={maxed}>
                        {icon ? <img src={icon} alt="" /> : <span>{n.name[0]}</span>}
                      </V2ItemSquare>
                      <div style={{ minWidth: 0 }}>
                        <div className="v2-trow-name">
                          {n.name}
                          {n.specLabel && <span className="v2-tspec">{n.specLabel}</span>}
                          <span className="v2-pips">
                            {Array.from({ length: n.maxRank }, (_, k) => (
                              <i key={k} className={k < r ? 'on' : ''} />
                            ))}
                          </span>
                        </div>
                        <div className="v2-trow-text">
                          {conflict ? `Locked (${conflict.name} chosen)` : !levelMet ? `Unlocks at Class Lv ${reqLv} · ${n.text}` : n.text}
                        </div>
                      </div>
                      {maxed ? (
                        <span className="v2-gold" style={{ fontSize: 11, textAlign: 'center', minWidth: 74 }}>Mastered</span>
                      ) : conflict ? (
                        <span className="v2-muted" style={{ fontSize: 10, textAlign: 'center', minWidth: 74 }}>Locked</span>
                      ) : !levelMet ? (
                        <span className="v2-muted" style={{ fontSize: 10, textAlign: 'center', minWidth: 74 }}>Lv {reqLv}</span>
                      ) : (
                        <V2Button tone={can ? 'gold' : 'dark'} disabled={!can} onClick={() => onRank(n)}>
                          <Cost n={n} />
                        </V2Button>
                      )}
                    </V2Frame>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>
        <div className="v2-tfoot">
          {!confirmReset ? (
            <V2Button tone="dark" size="wide" style={{ flex: 1 }} disabled={totalSpent === 0} onClick={() => setConfirmReset(true)}>
              Free Respec ({totalSpent})
            </V2Button>
          ) : (
            <>
              <V2Button
                tone="red"
                size="wide"
                style={{ flex: 1 }}
                onClick={() => {
                  onReset();
                  setConfirmReset(false);
                }}
              >
                Confirm Free Respec
              </V2Button>
              <V2Button tone="dark" size="wide" style={{ flex: 1 }} onClick={() => setConfirmReset(false)}>
                Cancel
              </V2Button>
            </>
          )}
        </div>
      </V2Frame>
    </div>
  );
};
