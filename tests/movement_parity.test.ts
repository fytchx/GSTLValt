// Scripted 40-second run through the full simulation; prints a hash of every
// player/enemy position so refactors can prove zero gameplay change.
import { createHash } from 'node:crypto';
import { defaultSettings } from '../src/engine/settings';
import { GameSimulation } from '../src/engine/simulation';

const sim = new GameSimulation({ ...defaultSettings() } as any, undefined, 1234);
const h = createHash('sha256');
for (let t = 0; t < 2400; t++) {
  const phase = Math.floor(t / 120) % 4;
  sim.input.keyboardRight = phase === 0 || phase === 3;
  sim.input.keyboardLeft = phase === 1;
  if (t % 90 === 10) sim.triggerJumpPress();
  sim.input.keyboardJumpHeld = t % 90 < 25;
  if (t % 300 === 150) sim.triggerDropPress();
  if (t % 200 === 50) sim.tryActivate(t % 3);
  sim.fixedTick();
  const s = sim.getRenderSnapshot() as any;
  const p = s.player ?? s.players?.[0];
  h.update(JSON.stringify([p?.x, p?.y, (s.enemies ?? []).map((e: any) => [e.x, e.y, e.hp])]));
}
const end = sim.getRenderSnapshot() as any;
// console.log('end player', JSON.stringify(end.player ? [end.player.x, end.player.y] : Object.keys(end)), 'enemies', (end.enemies ?? []).length);
const digest = h.digest('hex');
// Update this only when a change is MEANT to alter side-scroll gameplay.
const EXPECTED = 'dedc77cf8d448a0c408e053f18a0a6894b0445bf46fab147856fd339fa8e89b6';
if (digest !== EXPECTED) {
  console.error('FAIL movement parity: ' + digest);
  process.exit(1);
}
console.log('PASS side-scroll movement parity (40s scripted run)');
