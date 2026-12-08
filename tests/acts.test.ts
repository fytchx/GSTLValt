// Act timeline, named elites, affixes, CC resistance, Gear Chests.
import assert from 'node:assert/strict';
import { ACTS, AFFIXES, ELITE_RULES, ENEMIES, MIMIC_ELITE, TRADER_RULES } from '../src/survivors/data/index';
import { SurvivorsSim } from '../src/survivors/engine/sim';
import { runRewards } from '../src/survivors/engine/lootAndCraft';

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

/** A sim that cannot die, jumped to run time `t` and stepped once. */
function at(sim: SurvivorsSim, t: number): SurvivorsSim {
  sim.invuln = 1e9;
  sim.time = t;
  sim.step();
  return sim;
}
const names = (sim: SurvivorsSim) => sim.elitesAlive.map((e) => e.eliteId);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const priv = (sim: SurvivorsSim) => sim as any;

runTest('Act 1 is a 10:00 run with elites at 2:30, 5:00, 7:30 and the Warden at 10:00', () => {
  const a = ACTS.prison;
  assert.equal(a.duration, 600);
  assert.deepEqual(a.timeline.map((e) => e.at), [150, 200, 300, 380, 450, 600]);
  assert.deepEqual(a.waves.map((w) => w.from), [0, 150, 300, 450]);
});

runTest('no elite before 2:30, Jailer Krag at 2:30 with a banner', () => {
  const sim = at(new SurvivorsSim({ seed: 3 }), 149.9);
  assert.equal(sim.elitesAlive.length, 0);
  at(sim, 150);
  assert.deepEqual(names(sim), ['jailerKrag']);
  assert.ok(sim.banners.some((b) => b.text === 'ELITE INCOMING' && b.sub.startsWith('Jailer Krag')));
});

runTest('each elite fires once, in order, then the Warden at 10:00', () => {
  const sim = new SurvivorsSim({ seed: 4 });
  for (const t of [150, 151, 300, 301, 450, 451]) at(sim, t);
  assert.deepEqual(names(sim), ['jailerKrag', 'vexIronBound', 'pyreKeeperVane']);
  assert.equal(sim.wardenSpawned, false);
  at(sim, 600);
  assert.equal(sim.wardenSpawned, true);
  assert.equal(sim.warden?.kind, 'warden');
  assert.deepEqual(sim.firedEvents.map((e) => e.type), ['elite', 'random', 'elite', 'random', 'elite', 'boss']);
});

runTest('jumping past several events fires all of them in order', () => {
  const sim = at(new SurvivorsSim({ seed: 5 }), 601);
  assert.deepEqual(sim.firedEvents.map((e) => e.at), [150, 200, 300, 380, 450, 600]);
});

runTest('elites have one affix, more HP and CC resistance', () => {
  const sim = at(new SurvivorsSim({ seed: 6 }), 150);
  const e = sim.elitesAlive[0];
  assert.ok(Object.keys(AFFIXES).includes(e.affix));
  assert.ok(e.maxHp > ENEMIES.thrall.hp * 10);
  assert.ok(e.stunMul <= ELITE_RULES.stunMul && e.slowMul <= ELITE_RULES.slowMul);
  const thrall = sim.spawnEnemy('thrall', 0, 0);
  priv(sim).stunEnemy(thrall, 1);
  priv(sim).stunEnemy(e, 1);
  assert.ok(e.stun < thrall.stun * 0.5);
  priv(sim).freezeEnemy(e, 1);
  assert.equal(e.freeze, 0); // freeze turns into a chill on elites
  assert.ok(e.chill > 0);
});

runTest('affixes change the elite: Juggernaut, Hasted', () => {
  const sim = new SurvivorsSim({ seed: 7 });
  const def = ACTS.prison.elites.jailerKrag;
  const jug = sim.spawnElite(def, 'juggernaut');
  const fast = sim.spawnElite(def, 'hasted');
  assert.equal(jug.kbMul, 0);
  assert.ok(jug.stunMul < ELITE_RULES.stunMul);
  assert.ok(Math.abs(jug.maxHp / fast.maxHp - 1.8) < 1e-6);
  assert.ok(Math.abs(fast.speed / jug.speed - 1.45) < 1e-6);
});

