import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { GEAR_SETS, GEAR_TIERS } from '../data/catalog';
import { computeWeaponPoseTransform } from '../engine/animator';
import { ARENA_HEIGHT, ARENA_WIDTH, VIEW_WIDTH } from '../engine/combatMath';
import { rarityColor } from '../engine/loot';
import { TOPDOWN_ARENA_H, TOPDOWN_ARENA_W, TOPDOWN_WALL } from '../engine/movement/topDown';
import { GameSimulation, GROUND_Y, PLATFORMS } from '../engine/simulation';
import { UITokens } from '../theme/tokens';
import type { AnimState, DensityLevel, EnemySnapshot, PlayerSnapshot } from '../types/game';

export interface ArenaCanvasHandle {
  renderFrame: () => void;
}

interface ArenaCanvasProps {
  simRef: React.MutableRefObject<GameSimulation>;
  effectsQuality?: DensityLevel;
  onTargetTap?: () => void;
}

function resolveCappedDpr(quality: DensityLevel): number {
  const raw = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  if (quality === 'low') return Math.min(raw, 1.0);
  if (quality === 'high') return Math.min(raw, 2.0);
  return Math.min(raw, 1.5);
}

type GearImages = Record<string, Record<'helm' | 'chest' | 'legs' | 'cloak', HTMLImageElement | null>>;

interface ArenaAssetImages {
  bg: HTMLImageElement;
  ledgeLeft: HTMLImageElement;
  ledgeMid: HTMLImageElement;
  ledgeRight: HTMLImageElement;
  groundStone: HTMLImageElement;
  wallPillar: HTMLImageElement;
  brazier: HTMLImageElement;
  banner: HTMLImageElement;
  crackWide: HTMLImageElement;
}

const ARENA_ASSET_PATHS: Record<keyof ArenaAssetImages, string> = {
  bg: '/assets/arena/dungeon_bg.png',
  ledgeLeft: '/assets/arena/ledge_left.png',
  ledgeMid: '/assets/arena/ledge_mid.png',
  ledgeRight: '/assets/arena/ledge_right.png',
  groundStone: '/assets/arena/ground_stone.png',
  wallPillar: '/assets/arena/wall_pillar.png',
  brazier: '/assets/arena/brazier.png',
  banner: '/assets/arena/banner.png',
  crackWide: '/assets/arena/crack_wide.png',
};

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  fill: string,
  stroke?: string,
  lineWidth = 1,
): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/**
 * All weapons drawn upright with grip at (0, 0) and tip pointing UP (negative Y).
 * Positive rotation rotates the upright tip clockwise = forward (toward +X facing).
 */
const SWORD_POLY: [number, number][] = [
  [-2.2, 8], [2.2, 8], [2.2, 0],
  [9, 0], [9, -4], [3.2, -4],
  [2.5, -36], [0, -45], [-2.5, -36],
  [-3.2, -4], [-9, -4], [-9, 0], [-2.2, 0],
];

const GREATSWORD_POLY: [number, number][] = [
  [-2.8, 11], [2.8, 11], [2.8, 0],
  [11, 0], [11, -5], [4.5, -5],
  [4.0, -48], [0, -59], [-4.0, -48],
  [-4.5, -5], [-11, -5], [-11, 0], [-2.8, 0],
];

const DAGGER_POLY: [number, number][] = [
  [-1.8, 6], [1.8, 6], [1.8, 0],
  [6, 0], [6, -3], [2.2, -3],
  [1.6, -24], [0, -31], [-1.6, -24],
  [-2.2, -3], [-6, -3], [-6, 0], [-1.8, 0],
];

const STAFF_POLY: [number, number][] = [
  [-2.6, 14], [2.6, 14], [2.6, -28],
  [7.5, -35], [3, -47], [-3, -47], [-7.5, -35], [-2.6, -28],
];

const BOW_POLY: [number, number][] = [
  [-2, -26], [6, -18], [8, 0], [6, 18], [-2, 26],
  [-4, 18], [2, 0], [-4, -18],
];

const SHIELD_POLY: [number, number][] = [
  [-12, -8], [4, -8], [8, 3], [4, 19], [-12, 19], [-16, 4],
];

