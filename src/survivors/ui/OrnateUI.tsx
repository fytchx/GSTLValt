import React, { useEffect, useRef } from 'react';
import { iconFor } from './icons';
import { getAtlas } from '../canvas/atlas';
import { ATLAS } from '../canvas/art/atlasData';
import { OFFHAND_ARCHETYPES, WEAPON_ARCHETYPES, type ArmorFamily, type OffhandType, type WeaponType } from '../data/index';
import { CURRENCY_ICONS } from './uiTheme';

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


const WEAPON_ICON_FILES = [
  'weapon_2h_greatsword',
  'weapon_1h_mace',
  'weapon_1h_dagger',
  'weapon_bow',
] as const;

const OFFHAND_ICON_FILES = [
  'offhand_shield',
  'offhand_tome',
  'offhand_quiver',
] as const;

const ARMOR_WEIGHTS = ['light', 'medium', 'heavy'] as const;

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function gearArchetypeIcon(
  slot: string,
  seedKey: string,
  meta?: { armorFamily?: ArmorFamily; weaponType?: WeaponType; offhandType?: OffhandType },
): string {
  const base = '/assets/ui-pixel/icons';
  const h = hashStr(seedKey);
  if (slot === 'ring' || slot === 'ring1' || slot === 'ring2') return `${base}/jewelry/jewelry_ring.png`;
  if (slot === 'relic') return `${base}/jewelry/jewelry_relic.png`;
  if (meta?.weaponType && WEAPON_ARCHETYPES[meta.weaponType]) return WEAPON_ARCHETYPES[meta.weaponType].icon;
  if (meta?.offhandType && OFFHAND_ARCHETYPES[meta.offhandType]) return OFFHAND_ARCHETYPES[meta.offhandType].icon;
  if (slot === 'weapon') return `${base}/weapons/${WEAPON_ICON_FILES[h % WEAPON_ICON_FILES.length]}.png`;
  if (slot === 'offhand') return `${base}/offhands/${OFFHAND_ICON_FILES[h % OFFHAND_ICON_FILES.length]}.png`;
  const part = slot === 'armor' ? 'chest' : slot;
  if (part === 'helm' || part === 'chest' || part === 'gloves' || part === 'boots') {
    const w = meta?.armorFamily ?? ARMOR_WEIGHTS[h % ARMOR_WEIGHTS.length];
    return `${base}/armor/armor_${w}_${part}.png`;
  }
  return `${base}/jewelry/jewelry_relic.png`;
}

/** Crisp 128px @dreadspire_ui pixel-art gear icon. */
export const GearIcon: React.FC<{
  slot: string;
  seedKey: string;
  size?: number;
  className?: string;
  iconSrc?: string;
  armorFamily?: ArmorFamily;
  weaponType?: WeaponType;
  offhandType?: OffhandType;
}> = ({ slot, seedKey, size = 24, className = '', iconSrc, armorFamily, weaponType, offhandType }) => {
  return (
    <img
      src={iconSrc ?? gearArchetypeIcon(slot, seedKey, { armorFamily, weaponType, offhandType })}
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
  kind: 'gold' | 'leyGems' | 'scrap' | 'rerollTokens';
  size?: number;
}> = ({ kind, size = 16 }) =>
  kind === 'leyGems' ? (
    <img src={CURRENCY_ICONS.leyGems.src} alt="" width={size} height={size} className="sv-cur-icon ui-px" draggable={false} />
  ) : (
    <UiGlyph name={kind} size={size} className="sv-cur-icon" />
  );

/** Live animated canvas preview of a character or boss sprite from atlas.png. */
export const SpritePreview: React.FC<{
  sheet: string;
  size?: number;
  flip?: boolean;
  glowColor?: string;
  className?: string;
  /** 'rest' sits by the fire (rest strip when the sheet has one); 'active' idles and swings. */
  pose?: 'rest' | 'active';
}> = ({ sheet, size = 84, flip = false, glowColor, className = '', pose = 'active' }) => {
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

    const sp = ATLAS.sprites[sheet] ?? {};
    const rest = pose === 'rest' ? sp.rest : undefined;
    const walk = rest ?? sp.idle ?? sp.walk ?? [];
    const atk = rest ? [] : sp.attack ?? [];
    const fps = rest ? 4 : sp.idle ? 5 : 5.2;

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
      const walkIdx = Math.abs(Math.floor(t * fps)) % walk.length;
      let frame = walk[walkIdx];
      if (atk.length > 0 && cycle > 2.85) {
        const atkIdx = Math.min(atk.length - 1, Math.max(0, Math.floor(((cycle - 2.85) / 0.55) * atk.length)));
        frame = atk[atkIdx];
      }
      if (!frame) return;

      // one px scale per sheet (atlas ref) so poses keep their real proportions
      const targetH = sheet === 'warden' ? size * 0.82 : size * 0.72;
      const bob = sp.idle || rest ? 0 : Math.sin(t * 5.2) * 1.4;
      atlas.draw(ctx, frame, size / 2, size - 10 + bob, targetH, flip, false, ATLAS.ref?.[sheet] ? sheet : undefined);
    };

    raf = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(raf);
  }, [sheet, size, flip, pose]);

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
const MASTER_BUSTS = new Set(['warrior', 'mage', 'paladin']);

export const HeroPortrait: React.FC<{ classId: string; size?: number; glowColor?: string }> = ({
  classId,
  size = 88,
  glowColor,
}) => {
  // Master-art busts (scripts/art/cut_masters.py) win over the old kit portraits.
  if (MASTER_BUSTS.has(classId)) {
    return (
      <span className="sv-kit-portrait" style={{ width: size, height: size }}>
        <img className="sv-kit-portrait-face" src={`/assets/heroes/${classId}_bust.webp`} alt="" draggable={false} style={{ objectFit: 'cover' }} />
      </span>
    );
  }
  const src = KIT[`./kit/portrait_${classId}.png`];
  if (!src) return <SpritePreview sheet={classId} size={size} glowColor={glowColor} />;
  return (
    <span className="sv-kit-portrait" style={{ width: size, height: size }}>
      <img className="sv-kit-portrait-face" src={src} alt="" draggable={false} />
    </span>
  );
};
