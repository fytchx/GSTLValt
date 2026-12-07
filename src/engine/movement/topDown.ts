// Top-down movement model for the survivors-style mode: free 2D movement,
// no gravity, no ledges. Enemies steer straight at the player and push apart.
import { stepAnim } from '../animator';
import { clamp, moveToward } from '../combatMath';
import type { InputState, InternalEnemy, PlayerState } from '../simulation';
import { ENEMY_HALF_W, GROUND_Y, PLAYER_HALF_W, WALL_LEFT_X, WALL_RIGHT_X } from '../world';

export type MovementMode = 'sideScroll' | 'topDown';

/** Walkable rectangle. y is the body's feet, like the side-scroll model. */
export const TOPDOWN_BOUNDS = {
  minX: WALL_LEFT_X,
  maxX: WALL_RIGHT_X,
  minY: 112,
  maxY: GROUND_Y,
};

export const TD_ACCEL = 5200.0;
export const TD_FRICTION = 6000.0;
export const TD_ENEMY_ACCEL = 1600.0;
/** Enemies closer than this push each other apart. */
export const TD_SEPARATION_RADIUS = ENEMY_HALF_W * 2.2;
export const TD_SEPARATION_STRENGTH = 0.9;

export function clampToBounds(x: number, y: number, halfW: number): { x: number; y: number } {
  return {
    x: clamp(x, TOPDOWN_BOUNDS.minX + halfW, TOPDOWN_BOUNDS.maxX - halfW),
    y: clamp(y, TOPDOWN_BOUNDS.minY, TOPDOWN_BOUNDS.maxY),
  };
}

/** Joystick / keyboard intent as a vector with length <= 1. */
export function readMoveVector(input: InputState): { x: number; y: number } {
  let x: number;
  let y: number;
  if (input.controlActive && Math.hypot(input.controlAxisX, input.controlAxisY) > 0.001) {
    x = input.controlAxisX;
    y = input.controlAxisY;
  } else {
    x = (input.keyboardRight ? 1 : 0) - (input.keyboardLeft ? 1 : 0);
    y = (input.keyboardDownHeld ? 1 : 0) - (input.keyboardUp ? 1 : 0);
  }
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

export interface TopDownPlayerParams {
  getRunSpeed: () => number;
  baseRunSpeed: number;
  /** Where an in-flight charge is heading, if any. */
  dashTarget: { x: number; y: number } | null;
}

export function stepTopDownPlayer(
  pl: PlayerState,
  input: InputState,
  params: TopDownPlayerParams,
  delta: number,
): void {
  // Jump and drop have no meaning top-down; swallow the presses.
  pl.jumpPressed = false;
  pl.dropPressed = false;
  pl.jumping = false;
  pl.dropThroughActive = false;
  pl.onFloor = true;

  if (pl.dashLeft > 0) {
    pl.dashLeft -= delta;
    let dx: number = pl.facing;
    let dy = 0;
    if (params.dashTarget) {
      const tx = params.dashTarget.x - pl.x;
      const ty = params.dashTarget.y - pl.y;
      const len = Math.hypot(tx, ty);
      if (len > 0.5) {
        dx = tx / len;
        dy = ty / len;
      } else {
        dx = 0;
      }
    }
    pl.vx = dx * pl.dashSpeed;
    pl.vy = dy * pl.dashSpeed;
    const p = clampToBounds(pl.x + pl.vx * delta, pl.y + pl.vy * delta, PLAYER_HALF_W);
    pl.x = p.x;
    pl.y = p.y;
    stepAnim(pl.anim, delta, pl.dashSpeed, 0, true, pl.facing, params.baseRunSpeed);
    return;
  }

  const move = readMoveVector(input);
  const runSpeed = params.getRunSpeed();
  const moving = !pl.movementLocked && Math.hypot(move.x, move.y) > 0.01;
  const goalVx = moving ? move.x * runSpeed : 0;
  const goalVy = moving ? move.y * runSpeed : 0;
  const rate = (moving ? TD_ACCEL : TD_FRICTION) * delta;
  pl.vx = moveToward(pl.vx, goalVx, rate);
  pl.vy = moveToward(pl.vy, goalVy, rate);
  if (moving && Math.abs(move.x) > 0.05) pl.facing = move.x > 0 ? 1 : -1;

  const nx = pl.x + pl.vx * delta;
  const ny = pl.y + pl.vy * delta;
  const p = clampToBounds(nx, ny, PLAYER_HALF_W);
  if (p.x !== nx) pl.vx = 0;
  if (p.y !== ny) pl.vy = 0;
  pl.x = p.x;
  pl.y = p.y;

  stepAnim(pl.anim, delta, Math.hypot(pl.vx, pl.vy), 0, true, pl.facing, runSpeed);
}

// --- Enemies -----------------------------------------------------------------

/** Accelerate an enemy toward a 2D direction (unit or zero) at `speed`. */
export function steerEnemy(
  e: InternalEnemy,
  dirX: number,
  dirY: number,
  delta: number,
  speed: number,
): void {
  const rate = TD_ENEMY_ACCEL * delta;
  e.vx = moveToward(e.vx, dirX * speed, rate);
  e.vy = moveToward(e.vy, dirY * speed, rate);
  if (Math.abs(dirX) > 0.05) e.facing = dirX > 0 ? 1 : -1;
}

export function brakeEnemy(e: InternalEnemy, delta: number): void {
  steerEnemy(e, 0, 0, delta, 0);
}

/** Melee: close the distance. Ranged: hold between keepMin and keepMax. */
export function chaseEnemyTopDown(
  e: InternalEnemy,
  pl: PlayerState,
  delta: number,
  effSpeed: number,
  ranged: boolean,
): void {
  const dx = pl.x - e.x;
  const dy = pl.y - e.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) {
    brakeEnemy(e, delta);
    return;
  }
  const ux = dx / dist;
  const uy = dy / dist;
  if (ranged) {
    if (dist < e.keepMin) steerEnemy(e, -ux, -uy, delta, effSpeed * 0.78);
    else if (dist > e.keepMax) steerEnemy(e, ux, uy, delta, effSpeed);
    else {
      brakeEnemy(e, delta);
      if (Math.abs(dx) > 4) e.facing = dx > 0 ? 1 : -1;
    }
    return;
  }
  steerEnemy(e, ux, uy, delta, effSpeed);
}

