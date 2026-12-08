import React, { useEffect, useRef } from 'react';
import { getAtlas } from '../canvas/atlas';
import { ATLAS } from '../canvas/art/atlasData';

/** Ornate dark-iron & aged-gold panel with filigree corner SVGs. */
export const OrnatePanel: React.FC<{
  children: React.ReactNode;
  className?: string;
  accentColor?: string;
  simpleCorners?: boolean;
}> = ({ children, className = '', accentColor, simpleCorners = false }) => (
  <div
    className={`sv-ornate-panel sv-pixel-panel${simpleCorners ? ' sv-pixel-simple' : ''} ${className}`}
    style={accentColor ? ({ '--sv-panel-accent': accentColor } as React.CSSProperties) : undefined}
  >
    {children}
  </div>
);

/** Crisp pixel-stepped horizontal divider. */
export const OrnateDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`sv-divider sv-pixel-divider ${className}`} aria-hidden="true" />
);

/** Pixel-RPG dark-iron & aged-gold header plaque. */
export const HeaderPlaque: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`sv-plaque sv-pixel-plaque ${className}`}>
    <div className="sv-plaque-text">{children}</div>
  </div>
);

/** Crisp game UI icon from /assets/ui-icons/. */
export const UiGlyph: React.FC<{
  name: string;
  size?: number;
  className?: string;
  alt?: string;
}> = ({ name, size = 18, className = '', alt = '' }) => (
  <img
    src={`/assets/ui-icons/${name}.png`}
    alt={alt}
    aria-hidden={alt === ''}
    width={size}
    height={size}
    className={`sv-ui-glyph ${className}`}
    draggable={false}
  />
);


const GEAR_COUNTS: Record<string, number> = {
  weapon: 8,
  helm: 8,
  armor: 8,
  boots: 4,
  relic: 8,
  ring: 8,
};

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Crisp pixel-art gear icon from /assets/gear-px/. */
export const GearIcon: React.FC<{
  slot: string;
  seedKey: string;
  size?: number;
  className?: string;
}> = ({ slot, seedKey, size = 24, className = '' }) => {
  const count = GEAR_COUNTS[slot] ?? 4;
  const idx = hashStr(seedKey) % count;
  return (
    <img
      src={`/assets/gear-px/${slot}_${idx}.png`}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={`sv-gear-px-icon ${className}`}
      draggable={false}
    />
  );
};

/** Dedicated SVG icons for the 4 persistent currencies (replaces raw Unicode glyphs). */
export const CurrencyIcon: React.FC<{
  kind: 'gold' | 'talentEssence' | 'scrap' | 'rerollTokens';
  size?: number;
}> = ({ kind, size = 16 }) => {
  if (kind === 'gold') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className="sv-cur-svg" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" fill="#d99947" stroke="#5e3e12" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="6.2" fill="#ffd147" stroke="#876321" strokeWidth="1.2" />
        <polygon points="12,7.8 14.8,12 12,16.2 9.2,12" fill="#fff2b2" />
      </svg>
    );
  }
  if (kind === 'talentEssence') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className="sv-cur-svg" aria-hidden="true">
        <polygon points="12,2 19,9 15.5,21 8.5,21 5,9" fill="#8b6fe6" stroke="#3c2678" strokeWidth="1.6" />
        <polygon points="12,4.5 16.2,9.5 12,18.5 7.8,9.5" fill="#c7b5ff" />
        <polygon points="12,6.5 14,10 12,15 10,10" fill="#f1ebff" />
      </svg>
    );
  }
  if (kind === 'scrap') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className="sv-cur-svg" aria-hidden="true">
        <path
          d="M5 10h14l-2 4h-2.5l1.5 5H8l1.5-5H7l-2-4zm3-4h8v2.5H8V6z"
          fill="#aeb6c6"
          stroke="#2c313d"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M9 10h6" stroke="#e2e6f0" strokeWidth="1.4" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="sv-cur-svg" aria-hidden="true">
      <path
        d="M12 4a8 8 0 1 1-6.8 3.8"
        fill="none"
        stroke="#73ccff"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <polygon points="4,4 10,4.5 6.5,9.5" fill="#bce8ff" />
      <circle cx="12" cy="12" r="2.6" fill="#73ccff" />
    </svg>
  );
};

/** Live animated canvas preview of a character or boss sprite from atlas.png. */
export const SpritePreview: React.FC<{
  sheet: 'warrior' | 'mage' | 'warden';
  size?: number;
  flip?: boolean;
  glowColor?: string;
  className?: string;
}> = ({ sheet, size = 84, flip = false, glowColor, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const atlas = getAtlas();
    let raf = 0;
    let t = 0;
    let last = performance.now();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    const walk = ATLAS.sprites[sheet]?.walk ?? [];
    const atk = ATLAS.sprites[sheet]?.attack ?? [];

    const drawFrame = (now: number) => {
      raf = requestAnimationFrame(drawFrame);
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      t += dt;

      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // Subtle grounded shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(size / 2, size - 9, size * 0.24, size * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();

      if (!atlas.ready || walk.length === 0) return;

      // Cycle walk smoothly and play a brief attack pose every ~3.4s
      const cycle = t % 3.4;
      const walkIdx = Math.abs(Math.floor(t * 5.2)) % walk.length;
      let frame = walk[walkIdx];
      if (atk.length > 0 && cycle > 2.85) {
        const atkIdx = Math.min(atk.length - 1, Math.max(0, Math.floor(((cycle - 2.85) / 0.55) * atk.length)));
        frame = atk[atkIdx];
      }
      if (!frame) return;

      const targetH = sheet === 'warden' ? size * 0.82 : size * 0.72;
      const bob = Math.sin(t * 5.2) * 1.4;
      atlas.draw(ctx, frame, size / 2, size - 10 + bob, targetH, flip, false);
    };

    raf = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(raf);
  }, [sheet, size, flip]);

  return (
    <div
      className={`sv-sprite-wrap ${className}`}
      style={{
        width: size,
        height: size,
        ...(glowColor ? ({ '--sv-sprite-glow': glowColor } as React.CSSProperties) : {}),
      }}
    >
      <div className="sv-sprite-aura" aria-hidden="true" />
      <canvas ref={canvasRef} className="sv-sprite-canvas" style={{ width: size, height: size }} />
    </div>
  );
};
