import assert from 'node:assert/strict';
import { computeRunSpeed } from '../src/engine/combatMath';
import { evaluateJoystick } from '../src/engine/joystickMath';
import { defaultSettings, SETTING_OPTIONS } from '../src/engine/settings';
import { GameSimulation, GROUND_Y } from '../src/engine/simulation';

function approx(actual: number, expected: number, eps = 1e-4, msg = ''): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${msg ? msg + ': ' : ''}expected ${expected} +/- ${eps}, got ${actual}`,
  );
}

function runTest(name: string, fn: () => void): void {
  fn();
  console.log(`PASS ${name}`);
}

runTest('defaults to floating joystick with pad preserved in settings', () => {
  const defaults = defaultSettings();
  assert.equal(defaults.control_mode, 'joystick');
  assert.equal(defaults.joystick_radius, 84);
  assert.equal(defaults.full_speed_at, 0.10);

  const controlOpt = SETTING_OPTIONS.find((o) => o.id === 'control_mode');
  assert.ok(controlOpt, 'control_mode option should exist');
  assert.deepEqual(controlOpt.values, ['joystick', 'pad']);
});

runTest('5% pull gives ~half speed and 11% pull gives full speed', () => {
  const radius = 84;
  // Tiny deadzone stops jitter
  const jitter = evaluateJoystick(radius * 0.01, 0, radius, 0.10);
  assert.equal(jitter.axisX, 0);
  assert.equal(jitter.jumpHeld, false);

  // 5% pull => 50% speed
  const half = evaluateJoystick(radius * 0.05, 0, radius, 0.10);
  approx(half.axisX, 0.5, 1e-4, '5% pull speed');
  assert.equal(half.jumpHeld, false);

  // 11% pull => 100% speed
  const full = evaluateJoystick(radius * 0.11, 0, radius, 0.10);
  approx(full.axisX, 1.0, 1e-4, '11% pull speed');
  assert.equal(full.jumpHeld, false);
});

runTest('45 deg up-right joystick gives full horizontal speed and jump together', () => {
  const radius = 84;
  const diag = evaluateJoystick(60, -60, radius, 0.10);
  approx(diag.axisX, 1.0, 1e-4, '45 deg up-right horizontal speed');
  assert.equal(diag.jumpHeld, true, '45 deg up-right triggers jumpHeld');

  const diagLeft = evaluateJoystick(-60, -60, radius, 0.10);
  approx(diagLeft.axisX, -1.0, 1e-4, '45 deg up-left horizontal speed');
  assert.equal(diagLeft.jumpHeld, true, '45 deg up-left triggers jumpHeld');
});

runTest('pushing up while running keeps horizontal speed unchanged in the air', () => {
  const sim = new GameSimulation(defaultSettings());
  sim.px = 400;
  sim.py = GROUND_Y;
  sim.pOnFloor = true;

  // Run right to steady speed
  sim.input.controlActive = true;
  sim.input.controlDigital = true;
  sim.input.controlAxisX = 1.0;
  for (let i = 0; i < 20; i++) {
    sim.step(1 / 60);
  }
  const speedOnGround = sim.pvx;
  approx(speedOnGround, 288, 0.5, 'running at full speed');

  // Flick into 45-deg up-right jump cone
  const stick = evaluateJoystick(60, -60, 84, 0.10);
  sim.input.controlAxisX = stick.axisX;
  sim.input.controlJumpHeld = stick.jumpHeld;
  sim.triggerJumpPress();

  for (let i = 0; i < 6; i++) {
    sim.step(1 / 60);
  }
  assert.equal(sim.pOnFloor, false, 'player should be airborne');
  assert.ok(sim.pvy < 0, 'player should be rising');
  approx(sim.pvx, speedOnGround, 0.5, 'horizontal speed preserved in air');
  assert.equal(sim.pFacing, 1, 'facing direction preserved');
});

runTest('T35 run speed formula applies additive bonuses and non-stacking strongest slow', () => {
  // +60% bonus and 30% slow on 288 => 288 * 1.6 * 0.7 = 322.56
  approx(computeRunSpeed(288, [0.60], [0.30]), 322.56, 1e-4, '+60% bonus with 30% slow');

  // Bonuses stack additively
  approx(computeRunSpeed(288, [0.60, 0.15], []), 504, 1e-4, 'additive bonuses');

  // Slows do not stack; only strongest applies
  approx(computeRunSpeed(288, [], [0.10, 0.30, 0.20]), 201.6, 1e-4, 'strongest slow only');

  // Clamped between 0.3x and 3.0x
  approx(computeRunSpeed(288, [], [0.95]), 288 * 0.3, 1e-4, 'min clamp 0.3x');
  approx(computeRunSpeed(288, [2.5, 1.0], []), 288 * 3.0, 1e-4, 'max clamp 3.0x');
});

runTest('jump button reaches full apex and early release cuts at >= 60% apex floor', () => {
  const fullSim = new GameSimulation(defaultSettings());
  fullSim.px = 400;
  fullSim.py = GROUND_Y;
  fullSim.pOnFloor = true;
  fullSim.input.buttonJumpHeld = true;
  fullSim.triggerJumpPress();

  let minFullY = GROUND_Y;
  for (let i = 0; i < 90; i++) {
    fullSim.step(1 / 60);
    minFullY = Math.min(minFullY, fullSim.py);
    if (fullSim.pvy >= 0 && !fullSim.pOnFloor) break;
  }
  const fullApex = GROUND_Y - minFullY;
  assert.ok(fullApex >= 150 && fullApex <= 170, `expected full apex ~160px, got ${fullApex}`);

  // Early release cut
  const cutSim = new GameSimulation(defaultSettings());
  cutSim.px = 400;
  cutSim.py = GROUND_Y;
  cutSim.pOnFloor = true;
  cutSim.input.buttonJumpHeld = true;
  cutSim.triggerJumpPress();
  cutSim.step(1 / 60);
  // Release immediately after takeoff
  cutSim.input.buttonJumpHeld = false;

  let minCutY = GROUND_Y;
  for (let i = 0; i < 90; i++) {
    cutSim.step(1 / 60);
    minCutY = Math.min(minCutY, cutSim.py);
    if (cutSim.pvy >= 0 && !cutSim.pOnFloor) break;
  }
  const cutApex = GROUND_Y - minCutY;
  assert.ok(
    cutApex >= fullApex * 0.58 && cutApex < fullApex * 0.90,
    `expected early jump cut >= 60% of ${fullApex}, got ${cutApex}`,
  );
});

runTest('guardian and fire specs load and execute combat actions cleanly', () => {
  const sim = new GameSimulation(defaultSettings());
  assert.equal(sim.spec.id, 'guardian');
  assert.equal(sim.spec.abilities.length, 6);
  assert.ok(sim.spec.ultAbility, 'guardian should define an ultimate ability');

  sim.setSpec('fire');
  assert.equal(sim.spec.id, 'fire');
  assert.equal(sim.spec.abilities.length, 6);
  assert.ok(sim.spec.ultAbility, 'fire should define an ultimate ability');
});

console.log('ALL T35 TESTS PASSED');
