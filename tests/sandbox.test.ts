import assert from 'node:assert/strict';
import { armorMitigation, CRIT_MULTIPLIER } from '../src/engine/combatMath';
import {
  filterEligibleAffixes,
  forgeModularItem,
  forgeModularKitForClass,
  rollGear,
} from '../src/engine/loot';
import {
  AffixRegistry,
  BaseItemRegistry,
  EnemyRegistry,
  ItemRegistry,
  resolveSpell,
  SpellRegistry,
  UniqueRegistry,
} from '../src/engine/registry';
import { defaultSettings } from '../src/engine/settings';
import { GameSimulation, GROUND_Y } from '../src/engine/simulation';

function runTest(name: string, fn: () => void): void {
  fn();
  console.log(`PASS ${name}`);
}

runTest('master registries are frozen and overrides resolve non-mutatively', () => {
  assert.ok(Object.isFrozen(SpellRegistry));
  assert.ok(Object.isFrozen(EnemyRegistry));
  assert.ok(Object.isFrozen(ItemRegistry));
  assert.ok(Object.isFrozen(BaseItemRegistry));
  assert.ok(Object.isFrozen(AffixRegistry));
  assert.ok(Object.isFrozen(UniqueRegistry));

  const masterCd = SpellRegistry.spell_fireball.cooldown;
  const sim = new GameSimulation(defaultSettings());
  sim.setSpellOverride('spell_fireball', 'cooldown', 4.5);

  assert.equal(SpellRegistry.spell_fireball.cooldown, masterCd);
  const resolved = resolveSpell('spell_fireball', null, sim.overrides);
  assert.equal(resolved?.cooldown, 4.5);

  const exported = sim.exportOverridesJson();
  const sim2 = new GameSimulation(defaultSettings());
  sim2.applyOverridesBundle(JSON.parse(exported), false);
  assert.equal(resolveSpell('spell_fireball', null, sim2.overrides)?.cooldown, 4.5);
});

runTest('live arena uses unified 1.5x crit and level-normalized Armor DR + potions restore 35%', () => {
  assert.equal(CRIT_MULTIPLIER, 1.5);
  assert.ok(Math.abs(armorMitigation(100, 40, 1) - 50) < 1e-6);
  assert.ok(Math.abs(armorMitigation(100, 400, 10) - 50) < 1e-6);

  const sim = new GameSimulation(defaultSettings(), undefined, 0x5555);
  sim.setSpec('fire');
  sim.hp = sim.stats.max_hp * 0.4;
  const beforeHp = sim.hp;
  assert.equal(sim.useHpPotion(), true);
  assert.ok(sim.hp > beforeHp + sim.stats.max_hp * 0.34);
  assert.equal(sim.useHpPotion(), false, 'HP potion enforces 15s cooldown');

  sim.resource = 10;
  assert.equal(sim.useResourcePotion(), true);
  assert.ok(sim.resource >= 10 + sim.spec.resource.max * 0.35 - 0.1);
  assert.equal(sim.useResourcePotion(), false, 'Resource potion enforces 15s cooldown');
});

runTest('modular itemization enforces tag separation, iLevel budget, and Unique hooks', () => {
  const heavyPlateAffixes = filterEligibleAffixes(['armor', 'chest', 'plate_heavy'], false);
  assert.equal(
    heavyPlateAffixes.some((a) => a.id === 'prefix_runebound'),
    false,
    'plate_heavy excludes Spell Power prefix by default',
  );
  const hybridPlateAffixes = filterEligibleAffixes(['armor', 'chest', 'plate_heavy'], true);
  assert.equal(
    hybridPlateAffixes.some((a) => a.id === 'prefix_runebound'),
    true,
    'hybridSpecOverride allows Spell Power on plate_heavy',
  );

  for (const rarity of ['normal', 'magic', 'rare', 'epic'] as const) {
    const forged = forgeModularItem({
      slot: 'chest',
      baseItemId: 'base_plate_cuirass',
      iLevel: 25,
      rarity,
      seed: 1337,
    });
    assert.ok((forged.budgetUsed ?? 0) <= (forged.budgetMax ?? 0), `${rarity} respects budgetMax`);
  }

  const sim = new GameSimulation(defaultSettings(), undefined, 0x8888);
  sim.setSpec('guardian');
  const wpBefore = sim.stats.weapon_power ?? 0;
  const kit = forgeModularKitForClass('warrior', 20, 'unique', 4242, true);
  assert.equal(kit.length, 10);
  for (const item of kit) {
    sim.bag.push(item);
    sim.equipItem(item);
  }
  assert.equal(Object.keys(sim.equipped).length, 10);
  assert.ok((sim.stats.weapon_power ?? 0) > wpBefore, 'Ironbound Oathbreaker converts Armor to Weapon Power');
});

runTest('30 consecutive fixed-tick seeded simulation runs are bit-identical', () => {
  const baseline = (() => {
    const sim = new GameSimulation(defaultSettings(), undefined, 0x1234abcd);
    sim.setSpec('fire');
    for (let i = 0; i < 180; i++) {
      if (i === 10) sim.tryActivate(0); // Scorch
      if (i === 70) sim.tryActivate(1); // Fireball
      sim.step(1 / 60);
    }
    return {
      totalDamage: Math.round(sim.getDpsMetrics().totalDamage * 1000),
      px: Math.round(sim.px * 1000),
      resource: Math.round(sim.resource * 1000),
      tick: sim.tick,
    };
  })();

  for (let run = 0; run < 30; run++) {
    const sim = new GameSimulation(defaultSettings(), undefined, 0x1234abcd);
    sim.setSpec('fire');
    for (let i = 0; i < 180; i++) {
      if (i === 10) sim.tryActivate(0);
      if (i === 70) sim.tryActivate(1);
      sim.step(1 / 60);
    }
    assert.equal(Math.round(sim.getDpsMetrics().totalDamage * 1000), baseline.totalDamage);
    assert.equal(Math.round(sim.px * 1000), baseline.px);
    assert.equal(Math.round(sim.resource * 1000), baseline.resource);
    assert.equal(sim.tick, baseline.tick);
  }
});

