// Survivors: classes, 2-of-3 starters, auto-cast, movement abilities,
// Essence/XP, 1-of-3 drafts, every Lv5 synergy, the Warden, perf + caps,
// and statCalc aggregation.
import assert from 'node:assert/strict';
import { SurvivorsSim, STEP } from '../src/survivors/engine/sim';
import { ABILITIES, CLASSES, MAX_ABILITY_LEVEL, MOVEMENT, RUN, SYNERGIES, synergyForPair } from '../src/survivors/data/index';
import { computeRunStats } from '../src/survivors/engine/statCalc';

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
/** Put a few thralls right next to the player. */
function crowd(sim: SurvivorsSim, n = 6, dist = 60) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    sim.spawnEnemy('thrall', sim.px + Math.cos(a) * dist, sim.py + Math.sin(a) * dist);
  }
}

runTest('both classes define 3 starters, a movement ability and 3 core synergies', () => {
  for (const cls of Object.values(CLASSES)) {
    assert.equal(cls.starters.length, 3);
    assert.ok(MOVEMENT[cls.movement]);
    for (const id of [...cls.starters, ...cls.extras]) assert.ok(ABILITIES[id], id);
    const pairs = [[0, 1], [0, 2], [1, 2]];
    for (const [i, j] of pairs) assert.ok(synergyForPair(cls.starters[i], cls.starters[j]), `${cls.id} ${i}+${j}`);
  }
  for (const s of SYNERGIES) for (const id of s.pair) assert.ok(ABILITIES[id], id);
});

runTest('2-of-3 starter selection: chosen pair owned, third goes to the draft pool', () => {
  for (const cls of Object.values(CLASSES)) {
    const pick = [cls.starters[1], cls.starters[2]];
    const sim = new SurvivorsSim({ classId: cls.id, starters: pick, seed: 1 });
    assert.deepEqual(sim.abilities.map((a) => a.def.id), pick);
    assert.ok(sim.draftPool().includes(cls.starters[0]));
    for (const e of cls.extras) assert.ok(sim.draftPool().includes(e));
  }
  // invalid picks fall back to the first two
  const bad = new SurvivorsSim({ classId: 'mage', starters: ['heroicStrike', 'cleave'] });
  assert.deepEqual(bad.abilities.map((a) => a.def.id), CLASSES.mage.starters.slice(0, 2));
});

runTest('stats: Warrior 240 HP / 18% def, Mage 180 HP / 8% def; defense reduces damage', () => {
  const w = new SurvivorsSim({ classId: 'warrior' });
  const m = new SurvivorsSim({ classId: 'mage' });
  assert.equal(w.maxHp, 240);
  assert.equal(m.maxHp, 180);
  w.spawnEnemy('thrall', w.px + 5, w.py);
  w.step();
  assert.ok(Math.abs(w.maxHp - w.hp - 5 * 0.82) < 0.2, `took ${w.maxHp - w.hp}`);
});

runTest('statCalc aggregates class base + bonuses', () => {
  const s = computeRunStats(CLASSES.warrior, { haste: 0.1, maxHp: 30 }, { haste: 0.05, defense: 0.9 });
  assert.equal(s.maxHp, 270);
  assert.ok(Math.abs(s.haste - 0.15) < 1e-9);
  assert.equal(s.defense, 0.75, 'defense capped');
});

for (const classId of ['warrior', 'mage'] as const) {
  const cls = CLASSES[classId];
  const pairs = [[0, 1], [0, 2], [1, 2]];
  for (const [i, j] of pairs) {
    runTest(`${classId}: ${cls.starters[i]} + ${cls.starters[j]} auto-cast and kill with no input`, () => {
      const sim = new SurvivorsSim({ classId, starters: [cls.starters[i], cls.starters[j]], seed: 3 + i + j });
      steps(sim, 30);
      assert.ok(sim.stats.kills > 5, `kills ${sim.stats.kills}`);
    });
  }
}

runTest('every draft ability casts and deals damage', () => {
  for (const cls of Object.values(CLASSES)) {
    for (const id of cls.extras) {
      const sim = new SurvivorsSim({ classId: cls.id, seed: 5 });
      sim.abilities.length = 0; // isolate the ability under test
      sim.setAbilityLevel(id, 1);
      crowd(sim, 8, 70);
      sim.input.mx = 0.3; // Pyre Trail needs movement
      for (let i = 0; i < 180; i++) sim.step();
      assert.ok(sim.stats.damageDealt > 0, `${id} dealt no damage`);
    }
  }
});

runTest('Charge dashes 230px, invulnerable, on cooldown', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 5 });
  const x0 = sim.px;
  sim.input.mx = 1;
  sim.input.dash = true;
  sim.step();
  assert.ok(sim.invuln > 0);
  for (let i = 0; i < 11; i++) sim.step();
  assert.ok(sim.px - x0 > 230 * 0.9);
  const x1 = sim.px;
  sim.input.mx = 0;
  sim.input.dash = true;
  for (let i = 0; i < 12; i++) sim.step();
  assert.ok(Math.abs(sim.px - x1) < 1);
});

