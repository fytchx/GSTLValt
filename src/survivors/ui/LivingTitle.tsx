// Living title backdrop: the owner's layered title art (public/assets/title,
// from art/pack/branding). Layers, back to front: sky, volcano smoke (additive),
// glow pulse (additive), fog bands (additive, drifting), lightning bolts
// (additive, random), foreground crags (parallax sway), then the wordmark with
// an occasional ley crackle. Glow/light layers are on black and drawn with
// mix-blend-mode: screen. Honors prefers-reduced-motion (CSS) and reducedFx.

import React, { useEffect, useRef, useState } from 'react';

const T = '/assets/title';

interface Bolt {
  key: number;
  sheet: 'a' | 'b';
  left: number; // % of width
  top: number; // % of height
  scale: number;
  flip: boolean;
}

export const LivingTitle: React.FC<{ reducedFx?: boolean }> = ({ reducedFx }) => {
  const [bolt, setBolt] = useState<Bolt | null>(null);
  const [flash, setFlash] = useState(0);
  const [crackling, setCrackling] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (reducedFx) return;
    let alive = true;
    const timers: number[] = [];
    const later = (f: () => void, ms: number) => timers.push(window.setTimeout(() => alive && f(), ms));
    const strike = () => {
      const key = ++seq.current;
      setBolt({
        key,
        sheet: Math.random() < 0.5 ? 'a' : 'b',
        left: 4 + Math.random() * 62,
        top: -2 + Math.random() * 10,
        scale: 0.8 + Math.random() * 0.45,
        flip: Math.random() < 0.5,
      });
      setFlash(key);
      later(() => setBolt((b) => (b && b.key === key ? null : b)), 520);
      later(strike, 3200 + Math.random() * 4800);
    };
    const crack = () => {
      setCrackling(true);
      later(() => setCrackling(false), 380);
      later(crack, 4500 + Math.random() * 5000);
    };
    later(strike, 1200);
    later(crack, 2200);
    return () => {
      alive = false;
      for (const t of timers) window.clearTimeout(t);
    };
  }, [reducedFx]);

  return (
    <div className={`lt-root${reducedFx ? ' lt-still' : ''}`} aria-hidden="true">
      <div className="lt-layer lt-sky" style={{ backgroundImage: `url(${T}/sky.webp)` }} />
      {flash > 0 && <div key={`f${flash}`} className="lt-layer lt-flash" />}
      <div className="lt-smoke" style={{ backgroundImage: `url(${T}/smoke.webp)` }} />
      <div className="lt-layer lt-glow" style={{ backgroundImage: `url(${T}/glow.webp)` }} />
      {bolt && (
        <div
          key={bolt.key}
          className="lt-bolt"
          style={{
            backgroundImage: `url(${T}/bolt_${bolt.sheet}.webp)`,
            left: `${bolt.left}%`,
            top: `${bolt.top}%`,
            transform: `scale(${bolt.flip ? -bolt.scale : bolt.scale}, ${bolt.scale})`,
          }}
        />
      )}
      <div className="lt-fog lt-fog-back" style={{ backgroundImage: `url(${T}/fog_thin.webp)` }} />
      <div className="lt-layer lt-fore" style={{ backgroundImage: `url(${T}/foreground.webp)` }} />
      <div className="lt-fog lt-fog-front" style={{ backgroundImage: `url(${T}/fog_thick.webp)` }} />
      <div className="lt-vignette" />
      <div className="lt-logo">
        <img className="lt-emblem" src={`${T}/emblem.webp`} alt="" />
        <div className="lt-wordmark-wrap">
          {/* The crackle sheet is a second wordmark with different letterforms, so it can never sit on top
              of this one without a double image. The crackle is now a brief glow on the wordmark itself,
              switched off from JS (no reliance on an animation ending). */}
          <img className={`lt-wordmark${crackling ? ' lt-wm-crackle' : ''}`} src={`${T}/wordmark.webp`} alt="Dreadspire" />
        </div>
      </div>
    </div>
  );
};
