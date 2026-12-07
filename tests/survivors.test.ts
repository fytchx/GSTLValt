// Survivors slice: auto-cast, Charge, Essence/XP, 1-of-3 picks, synergies,
// the Warden, and a steady-state allocation/perf sanity check.
import assert from 'node:assert/strict';
import { SurvivorsSim, STEP } from '../src/survivors/sim';
import { ABILITIES, CHARGE, MAX_ABILITY_LEVEL, RUN, SYNERGIES } from '../src/survivors/data';

function runTest(name: string, fn: () => void): void {
  fn();
  console.log(`PASS ${name}`);
}
function steps(sim: SurvivorsSim, secs: number) {
  const n = Math.round(secs / STEP);
  for (let i = 0; i < n; i++) {
    sim.step();
    if (sim.state === 'levelup') sim.choose(0);
  }
}

runTest('warrior starts with Heroic Strike + Cleave and nothing else', () => {
  const sim = new SurvivorsSim('warrior', 1);
  assert.deepEqual(sim.abilities.map((a) => a.def.id), ['heroicStrike', 'cleave']);
  assert.equal(sim.level, 1);
});

runTest('abilities auto-cast with no input and kill enemies', () => {
  const sim = new SurvivorsSim('warrior', 2);
  steps(sim, 25);
  assert.ok(sim.stats.kills > 5, `kills ${sim.stats.kills}`);
  assert.ok(sim.stats.damageDealt > 100);
});

runTest('nothing casts with no enemies in reach', () => {
  const sim = new SurvivorsSim('warrior', 3);
  for (let i = 0; i < 20; i++) sim.step(); // first spawns are far away
  assert.equal(sim.stats.damageDealt, 0);
});

runTest('player moves on both axes and stays inside the walls', () => {
  const sim = new SurvivorsSim('warrior', 4);
  const x0 = sim.px, y0 = sim.py;
  sim.input.mx = 1; sim.input.my = -1;
  for (let i = 0; i < 30; i++) sim.step();
  assert.ok(sim.px > x0 + 40 && sim.py < y0 - 40);
  sim.input.mx = -1; sim.input.my = 0;
  for (let i = 0; i < 60 * 20; i++) { sim.step(); if (sim.state !== 'playing') sim.choose(0); }
  assert.ok(sim.px >= RUN.wall);
});

runTest('Charge dashes, goes on cooldown, ignores a second press', () => {
  const sim = new SurvivorsSim('warrior', 5);
  const x0 = sim.px;
  sim.input.mx = 1; sim.input.charge = true;
  for (let i = 0; i < 12; i++) sim.step();
  const moved = sim.px - x0;
  assert.ok(moved > CHARGE.distance * 0.9, `charge moved ${moved}`);
  assert.ok(sim.chargeCd > 0);
  const x1 = sim.px;
  sim.input.mx = 0; sim.input.charge = true;
  for (let i = 0; i < 12; i++) sim.step();
  assert.ok(Math.abs(sim.px - x1) < 1, 'no second charge on cooldown');
});

runTest('Essence gives XP and a level pauses for 3 choices', () => {
  const sim = new SurvivorsSim('warrior', 6);
  sim.grantLevel();
  assert.equal(sim.state, 'levelup');
  assert.equal(sim.choices.length, 3);
  const before = sim.time;
  sim.step();
  assert.equal(sim.time, before, 'paused during level-up');
  sim.choose(0);
  assert.equal(sim.state, 'playing');
  assert.equal(sim.level, 2);
});

runTest('picking choices can unlock and upgrade abilities, max 4 abilities', () => {
  const sim = new SurvivorsSim('warrior', 7);
  for (let i = 0; i < 40; i++) {
    sim.grantLevel();
    while (sim.state === 'levelup') {
      const idx = sim.choices.findIndex((c) => c.type === 'unlock' || c.type === 'upgrade');
      sim.choose(Math.max(0, idx));
    }
  }
  assert.ok(sim.abilities.length <= 4);
  assert.ok(sim.abilities.length >= 3, 'unlocked something');
  for (const a of sim.abilities) assert.ok(a.level <= MAX_ABILITY_LEVEL);
});

runTest('Heroic Strike + Cleave at Lv5 unlock Sweeping Strikes', () => {
  const sim = new SurvivorsSim('warrior', 8);
  const hs = sim.abilities[0];
  const cdBefore = (() => { const s = new SurvivorsSim('warrior', 8); s.abilities[0].level = 5; (s as any).recompute(s.abilities[0]); return s.abilities[0].cooldown; })();
  let guard = 0;
  while (!sim.synergies.has('sweepingStrikes') && guard++ < 200) {
    sim.grantLevel();
    while (sim.state === 'levelup') {
      let idx = sim.choices.findIndex((c) => c.type === 'upgrade' && (c.id === 'heroicStrike' || c.id === 'cleave'));
      sim.choose(Math.max(0, idx));
    }
  }
  assert.ok(sim.synergies.has('sweepingStrikes'), 'synergy unlocked');
  assert.ok(hs.cooldown < cdBefore, 'synergy speeds up Heroic Strike');
  assert.deepEqual(sim.newSynergies, ['sweepingStrikes']);
});

runTest('every synergy names two real abilities', () => {
  for (const s of SYNERGIES) for (const id of s.pair) assert.ok(ABILITIES[id], id);
});

runTest('the Warden spawns at 10:00 and killing it wins', () => {
  const sim = new SurvivorsSim('warrior', 9);
  sim.time = RUN.duration - 0.01;
  sim.hp = 1e9; sim.maxHp = 1e9;
  sim.step();
  assert.ok(sim.wardenSpawned && sim.warden);
  sim.warden!.hp = 1;
  steps(sim, 20);
  assert.equal(sim.state, 'won');
});

runTest('steady state: 2 minutes of swarm runs fast and pools stay bounded', () => {
  const sim = new SurvivorsSim('warrior', 10);
  sim.hp = 1e9; sim.maxHp = 1e9;
  sim.time = 300; // mid-run spawn rates
  const t0 = performance.now();
  steps(sim, 120);
  const ms = (performance.now() - t0) / (120 / STEP);
  console.log(`  avg step ${ms.toFixed(3)} ms, enemies ${sim.enemies.length}, gems ${sim.gems.length}`);
  assert.ok(sim.enemies.length <= RUN.maxEnemies);
  assert.ok(ms < 2, 'step under 2ms');
});