runTest('Molten telegraphs a burst that hurts the player in range', () => {
  const sim = new SurvivorsSim({ seed: 8 });
  const e = sim.spawnElite(ACTS.prison.elites.jailerKrag, 'molten');
  e.attackCd = 0;
  e.x = sim.px + 20;
  e.y = sim.py;
  sim.step();
  assert.ok(e.telegraph > 0);
  const hp = sim.hp;
  for (let i = 0; i < 70; i++) {
    e.x = sim.px + 20;
    e.y = sim.py;
    sim.step();
  }
  assert.ok(sim.hp < hp);
});

runTest('killing an elite drops a Gear Chest, Talent Essence and Gold', () => {
  const sim = at(new SurvivorsSim({ seed: 9 }), 150);
  const e = sim.elitesAlive[0];
  priv(sim).killEnemy(e);
  assert.equal(sim.elitesAlive.length, 0);
  assert.equal(sim.elitesKilled, 1);
  assert.equal(sim.chests.length, 1);
  assert.equal(sim.talentFound, ELITE_RULES.talentCluster);
  assert.ok(sim.goldFound >= ELITE_RULES.gold);
  sim.px = sim.chests[0].x;
  sim.py = sim.chests[0].y;
  sim.step();
  assert.equal(sim.chestsFound, 1);
  assert.equal(sim.chests.length, 0);
});

runTest('run rewards open each Gear Chest into an Uncommon+ item and pay found TE', () => {
  let n = 0;
  const base = { time: 30, level: 3, kills: 20, won: false, goldFound: 0, classId: 'warrior' as const };
  const none = runRewards(base, () => 0.01, () => `i${n++}`);
  const two = runRewards({ ...base, chests: 2, talentFound: 6 }, () => 0.01, () => `i${n++}`);
  assert.equal(two.items.length, none.items.length + 2);
  assert.ok(two.items.every((it) => it.rarity !== 'common'));
  assert.equal(two.talentEssence, none.talentEssence + 6);
});

runTest('random-event hook calls the registered handler (chunk 6 entry point)', () => {
  const sim = new SurvivorsSim({ seed: 10 });
  priv(sim).act = { ...ACTS.prison, timeline: [{ at: 5, type: 'random', kind: 'mimic', chance: 1 }] };
  let calls = 0;
  sim.onRandomEvent('mimic', (s) => {
    calls++;
    s.dropChest(s.px + 100, s.py);
  });
  at(sim, 4);
  assert.equal(calls, 0);
  at(sim, 5);
  at(sim, 6);
  assert.equal(calls, 1);
  assert.equal(sim.chests.length, 1);
});

runTest('wave mix: no Hexers in the first wave, Hexers later', () => {
  const sim = new SurvivorsSim({ seed: 11 });
  const pick = () => priv(sim).pickKind();
  sim.time = 30;
  for (let i = 0; i < 300; i++) assert.notEqual(pick(), 'hexer');
  sim.time = 500;
  let hex = 0;
  for (let i = 0; i < 300; i++) if (pick() === 'hexer') hex++;
  assert.ok(hex > 20);
  assert.equal(sim.wave.name, 'The Deep Block');
});

runTest('dev tools: jump fires the timeline, god mode blocks damage, max abilities', () => {
  const sim = new SurvivorsSim({ seed: 12 });
  sim.devJumpTo(300);
  sim.step();
  assert.deepEqual(names(sim), ['jailerKrag', 'vexIronBound']);
  sim.devGod = true;
  const hp = sim.hp;
  priv(sim).hurtPlayer(50);
  assert.equal(sim.hp, hp);
  sim.devMaxAbilities();
  assert.ok(sim.abilities.every((a) => a.level === 5));
  sim.devKillAll();
  assert.equal(sim.elitesAlive.length, 0);
  assert.equal(sim.chests.filter((c) => !c.mimic).length, 2);
});

