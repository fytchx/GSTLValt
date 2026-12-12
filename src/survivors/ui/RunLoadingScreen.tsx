import React from 'react';
import { CLASSES, type ClassId } from '../data/index';

interface RunLoadingScreenProps {
  classId: ClassId;
  progress: number;
}

export const RunLoadingScreen: React.FC<RunLoadingScreenProps> = ({ classId, progress }) => {
  const cls = CLASSES[classId];
  const pct = Math.max(8, Math.min(100, Math.round(progress * 100)));

  return (
    <div className="sv-screen px-loading" role="status" aria-live="polite">
      <div className="px-title-bg-wrap" aria-hidden="true">
        <div
          className="px-title-bg px-loading-bg"
          style={{ backgroundImage: "url('/assets/title-pixel/bg_spire.webp')" }}
        />
        <div className="px-loading-vignette" />
      </div>

      <div className="px-loading-content">
        <img
          className="px-loading-crest"
          src="/assets/title-pixel/logo.png"
          alt="Dreadspire: The Ley-Vaults"
          draggable={false}
        />

        <div className="px-loading-card">
          <div className="px-loading-kicker" style={{ color: cls.color }}>
            {cls.name} · The Ley-Vaults
          </div>
          <div className="px-loading-title">Descending Into The Spire</div>
          <div className="px-loading-bar" aria-hidden="true">
            <div className="px-loading-fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="px-loading-sub">Awakening Vault Sprites &amp; Arena ({pct}%)</div>
        </div>
      </div>
    </div>
  );
};