function buildOffscreenArena(assets: ArenaAssetImages | null): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = ARENA_WIDTH;
  off.height = ARENA_HEIGHT;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  ctx.fillStyle = '#14161c';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  if (assets?.bg.complete && assets.bg.naturalWidth > 0) {
    ctx.drawImage(assets.bg, 0, 0, ARENA_WIDTH, GROUND_Y);
  } else {
    drawPolygon(
      ctx,
      [[60, 0], [660, 0], [660, 300], [620, 300], [620, 140], [100, 140], [100, 300], [60, 300]],
      '#25262d',
    );
    drawPolygon(
      ctx,
      [[876, 0], [1476, 0], [1476, 300], [1436, 300], [1436, 140], [916, 140], [916, 300], [876, 300]],
      '#25262d',
    );
  }

  const mistGrad = ctx.createLinearGradient(0, GROUND_Y - 170, 0, GROUND_Y);
  mistGrad.addColorStop(0, 'rgba(18, 20, 26, 0)');
  mistGrad.addColorStop(1, 'rgba(16, 18, 24, 0.55)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, GROUND_Y - 170, ARENA_WIDTH, 170);

  if (assets?.wallPillar.complete && assets.wallPillar.naturalWidth > 0) {
    const pW = 92;
    const pH = 440;
    for (const px of [12, 722, ARENA_WIDTH - 104]) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(assets.wallPillar, px, GROUND_Y - pH, pW, pH);
      ctx.restore();
    }
  } else {
    for (const px of [74, 746, 1418]) {
      ctx.fillStyle = '#2a2b33';
      ctx.fillRect(px, 120, 44, 580);
    }
  }

  if (assets?.banner.complete && assets.banner.naturalWidth > 0) {
    ctx.drawImage(assets.banner, 84, 165, 136, 68);
    ctx.save();
    ctx.translate(1452, 165);
    ctx.scale(-1, 1);
    ctx.drawImage(assets.banner, 0, 0, 136, 68);
    ctx.restore();
  }

  if (assets?.groundStone.complete && assets.groundStone.naturalWidth > 0) {
    const tileW = 256;
    const tileH = 82;
    for (let gx = 0; gx < ARENA_WIDTH; gx += tileW) {
      ctx.drawImage(assets.groundStone, gx, GROUND_Y - 10, tileW, tileH);
    }
  } else {
    ctx.fillStyle = '#363330';
    ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, 64);
    ctx.fillStyle = '#66543b';
    ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, 6);
  }

  if (assets?.crackWide.complete && assets.crackWide.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.drawImage(assets.crackWide, 310, GROUND_Y + 4, 190, 44);
    ctx.drawImage(assets.crackWide, 990, GROUND_Y + 8, 210, 48);
    ctx.restore();
  }

  const hasLedges =
    assets?.ledgeLeft.complete &&
    assets.ledgeLeft.naturalWidth > 0 &&
    assets.ledgeMid.complete &&
    assets.ledgeMid.naturalWidth > 0 &&
    assets.ledgeRight.complete &&
    assets.ledgeRight.naturalWidth > 0;

  for (const plat of PLATFORMS) {
    const left = plat.x - plat.width * 0.5;
    const top = plat.y - plat.height * 0.5;
    if (hasLedges && assets) {
      const capW = Math.min(72, plat.width * 0.34);
      const midW = Math.max(0, plat.width - capW * 2);
      const bracketH = 54;
      ctx.drawImage(assets.ledgeLeft, left, top - 2, capW, bracketH);
      if (midW > 0) {
        ctx.drawImage(assets.ledgeMid, left + capW - 2, top - 2, midW + 4, bracketH);
      }
      ctx.drawImage(assets.ledgeRight, left + plat.width - capW, top - 2, capW, bracketH);
      ctx.fillStyle = 'rgba(217, 185, 138, 0.25)';
      ctx.fillRect(left + 4, top, plat.width - 8, 2);
    } else {
      ctx.fillStyle = '#383330';
      ctx.fillRect(left, top, plat.width, plat.height);
      ctx.fillStyle = '#574a38';
      ctx.fillRect(left, top, plat.width, 6);
    }
  }

  if (assets?.brazier.complete && assets.brazier.naturalWidth > 0) {
    for (const bx of [118, 768, 1418]) {
      ctx.drawImage(assets.brazier, bx - 30, GROUND_Y - 78, 60, 78);
    }
  }

  ctx.fillStyle = 'rgba(8, 9, 13, 0.48)';
  ctx.fillRect(0, 0, ARENA_WIDTH, 48);
  ctx.fillStyle = 'rgba(8, 9, 13, 0.38)';
  ctx.fillRect(0, 0, 32, ARENA_HEIGHT);
  ctx.fillRect(ARENA_WIDTH - 32, 0, 32, ARENA_HEIGHT);

  return off;
}

function selectWeaponVisual(
  weaponKind: PlayerSnapshot['weaponKind'] | undefined,
  specId: string,
  kind?: EnemySnapshot['kind'],
): { poly: [number, number][]; color: string; isStaff: boolean } {
  if (kind === 'archer') return { poly: BOW_POLY, color: '#735840', isStaff: false };
  if (kind === 'brute') return { poly: GREATSWORD_POLY, color: '#8f96a8', isStaff: false };
  if (kind === 'imp') return { poly: DAGGER_POLY, color: '#8f5244', isStaff: false };

  const resolvedKind = weaponKind ?? (specId === 'fire' ? 'staff' : 'sword');
  switch (resolvedKind) {
    case 'staff':
      return { poly: STAFF_POLY, color: '#705138', isStaff: true };
    case 'greatsword':
      return { poly: GREATSWORD_POLY, color: '#b4bac9', isStaff: false };
    case 'dagger':
      return { poly: DAGGER_POLY, color: '#b0b6c6', isStaff: false };
    case 'bow':
      return { poly: BOW_POLY, color: '#7a5d42', isStaff: false };
    default:
      return { poly: SWORD_POLY, color: '#b4bac9', isStaff: false };
  }
}

