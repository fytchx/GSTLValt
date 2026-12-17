import assert from 'node:assert/strict';
import { SurvivorsSim } from '../src/survivors/engine/sim';
import { migrate, newSave, checkAltarDiscoveries, SAVE_VERSION } from '../src/survivors/engine/persistence';
import { runRewards } from '../src/survivors/engine/lootAndCraft';
import { createRunRng } from '../src/survivors/engine/rng';
import { ABILITY_LEVEL_EFFECTS } from '../src/survivors/data/abilities';
import { SPEC_TALENT_TREES } from '../src/survivors/data/talentTrees';
import { CLASSES } from '../src/survivors/data/classes';
import { ALTAR_SEALS } from '../src/survivors/data/altar';
import { RUN } from '../src/survivors/data/enemies';
import { BALANCE_CONFIG } from '../src/survivors/data/balanceConfig';

let passed = 0;
function test(name: string, fn: () => void): void {
  fn();
  passed++;
  console.log(`PASS ${name}`);
}

test('phase2: Endless continues spawning enemies and elites after the Warden dies', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 101, endless: true });
  sim.hp = sim.maxHp = 1e9;
  sim.time = sim.act.duration;
  sim.step(1 / 60);
  assert.ok(sim.wardenSpawned && sim.warden, 'Warden spawned at act duration');
  sim.warden!.hp = 0;
  sim.warden!.alive = false;
  sim.enemies = sim.enemies.filter((e) => e !== sim.warden);
  const before = sim.enemies.length;
  for (let i = 0; i < 60 * 10; i++) sim.step(1 / 60);
  assert.ok(sim.enemies.length > before, `expected Endless spawns after Warden death (before=${before}, after=${sim.enemies.length})`);
});

test('phase2: migrate() preserves v5 saves and resets only pre-v5', () => {
  const v5 = newSave();
  v5.version = SAVE_VERSION;
  v5.gold = 777;
  v5.leyGems = 19;
  v5.scrap = 123;
  const kept = migrate(v5);
  assert.equal(kept.gold, 777, 'v5 gold preserved');
  assert.equal(kept.leyGems, 19, 'v5 leyGems preserved');
  assert.equal(kept.scrap, 123, 'v5 scrap preserved');

  const v4 = { ...v5, version: 4 };
  const reset = migrate(v4);
  assert.equal(reset.gold, 0, 'pre-v5 save still resets cleanly');
});

test('phase2: 4 shared abilities unlock via secret seals', () => {
  const save = newSave();
  save.secretsFound = ['crimsonTrail', 'whisperingGrate', 'penitentBrazier'];
  save.milestones.wardenSlain = true;
  const found = checkAltarDiscoveries(save);
  const foundIds = new Set(found.map((s) => s.id));
  for (const sid of ['firstMartyr', 'sunkenCell', 'ashenPenance', 'blindJailer']) {
    assert.ok(ALTAR_SEALS.some((s) => s.id === sid), `seal ${sid} exists`);
    assert.ok(foundIds.has(sid), `seal ${sid} awakens when secret/milestone is met`);
  }
  for (const ab of ['soulHarvest', 'chainFrost', 'cinderRing', 'spireBolt']) {
    assert.ok(save.unlockedShared.includes(ab), `shared ability ${ab} unlocked`);
  }
});

test('phase2: all 6 Paladin abilities have 4-step level-up data', () => {
  for (const id of ['zealotStrike', 'purgingFlame', 'judgment', 'hallowedGround', 'blessedBanner', 'brandOfFaith']) {
    const fx = ABILITY_LEVEL_EFFECTS[id];
    assert.ok(Array.isArray(fx) && fx.length === 4, `${id} has 4 level-up steps`);
  }
});

test('phase2: 4 Hunter talents use deltas instead of multipliers', () => {
  const mm = SPEC_TALENT_TREES.spec_marksman;
  const tw = SPEC_TALENT_TREES.spec_trapwright;
  const heavy = mm.find((n) => n.id === 'heavy_draw')!;
  const sniper = mm.find((n) => n.id === 'snipers_patience')!;
  const mark = mm.find((n) => n.id === 'hunters_mark')!;
  const wider = tw.find((n) => n.id === 'wider_snare')!;
  const fast = tw.find((n) => n.id === 'fast_arming')!;

  assert.equal(heavy.hooks.abilityMods?.aimedShot?.damageMul, 0.40);
  assert.equal(heavy.hooks.abilityMods?.aimedShot?.cooldownMul, 0.25);
  assert.equal(sniper.hooks.abilityMods?.aimedShot?.cooldownMul, 0.30);
  assert.equal(wider.hooks.abilityMods?.snareTrap?.radiusMul, 0.40);
  assert.equal(fast.hooks.abilityMods?.snareTrap?.cooldownMul, -0.20);
  assert.equal(mark.name, 'Quarry Mark');
});

