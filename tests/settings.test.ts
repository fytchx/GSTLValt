// Settings: joystick maths and value clamping.
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, getSettings, setSettings, resetSettings, stickVector } from '../src/survivors/settings';

let failed = 0;
function runTest(name: string, fn: () => void): void {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}: ${(e as Error).message}`);
  }
}

const base = { deadzone: 0.1, stickSize: 50, fullSpeed: false };

runTest('inside the dead zone does nothing', () => {
  assert.deepEqual(stickVector(4, 0, base), [0, 0]);
});
runTest('movement ramps from 0 at the dead-zone edge to 1 at the rim', () => {
  const [x0] = stickVector(5.5, 0, base);
  assert.ok(x0 > 0 && x0 < 0.05);
  const [x1] = stickVector(50, 0, base);
  assert.equal(x1, 1);
  const [x2] = stickVector(200, 0, base);
  assert.equal(x2, 1);
});
runTest('zero dead zone responds to tiny pushes', () => {
  const [x] = stickVector(1, 0, { ...base, deadzone: 0 });
  assert.ok(x > 0);
});
runTest('always full speed', () => {
  const [, y] = stickVector(0, 10, { ...base, fullSpeed: true });
  assert.equal(y, 1);
});
runTest('settings clamp bad values and reset', () => {
  setSettings({ deadzone: 5, stickSize: -3, quality: 'ultra' as never });
  const s = getSettings();
  assert.equal(s.deadzone, 0.3);
  assert.equal(s.stickSize, 36);
  assert.equal(s.quality, DEFAULT_SETTINGS.quality);
  resetSettings();
  assert.deepEqual(getSettings(), DEFAULT_SETTINGS);
});

if (failed) process.exit(1);
