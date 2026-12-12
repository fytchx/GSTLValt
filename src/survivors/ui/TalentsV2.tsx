// Per-Spec 3-Tier Skill Tree (UI v2, 100% data-driven):
// - Derives specs from CLASSES[classId].specs and tiers from SPEC_TALENT_TREES[specId].
// - Costs 3 / 6 / 10 Ley Gems per tier per spec; swapping inside a bought tier is free.
// - Tiers follow the spec's own unlock (Class Lv 0 / 5 / 15 or Blood Altar).

import React, { useEffect, useMemo, useState } from 'react';
import {
  CLASSES,
  SPEC_TALENT_TREES,
  SPEC_TREE_TIER_COSTS,
  SPEC_TREE_TIER_LABELS,
  type ClassId,
  type SpecTalentNode,
  type SpecTreeTier,
} from '../data/index';
import {
  activeSpecTierPick,
  canSelectSpecTalent,
  isSpecTierBought,
  isSpecUnlocked,
  type SaveData,
} from '../engine/persistence';
import { iconFor } from './icons';
import { CURRENCY_ICONS } from './uiTheme';
import { V2Button, V2Frame, V2ItemSquare } from './V2';

export const TalentsV2: React.FC<{
  save: SaveData;
  classId: ClassId;
  activeSpecIds?: string[];
  onSelect: (node: SpecTalentNode) => void;
  onResetSpec: (specId: string) => void;
  embedded?: boolean;
}> = ({ save, classId, activeSpecIds = [], onSelect, onResetSpec }) => {
  const cls = CLASSES[classId];
  const specs = cls.specs;
  const defaultSpecId = activeSpecIds[0] ?? specs[0]?.id ?? '';
  const [selSpecId, setSelSpecId] = useState<string>(defaultSpecId);
  const [confirmReset, setConfirmReset] = useState(false);

  const nodes = SPEC_TALENT_TREES[selSpecId] ?? [];
  const [selNodeId, setSelNodeId] = useState<string | null>(nodes[0]?.id ?? null);

  useEffect(() => {
    const nextSpec = activeSpecIds[0] ?? CLASSES[classId].specs[0]?.id ?? '';
    setSelSpecId(nextSpec);
    setConfirmReset(false);
    setSelNodeId((SPEC_TALENT_TREES[nextSpec] ?? [])[0]?.id ?? null);
  }, [classId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setConfirmReset(false);
    setSelNodeId((SPEC_TALENT_TREES[selSpecId] ?? [])[0]?.id ?? null);
  }, [selSpecId]);

  const tiers = useMemo(
    () => Array.from(new Set(nodes.map((n) => n.tier))).sort((a, b) => a - b) as SpecTreeTier[],
    [nodes],
  );

  const selNode = nodes.find((n) => n.id === selNodeId) ?? nodes[0] ?? null;
  const specEntry = save.specTrees?.[selSpecId];
  const spentGems = (specEntry?.boughtTiers ?? []).reduce(
    (sum, t) => sum + (SPEC_TREE_TIER_COSTS[t as SpecTreeTier] ?? 0),
    0,
  );
  const specUnlocked = isSpecUnlocked(save, classId, selSpecId);
  const nodeIcon = (n: SpecTalentNode) => iconFor(`tal_${classId}_${n.id}`) ?? iconFor(n.icon);

  return (
    <div className="v2-tree-embedded">
      <div className="v2-tree-specs" style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
        {specs.map((sp) => {
          const unlocked = isSpecUnlocked(save, classId, sp.id);
          const isActive = activeSpecIds.includes(sp.id);
          const isSel = selSpecId === sp.id;
          return (
            <button
              key={sp.id}
              type="button"
              onClick={() => setSelSpecId(sp.id)}
              className={`v2-tab${isSel ? ' on' : ''}`}
              style={{
                flex: 1,
                minWidth: 0,
                padding: '5px 3px',
                fontSize: 10,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                opacity: unlocked ? 1 : 0.6,
                border: isSel ? '1px solid #d4af37' : '1px solid rgba(255,255,255,0.12)',
                borderRadius: 6,
                background: isSel ? 'rgba(212,175,55,0.16)' : 'rgba(12,14,22,0.7)',
                color: isSel ? '#ffe28a' : '#cfd5e6',
                cursor: 'pointer',
              }}
            >
              <div>{sp.name}{!unlocked ? ' 🔒' : ''}</div>
              {isActive && <div style={{ fontSize: 9, color: '#7dff9e', letterSpacing: 0.4 }}>ACTIVE</div>}
            </button>
          );
        })}
      </div>

      <div className="v2-tlist v2-tree-tiers">
        {tiers.map((tier) => {
          const tierNodes = nodes.filter((n) => n.tier === tier);
          if (!tierNodes.length) return null;
          const bought = isSpecTierBought(save, selSpecId, tier);
          const activePick = activeSpecTierPick(save, selSpecId, tier);
          const cost = SPEC_TREE_TIER_COSTS[tier];
          const label = SPEC_TREE_TIER_LABELS[tier];
          return (
            <React.Fragment key={tier}>
              <div className="v2-tsec" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{label} · Pick 1</span>
                <span className={bought ? 'v2-gold' : 'v2-muted'} style={{ fontSize: 10 }}>
                  {!specUnlocked ? 'Spec Locked' : bought ? 'Bought · Free Swap' : `${cost} Ley Gems`}
                </span>
              </div>
              <div
                className="v2-tree-grid"
                style={{ gridTemplateColumns: `repeat(${Math.min(3, tierNodes.length)}, minmax(0, 1fr))` }}
              >
                {tierNodes.map((n) => {
                  const picked = bought && activePick === n.id;
                  const selected = selNode?.id === n.id;
                  const locked = !specUnlocked;
                  const icon = nodeIcon(n);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      className={`v2-tree-node${selected ? ' sel' : ''}${picked ? ' active' : ''}${locked ? ' locked' : ''}`}
                      onClick={() => setSelNodeId(n.id)}
                    >
                      <V2ItemSquare
                        rarity={picked ? 'legendary' : bought ? 'rare' : null}
                        selected={selected}
                        check={picked}
                        badge={locked ? '🔒' : undefined}
                      >
                        {icon ? <img src={icon} alt="" /> : <span>{n.name[0]}</span>}
                      </V2ItemSquare>
                      <span className="v2-tree-node-name">{n.name}</span>
                      <span className="v2-tspec">[{n.tag}]</span>
                    </button>
                  );
                })}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {selNode && (() => {
        const bought = isSpecTierBought(save, selSpecId, selNode.tier);
        const picked = bought && activeSpecTierPick(save, selSpecId, selNode.tier) === selNode.id;
        const check = canSelectSpecTalent(save, classId, selNode);
        return (
          <V2Frame frame="frame_list_row" className="v2-tree-detail">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="v2-trow-name">
                {selNode.name}
                <span className="v2-muted" style={{ fontSize: 10, marginLeft: 6 }}>
                  [{selNode.tag}] · {SPEC_TREE_TIER_LABELS[selNode.tier]}
                </span>
              </div>
              <div className="v2-trow-text">
                {check.lockedReason ? `${check.lockedReason} · ${selNode.text}` : selNode.text}
              </div>
            </div>
            {picked ? (
              <span className="v2-gold" style={{ fontSize: 11, minWidth: 74, textAlign: 'center' }}>Active</span>
            ) : check.lockedReason ? (
              <span className="v2-muted" style={{ fontSize: 10, minWidth: 74, textAlign: 'center' }}>Locked</span>
            ) : check.freeSwap ? (
              <V2Button tone="gold" onClick={() => onSelect(selNode)}>
                Swap (Free)
              </V2Button>
            ) : (
              <V2Button tone={check.ok ? 'gold' : 'dark'} disabled={!check.ok} onClick={() => onSelect(selNode)}>
                <span className="v2-tcost" style={{ marginLeft: 0 }}>
                  <img src={CURRENCY_ICONS.leyGems.src} alt="" className="ui-px" /> {check.cost}
                </span>
              </V2Button>
            )}
          </V2Frame>
        );
      })()}

      <div className="v2-tfoot">
        {!confirmReset ? (
          <V2Button tone="dark" size="wide" style={{ flex: 1 }} disabled={spentGems === 0} onClick={() => setConfirmReset(true)}>
            Free Respec ({spentGems} Gems)
          </V2Button>
        ) : (
          <>
            <V2Button
              tone="red"
              size="wide"
              style={{ flex: 1 }}
              onClick={() => {
                onResetSpec(selSpecId);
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
    </div>
  );
};
