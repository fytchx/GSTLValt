import React, { useEffect, useRef, useState } from 'react';
import { CLASSES, CLASS_ORDER } from '../data/index';
import type { SaveData } from '../engine/persistence';
import { fmtTime } from './format';
import { UI_PACK } from './uiTheme';
import { useSettings } from './useSettings';
import { V2Popover } from './V2';
import { UiButton } from './UiPrimitives';

interface TitleScreenProps {
  save: SaveData;
  onEnter: () => void;
  onSettings: () => void;
  onDev?: () => void;
}

const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${(i * 23 + 9) % 88 + 6}%`,
  delay: `${((i * 0.43) % 3.6).toFixed(2)}s`,
  dur: `${(3.2 + (i % 4) * 0.7).toFixed(2)}s`,
  size: i % 3 === 0 ? 4 : 3,
  ember: i % 3 === 1,
}));

export const TitleScreen: React.FC<TitleScreenProps> = ({ save, onEnter, onSettings, onDev }) => {
  const [exiting, setExiting] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const doneRef = useRef(false);
  const settings = useSettings();
  const reducedFx = settings.effects === 'reduced';

  const triggerPlay = () => {
    if (doneRef.current || showRecords) return;
    doneRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      onEnter();
    }, 320);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showRecords) {
        if (e.key === 'Escape') setShowRecords(false);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerPlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showRecords]);

  const hasHistory = save.record.runs > 0;

  return (
    <div className={`sv-screen px-title${reducedFx ? ' px-title-still' : ''}${exiting ? ' ui-title-fadeout' : ''}`}>
      <div className="px-title-bg-wrap" aria-hidden="true">
        <div
          className="px-title-bg"
          style={{ backgroundImage: "url('/assets/title-pixel/bg_dungeon.webp')" }}
        />
        <div className="px-title-glow" />
        <div className="px-title-vignette" />
      </div>

      {!reducedFx && (
        <div className="px-title-sparks" aria-hidden="true">
          {SPARKS.map((s) => (
            <span
              key={s.id}
              className={`px-spark${s.ember ? ' ember' : ''}`}
              style={{
                left: s.left,
                width: `${s.size}px`,
                height: `${s.size}px`,
                animationDelay: s.delay,
                animationDuration: s.dur,
              }}
            />
          ))}
        </div>
      )}

      {onDev && (
        <button className="sv-dev-chip px-title-dev" onClick={onDev} aria-label="Developer Menu">
          DEV
        </button>
      )}

      <div className="px-title-content">
        <header className="px-title-head">
          <img
            className="px-title-logo"
            src="/assets/title-pixel/logo.png"
            alt="Dreadspire: The Ley-Vaults"
            draggable={false}
          />
          <h1 className="sv-visually-hidden">Dreadspire: The Ley-Vaults</h1>
        </header>

        <div className="px-title-actions">
          <button type="button" className="px-play-btn" onClick={triggerPlay}>
            <span className="px-play-label">PLAY</span>
            {hasHistory && (
              <span className="px-play-sub">
                Best {fmtTime(save.record.bestTime)} · {save.record.wins}/{save.record.runs} wins
              </span>
            )}
          </button>

          <div className="px-title-subrow">
            <button type="button" className="px-sub-btn" onClick={onSettings}>
              <img src={UI_PACK.icons.nav.settings} alt="" aria-hidden="true" />
              <span>Settings</span>
            </button>
            <button type="button" className="px-sub-btn" onClick={() => setShowRecords(true)}>
              <img src="/assets/ui-pixel/icon_seals.png" alt="" aria-hidden="true" />
              <span>Records</span>
            </button>
          </div>
        </div>
      </div>

      <V2Popover open={showRecords} onClose={() => setShowRecords(false)} className="px-rec-pop">
        <div className="v2-pop-head">
          <div>
            <div className="v2-pop-name v2-gold">Vault Records</div>
            <div className="v2-pop-sub">Overall &amp; Class History</div>
          </div>
          <UiButton variant="close" className="v2-pop-close" onClick={() => setShowRecords(false)} aria-label="Close" />
        </div>
        <div className="v2-cc-records">
          <span>Runs <b>{save.record.runs}</b></span>
          <span>Wins <b>{save.record.wins}</b></span>
          <span>Best <b>{fmtTime(save.record.bestTime)}</b></span>
          <span>Top Score <b>{Math.max(0, ...CLASS_ORDER.map((c) => save.classRecords[c]?.bestScore ?? 0)).toLocaleString()}</b></span>
        </div>
        <div className="px-rec-classes">
          {CLASS_ORDER.map((cid) => {
            const cls = CLASSES[cid];
            const r = save.classRecords[cid] ?? { runs: 0, wins: 0, bestTime: 0, bestScore: 0, bestEndlessTime: 0 };
            return (
              <div key={cid} className="px-rec-row">
                <span className="px-rec-cls" style={{ color: cls.color }}>{cls.name}</span>
                <span>{r.wins}/{r.runs} wins</span>
                <span>{r.bestTime > 0 ? fmtTime(r.bestTime) : '—'}</span>
              </div>
            );
          })}
        </div>
      </V2Popover>
    </div>
  );
};
