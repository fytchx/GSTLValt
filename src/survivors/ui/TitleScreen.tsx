import React, { useEffect, useRef, useState } from 'react';
import type { SaveData } from '../engine/persistence';
import { fmtTime } from './format';
import { UiButton, UiCard } from './UiPrimitives';
import { CURRENCY_ICONS, UI_PACK } from './uiTheme';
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

      <header
        className="sv-title-topbar"
        onClick={(e) => e.stopPropagation()}
      >
        <UiButton variant="dark" onClick={onSettings} aria-label="Settings" className="ui-title-topbtn">
          <img src={UI_PACK.icons.nav.settings} alt="" width={18} height={18} className="ui-px" />
          <span>Settings</span>
        </UiButton>
        {onDev && (
          <button className="sv-dev-chip" onClick={onDev} aria-label="Developer Menu">
            DEV
          </button>
        )}
      </header>

      <main className="sv-title-stage">
        <h1 className="sv-visually-hidden">Dreadspire: The Prison of the Ley-Vaults</h1>
        <div className="sv-title-spacer" aria-hidden="true" />

        <UiCard variant="ornate" className="sv-title-record">
          {hasHistory ? (
            <div className="sv-record-grid">
              <div className="sv-record-cell">
                <span className="sv-record-label">Runs</span>
                <strong className="sv-record-val">{save.record.runs}</strong>
              </div>
              <div className="sv-record-cell">
                <span className="sv-record-label">Victories</span>
                <strong className="sv-record-val sv-cur-gold">{save.record.wins}</strong>
              </div>
              <div className="sv-record-cell">
                <span className="sv-record-label">Best Time</span>
                <strong className="sv-record-val">{fmtTime(save.record.bestTime)}</strong>
              </div>
            </div>
          ) : (
            <p className="sv-title-brief">
              Move freely while your abilities auto-cast. Survive 10 minutes in the Prison and slay the Warden.
            </p>
          )}
          {(save.gold > 0 || save.talentEssence > 0 || save.scrap > 0) && (
            <div className="sv-title-wallet">
              <span className="ui-currency-pill">
                <img src={CURRENCY_ICONS.gold.src} alt="Gold" />
                <span>{save.gold.toLocaleString()}</span>
              </span>
              <span className="ui-currency-pill">
                <img src={CURRENCY_ICONS.talentEssence.src} alt="Talent Essence" />
                <span>{save.talentEssence}</span>
              </span>
              <span className="ui-currency-pill">
                <img src={CURRENCY_ICONS.scrap.src} alt="Scrap" />
                <span>{save.scrap.toLocaleString()}</span>
              </span>
            </div>
          )}
        </UiCard>

        <div className="sv-title-actions">
          <UiButton variant="gold" onClick={triggerExit} className="ui-title-cta">
            Tap Anywhere to Enter Campfire
          </UiButton>
          <span className="sv-title-keyhint">Auto-cast survival · Drag or WASD to move</span>
        </div>
      </main>
    </div>
  );
};
