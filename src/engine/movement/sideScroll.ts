// Side-scrolling movement model: gravity, jumps, one-way ledges, enemy hopping.
// Extracted verbatim from simulation.ts so a top-down model can sit beside it.
import { stepAnim } from '../animator';
import { clamp, moveToward } from '../combatMath';
import type { InputState, InternalEnemy, PlayerState } from '../simulation';
import {
  GROUND_Y,
  PLATFORMS,
  PLAYER_HALF_W,
  WALL_LEFT_X,
  WALL_RIGHT_X,
  type PlatformDef,
} from '../world';

export const JUMP_BUFFER_TIME = 0.1;
export const COYOTE_TIME = 0.1;
export const DROP_THROUGH_TIME = 0.2;
export const DROP_NUDGE = 2.0;
export const PAD_ACCEL = 6000.0;
export const PAD_FRICTION = 6000.0;
export const KEYBOARD_ACCEL = 4000.0;
export const KEYBOARD_FRICTION = 4000.0;

export const ENEMY_GRAVITY = 1900.0;
export const MAX_JUMP_HEIGHT = 160.0;
export const ENEMY_ACCEL = 1600.0;
export const HOP_BOOST = 1.6;
export const CLIMB_REACH = 146.0;
export const HOP_FAILS_BEFORE_REST = 2;

export interface BodyMoveResult {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onFloor: boolean;
}

export function moveBody(
  x: number,
  y: number,
  vx: number,
  vy: number,
  halfW: number,
  delta: number,
  ignoreOneWay: boolean,
): BodyMoveResult {
  let nx = x + vx * delta;
  let ny = y + vy * delta;
  let nvx = vx;
  let nvy = vy;
  let onFloor = false;

  if (nx < WALL_LEFT_X + halfW) {
    nx = WALL_LEFT_X + halfW;
    nvx = 0;
  } else if (nx > WALL_RIGHT_X - halfW) {
    nx = WALL_RIGHT_X - halfW;
    nvx = 0;
  }

  if (ny >= GROUND_Y) {
    ny = GROUND_Y;
    nvy = 0;
    onFloor = true;
  }

  if (!ignoreOneWay && nvy >= 0) {
    for (const plat of PLATFORMS) {
      const top = plat.y - plat.height * 0.5;
      const left = plat.x - plat.width * 0.5;
      const right = plat.x + plat.width * 0.5;
      if (nx + halfW > left && nx - halfW < right) {
        if (y <= top + 8 && ny >= top) {
          ny = top;
          nvy = 0;
          onFloor = true;
        }
      }
    }
  }

  return { x: nx, y: ny, vx: nvx, vy: nvy, onFloor };
}

export function surfaceYUnder(x: number, y: number): number {
  let bestY = Infinity;
  if (y <= GROUND_Y + 10 && GROUND_Y >= y - 12 && GROUND_Y <= y + 120) {
    bestY = GROUND_Y;
  }
  for (const plat of PLATFORMS) {
    const top = plat.y - plat.height * 0.5;
    const left = plat.x - plat.width * 0.5;
    const right = plat.x + plat.width * 0.5;
    if (x >= left && x <= right && top >= y - 12 && top <= y + 120) {
      if (top < bestY) bestY = top;
    }
  }
  return bestY;
}

export interface PlayerPhysicsParams {
  gravity: number;
  jumpVelocity: number;
  jumpCutMinHeight: number;
  baseRunSpeed: number;
  getRunSpeed: () => number;
}