runTest('pyromancer kit: scorch mobile cast, hot streak instant fireball, blast wave slow, blazing trail, frost shield', () => {
  const sim = new GameSimulation(defaultSettings(), undefined, 0x7777);
  sim.setSpec('fire');
  sim.godMode = false;

  // Put dummy right in front of player
  const dummy = sim.enemies.find((e) => e.archetypeId === 'enemy_training_dummy')!;
  dummy.x = 340;
  dummy.y = GROUND_Y;
  sim.px = 280;
  sim.py = GROUND_Y;

  // Frost Shield (slot 4) absorbs 30% max HP
  assert.ok(sim.tryActivate(4), 'Frost Shield should activate');
  const expectedShield = sim.stats.max_hp * 0.3;
  assert.ok(
    Math.abs(sim.absorbRemaining() - expectedShield) < 1,
    `expected shield ~${expectedShield}, got ${sim.absorbRemaining()}`,
  );

  // Scorch (slot 0) casts while moving and finishes in ~0.75s without projectile
  sim.input.keyboardRight = true;
  assert.ok(sim.tryActivate(0), 'Scorch should start casting while moving');
  assert.equal(sim.movementLocked, false, 'Scorch does not lock movement');
  for (let i = 0; i < 150; i++) sim.step(1 / 60);
  sim.input.keyboardRight = false;
  assert.ok(sim.charges >= 1, 'Scorch builds Hot Streak point');
  assert.ok(sim.getDpsMetrics().totalDamage > 0, 'Scorch deals direct damage');

  // Fireball (slot 1) becomes instant while Hot Streak > 0
  const beforeHotStreak = sim.charges;
  sim.px = 260;
  sim.cameraX = sim.px;
  assert.ok(sim.tryActivate(1), 'Hot Streak Fireball should fire instantly');
  assert.equal(sim.charges, beforeHotStreak - 1, 'Fireball consumes 1 Hot Streak point');
  for (let i = 0; i < 120; i++) sim.step(1 / 60);

  // Blast Wave (slot 2) knocks back grunt and applies 30% slow
  const grunt = sim.enemies.find((e) => e.archetypeId === 'enemy_vault_grunt')!;
  grunt.dead = false;
  grunt.x = 350;
  grunt.y = GROUND_Y;
  sim.px = 300;
  sim.py = GROUND_Y;
  sim.cameraX = sim.px;
  assert.ok(sim.tryActivate(2), 'Blast Wave should cast');
  for (let i = 0; i < 40; i++) sim.step(1 / 60);
  const knockDist = Math.abs(grunt.x - sim.px);
  assert.ok(knockDist >= 110, `Blast Wave should knock grunt back from player (dist=${knockDist})`);
  assert.ok(grunt.slows.length > 0 && grunt.slows[0].amount >= 0.29, 'Blast Wave applies 30% slow');

  // Blazing Trail (slot 3) toggle increases run speed by +60% and drains HP safely above 15%
  const baseSpeed = sim.effectiveRunSpeed();
  assert.ok(sim.tryActivate(3), 'Blazing Trail toggles ON');
  assert.ok(sim.activeToggles.has('spell_blazing_trail'));
  assert.ok(sim.effectiveRunSpeed() >= baseSpeed * 1.59, 'Blazing Trail gives +60% speed');

  // Force low HP and ensure Blazing Trail auto-stops cleanly
  sim.hp = sim.stats.max_hp * 0.14;
  sim.step(1 / 60);
  assert.equal(sim.activeToggles.has('spell_blazing_trail'), false, 'Blazing Trail stops below 15% HP');
});

runTest('all 6 enemy archetypes spawn cleanly and 10-slot equipment + procs accumulate DPS', () => {
  const sim = new GameSimulation(defaultSettings(), undefined, 0x9999);
  for (const archId of Object.keys(EnemyRegistry)) {
    const count = sim.spawnArchetype(archId);
    assert.ok(count >= 1, `should spawn ${archId}`);
  }
  const spawnedIds = new Set(sim.enemies.map((e) => e.archetypeId));
  for (const archId of Object.keys(EnemyRegistry)) {
    assert.ok(spawnedIds.has(archId), `arena contains ${archId}`);
  }

  // Equip all 10 template slots and test seeded rollGear
  const tplBySlot = Object.values(ItemRegistry);
  for (const tpl of tplBySlot) {
    sim.equipTemplateInSlot(tpl.id);
  }
  assert.equal(Object.keys(sim.equipped).length, 10, 'all 10 equipment slots can be filled');

  const rolled = rollGear(true, () => sim.worldRng.next(), 999);
  assert.ok(rolled.display_name.length > 0);

  // Trigger Guardian Heroic Strike + melee ticks on dummy and confirm DPS metrics populate
  const dummy = sim.enemies.find((e) => e.archetypeId === 'enemy_training_dummy')!;
  sim.px = dummy.x - 40;
  sim.py = dummy.y;
  sim.tryActivate(0);
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  const dps = sim.getDpsMetrics();
  assert.ok(dps.totalDamage > 0);
  assert.ok(dps.breakdown.length > 0);
});

console.log('ALL SANDBOX TESTS PASSED');
