import React, { useEffect } from 'react';
import type { SaveData } from '../engine/persistence';
import { fmtTime } from './format';
import { CurrencyIcon, OrnatePanel, UiGlyph } from './OrnateUI';

interface TitleScreenProps {
  save: SaveData;
  onEnter: () => void;
  onSettings: () => void;
  onDev?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ save, onEnter, onSettings, onDev }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onEnter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEnter]);

  const hasHistory = save.record.runs > 0;

  return (
    <div className="sv-screen sv-title-screen">
      <div className="sv-title-backdrop" aria-hidden="true" />

      <header className="sv-title-topbar">
        <button className="sv-icon-btn" onClick={onSettings} aria-label="Settings">
          <UiGlyph name="nav_settings" size={18} />
          <span>Settings</span>
        </button>
        {onDev && (
          <button className="sv-dev-chip" onClick={onDev} aria-label="Developer Menu">
            DEV
          </button>
        )}
      </header>

      <main className="sv-title-stage sv-enter-anim">
        {/* the key art carries the logo; keep the name for screen readers */}
        <h1 className="sv-visually-hidden">Dreadspire: The Prison of the Ley-Vaults</h1>
        <div className="sv-title-spacer" aria-hidden="true" />

        <OrnatePanel className="sv-title-record" simpleCorners>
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
              <span className="sv-wallet-item sv-cur-gold">
                <CurrencyIcon kind="gold" size={14} /> {save.gold.toLocaleString()}
              </span>
              <span className="sv-wallet-sep" aria-hidden="true">·</span>
              <span className="sv-wallet-item sv-cur-te">
                <CurrencyIcon kind="talentEssence" size={14} /> {save.talentEssence}
              </span>
              <span className="sv-wallet-sep" aria-hidden="true">·</span>
              <span className="sv-wallet-item sv-cur-scrap">
                <CurrencyIcon kind="scrap" size={14} /> {save.scrap.toLocaleString()}
              </span>
            </div>
          )}
        </OrnatePanel>

        <div className="sv-title-actions">
          <div className="sv-title-portal" aria-hidden="true" />
          <button className="sv-btn sv-btn-primary sv-btn-hero-cta" onClick={onEnter}>
            Enter Campfire
          </button>
          <span className="sv-title-keyhint">Auto-cast survival · Drag or WASD to move</span>
        </div>
      </main>
    </div>
  );
};