export function stepSideScrollPlayer(
  pl: PlayerState,
  input: InputState,
  params: PlayerPhysicsParams,
  delta: number,
): void {
  if (pl.dashLeft > 0) {
    pl.dashLeft -= delta;
    pl.vx = pl.facing * pl.dashSpeed;
    pl.vy = 0;
    const moved = moveBody(pl.x, pl.y, pl.vx, pl.vy, PLAYER_HALF_W, delta, pl.dropThroughActive);
    pl.x = moved.x;
    pl.y = moved.y;
    pl.onFloor = moved.onFloor;
    stepAnim(pl.anim, delta, pl.vx, pl.vy, pl.onFloor, pl.facing, params.baseRunSpeed);
    return;
  }

  const kbAxis = (input.keyboardRight ? 1 : 0) - (input.keyboardLeft ? 1 : 0);
  const axis =
    input.controlActive && Math.abs(input.controlAxisX) > 0.001 ? input.controlAxisX : kbAxis;
  const digital = input.controlActive && input.controlDigital;
  const accel = digital ? PAD_ACCEL : KEYBOARD_ACCEL;
  const friction = digital ? PAD_FRICTION : KEYBOARD_FRICTION;

  const runSpeed = params.getRunSpeed();
  if (pl.movementLocked) {
    pl.vx = moveToward(pl.vx, 0, friction * 1.6 * delta);
  } else if (Math.abs(axis) > 0.01) {
    pl.vx = moveToward(pl.vx, axis * runSpeed, accel * delta);
    pl.facing = axis > 0 ? 1 : -1;
  } else if (pl.onFloor) {
    pl.vx = moveToward(pl.vx, 0, PAD_FRICTION * delta);
  } else {
    pl.vx = moveToward(pl.vx, 0, KEYBOARD_FRICTION * 0.25 * delta);
  }

  if (!pl.onFloor) {
    pl.vy += params.gravity * delta;
  }

  if (pl.onFloor && pl.vy >= 0) {
    pl.coyote = COYOTE_TIME;
    pl.jumping = false;
  } else {
    pl.coyote = Math.max(0, pl.coyote - delta);
  }

  if (pl.jumpPressed) {
    pl.jumpBuffer = JUMP_BUFFER_TIME;
    pl.jumpPressed = false;
  }
  pl.jumpBuffer = Math.max(0, pl.jumpBuffer - delta);

  if (pl.jumpBuffer > 0 && pl.coyote > 0 && !pl.movementLocked) {
    pl.vy = params.jumpVelocity;
    pl.jumpBuffer = 0;
    pl.coyote = 0;
    pl.jumping = true;
    pl.onFloor = false;
  }

  const jumpHeld = input.controlJumpHeld || input.keyboardJumpHeld || input.buttonJumpHeld;
  if (pl.jumping && !jumpHeld) {
    if (pl.vy >= 0) {
      pl.jumping = false;
    } else {
      const floorSpeed = Math.abs(params.jumpVelocity) * Math.sqrt(params.jumpCutMinHeight);
      if (pl.vy < -floorSpeed) {
        pl.vy = -floorSpeed;
      }
    }
  }

  const downHeld = input.keyboardDownHeld || pl.dropPressed;
  pl.dropPressed = false;
  if (downHeld) {
    if (!pl.dropLatch && pl.onFloor && !pl.dropThroughActive && pl.y < GROUND_Y - 4) {
      pl.dropLatch = true;
      pl.dropThroughActive = true;
      pl.dropTimer = DROP_THROUGH_TIME;
      pl.y += DROP_NUDGE;
      pl.vy = Math.max(pl.vy, 40);
      pl.onFloor = false;
    }
  } else {
    pl.dropLatch = false;
  }

  if (pl.dropThroughActive) {
    pl.dropTimer -= delta;
    if (pl.dropTimer <= 0) {
      pl.dropThroughActive = false;
    }
  }

  const moved = moveBody(pl.x, pl.y, pl.vx, pl.vy, PLAYER_HALF_W, delta, pl.dropThroughActive);
  pl.x = moved.x;
  pl.y = moved.y;
  pl.vx = moved.vx;
  pl.vy = moved.vy;
  pl.onFloor = moved.onFloor;

  stepAnim(pl.anim, delta, pl.vx, pl.vy, pl.onFloor, pl.facing, runSpeed);
}

// --- Enemy pathing -----------------------------------------------------------

export function walkEnemy(e: InternalEnemy, dir: number, delta: number, speed: number): void {
  e.vx = moveToward(e.vx, dir * speed, ENEMY_ACCEL * delta);
  if (Math.abs(dir) > 0.01) e.facing = dir > 0 ? 1 : -1;
}

export function patrolEnemy(e: InternalEnemy, delta: number): void {
  const speed = e.patrolSpeed * (e.slows.length > 0 ? 0.7 : 1);
  const offset = e.x - e.homeX;
  if (offset >= e.patrolRange) e.patrolDir = -1;
  else if (offset <= -e.patrolRange) e.patrolDir = 1;
  walkEnemy(e, e.patrolDir, delta, speed);
}