test('phase2: Snare Trap arm time defaults to 0.6s (not 2.0s)', () => {
  const tw = new SurvivorsSim({ classId: 'hunter', specId: 'spec_trapwright', seed: 42 });
  tw.hp = tw.maxHp = 1e9;
  tw.step(0.05);
  // Force a cast so a trap is placed
  const st = tw.abilities.find((a) => a.def.id === 'snareTrap')!;
  st.cd = 0;
  tw.step(0.1);
  assert.ok(tw.traps.length >= 1, 'snare trap placed');
  assert.ok(tw.traps[0].armTimer <= 0.65, `armTimer should be ~0.6s, got ${tw.traps[0].armTimer}`);
});

test('phase2: enemy damage scaling is flat in Act 1, +6%/min in Endless, and dead constant removed', () => {
  assert.equal((RUN as Record<string, unknown>).dmgScalePerMinute, undefined);
  assert.equal((BALANCE_CONFIG as unknown as { enemyScaling?: Record<string, unknown> }).enemyScaling?.dmgScalePerMinute, undefined);
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 77, endless: true });
  sim.hp = sim.maxHp = 10000;
  sim.time = sim.act.duration + 600; // 10 minutes past Act 1 -> x1.60
  const hpBefore = sim.hp;
  (sim as unknown as { hurtPlayer: (d: number) => void }).hurtPlayer(100);
  const taken = hpBefore - sim.hp;
  assert.ok(taken > 120, `expected Endless +60% enemy damage to exceed 120 after DR, got ${taken}`);
});

test('phase2: Ley-Storm banner text only promises 2x XP (not Gold)', () => {
  const sim = new SurvivorsSim({ classId: 'mage', seed: 9 });
  (sim as unknown as { triggerLeyStormSurge: () => void }).triggerLeyStormSurge();
  const banner = sim.banners.at(-1);
  assert.ok(banner && banner.text === 'LEY-STORM SURGE', 'banner emitted');
  assert.ok(!/gold/i.test(banner!.sub ?? ''), `banner sub should not claim 2x Gold: ${banner!.sub}`);
});

test('phase2: Soul-Echo does not spawn on run 1 without lastEcho', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 55 });
  sim.hp = sim.maxHp = 1e9;
  sim.time = 185;
  sim.step(0.1);
  assert.ok(!sim.enemies.some((e) => e.isEcho), 'no Soul-Echo on run 1 without lastEcho');
});

test('phase2: end-of-run loot follows the run seed', () => {
  const summary = {
    time: 600,
    level: 12,
    kills: 500,
    won: true,
    goldFound: 200,
    classId: 'warrior' as const,
    chests: 3,
    leyGemsFound: 2,
    elitesSlain: 3,
    mimicsSlain: 0,
    actIndex: 1,
    actDuration: 600,
  };
  let id1 = 0;
  let id2 = 0;
  const r1 = runRewards(summary, createRunRng('LEY-123').lootRng, () => `i${++id1}`);
  const r2 = runRewards(summary, createRunRng('LEY-123').lootRng, () => `i${++id2}`);
  assert.deepEqual(
    r1.items.map((x) => `${x.rarity}:${x.slot}:${x.name}`),
    r2.items.map((x) => `${x.rarity}:${x.slot}:${x.name}`),
    'same seed yields identical end-of-run loot'
  );
});

test('phase2: Hunter role is ranged and pet stats are 75% HP / 12s respawn / 320u leash', () => {
  assert.equal(CLASSES.hunter.role, 'ranged');
  const bmSpec = CLASSES.hunter.specs.find((s) => s.id === 'spec_beastmaster')!;
  assert.equal(bmSpec.passiveHooks.petBaseConfig?.hpInherit, 0.75);
  assert.equal(bmSpec.passiveHooks.petBaseConfig?.respawnSec, 12);

  const sim = new SurvivorsSim({ classId: 'hunter', specId: 'spec_beastmaster', seed: 13 });
  sim.hp = sim.maxHp = 1e9;
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  assert.ok(sim.pets.length >= 1, 'pet spawned');
  const pt = sim.pets[0];
  pt.x = sim.px + 500;
  pt.y = sim.py;
  const beforeDist = Math.hypot(pt.x - sim.px, pt.y - sim.py);
  sim.step(0.2);
  const afterDist = Math.hypot(pt.x - sim.px, pt.y - sim.py);
  assert.ok(afterDist < beforeDist, 'pet leashed back toward hero when beyond 320u');
});

console.log(`All ${passed} phase2 tests passed`);
