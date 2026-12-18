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
  onSelectClass: (id: ClassId) => void;
  onLockIn: (id: ClassId) => void;
  onStation: (station: CampfireStationSlot['id']) => void;
}

const EMBERS = [
  { left: '46%', top: '53%', size: 3, color: '#86e8ff', dur: '3.6s', delay: '0.0s', drift: '-14px', rise: '-150px' },
  { left: '51%', top: '52%', size: 2.5, color: '#c8a6ff', dur: '4.1s', delay: '0.8s', drift: '18px', rise: '-170px' },
  { left: '54%', top: '54%', size: 3.5, color: '#70dcff', dur: '3.2s', delay: '1.4s', drift: '10px', rise: '-140px' },
  { left: '48%', top: '51%', size: 2, color: '#ffffff', dur: '4.5s', delay: '2.1s', drift: '-8px', rise: '-190px' },
  { left: '52%', top: '55%', size: 3, color: '#8be8ff', dur: '3.9s', delay: '2.9s', drift: '22px', rise: '-160px' },
  { left: '49%', top: '53%', size: 2.5, color: '#ffcf7d', dur: '4.8s', delay: '1.1s', drift: '-20px', rise: '-185px' },
  { left: '88%', top: '34%', size: 2.5, color: '#ff9642', dur: '3.4s', delay: '0.5s', drift: '-16px', rise: '-105px' },
  { left: '91%', top: '35%', size: 2, color: '#ffd278', dur: '2.9s', delay: '1.8s', drift: '-8px', rise: '-95px' },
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
  const activeSlot = CAMPFIRE_HERO_SLOTS.find((s) => s.classId === selectedClass) ?? CAMPFIRE_HERO_SLOTS[0];
  const activeCls = CLASSES[activeSlot.classId];
  const activeXp = classXpProgress(classXp[activeSlot.classId] ?? 0);

  return (
    <div className="cf-live-root">
      <div className="cf-live-stage" role="region" aria-label="Dreadspire Campfire Courtyard">
        <img
          src="/assets/campfire/courtyard_bg.webp"
          alt=""
          className="cf-live-bg"
          draggable={false}
        />

        <div className="cf-live-vignette" aria-hidden="true" />
        <div className="cf-portal-aura" aria-hidden="true" />
        <div className="cf-fire-pool" aria-hidden="true" />
        <div className="cf-portal-vortex" aria-hidden="true" />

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

        {/* Diegetic direct-tap station rings (no floating text pills covering art) */}
        {CAMPFIRE_STATIONS.map((st) => (
          <button
            key={st.id}
            type="button"
            className="cf-station-hit"
            aria-label={`Open ${st.label}`}
            title={st.label}
            onClick={() => onStation(st.id)}
            style={
              {
                left: `${st.xPct}%`,
                top: `${st.yPct}%`,
                width: `${st.wPct}%`,
                height: `${st.hPct}%`,
                '--cf-st-color': st.color,
              } as React.CSSProperties
            }
          />
        ))}

        {/* Live 4-frame flickering Ley-corrupted campfire */}
        <div className="cf-ley-fire" aria-hidden="true" />

        {/* Single Active Hero animated with 4-frame living idle strip */}
        <button
          key={activeSlot.classId}
          type="button"
          className="cf-stage-hero"
          aria-label={`Configure ${activeCls.name}`}
          onClick={() => onLockIn(activeSlot.classId)}
          style={{ '--cf-cls-color': activeCls.color } as React.CSSProperties}
        >
          <span className="cf-hero-shadow" />
          <span className="cf-hero-ring" />
          <div
            className="cf-hero-anim"
            style={{
              backgroundImage: `url('${activeSlot.idleStrip}')`,
              aspectRatio: String(activeSlot.cellAspect),
              transform: activeSlot.flip ? 'scaleX(-1)' : undefined,
            }}
          />
        </button>

        {/* Rising embers & cool foreground fog */}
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
      </div>

      {/* Slim Bottom Roster Rail (scales smoothly to 10+ classes) */}
      <div className="cf-dock-bottom">
        <div className="cf-active-bar" style={{ '--cf-cls-color': activeCls.color } as React.CSSProperties}>
          <div className="cf-active-meta">
            <div className="cf-active-name-row">
              <span className="cf-active-name">{activeCls.name}</span>
              <span className="cf-active-lv">Lv {activeXp.level}</span>
            </div>
            <span className="cf-active-role">{activeCls.title}</span>
          </div>
          <div className="cf-active-btns">
            <button type="button" className="cf-btn-loadout" onClick={() => onLockIn(activeSlot.classId)}>
              LOADOUT
            </button>
            <button type="button" className="cf-btn-descend" onClick={() => onStation('portal')}>
              DESCEND
            </button>
          </div>
        </div>

        <div className="cf-roster-rail" role="tablist" aria-label="Choose Class">
          {CAMPFIRE_HERO_SLOTS.map((slot) => {
            const cls = CLASSES[slot.classId];
            if (!cls) return null;
            const on = slot.classId === activeSlot.classId;
            const xp = classXpProgress(classXp[slot.classId] ?? 0);
            return (
              <button
                key={slot.classId}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={`${cls.name} Level ${xp.level}`}
                className={`cf-roster-slot${on ? ' on' : ''}`}
                style={{ '--cf-cls-color': cls.color } as React.CSSProperties}
                onClick={() => onSelectClass(slot.classId)}
              >
                <img src={slot.portrait} alt={cls.name} draggable={false} />
                <span className="cf-roster-lv">{xp.level}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