export function chaseEnemy(
  e: InternalEnemy,
  pl: PlayerState,
  delta: number,
  effSpeed: number,
): void {
  const dx = pl.x - e.x;
  if (!e.onFloor && e.hopDir !== 0) {
    e.hopDir = dx > 0 ? 1 : -1;
    e.vx = e.hopDir * effSpeed * HOP_BOOST;
    e.facing = e.hopDir > 0 ? 1 : -1;
    return;
  }
  e.hopDir = 0;
  const rise = e.y - pl.y;
  if (rise < -70 && Math.abs(dx) < 50 && e.onFloor && e.y < GROUND_Y - 4) {
    e.dropLeft = 0.22;
    e.y += 2;
    e.onFloor = false;
    return;
  }
  let goalX = pl.x;
  if (rise > 40) {
    if (rise <= CLIMB_REACH) {
      walkEnemy(e, Math.sign(dx), delta, effSpeed);
      if (withinHopReach(e, pl, rise, effSpeed)) {
        hopEnemy(e, rise, Math.sign(dx));
      }
      return;
    }
    const step = pickStepLedge(e, pl);
    if (step) {
      goalX = step.x;
      const halfW = step.width * 0.5;
      const stepUp = e.y - (step.y - step.height * 0.5);
      if (Math.abs(goalX - e.x) < halfW - 24) {
        hopEnemy(e, stepUp, Math.sign(pl.x - e.x));
        return;
      }
    }
  }
  walkEnemy(e, Math.sign(goalX - e.x), delta, effSpeed);
}

export function withinHopReach(
  e: InternalEnemy,
  pl: PlayerState,
  rise: number,
  effSpeed: number,
): boolean {
  const ledge = PLATFORMS.find((p) => {
    const top = p.y - p.height * 0.5;
    return Math.abs(top - pl.y) <= 8 && Math.abs(p.x - pl.x) <= p.width * 0.5;
  });
  if (!ledge) return Math.abs(pl.x - e.x) < 200;
  const edgeGap = Math.max(0, Math.abs(ledge.x - e.x) - ledge.width * 0.5);
  const launch = Math.sqrt(2 * ENEMY_GRAVITY * clamp(rise + 20, 40, MAX_JUMP_HEIGHT));
  const airtime =
    (launch + Math.sqrt(Math.max(0, launch * launch - 2 * ENEMY_GRAVITY * rise))) / ENEMY_GRAVITY;
  return edgeGap <= effSpeed * HOP_BOOST * airtime - 14;
}

export function hopEnemy(e: InternalEnemy, height: number, dir: number): void {
  if (e.hopRest > 0 || e.hopWait > 0 || !e.onFloor) return;
  e.vy = -Math.sqrt(2 * ENEMY_GRAVITY * clamp(height + 20, 40, MAX_JUMP_HEIGHT));
  e.onFloor = false;
  e.hopDir = dir >= 0 ? 1 : -1;
  e.hopWait = 0.5;
  e.hopAirborne = true;
  e.hopLeftGround = false;
  e.hopStartY = e.y;
}

export function settleEnemyHop(e: InternalEnemy): void {
  if (!e.hopAirborne) return;
  if (!e.onFloor) {
    e.hopLeftGround = true;
    return;
  }
  if (!e.hopLeftGround) return;
  e.hopAirborne = false;
  if (e.y < e.hopStartY - 8) {
    e.hopFails = 0;
    return;
  }
  e.hopFails += 1;
  if (e.hopFails >= HOP_FAILS_BEFORE_REST) {
    e.hopFails = 0;
    e.hopRest = Math.max(e.hopRestTime, 0);
  }
}

export function pickStepLedge(e: InternalEnemy, pl: PlayerState): PlatformDef | null {
  let best: PlatformDef | null = null;
  let bestGap = Infinity;
  for (const p of PLATFORMS) {
    const top = p.y - p.height * 0.5;
    const stepUp = e.y - top;
    if (stepUp < 30 || stepUp > CLIMB_REACH) continue;
    if (top < pl.y - 8) continue;
    const gap = Math.abs(top - pl.y);
    if (gap < bestGap) {
      bestGap = gap;
      best = p;
    }
  }
  return best;
}
