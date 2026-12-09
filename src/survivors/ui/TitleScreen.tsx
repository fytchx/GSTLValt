import React, { useEffect, useRef, useState } from 'react';
import type { SaveData } from '../engine/persistence';
import { fmtTime } from './format';
import { UI_PACK } from './uiTheme';
import { LivingTitle } from './LivingTitle';
import { useSettings } from './useSettings';

interface TitleScreenProps {
  save: SaveData;
  onEnter: () => void;
  onSettings: () => void;
  onDev?: () => void;
}

const LEY_PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 19 + 7) % 92 + 4}%`,
  delay: `${((i * 0.37) % 2.8).toFixed(2)}s`,
  dur: `${(2.8 + (i % 5) * 0.55).toFixed(2)}s`,
  size: `${3 + (i % 3) * 2}px`,
}));

export const TitleScreen: React.FC<TitleScreenProps> = ({ save, onEnter, onSettings, onDev }) => {
  const [exiting, setExiting] = useState(false);
  const doneRef = useRef(false);
  const settings = useSettings();

  const triggerExit = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      onEnter();
    }, 520);
  };

  useEffect(() => {
    // The living title stays up until the player taps (no auto-advance).
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const hasHistory = save.record.runs > 0;

  return (
    <div
      className={`sv-screen sv-title-screen ui-title-fadein${exiting ? ' ui-title-fadeout' : ''}`}
      onClick={triggerExit}
    >
      <LivingTitle reducedFx={settings.effects === 'reduced'} />

      {/* Subtle floating blue Ley-particles */}
      <div className="ui-ley-particles" aria-hidden="true">
        {LEY_PARTICLES.map((p) => (
          <span
            key={p.id}
            className="ui-ley-dot"
            style={{
              left: p.left,
              width: p.size,
              height: p.size,
              animationDelay: p.delay,
              animationDuration: p.dur,
            }}
          />
        ))}
      </div>

      <button
        type="button"
        className="lt-settings v2-btn-icon-round"
        aria-label="Settings"
        onClick={(e) => {
          e.stopPropagation();
          onSettings();
        }}
      >
        <img src={UI_PACK.icons.nav.settings} alt="" />
      </button>
      {onDev && (
        <button
          className="sv-dev-chip lt-dev"
          onClick={(e) => {
            e.stopPropagation();
            onDev();
          }}
          aria-label="Developer Menu"
        >
          DEV
        </button>
      )}

      <h1 className="sv-visually-hidden">Dreadspire: The Prison of the Ley-Vaults</h1>
      <div className="lt-cta" aria-label="Tap anywhere to enter the Campfire">
        <span className="lt-cta-main">Tap to Descend</span>
        {hasHistory && (
          <span className="lt-cta-sub">
            Best {fmtTime(save.record.bestTime)} · {save.record.wins}/{save.record.runs} wins
          </span>
        )}
      </div>
    </div>
  );
};
