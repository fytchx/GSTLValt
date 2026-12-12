import React, { useRef } from 'react';
import { CLASS_ORDER, CLASSES, type ClassId } from '../data/index';
import { classXpProgress } from '../data/altar';
import type { SaveData } from '../engine/persistence';
import { heroBust } from './CampfireScene';

interface ClassSelectorBarProps {
  save: SaveData;
  selectedClassId: ClassId;
  onSelectClass: (id: ClassId) => void;
  classes?: readonly ClassId[];
  compact?: boolean;
}

const RING_R = 22;
const RING_CIRC = 2 * Math.PI * RING_R;

export const ClassSelectorBar: React.FC<ClassSelectorBarProps> = ({
  save,
  selectedClassId,
  onSelectClass,
  classes = CLASS_ORDER,
  compact = false,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <div className={`mn-class-bar${compact ? ' is-compact' : ''}`}>
      <button
        type="button"
        className="mn-class-arrow"
        aria-label="Scroll classes left"
        onClick={() => scrollRef.current?.scrollBy({ left: -140, behavior: 'smooth' })}
      >
        ‹
      </button>
      <div className="mn-class-scroll" ref={scrollRef} role="tablist" aria-label="Select class">
        {classes.length === 0 ? (
          <div className="mn-class-empty">No classes available</div>
        ) : (
          classes.map((cid) => {
            const c = CLASSES[cid];
            if (!c) return null;
            const active = cid === selectedClassId;
            const xp = classXpProgress(save.classXp[cid] ?? 0);
            const pct = Math.max(0, Math.min(1, xp.pct));
            const dashOffset = RING_CIRC * (1 - pct);
            return (
              <button
                key={cid}
                type="button"
                role="tab"
                aria-selected={active}
                title={`${c.name} · Lv ${xp.level} (${xp.current}/${xp.needed} XP)`}
                className={`mn-emblem-btn${active ? ' on' : ''}`}
                onClick={(e) => {
                  onSelectClass(cid);
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
                }}
              >
                <span className="mn-emblem-ring">
                  <svg className="mn-emblem-svg" viewBox="0 0 52 52" aria-hidden="true">
                    <circle className="mn-emblem-track" cx="26" cy="26" r={RING_R} />
                    <circle
                      className="mn-emblem-prog"
                      cx="26"
                      cy="26"
                      r={RING_R}
                      strokeDasharray={RING_CIRC}
                      strokeDashoffset={dashOffset}
                    />
                  </svg>
                  <span className="mn-emblem-portrait">
                    <img src={heroBust(cid)} alt="" aria-hidden="true" draggable={false} />
                  </span>
                  <span className="mn-emblem-lv">Lv {xp.level}</span>
                </span>
                <span className="mn-emblem-name" style={active ? { color: c.color } : undefined}>
                  {c.name}
                </span>
              </button>
            );
          })
        )}
      </div>
      <button
        type="button"
        className="mn-class-arrow"
        aria-label="Scroll classes right"
        onClick={() => scrollRef.current?.scrollBy({ left: 140, behavior: 'smooth' })}
      >
        ›
      </button>
    </div>
  );
};
