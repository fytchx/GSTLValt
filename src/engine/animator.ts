import type { AnimPose, AnimState } from '../types/game';
import { clamp, lerp, moveToward } from './combatMath';

export interface AnimTemplate {
  duration: number;
  impact: number;
  /** Additive angular offset from weapon rest pose (radians; negative = cock back/up, positive = swing forward/down). */
  from: number;
  peak: number;
  follow: number;
}

export const ANIM_TEMPLATES: Record<string, AnimTemplate> = {
  slash_quick: { duration: 0.26, impact: 0.45, from: -0.95, peak: 1.45, follow: 0.45 },
  slash_wide: { duration: 0.34, impact: 0.50, from: -1.15, peak: 1.65, follow: 0.55 },
  slash_heavy: { duration: 0.36, impact: 0.52, from: -1.25, peak: 1.75, follow: 0.60 },
  slam_overhead: { duration: 0.40, impact: 0.58, from: -1.35, peak: 1.85, follow: 0.40 },
  cast_point: { duration: 0.28, impact: 0.35, from: -0.20, peak: 0.52, follow: 0.16 },
  cast_raise: { duration: 0.30, impact: 0.40, from: -0.25, peak: 0.36, follow: 0.12 },
  dash: { duration: 0.24, impact: 0.30, from: 0.20, peak: 0.85, follow: 0.30 },
};

export interface WeaponPoseTransform {
  weaponWorldAngleRad: number;
  gripOffset: [number, number];
  visualScale: number;
}

export function createPose(): AnimPose {
  return {
    hipY: -26,
    hipRot: 0,
    torsoRot: 0,
    headRot: 0,
    armLRot: 0,
    armRRot: -0.32,
    legLRot: 0,
    legRRot: 0,
    bootLRot: 0,
    bootRRot: 0,
    cloakRot: 0,
  };
}

export function createAnimState(): AnimState {
  const defaultHold = (35 * Math.PI) / 180;
  return {
    idleTime: 0,
    stride: 0,
    runBlend: 0,
    airBlend: 0,
    guardBlend: 0,
    guardActive: false,
    castBlend: 0,
    castActive: false,
    castTemplate: 'cast_raise',
    swingBlend: 0,
    swingAngle: 0,
    swingElapsed: 0,
    swingDuration: 0,
    swingImpact: 0.45,
    swingFrom: 0,
    swingPeak: 0,
    swingFollow: 0,
    abilityActive: false,
    abilityAnim: '',
    shootBlend: 0,
    hurt: 0,
    restAngle: defaultHold,
    holdAngleRad: defaultHold,
    gripOffset: [0, 0],
    visualScale: 1.42,
    twoHanded: false,
    cloakVel: 0,
    pose: createPose(),
  };
}