runTest('dev tools: add levels (auto-pick), apply passive, spawn any enemy', () => {
  const sim = new SurvivorsSim({ seed: 13 });
  sim.devAddLevels(5, true);
  assert.equal(sim.level, 6);
  assert.equal(sim.state, 'playing');
  sim.devApply('passive', 'fury');
  assert.equal(sim.passives.fury, 1);
  assert.equal(sim.state, 'playing');
  sim.devSpawn('stalker', 10);
  assert.equal(sim.enemies.filter((e) => e.kind === 'stalker').length >= 10, true);
  sim.devSpawn('warden', 1);
  assert.equal(sim.warden?.kind, 'warden');
});

runTest('infinite map: no walls, far enemies recycle to the ring, queries work anywhere', () => {
  const sim = new SurvivorsSim({ seed: 21 });
  sim.devGod = true;
  sim.px = -5000;
  sim.py = 9000;
  sim.devSpawn('thrall', 20);
  for (let i = 0; i < 90; i++) sim.step();
  assert.ok(sim.enemies.length > 0);
  for (const e of sim.enemies) assert.ok(Math.hypot(e.x - sim.px, e.y - sim.py) < 900);
  sim.px += 3000; // leave them all behind
  sim.step();
  for (const e of sim.enemies) assert.ok(Math.hypot(e.x - sim.px, e.y - sim.py) < 900, 'recycled');
  priv(sim).rebuildGrid();
  const near = sim.enemies[0];
  assert.ok(sim.query(near.x, near.y, 5).includes(near));
});

runTest('chunk 6: mimic chest ambushes with Vault Mimic and drops 2 chests on kill', () => {
  const sim = new SurvivorsSim({ seed: 30 });
  sim.devGod = true;
  sim.spawnMimicChest();
  assert.equal(sim.chests.length, 1);
  assert.equal(sim.chests[0].mimic, true);
  sim.px = sim.chests[0].x;
  sim.py = sim.chests[0].y;
  sim.step();
  assert.equal(sim.chestsFound, 0);
  assert.equal(sim.chests.length, 0);
  assert.equal(sim.elitesAlive.length, 1);
  assert.equal(sim.elitesAlive[0].eliteId, MIMIC_ELITE.id);
  priv(sim).killEnemy(sim.elitesAlive[0]);
  assert.equal(sim.elitesAlive.length, 0);
  assert.equal(sim.chests.length, 2);
  assert.ok(sim.chests.every((c) => !c.mimic));
});

runTest('chunk 6: dark trader pauses run, sells heal/reroll/level for Gold, and resumes', () => {
  const sim = new SurvivorsSim({ seed: 31 });
  sim.hp = 50;
  sim.goldFound = TRADER_RULES.healCost + TRADER_RULES.rerollCost + TRADER_RULES.levelCost;
  const rerollsBefore = sim.rerolls;
  const levelBefore = sim.level;
  sim.spawnDarkTrader();
  assert.ok(sim.trader?.alive);
  sim.px = sim.trader!.x;
  sim.py = sim.trader!.y;
  sim.step();
  assert.equal(sim.state, 'trader');
  assert.equal(sim.trader, null);
  assert.equal(sim.traderOffers.length, 3);
  assert.equal(sim.buyTraderOffer(0), true); // heal
  assert.ok(sim.hp > 50);
  assert.equal(sim.buyTraderOffer(0), false); // already sold
  assert.equal(sim.buyTraderOffer(1), true); // reroll
  assert.equal(sim.rerolls, rerollsBefore + 1);
  assert.equal(sim.buyTraderOffer(2), true); // level
  assert.equal(sim.goldFound, 0);
  sim.closeTrader();
  assert.equal(sim.level, levelBefore + 1);
  assert.equal(sim.state, 'levelup');
  assert.equal(sim.choices.length, 3);
});

if (failed) {
  console.log(`${failed} test(s) failed`);
  process.exit(1);
}
