import React from 'react';
import { CLASSES, CLASS_ORDER, type ClassId } from '../data/index';
import { SpritePreview } from './OrnateUI';
import { classBanner } from './icons';
import { UI_PACK } from './uiTheme';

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
