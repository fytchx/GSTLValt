// Altar > Talents (UI v2): the whole 3-tier tree on one screen; tap a node for its popover.

import React, { useState } from 'react';
import { CLASSES, CLASS_ORDER, TALENT_TREES, TIER_GATE, type ClassId, type TalentNode } from '../data/index';
import { canRankUp, pointsSpent, type SaveData } from '../engine/persistence';
import { iconFor } from './icons';
import { HeroPortrait } from './OrnateUI';
import { CURRENCY_ICONS } from './uiTheme';
import { V2Button, V2Frame, V2IconButton, V2ItemSquare, V2Popover } from './V2';

export const HeroNameplate: React.FC<{
  classId: ClassId;
  sub: string;
  onSelectClass?: (id: ClassId) => void;
  right?: React.ReactNode;
}> = ({ classId, sub, onSelectClass, right }) => {
  const cycle = (dir: number) => {
    if (!onSelectClass) return;
    const i = CLASS_ORDER.indexOf(classId);
    onSelectClass(CLASS_ORDER[(i + dir + CLASS_ORDER.length) % CLASS_ORDER.length]);
  };
  return (
    <V2Frame frame="frame_nameplate_portrait" className="v2-nameplate">
      <span className="v2-np-portrait">
        <HeroPortrait classId={classId} size={40} />
      </span>
      <div className="v2-np-text">
        {onSelectClass && <button type="button" className="v2-np-arrow v2-page-arrow-left" aria-label="Previous hero" onClick={() => cycle(-1)} />}
        <div>
          <div className="v2-np-name" style={{ color: CLASSES[classId].color }}>{CLASSES[classId].name}</div>
          <div className="v2-np-sub">{sub}</div>
        </div>
        <div className="v2-np-right">
          {right}
          {onSelectClass && <button type="button" className="v2-np-arrow v2-page-arrow-right" aria-label="Next hero" onClick={() => cycle(1)} />}
        </div>
      </div>
    </V2Frame>
  );
};

export const TalentsV2: React.FC<{
  save: SaveData;
  classId: ClassId;
  onRank: (node: TalentNode) => void;
  onReset: () => void;
  onSelectClass?: (classId: ClassId) => void;
}> = ({ save, classId, onRank, onReset, onSelectClass }) => {
  const [selId, setSelId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const ranks = save.talents[classId];
  const nodes = TALENT_TREES[classId];
  const sel = nodes.find((n) => n.id === selId) ?? null;
  const totalSpent = Object.values(ranks).reduce((a, b) => a + b, 0);
  const tierOpen = (tier: 1 | 2 | 3) => pointsSpent(ranks, classId, tier) >= TIER_GATE[tier];
  const starter2 = (save.starterSlots[classId] ?? 1) >= 2;
  const specs = (save.unlockedSpecs[classId] ?? []).length;
  const moves = (save.unlockedMoves[classId] ?? []).length;

  return (
    <div className="v2-altar">
      <HeroNameplate
        classId={classId}
        sub={`${totalSpent} points invested`}
        onSelectClass={(id) => {
          setSelId(null);
          setConfirmReset(false);
          onSelectClass?.(id);
        }}
        right={
          <span className="v2-gold">
            <img src={CURRENCY_ICONS.talentEssence.src} alt="" width={12} height={12} className="ui-px" /> {save.talentEssence}
          </span>
        }
      />
      <V2Frame frame="frame_window_thin" className="v2-window">
        <div className="v2-prog">
          <span className={starter2 ? 'ok' : ''}>{starter2 ? '✓' : '🔒'} 2nd starter · 2 pts</span>
          <span className={specs >= 2 ? 'ok' : ''}>{specs >= 2 ? '✓' : '🔒'} Spec II · 3 pts</span>
          <span className={moves >= 3 ? 'ok' : ''}>{moves >= 3 ? '✓' : '🔒'} Spec III · 6 pts</span>
        </div>
        {([1, 2, 3] as const).map((tier) => {
          const open = tierOpen(tier);
          return (
            <div key={tier} className="v2-tier">
              <div className="v2-tier-lbl">
                Tier {tier}
                {!open && <em> · {pointsSpent(ranks, classId, tier)}/{TIER_GATE[tier]} pts</em>}
              </div>
              <div className="v2-tier-row">
                {nodes
                  .filter((n) => n.tier === tier)
                  .map((n) => {
                    const r = ranks[n.id] ?? 0;
                    const maxed = r >= n.maxRank;
                    const can = canRankUp(save, classId, n);
                    const icon = iconFor(`tal_${classId}_${n.id}`);
                    const rarity = maxed ? 'legendary' : open && (r > 0 || can) ? 'rare' : null;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        className={`v2-tnode${n.keystone ? ' key' : ''}${open ? '' : ' locked'}`}
                        onClick={() => {
                          setConfirmReset(false);
                          setSelId(n.id);
                        }}
                      >
                        <V2ItemSquare rarity={rarity} selected={n.id === selId} check={maxed}>
                          {icon ? <img src={icon} alt="" /> : <span>{n.name[0]}</span>}
                        </V2ItemSquare>
                        <span className="v2-tnode-rank">
                          {r}/{n.maxRank}
                          {can && !maxed ? ' +' : ''}
                        </span>
                        <span className="v2-tnode-name">{n.name}</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          );
        })}
        <div style={{ marginTop: 'auto', display: 'flex', gap: 6 }}>
          {!confirmReset ? (
            <V2Button tone="dark" size="wide" style={{ flex: 1 }} disabled={totalSpent === 0} onClick={() => setConfirmReset(true)}>
              Refund all ({totalSpent})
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
                Confirm refund
              </V2Button>
              <V2Button tone="dark" size="wide" style={{ flex: 1 }} onClick={() => setConfirmReset(false)}>
                Cancel
              </V2Button>
            </>
          )}
        </div>
      </V2Frame>

      <V2Popover open={!!sel} onClose={() => setSelId(null)}>
        {sel && (
          <>
            <div className="v2-pop-head">
              <div>
                <div className="v2-pop-name v2-gold">{sel.name}</div>
                <div className="v2-pop-sub">
                  Tier {sel.tier} · Rank {ranks[sel.id] ?? 0}/{sel.maxRank}
                </div>
              </div>
              <V2IconButton className="v2-pop-close" glyph="✕" aria-label="Close" onClick={() => setSelId(null)} />
            </div>
            <div style={{ fontSize: 12, lineHeight: 1.35 }}>{sel.text}</div>
            {(ranks[sel.id] ?? 0) >= sel.maxRank ? (
              <div className="v2-gold" style={{ textAlign: 'center' }}>Mastered</div>
            ) : (
              <V2Button tone="gold" size="wide" disabled={!canRankUp(save, classId, sel)} onClick={() => onRank(sel)}>
                {tierOpen(sel.tier) ? 'Learn' : `Tier ${sel.tier} locked`}
                <img src={CURRENCY_ICONS.talentEssence.src} alt="" /> {sel.cost}
              </V2Button>
            )}
          </>
        )}
      </V2Popover>
    </div>
  );
};