function cubicEaseOut(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function sineEaseInOut(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export function playTemplate(
  anim: AnimState,
  animId: string,
  scale = 1.0,
  isAbility = false,
): number {
  const cfg = ANIM_TEMPLATES[animId];
  if (!cfg) return 0;
  const duration = Math.max(cfg.duration * scale, 0.08);
  const impact = clamp(cfg.impact, 0.1, 0.9);
  anim.swingBlend = 1.0;
  anim.swingAngle = cfg.from;
  anim.swingElapsed = 0;
  anim.swingDuration = duration;
  anim.swingImpact = impact;
  anim.swingFrom = cfg.from;
  anim.swingPeak = cfg.peak;
  anim.swingFollow = cfg.follow;
  if (isAbility) {
    anim.abilityActive = true;
    anim.abilityAnim = animId;
  }
  return duration;
}

export function playAutoAttackAnim(anim: AnimState, effectiveAps: number): number {
  if (anim.abilityActive) return 0;
  const base = ANIM_TEMPLATES.slash_quick.duration;
  const duration = clamp(0.36 / Math.max(effectiveAps, 0.4), 0.12, 0.48);
  return playTemplate(anim, 'slash_quick', duration / base, false);
}

export function playAbilityAnim(anim: AnimState, animId: string, speed = 1.0): number {
  return playTemplate(anim, animId, 1.0 / Math.max(speed, 0.2), true);
}

export function playShootAnim(anim: AnimState): void {
  anim.shootBlend = 1.0;
}

export function startCastAnim(anim: AnimState, templateId = 'cast_raise'): void {
  anim.castActive = true;
  anim.castTemplate = templateId;
}

export function setCastProgressAnim(anim: AnimState, progress: number): void {
  anim.castBlend = clamp(progress / 0.25, 0, 1);
}

export function releaseCastAnim(anim: AnimState): void {
  anim.castActive = false;
  if (anim.castTemplate === 'slam_overhead') {
    playAbilityAnim(anim, 'slam_overhead', 1.0);
  } else {
    anim.shootBlend = 1.0;
  }
  anim.castTemplate = 'cast_raise';
}

/**
 * Computes weapon orientation directly from rest holdAngle + additive swing/cast/movement offsets.
 * Rest pose sits cleanly at holdAngleRad forward from vertical; attacks always offset relative to rest pose.
 */
export function computeWeaponPoseTransform(anim: AnimState): WeaponPoseTransform {
  const swayOffset =
    Math.sin(anim.idleTime * 1.7) * 0.025 * (1 - anim.runBlend) +
    Math.sin(anim.stride) * 0.14 * anim.runBlend +
    0.08 * anim.runBlend +
    0.06 * anim.airBlend;
  const castOffset = anim.castBlend * 0.18 + anim.shootBlend * 0.28;
  const attackOffset = anim.swingAngle * anim.swingBlend;
  return {
    weaponWorldAngleRad: anim.holdAngleRad + swayOffset + castOffset + attackOffset,
    gripOffset: anim.gripOffset ?? [0, 0],
    visualScale: anim.visualScale ?? 1.4,
  };
}

export function stepAnim(
  anim: AnimState,
  delta: number,
  vx: number,
  vy: number,
  onFloor: boolean,
  facing: number,
  maxSpeed: number,
): void {
  const speed = Math.abs(vx);
  const speedRatio = clamp(speed / Math.max(maxSpeed, 1), 0, 1);

  anim.runBlend = moveToward(anim.runBlend, onFloor ? speedRatio : 0, delta * 6.0);
  anim.airBlend = moveToward(anim.airBlend, onFloor ? 0 : 1, delta * 9.0);
  anim.idleTime += delta;
  anim.hurt = Math.max(0, anim.hurt - delta * 3.2);
  if (onFloor) {
    anim.stride += delta * lerp(6.5, 15.0, speedRatio);
  }

  // Guard blend
  anim.guardBlend = moveToward(
    anim.guardBlend,
    anim.guardActive ? 1 : 0,
    delta / (anim.guardActive ? 0.12 : 0.24),
  );

  // Cast blend decay when not casting
  if (!anim.castActive && anim.castBlend > 0) {
    anim.castBlend = moveToward(anim.castBlend, 0, delta / 0.24);
  }

  // Shoot blend decay
  if (anim.shootBlend > 0) {
    anim.shootBlend = moveToward(anim.shootBlend, 0, delta / 0.40);
  }

  // Active swing / ability additive progression (smoothly blends back toward 0 rest offset)
  if (anim.swingBlend > 0 && anim.swingDuration > 0) {
    anim.swingElapsed += delta;
    const tImpact = anim.swingDuration * anim.swingImpact;
    const tFollow = anim.swingDuration * (1 - anim.swingImpact) * 0.7;
    if (anim.swingElapsed <= tImpact) {
      const p = clamp(anim.swingElapsed / Math.max(tImpact, 0.001), 0, 1);
      anim.swingAngle = lerp(anim.swingFrom, anim.swingPeak, cubicEaseOut(p));
    } else if (anim.swingElapsed <= tImpact + tFollow) {
      const p = clamp((anim.swingElapsed - tImpact) / Math.max(tFollow, 0.001), 0, 1);
      anim.swingAngle = lerp(anim.swingPeak, anim.swingFollow, sineEaseInOut(p));
    } else {
      anim.swingBlend = moveToward(anim.swingBlend, 0, delta / 0.09);
      if (anim.swingBlend <= 0.01) {
        anim.swingBlend = 0;
        anim.swingAngle = 0;
        anim.abilityActive = false;
        anim.abilityAnim = '';
      }
    }
  }

  const breathe = Math.sin(anim.idleTime * 1.7) * 0.035 * (1 - anim.runBlend);
  const bob =
    Math.sin(anim.idleTime * 1.7) * 0.7 * (1 - anim.runBlend) -
    Math.abs(Math.sin(anim.stride)) * 2.4 * anim.runBlend;

  const pose = anim.pose;
  pose.hipY = -26 + bob;
  pose.hipRot = -anim.hurt * 0.10;

  pose.torsoRot = -0.11 * anim.runBlend + breathe + anim.hurt * 0.30;
  if (anim.guardBlend > 0.01) {
    pose.torsoRot -= 0.10 * anim.guardBlend;
  }
  if (anim.castBlend > 0.01) {
    pose.torsoRot += 0.06 * anim.castBlend;
  }

  pose.headRot =
    -pose.torsoRot * 0.55 +
    Math.sin(anim.idleTime * 1.1) * 0.02 -
    0.07 * anim.runBlend * facing;

  const fall = clamp(vy / 700, -1, 1);
  const legLRun = Math.sin(anim.stride) * 0.72 * anim.runBlend;
  const legRRun = -Math.sin(anim.stride) * 0.72 * anim.runBlend;
  pose.legLRot = lerp(legLRun, -0.62 + fall * 0.18, anim.airBlend);
  pose.legRRot = lerp(legRRun, 0.78 - fall * 0.20, anim.airBlend);
  pose.bootLRot = -pose.legLRot * 0.35;
  pose.bootRRot = -pose.legRRot * 0.35;

  // Damped cape spring follower
  const speedDrag = clamp((vx * facing) / Math.max(maxSpeed, 1), -1.2, 1.2);
  const targetCloak =
    0.06 +
    speedDrag * 0.34 +
    clamp(-vy / 900, -0.25, 0.45) * 0.55 +
    Math.sin(anim.idleTime * 2.4) * (0.045 + anim.runBlend * 0.06) +
    anim.hurt * 0.18;
  const springK = 52;
  const damping = 10;
  const cloakAccel = (targetCloak - pose.cloakRot) * springK - anim.cloakVel * damping;
  anim.cloakVel += cloakAccel * Math.min(delta, 0.05);
  pose.cloakRot = clamp(pose.cloakRot + anim.cloakVel * Math.min(delta, 0.05), -0.65, 0.95);

  // Off-arm (Shield / Balance)
  const armLBase = lerp(-0.18 - Math.sin(anim.stride) * 0.42 * anim.runBlend, -0.78, anim.airBlend);
  pose.armLRot = lerp(armLBase, -1.25, anim.guardBlend);

  // Weapon arm: held comfortably forward/ready, responding to additive swingOffset & cast
  const armRRest = anim.twoHanded ? -0.45 : -0.32;
  const armRStride = Math.sin(anim.stride) * 0.32 * anim.runBlend;
  const armRAir = lerp(armRRest + armRStride, -0.72, anim.airBlend);
  const armRSwing = armRAir + (anim.swingAngle * 0.72) * anim.swingBlend;
  pose.armRRot = lerp(armRSwing, -1.55, anim.castBlend * 0.85) - anim.shootBlend * 0.52;

  if (anim.twoHanded && anim.swingBlend < 0.4) {
    pose.armLRot = lerp(pose.armLRot, pose.armRRot * 0.65 - 0.15, 0.65);
  }
}