/**
 * Push overlapping living enemies apart so a swarm forms a crowd instead of a
 * single stacked sprite. O(n^2) for now; a spatial grid replaces it later.
 */
export function separateEnemies(enemies: InternalEnemy[]): void {
  const r = TD_SEPARATION_RADIUS;
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (a.dead || a.behavior === 'stationary_dummy') continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (b.dead || b.behavior === 'stationary_dummy') continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d >= r) continue;
      if (d < 0.001) {
        // Deterministic nudge for exact overlaps.
        dx = i % 2 === 0 ? 1 : -1;
        dy = 0;
        d = 1;
      }
      const push = ((r - d) * 0.5 * TD_SEPARATION_STRENGTH) / d;
      a.x -= dx * push;
      a.y -= dy * push;
      b.x += dx * push;
      b.y += dy * push;
    }
  }
  for (const e of enemies) {
    if (e.dead) continue;
    const p = clampToBounds(e.x, e.y, ENEMY_HALF_W);
    e.x = p.x;
    e.y = p.y;
  }
}

/** Integrate one enemy's velocity inside the arena. */
export function moveEnemyTopDown(e: InternalEnemy, delta: number): void {
  const nx = e.x + e.vx * delta;
  const ny = e.y + e.vy * delta;
  const p = clampToBounds(nx, ny, ENEMY_HALF_W);
  if (p.x !== nx) e.vx = 0;
  if (p.y !== ny) e.vy = 0;
  e.x = p.x;
  e.y = p.y;
  e.onFloor = true;
  e.dropLeft = 0;
}

/** Where a charge should land next to a target: 52px short of it, on our side. */
export function chargeLandingTopDown(
  pl: PlayerState,
  target: InternalEnemy,
): { x: number; y: number } {
  const dx = pl.x - target.x;
  const dy = pl.y - target.y;
  const d = Math.hypot(dx, dy);
  const ux = d > 0.001 ? dx / d : pl.x > target.x ? 1 : -1;
  const uy = d > 0.001 ? dy / d : 0;
  return clampToBounds(target.x + ux * 52, target.y + uy * 52, PLAYER_HALF_W);
}
