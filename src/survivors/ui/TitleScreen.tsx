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

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  kind: 'ley' | 'ember';
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ save, onEnter, onSettings, onDev }) => {
  const [exiting, setExiting] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const doneRef = useRef(false);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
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

  useEffect(() => {
    if (reducedFx) return;
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let raf = 0;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const motes: Mote[] = Array.from({ length: 42 }, (_, i) => {
      const ember = i % 5 === 0;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 14,
        vy: -(16 + Math.random() * 28),
        r: ember ? 1.6 + Math.random() * 1.6 : 1.8 + Math.random() * 2.6,
        alpha: 0.35 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        kind: ember ? 'ember' : 'ley',
      };
    });

    let last = performance.now();
    let nextFlash = last + 3200 + Math.random() * 4200;
    let flashPower = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now * 0.001;

      if (now >= nextFlash) {
        flashPower = 0.85;
        nextFlash = now + 4500 + Math.random() * 5500;
      }
      flashPower = Math.max(0, flashPower - dt * 2.6);

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      // Breathing cyan Ley-portal & rune-ring aura
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.6);
      const portalGrad = ctx.createRadialGradient(w * 0.5, h * 0.49, 4, w * 0.5, h * 0.49, w * 0.46);
      portalGrad.addColorStop(0, `rgba(90, 215, 255, ${(0.16 + pulse * 0.1).toFixed(3)})`);
      portalGrad.addColorStop(0.45, `rgba(40, 145, 240, ${(0.08 + pulse * 0.05).toFixed(3)})`);
      portalGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = portalGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle sky lightning flash
      if (flashPower > 0.01) {
        const flicker = flashPower * (0.65 + 0.35 * Math.sin(now * 0.09));
        const skyGrad = ctx.createRadialGradient(w * 0.5, h * 0.16, 10, w * 0.5, h * 0.18, w * 0.72);
        skyGrad.addColorStop(0, `rgba(170, 232, 255, ${(0.34 * flicker).toFixed(3)})`);
        skyGrad.addColorStop(0.55, `rgba(80, 175, 255, ${(0.14 * flicker).toFixed(3)})`);
        skyGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, h * 0.6);
      }

      // Drifting Ley-motes & distant embers
      for (const m of motes) {
        m.x += (m.vx + Math.sin(t * 1.4 + m.phase) * 9) * dt;
        m.y += m.vy * dt;
        if (m.y < -20) {
          m.y = h * (0.72 + Math.random() * 0.28);
          m.x = Math.random() * w;
        }
        if (m.x < -10) m.x = w + 10;
        if (m.x > w + 10) m.x = -10;

        const tw = 0.55 + 0.45 * Math.sin(t * 3.1 + m.phase);
        const a = m.alpha * tw;
        const glowR = m.r * 4.2;
        const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, glowR);
        if (m.kind === 'ember') {
          g.addColorStop(0, `rgba(255, 210, 120, ${a.toFixed(3)})`);
          g.addColorStop(0.35, `rgba(255, 118, 32, ${(a * 0.55).toFixed(3)})`);
          g.addColorStop(1, 'rgba(255, 90, 10, 0)');
        } else {
          g.addColorStop(0, `rgba(210, 248, 255, ${a.toFixed(3)})`);
          g.addColorStop(0.38, `rgba(72, 198, 255, ${(a * 0.6).toFixed(3)})`);
          g.addColorStop(1, 'rgba(30, 120, 220, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(m.x, m.y, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [reducedFx]);

  const hasHistory = save.record.runs > 0;

  return (
    <div className={`sv-screen px-title${reducedFx ? ' px-title-still' : ''}${exiting ? ' ui-title-fadeout' : ''}`}>
      <div className="px-title-bg-wrap" aria-hidden="true">
        <div
          className="px-title-bg"
          style={{ backgroundImage: "url('/assets/title-pixel/bg_spire.webp')" }}
        />
        <div className="px-title-glow" />
        {!reducedFx && <canvas ref={fxCanvasRef} className="px-title-fx" />}
        <div className="px-title-vignette" />
      </div>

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