function drawRig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  scale: number,
  specId: string,
  gearTier: number,
  anim: AnimState,
  gearImages: GearImages,
  options?: {
    tintHex?: string;
    flash?: number;
    kind?: EnemySnapshot['kind'];
    weaponKind?: PlayerSnapshot['weaponKind'];
    weaponHasShield?: boolean;
    slowed?: boolean;
    burning?: boolean;
    highQuality?: boolean;
  },
): void {
  const pose = anim.pose;
  const setImgs = gearImages[specId];
  const tierCfg = GEAR_TIERS[String(gearTier)] ?? GEAR_TIERS['1'];
  const glowAmt = options?.highQuality === false ? 0 : (tierCfg?.glow ?? 0);
  const flash = options?.flash ?? 0;
  const tintHex = options?.tintHex;
  const kind = options?.kind;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);

  // Soft ground contact shadow
  ctx.beginPath();
  ctx.ellipse(0, 2, 18, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(5, 6, 10, 0.45)';
  ctx.fill();

  // Hip bone
  ctx.save();
  ctx.translate(0, pose.hipY);
  ctx.rotate(pose.hipRot);

  // Leg L (back leg)
  ctx.save();
  ctx.translate(-7, 1);
  ctx.rotate(pose.legLRot);
  drawPolygon(
    ctx,
    [[-3.5, 0], [3.5, 0], [3, 18], [4, 25], [-4, 25], [-3, 18]],
    tintHex ?? (kind === 'archer' ? '#d4ccb8' : '#424757'),
  );
  if (!tintHex && setImgs?.legs && setImgs.legs.complete && setImgs.legs.naturalWidth > 0) {
    ctx.save();
    ctx.translate(0, 12);
    ctx.rotate(pose.bootLRot);
    const w = setImgs.legs.naturalWidth;
    const h = setImgs.legs.naturalHeight;
    ctx.drawImage(setImgs.legs, 0, 0, w * 0.5, h, -16, -32, 32, 64);
    ctx.restore();
  }
  ctx.restore();

  // Leg R (front leg)
  ctx.save();
  ctx.translate(7, 1);
  ctx.rotate(pose.legRRot);
  drawPolygon(
    ctx,
    [[-3.5, 0], [3.5, 0], [3, 18], [4, 25], [-4, 25], [-3, 18]],
    tintHex ?? (kind === 'archer' ? '#e3dcc9' : '#4d5261'),
  );
  if (!tintHex && setImgs?.legs && setImgs.legs.complete && setImgs.legs.naturalWidth > 0) {
    ctx.save();
    ctx.translate(0, 12);
    ctx.rotate(pose.bootRRot);
    const w = setImgs.legs.naturalWidth;
    const h = setImgs.legs.naturalHeight;
    ctx.drawImage(setImgs.legs, w * 0.5, 0, w * 0.5, h, -16, -32, 32, 64);
    ctx.restore();
  }
  ctx.restore();

  // Hip plate
  drawPolygon(
    ctx,
    [[-11, -6], [11, -6], [9, 5], [-9, 5]],
    tintHex ?? (specId === 'fire' ? '#47333d' : '#3d3d45'),
  );

  // Torso bone
  ctx.save();
  ctx.rotate(pose.torsoRot);

  // Cloak behind torso
  if (kind !== 'imp' && setImgs?.cloak && setImgs.cloak.complete && setImgs.cloak.naturalWidth > 0) {
    ctx.save();
    ctx.translate(-9, -14);
    ctx.rotate(pose.cloakRot);
    ctx.drawImage(setImgs.cloak, -32, -32, 64, 64);
    ctx.restore();
  }

  // Arm L (off-arm + Shield when equipped / guardian)
  ctx.save();
  ctx.translate(-11, -15);
  ctx.rotate(pose.armLRot);
  drawPolygon(
    ctx,
    [[-3, 0], [3, 0], [2.5, 9], [3, 16], [-3, 16], [-2.5, 9]],
    tintHex ?? '#4d5261',
  );
  const showShield =
    options?.weaponHasShield ??
    (specId !== 'fire' && !anim.twoHanded && kind !== 'archer' && kind !== 'imp' && kind !== 'brute');
  if (showShield) {
    ctx.save();
    ctx.translate(-1, 14);
    ctx.scale(1.32, 1.32);
    drawPolygon(ctx, SHIELD_POLY, '#78726c', '#1e2028', 1.2);
    if (glowAmt > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawPolygon(ctx, SHIELD_POLY, `rgba(217, 153, 71, ${glowAmt * 0.4})`);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();

  // Torso mesh
  drawPolygon(
    ctx,
    [[-5, 2], [5, 2], [11, -8], [10, -18], [4, -23], [-4, -23], [-10, -18], [-11, -8]],
    tintHex ?? (specId === 'fire' ? '#5c404d' : '#5c4a45'),
  );
  if (!tintHex && setImgs?.chest && setImgs.chest.complete && setImgs.chest.naturalWidth > 0) {
    ctx.save();
    ctx.translate(0, -12);
    ctx.drawImage(setImgs.chest, -32, -32, 64, 64);
    if (glowAmt > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = glowAmt * 0.42;
      ctx.drawImage(setImgs.chest, -35, -35, 70, 70);
    }
    ctx.restore();
  }

  // Head bone
  ctx.save();
  ctx.translate(0, -21);
  ctx.rotate(pose.headRot);
  drawPolygon(
    ctx,
    [[-7, 1], [7, 1], [8, -5], [5, -11], [-5, -11], [-8, -5]],
    tintHex ?? '#756b66',
  );
  if (kind === 'imp') {
    drawPolygon(ctx, [[-6, -9], [-12, -20], [-2, -11]], '#2b1b1c');
    drawPolygon(ctx, [[6, -9], [12, -20], [2, -11]], '#2b1b1c');
    ctx.fillStyle = '#ff9a3d';
    ctx.fillRect(2, -7, 3, 2.5);
  } else if (kind === 'archer') {
    ctx.fillStyle = '#181a22';
    ctx.fillRect(1, -7, 4, 3);
  } else if (setImgs?.helm && setImgs.helm.complete && setImgs.helm.naturalWidth > 0) {
    ctx.save();
    ctx.translate(0, -7);
    ctx.drawImage(setImgs.helm, -32, -32, 64, 64);
    if (glowAmt > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = glowAmt * 0.42;
      ctx.drawImage(setImgs.helm, -35, -35, 70, 70);
    }
    ctx.restore();
  }
  ctx.restore();

  // Arm R (weapon arm) + data-driven upright weapon pose
  ctx.save();
  ctx.translate(11, -15);
  ctx.rotate(pose.armRRot);
  drawPolygon(
    ctx,
    [[-3, 0], [3, 0], [2.5, 9], [3, 16], [-3, 16], [-2.5, 9]],
    tintHex ?? '#575c6b',
  );

  // Wrist anchor at (0, 15): rotate back from armRRot into torso-upright space, then apply weapon pose
  const weaponTf = computeWeaponPoseTransform(anim);
  const wVisual = selectWeaponVisual(options?.weaponKind, specId, kind);
  ctx.save();
  ctx.translate(0, 15);
  ctx.rotate(weaponTf.weaponWorldAngleRad - pose.armRRot);
  ctx.translate(weaponTf.gripOffset[0], weaponTf.gripOffset[1]);
  ctx.scale(weaponTf.visualScale, weaponTf.visualScale);

  drawPolygon(ctx, wVisual.poly, wVisual.color, '#181a22', 0.9);
  if (wVisual.isStaff) {
    ctx.beginPath();
    ctx.arc(0, -40, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = UITokens.FIRE;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-1, -41.5, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe2b8';
    ctx.fill();
  }
  if (glowAmt > 0.05 && !kind) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawPolygon(ctx, wVisual.poly, `rgba(217, 153, 71, ${glowAmt * 0.42})`);
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();

  ctx.restore(); // torso
  ctx.restore(); // hip

  if (flash > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.6, flash * 0.55)})`;
    ctx.beginPath();
    ctx.ellipse(0, -34, 17, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore(); // root

  if (options?.slowed) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y - 2, 24 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(115, 204, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  if (options?.burning) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y - 30 * scale, 18 * scale, 28 * scale, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(242, 122, 46, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawFrostShieldBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  absorbRemaining: number,
  absorbMax: number,
  nowSec: number,
): void {
  if (absorbRemaining <= 0 || absorbMax <= 0) return;
  const frac = Math.max(0.08, Math.min(1, absorbRemaining / absorbMax));
  const r = 26 + 18 * frac;
  ctx.save();
  ctx.translate(x, y - 36);

  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
  grad.addColorStop(0, 'rgba(220, 248, 255, 0.10)');
  grad.addColorStop(0.75, 'rgba(115, 204, 255, 0.24)');
  grad.addColorStop(1, 'rgba(180, 240, 255, 0.56)');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(170, 236, 255, 0.92)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    const a = nowSec * 0.6 + (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
    ctx.lineTo(Math.cos(a + 0.35) * r, Math.sin(a + 0.35) * r);
    ctx.stroke();
  }

  const damageFrac = 1 - frac;
  if (damageFrac > 0.15) {
    const crackCount = Math.min(7, Math.ceil(damageFrac * 7));
    ctx.strokeStyle = 'rgba(235, 252, 255, 0.88)';
    ctx.lineWidth = 1.6;
    for (let c = 0; c < crackCount; c++) {
      const baseAngle = c * 1.15 - 0.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(baseAngle) * r, Math.sin(baseAngle) * r);
      ctx.lineTo(Math.cos(baseAngle + 0.22) * r * 0.58, Math.sin(baseAngle + 0.22) * r * 0.58);
      ctx.lineTo(Math.cos(baseAngle - 0.14) * r * 0.28, Math.sin(baseAngle - 0.14) * r * 0.28);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTrainingDummy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hp: number,
  maxHp: number,
  dead: boolean,
  inCombat: boolean,
  flash: number,
  selected: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);

  if (selected && !dead) {
    ctx.beginPath();
    ctx.ellipse(0, 3, 44, 10, 0, 0, Math.PI * 2);
    ctx.strokeStyle = UITokens.ACCENT;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.fillStyle = '#33302e';
  ctx.fillRect(-38, -6, 76, 12);
  ctx.fillStyle = '#423b33';
  ctx.fillRect(-7, -78, 14, 74);

  ctx.beginPath();
  ctx.arc(0, -58, 30, 0, Math.PI * 2);
  ctx.fillStyle = flash > 0.1 ? '#d98c59' : '#544d42';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, -58, 21, 0, Math.PI * 2);
  ctx.fillStyle = '#b89970';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, -58, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#8c4d3d';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, -58, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#e0c78c';
  ctx.fill();

  if (inCombat && !dead) {
    const barW = 72;
    const barH = 6;
    ctx.fillStyle = 'rgba(12, 13, 18, 0.85)';
    ctx.fillRect(-barW * 0.5, -104, barW, barH);
    ctx.fillStyle = UITokens.HEALTH;
    ctx.fillRect(-barW * 0.5, -104, barW * Math.max(0, Math.min(1, hp / Math.max(1, maxHp))), barH);
    ctx.strokeStyle = selected ? UITokens.ACCENT : 'rgba(18, 20, 26, 0.95)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-barW * 0.5, -104, barW, barH);
  }

  ctx.restore();
}

/**
 * Top-down prison floor, drawn once to an offscreen canvas: worn stone flags
 * with grout, cracks, drain grates and stains, ringed by a dark brick wall.
 * Seeded so it looks the same every load.
 */
function buildPrisonFloor(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = TOPDOWN_ARENA_W;
  c.height = TOPDOWN_ARENA_H;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const T = 64;
  ctx.fillStyle = '#17181c';
  ctx.fillRect(0, 0, c.width, c.height);
  for (let ty = 0; ty < c.height / T; ty++) {
    for (let tx = 0; tx < c.width / T; tx++) {
      const x = tx * T;
      const y = ty * T;
      const shade = 34 + Math.floor(rnd() * 14);
      ctx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade + 5})`;
      ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
      // bevel: light top-left, dark bottom-right
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(x + 2, y + 2, T - 4, 3);
      ctx.fillRect(x + 2, y + 2, 3, T - 4);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 2, y + T - 5, T - 4, 3);
      ctx.fillRect(x + T - 5, y + 2, 3, T - 4);
      // speckle
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(x + 4 + rnd() * (T - 10), y + 4 + rnd() * (T - 10), 2, 2);
      }
      const roll = rnd();
      if (roll < 0.12) {
        // crack
        ctx.strokeStyle = 'rgba(8,8,10,0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        let cx = x + 8 + rnd() * 20;
        let cy = y + 8 + rnd() * 20;
        ctx.moveTo(cx, cy);
        for (let k = 0; k < 4; k++) {
          cx += 6 + rnd() * 8;
          cy += (rnd() - 0.3) * 12;
          ctx.lineTo(Math.min(cx, x + T - 6), Math.min(Math.max(cy, y + 4), y + T - 6));
        }
        ctx.stroke();
      } else if (roll < 0.17) {
        // dark stain / damp patch
        ctx.fillStyle = 'rgba(20, 30, 22, 0.35)';
        ctx.beginPath();
        ctx.ellipse(x + T / 2, y + T / 2, 14 + rnd() * 12, 9 + rnd() * 8, rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Drain grates in a loose grid
  for (let gy = 4; gy < c.height / T - 2; gy += 7) {
    for (let gx = 4; gx < c.width / T - 2; gx += 7) {
      const x = gx * T + 12;
      const y = gy * T + 12;
      ctx.fillStyle = '#0c0d10';
      ctx.fillRect(x, y, 40, 40);
      ctx.strokeStyle = '#4a4d55';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, 40, 40);
      ctx.lineWidth = 2;
      for (let b = 1; b < 5; b++) {
        ctx.beginPath();
        ctx.moveTo(x + b * 8, y + 2);
        ctx.lineTo(x + b * 8, y + 38);
        ctx.stroke();
      }
    }
  }
  // Walls: dark brick ring with a lit inner lip
  const W = TOPDOWN_WALL;
  ctx.fillStyle = '#0b0c0f';
  ctx.fillRect(0, 0, c.width, W);
  ctx.fillRect(0, c.height - W, c.width, W);
  ctx.fillRect(0, 0, W, c.height);
  ctx.fillRect(c.width - W, 0, W, c.height);
  ctx.fillStyle = '#25262c';
  for (let x = 0; x < c.width; x += 32) {
    for (let row = 0; row < 3; row++) {
      const off = row % 2 ? 16 : 0;
      ctx.fillRect(x + off + 1, row * 16 + 1, 30, 14);
      ctx.fillRect(x + off + 1, c.height - W + row * 16 + 1, 30, 14);
    }
  }
  for (let y = 0; y < c.height; y += 32) {
    for (let col = 0; col < 3; col++) {
      const off = col % 2 ? 16 : 0;
      ctx.fillRect(col * 16 + 1, y + off + 1, 14, 30);
      ctx.fillRect(c.width - W + col * 16 + 1, y + off + 1, 14, 30);
    }
  }
  ctx.strokeStyle = 'rgba(158, 107, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(W - 1, W - 1, c.width - 2 * W + 2, c.height - 2 * W + 2);
  // Inner shadow along the walls
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(W, W, c.width - 2 * W, 18);
  ctx.fillRect(W, W, 12, c.height - 2 * W);
  return c;
}