runTest('Blink warps 190px instantly and chills foes at the origin', () => {
  const sim = new SurvivorsSim({ classId: 'mage', seed: 5 });
  const e = sim.spawnEnemy('thrall', sim.px + 20, sim.py);
  const x0 = sim.px;
  sim.input.mx = -1;
  sim.input.dash = true;
  sim.step();
  assert.ok(Math.abs(x0 - sim.px - 190) < 4, `blinked ${x0 - sim.px}`);
  assert.ok(e.chill > 0 && e.hp < e.maxHp);
  assert.ok(sim.dashCd > 4);
});

runTest('Essence gives XP and a level pauses for 3 choices; reroll redraws', () => {
  const sim = new SurvivorsSim({ seed: 6 });
  sim.grantLevel();
  assert.equal(sim.state, 'levelup');
  assert.equal(sim.choices.length, 3);
  const t = sim.time;
  sim.step();
  assert.equal(sim.time, t, 'paused');
  assert.equal(sim.reroll(), false, 'no rerolls by default');
  sim.rerolls = 1;
  assert.equal(sim.reroll(), true);
  sim.choose(0);
  assert.equal(sim.state, 'playing');
});

runTest('max 4 abilities, Lv5 cap', () => {
  const sim = new SurvivorsSim({ classId: 'mage', seed: 7 });
  for (let i = 0; i < 60; i++) {
    sim.grantLevel();
    while (sim.state === 'levelup') {
      const idx = sim.choices.findIndex((c) => c.type === 'unlock' || c.type === 'upgrade');
      sim.choose(Math.max(0, idx));
    }
  }
  assert.equal(sim.abilities.length, 4);
  for (const a of sim.abilities) assert.ok(a.level <= MAX_ABILITY_LEVEL);
});

runTest('draft flags and always offers a synergy-completing pick', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', starters: ['heroicStrike', 'cleave'], seed: 8 });
  sim.setAbilityLevel('heroicStrike', 5);
  sim.setAbilityLevel('cleave', 4);
  for (let k = 0; k < 10; k++) {
    sim.grantLevel();
    const c = sim.choices.find((x) => x.completesSynergy);
    assert.ok(c, 'completing pick offered');
    assert.equal(c!.completesSynergy, 'Sweeping Strikes');
    sim.choose(sim.choices.findIndex((x) => x !== c));
  }
});

// Every synergy: reaches Lv5+Lv5 -> unlocked, and its effect does something
// measurable compared with the same build without it.
for (const s of SYNERGIES) {
  runTest(`synergy ${s.name} unlocks at Lv5 + Lv5 and adds damage`, () => {
    const make = (on: boolean) => {
      const cls = CLASSES[s.classId];
      const sim = new SurvivorsSim({ classId: cls.id, seed: 42 });
      sim.abilities.length = 0;
      sim.setAbilityLevel(s.pair[0], 5);
      sim.setAbilityLevel(s.pair[1], on ? 5 : 4);
      return sim;
    };
    const on = make(true);
    const off = make(false);
    assert.ok(on.synergies.has(s.id));
    assert.ok(!off.synergies.has(s.id));
    for (const sim of [on, off]) {
      sim.hp = sim.maxHp = 1e9;
      for (let r = 0; r < 3; r++) crowd(sim, 10, 50 + r * 30);
      for (const e of sim.enemies) e.hp = e.maxHp = 1e6; // nothing dies: compare raw output
      (sim as any).spawnAcc = -1e9; // no extra spawns
      for (let i = 0; i < 60 * 8; i++) sim.step();
    }
    assert.ok(on.stats.damageDealt > off.stats.damageDealt, `${on.stats.damageDealt} vs ${off.stats.damageDealt}`);
  });
}

runTest('the Warden spawns at 10:00 and killing it wins', () => {
  const sim = new SurvivorsSim({ seed: 9 });
  sim.time = RUN.duration - 0.01;
  sim.hp = sim.maxHp = 1e9;
  sim.step();
  assert.ok(sim.wardenSpawned && sim.warden);
  sim.warden!.hp = 1;
  steps(sim, 20);
  assert.equal(sim.state, 'won');
});

runTest('steady state: a full mid-run swarm stays fast and bounded (both classes)', () => {
  for (const classId of ['warrior', 'mage'] as const) {
    const sim = new SurvivorsSim({ classId, seed: 10 });
    sim.hp = sim.maxHp = 1e9;
    sim.time = 300;
    // give it a full 4-ability Lv5 kit so every effect is live
    const cls = CLASSES[classId];
    for (const id of [...cls.starters, cls.extras[0]]) sim.setAbilityLevel(id, 5);
    // worst case: a full cap of unkillable foes packed around the player
    for (let k = 0; k < RUN.maxEnemies; k++) {
      const a = sim.rand() * Math.PI * 2;
      const d = 40 + sim.rand() * 300;
      const e = sim.spawnEnemy(k % 7 === 0 ? 'hexer' : 'thrall', sim.px + Math.cos(a) * d, sim.py + Math.sin(a) * d);
      e.hp = e.maxHp = 1e7;
    }
    const t0 = performance.now();
    steps(sim, 30);
    const ms = (performance.now() - t0) / (30 / STEP);
    console.log(`  ${classId}: avg step ${ms.toFixed(3)} ms, enemies ${sim.enemies.length}, shots ${sim.shots.length}, synergies ${[...sim.synergies].join(',')}`);
    assert.ok(sim.enemies.length <= RUN.maxEnemies);
    assert.ok(ms < 2);
  }
});
