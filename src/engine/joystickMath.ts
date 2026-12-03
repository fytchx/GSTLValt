import { clamp } from './combatMath';

export interface JoystickEvaluation {
  /** Horizontal intent in [-1, 1], where magnitude past fullSpeedAt is 1.0 */
  axisX: number;
  /** Raw clamped stick vector in [-1, 1] */
  rawX: number;
  rawY: number;
  /** True when stick is inside the upward jump cone past jumpThreshold */
  jumpHeld: boolean;
  /** True when stick is inside the downward drop cone past dropThreshold */
  dropHeld: boolean;
}

export const TINY_DEADZONE = 0.015;
export const DEFAULT_FULL_SPEED_AT = 0.10;
export const JUMP_CONE_HALF_ANGLE_RAD = (55 * Math.PI) / 180; // 45 deg diagonal is well inside
export const JUMP_PULL_THRESHOLD = 0.30;
export const DROP_CONE_HALF_ANGLE_RAD = (45 * Math.PI) / 180;
export const DROP_PULL_THRESHOLD = 0.45;

/**
 * T35 Joystick evaluation:
 * - 0 to fullSpeedAt (default 10%) of radius ramps linearly from 0 to full speed (1.0).
 * - Past fullSpeedAt, horizontal movement is full speed (1.0).
 * - Tiny absolute deadzone (0.015) stops jitter without delaying response.
 * - Pushing up past threshold inside the upward cone triggers jumpHeld while
 *   preserving horizontal direction and never reducing horizontal speed or flipping direction.
 */
export function evaluateJoystick(
  dx: number,
  dy: number,
  maxOffset: number,
  fullSpeedAt = DEFAULT_FULL_SPEED_AT,
  deadzone = TINY_DEADZONE,
): JoystickEvaluation {
  if (maxOffset <= 0) {
    return { axisX: 0, rawX: 0, rawY: 0, jumpHeld: false, dropHeld: false };
  }

  let rawX = dx / maxOffset;
  let rawY = dy / maxOffset;
  let length = Math.hypot(rawX, rawY);

  if (length > 1.0) {
    rawX /= length;
    rawY /= length;
    length = 1.0;
  }

  const dz = Math.max(0, Math.min(0.35, deadzone));
  if (length <= dz) {
    return { axisX: 0, rawX: 0, rawY: 0, jumpHeld: false, dropHeld: false };
  }

  const rampCap = Math.max(fullSpeedAt, dz + 0.001);
  // Radial pull magnitude drives the 0..10% -> 0..100% speed ramp so diagonal
  // upward jumps keep full horizontal speed instead of dropping to cos(45deg).
  const speedRatio = length >= rampCap ? 1.0 : clamp(length / rampCap, 0, 1);

  let axisX = 0;
  if (Math.abs(rawX) > dz) {
    axisX = Math.sign(rawX) * speedRatio;
  }

  let jumpHeld = false;
  if (rawY < 0 && length >= JUMP_PULL_THRESHOLD) {
    const angleFromUp = Math.atan2(Math.abs(rawX), -rawY);
    if (angleFromUp <= JUMP_CONE_HALF_ANGLE_RAD) {
      jumpHeld = true;
    }
  }

  let dropHeld = false;
  if (rawY > 0 && length >= DROP_PULL_THRESHOLD) {
    const angleFromDown = Math.atan2(Math.abs(rawX), rawY);
    if (angleFromDown <= DROP_CONE_HALF_ANGLE_RAD) {
      dropHeld = true;
    }
  }

  return {
    axisX,
    rawX,
    rawY,
    jumpHeld,
    dropHeld,
  };
}
