// Altar > Talents (UI v2, SAVE_VERSION 3): 6 nodes on one screen (shared core row +
// four class nodes), Gold + Ley Gems per rank; tap a node for its popover.

import React, { useState } from 'react';
import { CLASSES, CLASS_ORDER, TALENT_TREES, nextRankCost, type ClassId, type TalentNode } from '../data/index';
import { canRankUp, classLevel, type SaveData } from '../engine/persistence';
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
  const [confirmReset, setConfirmReset] = useState(false);
  const ranks = save.talents[classId];
  const nodes = TALENT_TREES[classId];
  const totalSpent = Object.values(ranks).reduce((a, b) => a + b, 0);
  const slots = save.starterSlots[classId] ?? 1;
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

  return (
    <div className="v2-altar">
      <HeroNameplate
        classId={classId}
        sub={`Lv ${classLevel(save, classId)} · ${totalSpent} ranks`}
        onSelectClass={(id) => {
          setConfirmReset(false);
          onSelectClass?.(id);
        }}
        right={
          <span className="v2-gold">
            <img src={CURRENCY_ICONS.leyGems.src} alt="" width={12} height={12} className="ui-px" /> {save.leyGems}
          </span>
        }
      />
      <V2Frame frame="frame_window_thin" className="v2-window">
        <div className="v2-tlist">
          {([1, 2] as const).map((tier) => (
            <React.Fragment key={tier}>
              <div className="v2-tsec">{tier === 1 ? 'Vault Core · all classes' : `${CLASSES[classId].name} Path`}</div>
              {nodes
                .filter((n) => n.tier === tier)
                .map((n) => {
                  const r = ranks[n.id] ?? 0;
                  const maxed = r >= n.maxRank;
                  const can = canRankUp(save, classId, n);
                  const icon = nodeIcon(n);
                  return (
                    <V2Frame key={n.id} frame="frame_list_row" className="v2-trow">
                      <V2ItemSquare rarity={maxed ? 'legendary' : r > 0 ? 'rare' : null} check={maxed}>
                        {icon ? <img src={icon} alt="" /> : <span>{n.name[0]}</span>}
                      </V2ItemSquare>
                      <div style={{ minWidth: 0 }}>
                        <div className="v2-trow-name">
                          {n.name}
                          <span className="v2-pips">
                            {Array.from({ length: n.maxRank }, (_, k) => (
                              <i key={k} className={k < r ? 'on' : ''} />
                            ))}
                          </span>
                        </div>
                        <div className="v2-trow-text">{n.text}</div>
                        {n.id === 'starter_slots' && <div className="v2-trow-now">Now: {slots} starter slot{slots > 1 ? 's' : ''}</div>}
                      </div>
                      {maxed ? (
                        <span className="v2-gold" style={{ fontSize: 11, textAlign: 'center', minWidth: 74 }}>Mastered</span>
                      ) : (
                        <V2Button tone={can ? 'gold' : 'dark'} disabled={!can} onClick={() => onRank(n)}>
                          <Cost n={n} />
                        </V2Button>
                      )}
                    </V2Frame>
                  );
                })}
            </React.Fragment>
          ))}
        </div>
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

    </div>
  );
};
