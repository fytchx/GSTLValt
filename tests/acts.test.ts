// Act timeline, named elites, affixes, CC resistance, Gear Chests.
import assert from 'node:assert/strict';
import { ACTS, AFFIXES, ELITE_KITS, ELITE_RULES, ENEMIES, MIMIC_ELITE, TRADER_RULES, WARDEN_PATTERNS } from '../src/survivors/data/index';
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
  assert.deepEqual(a.timeline.map((e) => e.at), [150, 200, 240, 300, 340, 380, 450, 490, 600]);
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
  assert.deepEqual(sim.firedEvents.map((e) => e.type), ['elite', 'random', 'random', 'elite', 'random', 'random', 'elite', 'random', 'boss']);
});

runTest('jumping past several events fires all of them in order', () => {
  const sim = at(new SurvivorsSim({ seed: 5 }), 601);
  assert.deepEqual(sim.firedEvents.map((e) => e.at), [150, 200, 240, 300, 340, 380, 450, 490, 600]);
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

runTest('run rewards open each Gear Chest into an Uncommon+ item and pay found Ley Gems', () => {
  let n = 0;
  const base = { time: 30, level: 3, kills: 20, won: false, goldFound: 0, classId: 'warrior' as const };
  const none = runRewards(base, () => 0.01, () => `i${n++}`);
  const two = runRewards({ ...base, chests: 2, leyGemsFound: 6 }, () => 0.01, () => `i${n++}`);
  assert.equal(two.items.length, none.items.length + 2);
  assert.ok(two.items.every((it) => it.rarity !== 'common'));
  assert.equal(two.leyGems, none.leyGems + 6);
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
  assert.ok(sim.chests.filter((c) => !c.mimic).length >= 2);
});

runTest('dev tools: add levels (auto-pick), apply passive, spawn any enemy', () => {
  const sim = new SurvivorsSim({ seed: 13 });
  sim.devAddLevels(5, true);
  assert.equal(sim.level, 6);
  assert.equal(sim.state, 'playing');
  const furyBefore = sim.passives.fury ?? 0;
  sim.devApply('passive', 'fury');
  assert.equal(sim.passives.fury, furyBefore + 1);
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

runTest('chunk 7: elite lesson kits (Krag slam, Vex line-dash, Vane pyre volley)', () => {
  // 1. Krag slam
  const s1 = new SurvivorsSim({ seed: 40 });
  const krag = s1.spawnElite(ACTS.prison.elites.jailerKrag, 'hasted');
  krag.kitCd = 0;
  krag.x = s1.px + 25;
  krag.y = s1.py;
  s1.step();
  assert.ok(krag.kitTele > 0);
  const hp0 = s1.hp;
  for (let i = 0; i < 70; i++) s1.step();
  assert.ok(s1.hp < hp0, 'Krag slam should hurt player in range');

  // 2. Vex line-dash
  const s2 = new SurvivorsSim({ seed: 41 });
  const vex = s2.spawnElite(ACTS.prison.elites.vexIronBound, 'hasted');
  vex.kitCd = 0;
  vex.x = s2.px + 90;
  vex.y = s2.py;
  s2.step();
  assert.ok(s2.fx.some((f) => f.kind === 'line'), 'Vex should emit line telegraph');
  const startX = vex.x;
  for (let i = 0; i < 65; i++) s2.step();
  assert.ok(vex.x < startX - 40, 'Vex should dash along the telegraphed line');

  // 3. Vane pyre volley
  const s3 = new SurvivorsSim({ seed: 42 });
  const vane = s3.spawnElite(ACTS.prison.elites.pyreKeeperVane, 'hasted');
  vane.kitCd = 0;
  s3.step();
  assert.ok(vane.kitTele > 0);
  for (let i = 0; i < 65; i++) s3.step();
  assert.ok(s3.shots.filter((sh) => !sh.friendly).length >= ELITE_KITS.pyreKeeperVane.bolts);
});

runTest('chunk 7: Warden rotates Slam+Shockwave, Chain-Pull, and Barrage+Summons', () => {
  const sim = new SurvivorsSim({ seed: 43 });
  sim.hp = sim.maxHp = 1e9;
  sim.abilities.length = 0;
  const w = sim.spawnEnemy('warden', sim.px + 150, sim.py);
  sim.warden = w;

  // Pattern 0: Slam + delayed outer ringSlam
  w.attackCd = 0;
  w.kitMode = 0;
  sim.step();
  assert.ok(w.telegraph > 0);
  for (let i = 0; i < 70; i++) sim.step();
  assert.equal(w.kitMode, 1);
  assert.ok(w.kitTele > 0, 'Pattern 0 should trigger delayed shockwave ring');
  assert.ok(sim.fx.some((f) => f.kind === 'ringSlam'));

  // Pattern 1: Chain-Pull yanks non-invuln player toward Warden
  w.kitTele = 0;
  w.attackCd = 0;
  sim.px = w.x - 140;
  sim.py = w.y;
  sim.step();
  assert.ok(sim.fx.some((f) => f.kind === 'line'));
  const beforeX = sim.px;
  for (let i = 0; i < 70; i++) sim.step();
  assert.equal(w.kitMode, 2);
  assert.ok(sim.px > beforeX + 30, 'Chain-Pull should yank player toward Warden');

  // Pattern 2: Radial volley + Thrall summons
  w.attackCd = 0;
  const enemiesBefore = sim.enemies.length;
  sim.step();
  for (let i = 0; i < 70; i++) sim.step();
  assert.equal(w.kitMode, 0);
  assert.ok(sim.shots.filter((sh) => !sh.friendly).length >= WARDEN_PATTERNS.volleyBolts - 2);
  assert.ok(sim.enemies.length >= enemiesBefore + 3);
});

runTest('crates spawn, smash on touch and drop a power-up that applies', () => {
  const sim = new SurvivorsSim({ seed: 5 });
  sim.hp = sim.maxHp = 1e9;
  (sim as any).spawnAcc = -1e9;
  sim.crates.push({ x: sim.px + 10, y: sim.py, alive: true });
  sim.step();
  assert.equal(sim.crates.length, 0, 'touched crate breaks');
  assert.ok(sim.powerUps.length === 1 || sim.banners.length > 0, 'drops a power-up (or it is grabbed at once)');
  sim.hp = 100; sim.maxHp = 1000;
  sim.applyPowerUp('heal');
  assert.ok(sim.hp > 100);
  sim.applyPowerUp('fervor');
  assert.ok(sim.fervor > 0);
});

if (failed) {
  console.log(`${failed} test(s) failed`);
  process.exit(1);
}

runTest('vfx: casts and projectile hits queue sprite cues tagged with their ability', () => {
  const sim = new SurvivorsSim({ classId: 'mage', starters: ['fireball', 'frostNova'], seed: 3 });
  for (let i = 0; i < 12; i++) sim.spawnEnemy('thrall', sim.px + 40 + i * 6, sim.py + (i % 3) * 8).hp = 200;
  const seen = new Set<string>();
  for (let i = 0; i < 400; i++) {
    if (sim.state === 'levelup') sim.choose(0);
    sim.step();
    for (const ev of sim.vfxEvents) seen.add(ev.src + ':' + ev.phase);
    sim.vfxEvents.length = 0;
  }
  assert.ok(seen.has('frostNova:cast'), [...seen].join());
  assert.ok(seen.has('fireball:hit'), [...seen].join());
});
