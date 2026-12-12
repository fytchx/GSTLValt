// Class Spec Tree (UI v2, 100% data-driven): derives tiers dynamically from
// TALENT_TREES[classId] and SPEC_TREE_TIER_LEVELS, enforces mutual exclusivity
// per tier (tier > 0), and supports Free Campfire Respec.

import React, { useEffect, useMemo, useState } from 'react';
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

export const TalentsV2: React.FC<{
  save: SaveData;
  classId: ClassId;
  onRank: (node: TalentNode) => void;
  onReset: () => void;
  onSelectClass?: (classId: ClassId) => void;
  embedded?: boolean;
}> = ({ save, classId, onRank, onReset, onSelectClass, embedded = false }) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const nodes = TALENT_TREES[classId] ?? [];
  const [selNodeId, setSelNodeId] = useState<string | null>(nodes[0]?.id ?? null);

  useEffect(() => {
    setConfirmReset(false);
    setSelNodeId((TALENT_TREES[classId] ?? [])[0]?.id ?? null);
  }, [classId]);

  const ranks = save.talents[classId] ?? {};
  const lv = classLevel(save, classId);
  const totalSpent = Object.values(ranks).reduce((a, b) => a + b, 0);
  const nodeIcon = (n: TalentNode) => iconFor(`tal_${classId}_${n.id}`) ?? iconFor(n.icon);

  const tiers = useMemo(
    () => Array.from(new Set(nodes.map((n) => n.tier))).sort((a, b) => a - b) as TalentTier[],
    [nodes],
  );

  const selNode = nodes.find((n) => n.id === selNodeId) ?? nodes[0] ?? null;

  const tierTitle = (tier: TalentTier) => {
    const reqLv = SPEC_TREE_TIER_LEVELS[tier] ?? 0;
    const tierNodes = nodes.filter((n) => n.tier === tier);
    if (tier === 0) return 'Vault Core · All Classes';
    const open = lv >= reqLv;
    const pickLabel = tierNodes.length > 1 ? 'Pick 1' : 'Core';
    return `Tier ${tier} · Lv ${reqLv} · ${pickLabel}${open ? '' : ` (Locked · Lv ${reqLv})`}`;
  };

  const Cost: React.FC<{ n: TalentNode }> = ({ n }) => {
    const c = nextRankCost(n, ranks[n.id] ?? 0);
    if (!c) return <span className="v2-gold">Mastered</span>;
    return (
      <span className="v2-tcost" style={{ marginLeft: 0 }}>
        <img src={CURRENCY_ICONS.gold.src} alt="" className="ui-px" /> {c.gold}
        <img src={CURRENCY_ICONS.leyGems.src} alt="" className="ui-px" /> {c.leyGems}
      </span>
    );
  };

  const treeContent = (
    <>
      <div className="v2-tlist v2-tree-tiers">
        {tiers.map((tier) => {
          const tierNodes = nodes.filter((n) => n.tier === tier);
          if (!tierNodes.length) return null;
          const reqLv = SPEC_TREE_TIER_LEVELS[tier] ?? 0;
          const levelMet = lv >= reqLv;
          return (
            <React.Fragment key={tier}>
              <div className="v2-tsec">{tierTitle(tier)}</div>
              <div
                className="v2-tree-grid"
                style={{ gridTemplateColumns: `repeat(${Math.min(3, tierNodes.length)}, minmax(0, 1fr))` }}
              >
                {tierNodes.map((n) => {
                  const r = ranks[n.id] ?? 0;
                  const maxed = r >= n.maxRank;
                  const conflict = exclusiveConflict(ranks, nodes, n);
                  const locked = !levelMet || !!conflict;
                  const selected = selNode?.id === n.id;
                  const icon = nodeIcon(n);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      className={`v2-tree-node${selected ? ' sel' : ''}${r > 0 ? ' active' : ''}${locked && r === 0 ? ' locked' : ''}`}
                      onClick={() => setSelNodeId(n.id)}
                    >
                      <V2ItemSquare
                        rarity={maxed ? 'legendary' : r > 0 ? 'rare' : null}
                        selected={selected}
                        check={maxed}
                        badge={locked && r === 0 ? '🔒' : undefined}
                      >
                        {icon ? <img src={icon} alt="" /> : <span>{n.name[0]}</span>}
                      </V2ItemSquare>
                      <span className="v2-tree-node-name">{n.name}</span>
                      {n.specLabel && <span className="v2-tspec">{n.specLabel}</span>}
                      <span className="v2-pips">
                        {Array.from({ length: n.maxRank }, (_, k) => (
                          <i key={k} className={k < r ? 'on' : ''} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {selNode && (() => {
        const r = ranks[selNode.id] ?? 0;
        const maxed = r >= selNode.maxRank;
        const reqLv = SPEC_TREE_TIER_LEVELS[selNode.tier] ?? 0;
        const levelMet = lv >= reqLv;
        const conflict = exclusiveConflict(ranks, nodes, selNode);
        const can = canRankUp(save, classId, selNode);
        return (
          <V2Frame frame="frame_list_row" className="v2-tree-detail">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="v2-trow-name">
                {selNode.name}
                <span className="v2-muted" style={{ fontSize: 10, marginLeft: 6 }}>
                  {r}/{selNode.maxRank}
                </span>
              </div>
              <div className="v2-trow-text">
                {conflict
                  ? `Locked (${conflict.name} chosen — Free Respec to switch)`
                  : !levelMet
                    ? `Unlocks at Class Lv ${reqLv} · ${selNode.text}`
                    : selNode.text}
              </div>
            </div>
            {maxed ? (
              <span className="v2-gold" style={{ fontSize: 11, minWidth: 74, textAlign: 'center' }}>Mastered</span>
            ) : conflict ? (
              <span className="v2-muted" style={{ fontSize: 10, minWidth: 74, textAlign: 'center' }}>Locked</span>
            ) : !levelMet ? (
              <span className="v2-muted" style={{ fontSize: 10, minWidth: 74, textAlign: 'center' }}>Lv {reqLv}</span>
            ) : (
              <V2Button tone={can ? 'gold' : 'dark'} disabled={!can} onClick={() => onRank(selNode)}>
                <Cost n={selNode} />
              </V2Button>
            )}
          </V2Frame>
        );
      })()}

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
    </>
  );

  if (embedded) {
    return <div className="v2-tree-embedded">{treeContent}</div>;
  }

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
        {treeContent}
      </V2Frame>
    </div>
  );
};
