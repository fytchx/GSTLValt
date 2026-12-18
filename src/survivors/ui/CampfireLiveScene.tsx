import React from 'react';
import { CLASSES, type ClassId } from '../data/index';
import { classXpProgress } from '../data/altar';
import {
  CAMPFIRE_HERO_SLOTS,
  CAMPFIRE_LIGHTS,
  CAMPFIRE_STATIONS,
  type CampfireStationSlot,
} from './campfireSlots';
import './campfireLive.css';

export interface CampfireLiveSceneProps {
  selectedClass: ClassId;
  classXp: Record<string, number>;
  /** Fires on first tap to focus a hero around the campfire. */
  onSelectClass: (id: ClassId) => void;
  /** Fires on second tap (or tapping LOCK IN) to open that hero's loadout sheet. */
  onLockIn: (id: ClassId) => void;
  /** Fires when tapping a courtyard station (portal, merchant, forge, altar). */
  onStation: (station: CampfireStationSlot['id']) => void;
}

/** Deterministic lightweight ambient ember specs (zero JS interval cost). */
const EMBERS = [
  { left: '46%', top: '53%', size: 3, color: '#86e8ff', dur: '3.6s', delay: '0.0s', drift: '-14px', rise: '-150px' },
  { left: '51%', top: '52%', size: 2.5, color: '#c8a6ff', dur: '4.1s', delay: '0.8s', drift: '18px', rise: '-170px' },
  { left: '54%', top: '54%', size: 3.5, color: '#70dcff', dur: '3.2s', delay: '1.4s', drift: '10px', rise: '-140px' },
  { left: '48%', top: '51%', size: 2, color: '#ffffff', dur: '4.5s', delay: '2.1s', drift: '-8px', rise: '-190px' },
  { left: '52%', top: '55%', size: 3, color: '#8be8ff', dur: '3.9s', delay: '2.9s', drift: '22px', rise: '-160px' },
  { left: '49%', top: '53%', size: 2.5, color: '#ffcf7d', dur: '4.8s', delay: '1.1s', drift: '-20px', rise: '-185px' },
  // Forge embers
  { left: '88%', top: '34%', size: 2.5, color: '#ff9642', dur: '3.4s', delay: '0.5s', drift: '-16px', rise: '-105px' },
  { left: '91%', top: '35%', size: 2, color: '#ffd278', dur: '2.9s', delay: '1.8s', drift: '-8px', rise: '-95px' },
  // Side brazier sparks
  { left: '8%', top: '48%', size: 2, color: '#ffae54', dur: '3.1s', delay: '0.3s', drift: '10px', rise: '-90px' },
  { left: '92%', top: '48%', size: 2, color: '#ffae54', dur: '3.5s', delay: '1.6s', drift: '-12px', rise: '-95px' },
];