/** Soft brazier glow, rendered once instead of a new gradient per frame. */
function buildGlowSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const g = ctx.createRadialGradient(48, 48, 4, 48, 48, 48);
  g.addColorStop(0, 'rgba(255, 192, 96, 0.32)');
  g.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  return c;
}

export const ArenaCanvas = forwardRef<ArenaCanvasHandle, ArenaCanvasProps>(
  ({ simRef, effectsQuality = 'normal', onTargetTap }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const gearImagesRef = useRef<GearImages>({});
    const arenaAssetsRef = useRef<ArenaAssetImages | null>(null);
    const offscreenArenaRef = useRef<HTMLCanvasElement | null>(null);
    const prisonFloorRef = useRef<HTMLCanvasElement | null>(null);
    const glowSpriteRef = useRef<HTMLCanvasElement | null>(null);
    const qualityRef = useRef<DensityLevel>(effectsQuality);
    qualityRef.current = effectsQuality;

    const vaultGradCacheRef = useRef<{
      grad: CanvasGradient;
      cssH: number;
      worldOffsetY: number;
    } | null>(null);
    const renderFrameRef = useRef<() => void>(() => {});
    const syncBackingSizeRef = useRef<() => void>(() => {});

    // Store latest camera transform metrics for instant tap-to-target hit testing
    const cameraInfoRef = useRef({
      viewScale: 0.5,
      worldOffsetY: 0,
      camOffsetX: 0,
      cssW: 360,
      cssH: 460,
      dpr: 1,
    });

    useImperativeHandle(
      ref,
      () => ({
        renderFrame: () => renderFrameRef.current(),
      }),
      [],
    );

    useEffect(() => {
      const loaded: GearImages = {};
      for (const [specId, set] of Object.entries(GEAR_SETS)) {
        const imgs: Record<'helm' | 'chest' | 'legs' | 'cloak', HTMLImageElement | null> = {
          helm: null,
          chest: null,
          legs: null,
          cloak: null,
        };
        for (const piece of ['helm', 'chest', 'legs', 'cloak'] as const) {
          const img = new Image();
          img.onload = () => renderFrameRef.current();
          img.src = set.pieces[piece];
          imgs[piece] = img;
        }
        loaded[specId] = imgs;
      }
      gearImagesRef.current = loaded;

      const rebuildOffscreen = () => {
        offscreenArenaRef.current = buildOffscreenArena(arenaAssetsRef.current);
        renderFrameRef.current();
      };

      const arenaImgs = {} as ArenaAssetImages;
      const entries = Object.entries(ARENA_ASSET_PATHS) as [keyof ArenaAssetImages, string][];
      for (const [k, src] of entries) {
        const img = new Image();
        img.onload = rebuildOffscreen;
        img.src = src;
        arenaImgs[k] = img;
      }
      arenaAssetsRef.current = arenaImgs;
      rebuildOffscreen();
    }, []);

    useEffect(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const syncBackingSize = () => {
        const rect = container.getBoundingClientRect();
        const cssW = Math.max(240, Math.round(rect.width));
        const cssH = Math.max(200, Math.round(rect.height));
        const dpr = resolveCappedDpr(qualityRef.current);
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
          vaultGradCacheRef.current = null;
        }
        cameraInfoRef.current.cssW = cssW;
        cameraInfoRef.current.cssH = cssH;
        cameraInfoRef.current.dpr = dpr;
      };
      syncBackingSizeRef.current = syncBackingSize;

      const render = () => {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        const snap = simRef.current.getRenderSnapshot();
        const nowSec = performance.now() * 0.001;
        const dpr = cameraInfoRef.current.dpr;
        const cssW = cameraInfoRef.current.cssW;
        const cssH = cameraInfoRef.current.cssH;
        const viewScale = cssW / VIEW_WIDTH;
        const q = qualityRef.current;
        const topDown = snap.movementMode === 'topDown';
        // Visible world rectangle (used for culling in both modes).
        let viewLeft: number;
        let viewRight: number;
        let viewTop: number;
        let viewBottom: number;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (topDown) {
          const viewH = cssH / viewScale;
          const sim = simRef.current;
          if (sim.topDownView.w !== VIEW_WIDTH || Math.abs(sim.topDownView.h - viewH) > 0.5) {
            sim.topDownView = { w: VIEW_WIDTH, h: viewH };
          }
          const camOffsetX = VIEW_WIDTH * 0.5 - snap.cameraX + snap.shakeOffsetX;
          const camOffsetY = viewH * 0.5 - snap.cameraY + snap.shakeOffsetY;
          cameraInfoRef.current.viewScale = viewScale;
          cameraInfoRef.current.worldOffsetY = camOffsetY * viewScale;
          cameraInfoRef.current.camOffsetX = camOffsetX;

          ctx.fillStyle = '#07080a';
          ctx.fillRect(0, 0, cssW, cssH);

          ctx.save();
          ctx.scale(viewScale, viewScale);
          ctx.translate(VIEW_WIDTH * 0.5, viewH * 0.5);
          ctx.rotate(snap.shakeRot);
          ctx.translate(-VIEW_WIDTH * 0.5 + camOffsetX, -viewH * 0.5 + camOffsetY);

          viewLeft = snap.cameraX - VIEW_WIDTH * 0.5 - 64;
          viewRight = snap.cameraX + VIEW_WIDTH * 0.5 + 64;
          viewTop = snap.cameraY - viewH * 0.5 - 64;
          viewBottom = snap.cameraY + viewH * 0.5 + 160;

          if (!prisonFloorRef.current) prisonFloorRef.current = buildPrisonFloor();
          const floor = prisonFloorRef.current;
          // Blit only the visible slice of the floor.
          const sx = Math.max(0, Math.floor(viewLeft));
          const sy = Math.max(0, Math.floor(viewTop));
          const sw = Math.min(floor.width, Math.ceil(viewRight)) - sx;
          const sh = Math.min(floor.height, Math.ceil(viewBottom)) - sy;
          if (sw > 0 && sh > 0) ctx.drawImage(floor, sx, sy, sw, sh, sx, sy, sw, sh);
        } else {
          const worldOffsetY = cssH - ARENA_HEIGHT * viewScale;
          const camOffsetX = VIEW_WIDTH * 0.5 - snap.cameraX + snap.shakeOffsetX;

          cameraInfoRef.current.viewScale = viewScale;
          cameraInfoRef.current.worldOffsetY = worldOffsetY;
          cameraInfoRef.current.camOffsetX = camOffsetX;

          // Cached vaulted dark cavern ceiling gradient covers full viewport
          let gradCache = vaultGradCacheRef.current;
          if (!gradCache || gradCache.cssH !== cssH || Math.abs(gradCache.worldOffsetY - worldOffsetY) > 0.5) {
            const grad = ctx.createLinearGradient(0, 0, 0, Math.max(48, worldOffsetY + 60));
            grad.addColorStop(0, '#090a0f');
            grad.addColorStop(0.7, '#11131a');
            grad.addColorStop(1, '#14161c');
            gradCache = { grad, cssH, worldOffsetY };
            vaultGradCacheRef.current = gradCache;
          }
          ctx.fillStyle = gradCache.grad;
          ctx.fillRect(0, 0, cssW, cssH);

          ctx.save();
          ctx.translate(0, worldOffsetY);
          ctx.scale(viewScale, viewScale);

          ctx.translate(VIEW_WIDTH * 0.5, ARENA_HEIGHT * 0.5);
          ctx.rotate(snap.shakeRot);
          ctx.translate(-VIEW_WIDTH * 0.5 + camOffsetX, -ARENA_HEIGHT * 0.5 + snap.shakeOffsetY);

          viewLeft = snap.cameraX - VIEW_WIDTH * 0.5 - 64;
          viewRight = snap.cameraX + VIEW_WIDTH * 0.5 + 64;
          viewTop = -Infinity;
          viewBottom = Infinity;

          if (offscreenArenaRef.current) {
            // Blit only the visible slice of the arena instead of all 1536px.
            const src = offscreenArenaRef.current;
            const sx = Math.max(0, Math.floor(viewLeft));
            const sw = Math.min(src.width, Math.ceil(viewRight)) - sx;
            if (sw > 0) ctx.drawImage(src, sx, 0, sw, src.height, sx, 0, sw, src.height);
          }

          if (q !== 'low') {
            if (!glowSpriteRef.current) glowSpriteRef.current = buildGlowSprite();
            const glow = glowSpriteRef.current;
            const flicker = 0.78 + Math.sin(nowSec * 9.5) * 0.16;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.min(1, flicker / 0.78);
            for (const bx of [118, 768, 1418]) {
              if (bx < viewLeft - 50 || bx > viewRight + 50) continue;
              const r = 42 * flicker;
              ctx.drawImage(glow, bx - r, GROUND_Y - 62 - r, r * 2, r * 2);
            }
            ctx.restore();
          }
        }
        const inView = (x: number, y: number) =>
          x >= viewLeft && x <= viewRight && y >= viewTop && y <= viewBottom;

        // Ground damage zones
        for (const z of snap.zones) {
          ctx.save();
          ctx.globalAlpha = z.fade;
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
          ctx.fillStyle = `${z.color}24`;
          ctx.fill();
          ctx.strokeStyle = z.color;
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius * (0.35 + 0.55 * z.pulse), 0, Math.PI * 2);
          ctx.strokeStyle = `${z.color}73`;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }

        // Enemies: minimal clutter (only small health bar when actively in combat)
        const enemiesToDraw = topDown
          ? snap.enemies.filter((e) => inView(e.x, e.y)).sort((a, b) => a.y - b.y)
          : snap.enemies.filter((e) => inView(e.x, e.y));
        for (const e of enemiesToDraw) {
          const isSelected = snap.selectedTargetId === e.id;
          if (e.kind === 'dummy') {
            drawTrainingDummy(
              ctx,
              e.x,
              e.y,
              e.hp,
              e.maxHp,
              e.dead,
              Boolean(e.inCombat),
              e.flash,
              isSelected,
            );
            continue;
          }

          if (isSelected && !e.dead) {
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(e.x, e.y + 3, 28 * (e.scale || 0.85), 8, 0, 0, Math.PI * 2);
            ctx.strokeStyle = UITokens.ACCENT;
            ctx.lineWidth = 2.4;
            ctx.stroke();
            ctx.restore();
          }

          if (!e.dead) {
            drawRig(
              ctx,
              e.x,
              e.y,
              e.facing,
              e.scale || 0.84,
              e.gearSpec,
              1,
              e.anim,
              gearImagesRef.current,
              {
                tintHex: e.bodyTint,
                flash: e.flash,
                kind: e.kind,
                slowed: e.slowed,
                burning: e.burning,
                highQuality: q === 'high',
              },
            );
          } else {
            ctx.save();
            ctx.beginPath();
            ctx.arc(e.x, e.y - 18, 20, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(158, 107, 255, 0.28)';
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.restore();
          }

          if (e.inCombat && !e.dead) {
            const barW = e.tier === 'boss' ? 76 : e.tier === 'elite' ? 62 : 50;
            const barH = e.tier === 'boss' ? 6 : 5;
            const barOffset = -86 * Math.max(0.8, e.scale || 0.85) - 10;
            ctx.fillStyle = 'rgba(12, 13, 18, 0.85)';
            ctx.fillRect(e.x - barW * 0.5, e.y + barOffset, barW, barH);
            ctx.fillStyle =
              e.tier === 'boss' ? UITokens.BOSS : e.tier === 'elite' ? UITokens.ELITE : UITokens.HEALTH;
            ctx.fillRect(
              e.x - barW * 0.5,
              e.y + barOffset,
              barW * Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp))),
              barH,
            );
            ctx.strokeStyle = isSelected ? UITokens.ACCENT : 'rgba(18, 20, 26, 0.95)';
            ctx.lineWidth = 1;
            ctx.strokeRect(e.x - barW * 0.5, e.y + barOffset, barW, barH);
          }
        }

        // Player Rig + Frost Shield + CharacterStrip
        const p = snap.player;
        if (!p.dead) {
          if (p.blazingTrailActive && q !== 'low') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.beginPath();
            ctx.ellipse(p.x, p.y - 4, 24, 8, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 118, 42, 0.35)';
            ctx.fill();
            ctx.restore();
          }

          drawRig(
            ctx,
            p.x,
            p.y,
            p.facing,
            1.0,
            p.specId,
            p.gearTier,
            p.anim,
            gearImagesRef.current,
            {
              flash: p.hurtFlash * 0.6,
              weaponKind: p.weaponKind,
              weaponHasShield: p.weaponHasShield,
              highQuality: q === 'high',
            },
          );

          if (p.absorbRemaining > 0 && p.absorbMax > 0) {
            drawFrostShieldBubble(ctx, p.x, p.y, p.absorbRemaining, p.absorbMax, nowSec);
          }

          ctx.save();
          ctx.translate(p.x, p.y);
          const barW = 58;
          const barH = 5;
          const barY = -20;

          if (p.isCasting) {
            ctx.fillStyle = 'rgba(14, 15, 19, 0.78)';
            ctx.fillRect(-barW * 0.5, barY, barW, barH);
            ctx.fillStyle = UITokens.CAST_PURPLE;
            ctx.fillRect(-barW * 0.5, barY, barW * p.castProgress, barH);
            ctx.strokeStyle = 'rgba(152, 85, 232, 0.85)';
            ctx.lineWidth = 1;
            ctx.strokeRect(-barW * 0.5, barY, barW, barH);
          }

          if (p.chargesMax > 0) {
            const pipW = 10;
            const gap = 3;
            const totalW = pipW * p.chargesMax + gap * (p.chargesMax - 1);
            const x0 = -totalW * 0.5;
            for (let i = 0; i < p.chargesMax; i++) {
              const pxPip = x0 + i * (pipW + gap);
              ctx.fillStyle = 'rgba(14, 15, 19, 0.72)';
              ctx.fillRect(pxPip, -13, pipW, 3.5);
              if (i < p.charges) {
                ctx.fillStyle = p.aspectPointColor || UITokens.FIRE;
                ctx.fillRect(pxPip, -13, pipW, 3.5);
              }
            }
          }

          if (p.readyFlash > 0) {
            ctx.strokeStyle = `rgba(117, 199, 133, ${(p.readyFlash / 0.35) * 0.65})`;
            ctx.lineWidth = 1.6;
            ctx.strokeRect(-barW * 0.5 - 1, barY - 2, barW + 2, barH + 4);
          }
          if (p.fullPulse > 0 && q !== 'low') {
            const alpha = p.fullPulse / 0.5;
            const grow = (1 - alpha) * 4;
            ctx.beginPath();
            ctx.arc(0, barY + barH * 0.5, 26 + grow, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(217, 153, 71, ${0.5 * alpha})`;
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
          ctx.restore();
        }

        // Pickups
        for (const l of snap.pickups) {
          ctx.save();
          ctx.translate(l.x, l.y);
          if (!l.item) {
            ctx.beginPath();
            ctx.arc(0, 0, 13, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(242, 184, 76, 0.16)';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(0, 0, 9, 0, Math.PI * 2);
            ctx.fillStyle = '#f0b547';
            ctx.fill();
            ctx.strokeStyle = '#8c5e1f';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else {
            const tint = rarityColor(l.item.rarity);
            ctx.beginPath();
            ctx.arc(0, 0, 14, 0, Math.PI * 2);
            ctx.fillStyle = `${tint}24`;
            ctx.fill();
            ctx.fillStyle = '#21242b';
            ctx.fillRect(-11, -11, 22, 22);
            ctx.strokeStyle = tint;
            ctx.lineWidth = 2;
            ctx.strokeRect(-11, -11, 22, 22);
            ctx.font = '700 13px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = tint;
            ctx.fillText(l.item.slot.slice(0, 1).toUpperCase(), 0, 5);
          }
          ctx.restore();
        }

        // Projectiles
        for (const proj of snap.projectiles) {
          if (!inView(proj.x, proj.y)) continue;
          ctx.save();
          ctx.translate(proj.x, proj.y);
          ctx.beginPath();
          ctx.moveTo(-proj.dx * 26, -proj.dy * 26);
          ctx.lineTo(0, 0);
          ctx.strokeStyle = `${proj.color}66`;
          ctx.lineWidth = proj.radius * 1.4;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
          ctx.fillStyle = proj.color;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(0, 0, proj.radius * 0.52, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.fill();
          ctx.restore();
        }

        // Pooled VFX Bursts
        for (const v of snap.vfxBursts) {
          if (q === 'low' && v.kind === 'trail') continue;
          ctx.save();
          ctx.translate(v.x, v.y);
          const alpha = 1 - v.progress;
          if (v.kind === 'slash') {
            ctx.scale(v.facing, 1);
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(0, 0, 34 + v.progress * 18, -0.95, 0.95);
            ctx.strokeStyle = v.color;
            ctx.lineWidth = 6 * (1 - v.progress * 0.6);
            ctx.lineCap = 'round';
            ctx.stroke();
          } else if (v.kind === 'shockwave') {
            const targetR = v.radius ?? 140;
            if (q !== 'low') ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha * 0.85;
            ctx.beginPath();
            ctx.arc(0, 0, 16 + v.progress * targetR, 0, Math.PI * 2);
            ctx.strokeStyle = v.color;
            ctx.lineWidth = 6 * (1 - v.progress * 0.7);
            ctx.stroke();
          } else if (v.kind === 'trail') {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha * 0.75;
            ctx.beginPath();
            ctx.arc(0, -v.progress * 18, 9 * (1 - v.progress * 0.5), 0, Math.PI * 2);
            ctx.fillStyle = v.color;
            ctx.fill();
          } else if (v.kind === 'impact') {
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(0, 0, 8 + v.progress * 32, 0, Math.PI * 2);
            ctx.strokeStyle = v.color;
            ctx.lineWidth = 3 * (1 - v.progress * 0.5);
            ctx.stroke();
            if (q !== 'low') {
              for (let s = 0; s < 5; s++) {
                const ang = (s / 5) * Math.PI * 2 + v.progress * 1.4;
                const r0 = 8 + v.progress * 12;
                const r1 = r0 + 10;
                ctx.beginPath();
                ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
                ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
                ctx.stroke();
              }
            }
          } else {
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(0, 0, 14 + v.progress * 26, 0, Math.PI * 2);
            ctx.strokeStyle = v.color;
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
          ctx.restore();
        }

        // Styled Damage Numbers (normal / crit / dot / heal / absorb)
        for (const d of snap.damageNumbers) {
          if (!inView(d.x, d.y)) continue;
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.scale(d.scale, d.scale);
          ctx.globalAlpha = d.alpha;
          if (d.kind === 'crit') {
            ctx.font = '900 28px system-ui, sans-serif';
            ctx.lineWidth = 5.5;
          } else if (d.kind === 'dot') {
            ctx.font = 'italic 700 17px system-ui, sans-serif';
            ctx.lineWidth = 3;
          } else if (d.kind === 'heal') {
            ctx.font = '800 22px system-ui, sans-serif';
            ctx.lineWidth = 4;
          } else if (d.kind === 'absorb') {
            ctx.font = '700 19px system-ui, sans-serif';
            ctx.lineWidth = 3.5;
          } else {
            ctx.font = '700 20px system-ui, sans-serif';
            ctx.lineWidth = 4;
          }
          ctx.textAlign = 'center';
          ctx.strokeStyle = 'rgba(8, 8, 12, 0.96)';
          ctx.strokeText(d.text, 0, 0);
          ctx.fillStyle = d.kind === 'crit' ? UITokens.CRIT : d.color;
          ctx.fillText(d.text, 0, 0);
          ctx.restore();
        }

        ctx.restore(); // camera
      };

      renderFrameRef.current = render;
      syncBackingSize();
      render();

      const onResize = () => {
        syncBackingSize();
        render();
      };
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
      ro?.observe(container);
      window.addEventListener('resize', onResize);

      return () => {
        ro?.disconnect();
        window.removeEventListener('resize', onResize);
      };
    }, [simRef]);

    useEffect(() => {
      syncBackingSizeRef.current();
      renderFrameRef.current();
    }, [effectsQuality]);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const { viewScale, worldOffsetY, camOffsetX } = cameraInfoRef.current;
      if (viewScale <= 0) return;
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;
      const wx = lx / viewScale - camOffsetX;
      const wy = (ly - worldOffsetY) / viewScale;
      simRef.current.selectEnemyAtWorldPoint(wx, wy);
      onTargetTap?.();
      renderFrameRef.current();
    };

    return (
      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            touchAction: 'none',
          }}
        />
      </div>
    );
  },
);

ArenaCanvas.displayName = 'ArenaCanvas';
