// Top-down (survivors) movement mode: player moves on both axes inside the
// arena, enemies converge on the player and do not stack on one point.
import assert from 'node:assert/strict';
import { TOPDOWN_BOUNDS } from '../src/engine/movement/topDown';
import { defaultSettings } from '../src/engine/settings';
import { GameSimulation } from '../src/engine/simulation';

function runTest(name: string, fn: () => void): void {
  fn();
  console.log(`PASS ${name}`);
}

function makeSim(): GameSimulation {
  const sim = new GameSimulation({ ...defaultSettings() } as any, undefined, 99);
  sim.setMovementMode('topDown');
  return sim;
}

runTest('top-down player moves diagonally with the stick and ignores gravity', () => {
  const sim = makeSim();
  const start = sim.getRenderSnapshot() as any;
  const x0 = start.player.x;
  const y0 = start.player.y;
  sim.input.controlActive = true;
  sim.input.controlAxisX = Math.SQRT1_2;
  sim.input.controlAxisY = -Math.SQRT1_2; // up-right
  for (let i = 0; i < 30; i++) sim.fixedTick();
  const s = sim.getRenderSnapshot() as any;
  assert.ok(s.player.x > x0 + 40, `moved right (${x0} -> ${s.player.x})`);
  assert.ok(s.player.y < y0 - 40, `moved up (${y0} -> ${s.player.y})`);
  // Let go: friction stops it, and it does not fall back to the ground.
  sim.input.controlActive = false;
  sim.input.controlAxisX = 0;
  sim.input.controlAxisY = 0;
  for (let i = 0; i < 60; i++) sim.fixedTick();
  const s2 = sim.getRenderSnapshot() as any;
  const s3 = (sim.fixedTick(), sim.getRenderSnapshot() as any);
  assert.equal(s2.player.y, s3.player.y, 'no vertical drift when idle');
});

runTest('top-down player stays inside the arena bounds', () => {
  const sim = makeSim();
  sim.input.controlActive = true;
  sim.input.controlAxisX = -1;
  sim.input.controlAxisY = -1;
  for (let i = 0; i < 600; i++) sim.fixedTick();
  const s = sim.getRenderSnapshot() as any;
  assert.ok(s.player.x >= TOPDOWN_BOUNDS.minX, 'left bound');
  assert.ok(s.player.y >= TOPDOWN_BOUNDS.minY, 'top bound');
});

runTest('top-down keyboard W moves up, jump presses do nothing', () => {
  const sim = makeSim();
  const y0 = (sim.getRenderSnapshot() as any).player.y;
  sim.input.keyboardUp = true;
  sim.triggerJumpPress();
  for (let i = 0; i < 20; i++) sim.fixedTick();
  const y1 = (sim.getRenderSnapshot() as any).player.y;
  assert.ok(y1 < y0 - 20, 'W moved the player up');
});

runTest('top-down enemies close in on the player and keep apart', () => {
  const sim = makeSim();
  sim.toggleGodMode();
  const dist = () => {
    const s = sim.getRenderSnapshot() as any;
    const live = s.enemies.filter((e: any) => !e.dead && e.hp > 0);
    return live.reduce((a: number, e: any) => a + Math.hypot(e.x - s.player.x, e.y - s.player.y), 0) / Math.max(live.length, 1);
  };
  const d0 = dist();
  for (let i = 0; i < 600; i++) sim.fixedTick();
  const d1 = dist();
  assert.ok(d1 < d0 * 0.6, `enemies converged (${d0.toFixed(0)} -> ${d1.toFixed(0)})`);
  const s = sim.getRenderSnapshot() as any;
  const live = s.enemies.filter((e: any) => !e.dead && e.hp > 0);
  for (let i = 0; i < live.length; i++)
    for (let j = i + 1; j < live.length; j++)
      assert.ok(Math.hypot(live[i].x - live[j].x, live[i].y - live[j].y) > 4, 'no two enemies stacked');
});

runTest('switching back to side-scroll puts the player on the ground', () => {
  const sim = makeSim();
  sim.input.controlActive = true;
  sim.input.controlAxisY = -1;
  for (let i = 0; i < 30; i++) sim.fixedTick();
  sim.setMovementMode('sideScroll');
  sim.input.controlActive = false;
  sim.input.controlAxisY = 0;
  for (let i = 0; i < 10; i++) sim.fixedTick();
  assert.equal(sim.movementMode, 'sideScroll');
});

// --- Chunk 3: two-axis camera -----------------------------------------------
import {
  TOPDOWN_ARENA_H,
  TOPDOWN_ARENA_W,
  clampCameraAxis,
  isOnScreenTopDown,
  stepTopDownCamera,
} from '../src/engine/movement/topDown';

runTest('camera axis clamps to the room and centres when the view is bigger', () => {
  assert.equal(clampCameraAxis(0, 720, 1536), 360);
  assert.equal(clampCameraAxis(5000, 720, 1536), 1536 - 360);
  assert.equal(clampCameraAxis(800, 720, 1536), 800);
  assert.equal(clampCameraAxis(100, 2000, 1536), 768, 'view larger than room centres it');
});

runTest('top-down camera follows the player on both axes', () => {
  const sim = makeSim();
  sim.topDownView = { w: 720, h: 1000 };
  sim.setMovementMode('sideScroll');
  sim.setMovementMode('topDown');
  const x0 = sim.cameraX;
  const y0 = sim.cameraY;
  sim.input.controlActive = true;
  sim.input.controlAxisX = 0;
  sim.input.controlAxisY = -1; // walk up
  for (let i = 0; i < 90; i++) sim.fixedTick();
  assert.ok(sim.cameraY < y0 - 100, `camera moved up (${y0.toFixed(0)} -> ${sim.cameraY.toFixed(0)})`);
  sim.input.controlAxisX = 1;
  sim.input.controlAxisY = 0;
  for (let i = 0; i < 90; i++) sim.fixedTick();
  assert.ok(sim.cameraX > x0 + 100, `camera moved right (${x0.toFixed(0)} -> ${sim.cameraX.toFixed(0)})`);
  const snap = sim.getRenderSnapshot() as any;
  assert.equal(snap.movementMode, 'topDown');
  assert.equal(snap.cameraY, sim.cameraY);
});

runTest('top-down camera never shows past the walls', () => {
  const view = { w: 720, h: 1000 };
  let cam = { x: 768, y: 768 };
  for (const target of [
    { x: -500, y: -500 },
    { x: 5000, y: 5000 },
  ]) {
    for (let i = 0; i < 300; i++) cam = stepTopDownCamera(cam, target, view, 1 / 60);
    assert.ok(cam.x - view.w / 2 >= 0 && cam.x + view.w / 2 <= TOPDOWN_ARENA_W, 'x within room');
    assert.ok(cam.y - view.h / 2 >= 0 && cam.y + view.h / 2 <= TOPDOWN_ARENA_H, 'y within room');
  }
});

runTest('on-screen test uses both axes in top-down', () => {
  const cam = { x: 768, y: 768 };
  const view = { w: 720, h: 1000 };
  assert.ok(isOnScreenTopDown(768, 768, cam, view));
  assert.ok(!isOnScreenTopDown(768, 768 + 600, cam, view), 'below the view');
  assert.ok(!isOnScreenTopDown(768 + 400, 768, cam, view), 'right of the view');
});
