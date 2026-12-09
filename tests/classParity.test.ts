// Chunk 1 guard: the ClassDefinition migration must not change gameplay.
// Runs each class for 90 simulated seconds on fixed seeds and compares a
// fingerprint with the one captured before the migration.
import assert from 'node:assert/strict';
import { SurvivorsSim, STEP } from '../src/survivors/engine/sim';
import { CLASSES } from '../src/survivors/data/index';
import golden from './fixtures/classParity.json';

export function fingerprint(classId: string, seed: number) {
  const sim = new SurvivorsSim({ classId: classId as any, seed });
  const n = Math.round(90 / STEP);
  for (let i = 0; i < n; i++) {
    sim.step();
    if (sim.state === 'levelup') sim.choose(0);
    if (sim.state === 'dead' || sim.state === 'won') break;
  }
  return {
    state: sim.state,
    time: +sim.time.toFixed(4),
    hp: +sim.hp.toFixed(3),
    maxHp: sim.maxHp,
    px: +sim.px.toFixed(3),
    py: +sim.py.toFixed(3),
    kills: sim.stats.kills,
    damageDealt: Math.round(sim.stats.damageDealt),
    abilities: sim.abilities.map((a) => `${a.def.id}:${a.level}`),
    synergies: [...sim.synergies].sort(),
    enemies: sim.enemies.length,
  };
}

const ids = Object.keys(CLASSES);
const out: Record<string, unknown> = {};
for (const id of ids) for (const seed of [1, 7, 42]) out[`${id}/${seed}`] = fingerprint(id, seed);

if (process.env.WRITE_GOLDEN) {
  console.log(JSON.stringify(out, null, 2));
} else {
  for (const k of Object.keys(golden)) assert.deepEqual(out[k], (golden as any)[k], k);
  console.log(`PASS class parity: ${Object.keys(golden).length} seeded runs identical to pre-migration`);
}
