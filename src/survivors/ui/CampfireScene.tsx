import React from 'react';
import { CLASSES, CLASS_ORDER, CLASS_ROLE_LABEL, type ClassId, type ClassRole } from '../data/index';
import { V2Sheet } from './V2';
import { SpritePreview } from './OrnateUI';
import { classBanner } from './icons';
import { UI_PACK } from './uiTheme';
const heroCard = (id: ClassId) => `${import.meta.env.BASE_URL}assets/cards/${id}.webp`;

interface CampfireSceneProps {
  selectedClass: ClassId;
  lockedIn: boolean;
  onSelectClass: (id: ClassId) => void;
  onLockIn: () => void;
  /** UI v2 layout: positions match the painted campfire backdrop. */
  v2?: boolean;
}

/**
 * Polar/slot coordinates around the central blue Ley-fire.
 * Structured by index/count so adding future classes (Hunter, Warlock, Rogue)
 * automatically arranges them in an arc around the fire.
 */
function slotPosition(index: number, total: number, v2 = false): { left: string; top: string } {
  if (total === 4) {
    const presets = v2
      ? [
          { left: '16%', top: '65%' },
          { left: '38%', top: '44%' },
          { left: '62%', top: '44%' },
          { left: '84%', top: '65%' },
        ]
      : [
          { left: '16%', top: '52%' },
          { left: '38%', top: '30%' },
          { left: '62%', top: '30%' },
          { left: '84%', top: '52%' },
        ];
    return presets[index];
  }
  if (total === 3) {
    // v2: heroes flank the fire painted into bg_campfire (fire at ~68% of the stage)
    const presets = v2
      ? [
          { left: '20%', top: '63%' },
          { left: '50%', top: '42%' },
          { left: '80%', top: '63%' },
        ]
      : [
          { left: '22%', top: '48%' },
          { left: '50%', top: '28%' },
          { left: '78%', top: '48%' },
        ];
    return presets[index];
  }
  const startAng = Math.PI * 0.85;
  const endAng = Math.PI * 0.15;
  const ang = total <= 1 ? Math.PI / 2 : startAng + ((endAng - startAng) * index) / (total - 1);
  const x = 50 + Math.cos(ang) * 32;
  const y = 52 - Math.sin(ang) * 24;
  return { left: `${x.toFixed(1)}%`, top: `${y.toFixed(1)}%` };
}

export const CampfireScene: React.FC<CampfireSceneProps> = ({
  selectedClass,
  lockedIn,
  onSelectClass,
  onLockIn,
  v2 = false,
}) => {
  const cls = CLASSES[selectedClass];

  return (
    <section
      className={`ui-campfire-stage${lockedIn ? ' ui-campfire-compact' : ''}`}
      aria-label="Campfire Character Selection"
    >
      <div className="ui-campfire-vignette" aria-hidden="true" />
      <div className="ui-campfire-aura" aria-hidden="true" />

      {/* Central flickering blue Ley-lit fire */}
      <div className="ui-ley-fire" aria-hidden="true">
        <div className="ui-ley-fire-glow" />
        <img
          src={UI_PACK.ornaments.wallDecor.torchBlueFlame}
          alt=""
          className="ui-ley-fire-sprite"
        />
        <div className="ui-ley-embers">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>

      {/* Polar-positioned classes around the fire */}
      {CLASS_ORDER.map((id, idx) => {
        const c = CLASSES[id];
        const isSelected = id === selectedClass;
        const pos = slotPosition(idx, CLASS_ORDER.length, v2);
        const ringSrc = isSelected
          ? UI_PACK.frames.ringStates.blueGlow
          : UI_PACK.frames.ringStates.grayDisabled;

        return (
          <button
            key={id}
            type="button"
            className={`ui-camp-hero${isSelected ? ' is-selected' : ' is-dimmed'}`}
            style={{
              left: pos.left,
              top: pos.top,
              '--hero-glow': c.auraColor,
            } as React.CSSProperties}
            onClick={() => {
              if (isSelected) onLockIn();
              else onSelectClass(id);
            }}
            aria-pressed={isSelected}
            aria-label={`${c.name}${isSelected ? ' (Selected — tap to lock in)' : ''}`}
          >
            <img src={ringSrc} alt="" aria-hidden="true" className="ui-camp-ring" />
            <div className="ui-camp-sprite-wrap">
              <SpritePreview
                sheet={id}
                size={lockedIn ? 66 : 88}
                flip={idx === CLASS_ORDER.length - 1}
                glowColor={isSelected ? c.auraColor : undefined}
                pose={isSelected ? 'active' : 'rest'}
              />
            </div>
            <span className="ui-camp-name" style={{ color: isSelected ? c.color : '#8b8d9a' }}>
              {c.name}
            </span>
          </button>
        );
      })}

      {/* Nameplate Lock-In bar when hovering/selecting at the open Campfire */}
      {!lockedIn && (
        <div className="ui-camp-lockin-wrap">
          <button type="button" className="ui-camp-lockin-btn" onClick={onLockIn}>
            <div className="ui-class-banner ui-camp-nameplate" style={{ backgroundImage: classBanner(cls.id) }}>
              <div className="ui-camp-np-title" style={{ color: cls.color }}>
                {cls.name} — {cls.title}
              </div>
              <div className="ui-camp-np-sub">Tap Hero or Lock In to Prepare Descent</div>
            </div>
          </button>
        </div>
      )}
    </section>
  );
};