export const CampfireLiveScene: React.FC<CampfireLiveSceneProps> = ({
  selectedClass,
  classXp,
  onSelectClass,
  onLockIn,
  onStation,
}) => {
  // Sort heroes back-to-front by footYPct so overlapping feels naturally 3D
  const orderedHeroes = [...CAMPFIRE_HERO_SLOTS].sort((a, b) => a.footYPct - b.footYPct);

  return (
    <div className="cf-live-root">
      <div className="cf-live-stage" role="region" aria-label="Dreadspire Campfire Courtyard">
        {/* Painted gothic sanctuary courtyard */}
        <img
          src="/assets/campfire/courtyard_bg.webp"
          alt=""
          className="cf-live-bg"
          draggable={false}
        />

        {/* Ambient depth vignette + portal & firepit light pools */}
        <div className="cf-live-vignette" aria-hidden="true" />
        <div className="cf-portal-aura" aria-hidden="true" />
        <div className="cf-fire-pool" aria-hidden="true" />

        {/* Live 4-frame swirling Ley-Portal vortex */}
        <div className="cf-portal-vortex" aria-hidden="true" />

        {/* Flickering warm light halos on every brazier, lantern, forge fire & candle */}
        {CAMPFIRE_LIGHTS.map((lt, idx) => (
          <div
            key={idx}
            className="cf-light-spot"
            aria-hidden="true"
            style={
              {
                left: `${lt.xPct}%`,
                top: `${lt.yPct}%`,
                width: `${lt.sizePct}%`,
                background: `radial-gradient(circle, ${lt.color} 0%, transparent 70%)`,
                animationDuration: `${lt.durationSec}s`,
                animationDelay: `${lt.delaySec}s`,
                '--cf-op': String(lt.opacity),
              } as React.CSSProperties
            }
          />
        ))}

        {/* Station NPCs rendered inside their alcoves */}
        {CAMPFIRE_STATIONS.map((st) =>
          st.npc ? (
            <div
              key={`npc-${st.id}`}
              className="cf-station-npc"
              aria-hidden="true"
              style={{
                left: `${st.npc.xPct}%`,
                top: `${st.npc.footYPct}%`,
                height: `${st.npc.heightPct}%`,
                animationDelay: st.id === 'merchant' ? '0.4s' : '1.7s',
              }}
            >
              <span className="cf-station-npc-shadow" />
              <img
                src={st.npc.sprite}
                alt=""
                draggable={false}
                style={st.npc.flip ? { transform: 'scaleX(-1)' } : undefined}
              />
            </div>
          ) : null,
        )}

        {/* Clickable direct-interact hitboxes & floating micro-badges */}
        {CAMPFIRE_STATIONS.map((st) => (
          <React.Fragment key={st.id}>
            <button
              type="button"
              className="cf-station-hit"
              aria-label={`Open ${st.label}`}
              onClick={() => onStation(st.id)}
              style={{
                left: `${st.xPct}%`,
                top: `${st.yPct}%`,
                width: `${st.wPct}%`,
                height: `${st.hPct}%`,
              }}
            />
            <div
              className={`cf-station-pill${st.id === 'portal' ? ' portal' : ''}`}
              aria-hidden="true"
              style={
                {
                  left: `${st.labelXPct}%`,
                  top: `${st.labelYPct}%`,
                  '--cf-st-color': st.color,
                  animationDelay:
                    st.id === 'portal' ? '0s' : st.id === 'merchant' ? '0.7s' : st.id === 'forge' ? '1.3s' : '2.0s',
                } as React.CSSProperties
              }
            >
              {st.label}
            </div>
          </React.Fragment>
        ))}

        {/* Live 4-frame flickering Ley-corrupted campfire */}
        <div className="cf-ley-fire" aria-hidden="true" />

        {/* Data-driven heroes chilling around the firepit */}
        {orderedHeroes.map((slot) => {
          const cls = CLASSES[slot.classId];
          if (!cls) return null;
          const isSelected = slot.classId === selectedClass;
          const xpProg = classXpProgress(classXp[slot.classId] ?? 0);

          return (
            <div
              key={slot.classId}
              className={`cf-hero${isSelected ? ' selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={`${cls.name}, Level ${xpProg.level}${isSelected ? ' (selected — tap again to configure)' : ''}`}
              onClick={() => (isSelected ? onLockIn(slot.classId) : onSelectClass(slot.classId))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (isSelected) onLockIn(slot.classId);
                  else onSelectClass(slot.classId);
                }
              }}
              style={
                {
                  left: `${slot.xPct}%`,
                  top: `${slot.footYPct}%`,
                  height: `${slot.heightPct}%`,
                  '--cf-cls-color': cls.color,
                } as React.CSSProperties
              }
            >
              <span className="cf-hero-shadow" />
              <span className="cf-hero-ring" />
              <div
                className="cf-hero-sprite-wrap"
                style={{ animationDelay: `${slot.breathDelaySec}s` }}
              >
                <img
                  src={slot.sprite}
                  alt={cls.name}
                  draggable={false}
                  style={slot.flip ? { transform: 'scaleX(-1)' } : undefined}
                />
              </div>

              {isSelected && (
                <div
                  className="cf-nameplate"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLockIn(slot.classId);
                  }}
                >
                  <div className="cf-np-top">
                    <span className="cf-np-name">{cls.name}</span>
                    <span className="cf-np-lv">Lv {xpProg.level}</span>
                  </div>
                  <div className="cf-np-role">{cls.title}</div>
                  <div className="cf-np-cta">LOCK IN</div>
                </div>
              )}
            </div>
          );
        })}

        {/* GPU-composited rising embers & drifting cool foreground fog */}
        <div className="cf-embers" aria-hidden="true">
          {EMBERS.map((em, i) => (
            <span
              key={i}
              className="cf-ember"
              style={
                {
                  left: em.left,
                  top: em.top,
                  width: `${em.size}px`,
                  height: `${em.size}px`,
                  background: em.color,
                  boxShadow: `0 0 6px ${em.color}`,
                  animationDuration: em.dur,
                  animationDelay: em.delay,
                  '--cf-drift': em.drift,
                  '--cf-rise': em.rise,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
        <div className="cf-fog" aria-hidden="true" />

        {/* Subtle non-intrusive bottom interaction cue */}
        <div className="cf-live-hint" aria-hidden="true">
          Tap a Hero · Tap Portal to Descend
        </div>
      </div>
    </div>
  );
};
