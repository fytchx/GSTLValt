import React, { useEffect, useRef } from 'react';
import { iconFor } from './icons';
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

/** Crisp game UI icon (stat, currency, slot, menu) from ui/icons. */
export const UiGlyph: React.FC<{
  name: string;
  size?: number;
  className?: string;
  alt?: string;
}> = ({ name, size = 18, className = '', alt = '' }) => {
  const src = iconFor(name);
  if (!src) return null;
  return (
    <img
      src={src}
      alt={alt}
      aria-hidden={alt === ''}
      width={size}
      height={size}
      className={`sv-ui-glyph ${className}`}
      draggable={false}
    />
  );
};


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

/** Icons for the persistent currencies (ui/icons). */
export const CurrencyIcon: React.FC<{
  kind: 'gold' | 'talentEssence' | 'scrap' | 'rerollTokens';
  size?: number;
}> = ({ kind, size = 16 }) => <UiGlyph name={kind} size={size} className="sv-cur-icon" />;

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

const KIT = import.meta.glob('./kit/portrait_*.png', { eager: true, query: '?url', import: 'default' }) as Record<
  string,
  string
>;

/** Painted class portrait in the kit's portrait frame; falls back to the sprite when a class has none. */
export const HeroPortrait: React.FC<{ classId: string; size?: number; glowColor?: string }> = ({
  classId,
  size = 88,
  glowColor,
}) => {
  const src = KIT[`./kit/portrait_${classId}.png`];
  if (!src) return <SpritePreview sheet={classId as 'warrior'} size={size} glowColor={glowColor} />;
  return (
    <span className="sv-kit-portrait" style={{ width: size, height: size }}>
      <img className="sv-kit-portrait-face" src={src} alt="" draggable={false} />
    </span>
  );
};