/** Hero master art (public/assets/heroes, from scripts/art/cut_masters.py). */
export const heroFull = (id: string) => `/assets/heroes/${id}_full.webp?v=2`;
/** Frameless Campfire pose (Gemini); falls back to the master full art until it exists. */
export const heroCamp = (id: string) => `/assets/heroes/${id}_camp.webp`;
const campMissing = new Set<string>();
export const heroBust = (id: string) => `/assets/heroes/${id}_bust.webp`;

/** Filters + the All Heroes grid appear once the roster is bigger than this. */
const FILTER_MIN = 5;
/** Full art loads only for heroes within this many slides of the centre (A15 memory). */
const ART_RANGE = 1;

/**
 * Hero select carousel. Data-driven from CLASS_ORDER, so it scales to any roster:
 * swipe (scroll-snap) to centre a hero, neighbours peek at the sides, a bust strip
 * jumps anywhere, role filters + an All Heroes grid appear once the roster grows.
 * Tap the centred hero to open its loadout.
 */
export const CampfireShowcase: React.FC<{
  selectedClass: ClassId;
  onSelectClass: (id: ClassId) => void;
  onOpen: () => void;
  hideTopStrip?: boolean;
}> = ({ selectedClass, onSelectClass, onOpen, hideTopStrip = false }) => {
  const [role, setRole] = React.useState<ClassRole | 'all'>('all');
  const [grid, setGrid] = React.useState(false);
  const track = React.useRef<HTMLDivElement>(null);
  const strip = React.useRef<HTMLDivElement>(null);
  const settle = React.useRef<number | undefined>(undefined);
  const programmatic = React.useRef(false);

  const roles = React.useMemo(() => Array.from(new Set(CLASS_ORDER.map((id) => CLASSES[id].role))), []);
  const showTools = CLASS_ORDER.length > FILTER_MIN;
  const list = React.useMemo(
    () => (role === 'all' ? CLASS_ORDER : CLASS_ORDER.filter((id) => CLASSES[id].role === role)),
    [role],
  );
  const sel = Math.max(0, list.indexOf(selectedClass));

  // keep the selection inside the current filter
  React.useEffect(() => {
    if (list.length && !list.includes(selectedClass)) onSelectClass(list[0]);
  }, [list, selectedClass, onSelectClass]);

  const centreOn = React.useCallback((i: number, smooth: boolean) => {
    const t = track.current;
    const slide = t?.children[i] as HTMLElement | undefined;
    if (!t || !slide) return;
    programmatic.current = true;
    t.scrollTo({ left: slide.offsetLeft - (t.clientWidth - slide.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
    window.setTimeout(() => (programmatic.current = false), smooth ? 450 : 50);
    const chip = strip.current?.children[i] as HTMLElement | undefined;
    chip?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  // follow outside changes (nameplate arrows, armory, filters)
  const first = React.useRef(true);
  React.useEffect(() => {
    centreOn(sel, !first.current);
    first.current = false;
  }, [sel, list, centreOn]);

  const onScroll = () => {
    if (programmatic.current) return;
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const t = track.current;
      if (!t) return;
      const mid = t.scrollLeft + t.clientWidth / 2;
      let best = 0;
      let bestD = Infinity;
      Array.from(t.children).forEach((el, i) => {
        const e = el as HTMLElement;
        const d = Math.abs(e.offsetLeft + e.offsetWidth / 2 - mid);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      if (list[best] && list[best] !== selectedClass) onSelectClass(list[best]);
    }, 90);
  };

  return (
    <section className="v2-show v2-car" aria-label="Choose your hero">
      {!hideTopStrip && (<div className="v2-car-top">
        {showTools && (
          <div className="v2-car-filters" role="tablist" aria-label="Filter heroes">
            {(['all', ...roles] as const).map((r) => (
              <button key={r} type="button" role="tab" aria-selected={role === r} className={`v2-car-filter${role === r ? ' on' : ''}`} onClick={() => setRole(r)}>
                {r === 'all' ? 'All' : CLASS_ROLE_LABEL[r]}
              </button>
            ))}
            <button type="button" className="v2-car-filter v2-car-gridbtn" onClick={() => setGrid(true)} aria-label="All heroes">
              ▦
            </button>
          </div>
        )}
        <div className="v2-car-strip" ref={strip} role="tablist" aria-label="Heroes">
          {list.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={id === selectedClass}
              aria-label={CLASSES[id].name}
              className={`v2-show-chip ${id === selectedClass ? 'v2-frame-item-sq-selected on' : 'v2-frame-item-sq-common'}`}
              onClick={() => onSelectClass(id)}
            >
              <img src={heroBust(id)} alt="" draggable={false} loading="lazy" />
            </button>
          ))}
        </div>
      </div>)}

      <div className="v2-car-track" ref={track} onScroll={onScroll}>
        {list.map((id, i) => {
          const near = true;
          const on = i === sel;
          return (
            <button
              key={id}
              type="button"
              className={`v2-car-slide${on ? ' on' : ''}`}
              style={{ '--hero-glow': CLASSES[id].auraColor } as React.CSSProperties}
              aria-label={on ? `${CLASSES[id].name}: open loadout` : CLASSES[id].name}
              onClick={() => (on ? onOpen() : onSelectClass(id))}
            >
              <span className="v2-car-card">
                {near ? (
                  <img
                    className={`v2-hero-art${on ? '' : ' v2-car-dim'}`}
                    src={heroCard(id)}
                    style={{ borderRadius: '10px', objectFit: 'contain' }}
                    onError={(e) => {
                      if (campMissing.has(id)) return;
                      campMissing.add(id);
                      e.currentTarget.src = heroFull(id);
                    }}
                    alt=""
                    draggable={false}
                  />
                ) : (
                  <span className="v2-car-ph" />
                )}
                <span className="v2-car-name" style={{ color: CLASSES[id].color }}>
                  {CLASSES[id].name}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <V2Sheet open={grid} onClose={() => setGrid(false)} title="All Heroes" className="v2-car-sheet">
        <div className="v2-car-grid">
          {CLASS_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={`v2-car-cell${id === selectedClass ? ' on' : ''}`}
              onClick={() => {
                setRole('all');
                onSelectClass(id);
                setGrid(false);
              }}
            >
              <img src={heroBust(id)} alt="" loading="lazy" draggable={false} />
              <span style={{ color: CLASSES[id].color }}>{CLASSES[id].name}</span>
              <small>{CLASS_ROLE_LABEL[CLASSES[id].role]}</small>
            </button>
          ))}
        </div>
      </V2Sheet>
    </section>
  );
};
