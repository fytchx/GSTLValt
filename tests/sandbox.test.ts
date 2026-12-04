import assert from 'node:assert/strict';
import { computeWeaponPoseTransform, playTemplate } from '../src/engine/animator';
import { armorMitigation, CRIT_MULTIPLIER, TILE } from '../src/engine/combatMath';
import { evaluateJoystick } from '../src/engine/joystickMath';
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
  TalentRegistry,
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

runTest('weapon visualScale, holdAngle, and gripOffset do NOT change hit range or damage', () => {
  const simSmall = new GameSimulation(defaultSettings(), undefined, 0x3333);
  const simGiant = new GameSimulation(defaultSettings(), undefined, 0x3333);
  simSmall.setSpec('guardian');
  simGiant.setSpec('guardian');

  // Verify rest pose reflects weapon holdAngle & visualScale cleanly
  const restSnap = simSmall.getHudState().player;
  assert.equal(restSnap.weaponKind, 'sword');
  assert.ok(Math.abs(restSnap.weaponHoldAngleDeg - 35) < 0.01);
  assert.ok(restSnap.weaponVisualScale >= 1.3 && restSnap.weaponVisualScale <= 1.6);

  // Check attack animation computes additive offsets from rest pose
  const tfIdle = computeWeaponPoseTransform(restSnap.anim);
  assert.ok(Math.abs(tfIdle.weaponWorldAngleRad - (35 * Math.PI) / 180) < 0.08);
  playTemplate(restSnap.anim, 'slash_quick', 1.0, false);
  const tfAttackStart = computeWeaponPoseTransform(restSnap.anim);
  assert.notEqual(tfAttackStart.weaponWorldAngleRad, tfIdle.weaponWorldAngleRad);

  // Override visualScale enormously on simGiant's equipped sword
  const smallSword = forgeModularItem({
    slot: 'main_hand',
    baseItemId: 'base_longsword',
    iLevel: 10,
    rarity: 'rare',
    seed: 101,
  });
  const hugeVisualSword = structuredClone(smallSword);
  hugeVisualSword.statOverrides = { visualScale: 3.5, holdAngle: 80 };

  simSmall.bag.push(smallSword);
  simSmall.equipItem(smallSword);
  simGiant.bag.push(hugeVisualSword);
  simGiant.equipItem(hugeVisualSword);

  // Position dummy slightly outside 2.0-tile sword melee range (2.0 * 64 = 128px)
  const dummySmall = simSmall.enemies.find((e) => e.archetypeId === 'enemy_training_dummy')!;
  const dummyGiant = simGiant.enemies.find((e) => e.archetypeId === 'enemy_training_dummy')!;
  const outOfRangeX = simSmall.px + 2.0 * TILE + 24;
  dummySmall.x = outOfRangeX;
  dummyGiant.x = outOfRangeX;
  dummySmall.y = simSmall.py;
  dummyGiant.y = simGiant.py;

  // Neither should hit out of range regardless of oversized weapon visuals
  assert.equal(simSmall.tryActivate(0), false, 'normal sword cannot hit out of range');
  assert.equal(simGiant.tryActivate(0), false, 'oversized visual weapon cannot extend hit range');

  // Inside range, identical combat stats deal identical Heroic Strike damage
  dummySmall.x = simSmall.px + 60;
  dummyGiant.x = simGiant.px + 60;
  assert.equal(simSmall.tryActivate(0), true);
  assert.equal(simGiant.tryActivate(0), true);
  for (let i = 0; i < 60; i++) {
    simSmall.step(1 / 60);
    simGiant.step(1 / 60);
  }
  assert.equal(
    Math.round(simSmall.getDpsMetrics().totalDamage * 100),
    Math.round(simGiant.getDpsMetrics().totalDamage * 100),
  );
});

runTest('Wave 1 features: talents registry, customLoadouts, salvageItem, deadzone, deathRecap', () => {
  assert.ok((TalentRegistry.guardian?.length ?? 0) >= 5);
  assert.ok((TalentRegistry.fire?.length ?? 0) >= 5);

  // Joystick deadzone filters micro jitter
  const dz = evaluateJoystick(4, 0, 50, 0.1, 0.15);
  assert.equal(dz.axisX, 0);

  const sim = new GameSimulation(defaultSettings(), undefined, 0x4444);
  sim.setSpec('guardian');
  const pool = sim.getClassSpellPool();
  const lockedShout = pool.find((e) => e.spellId === 'spell_battle_shout');
  assert.equal(lockedShout?.unlocked, false);
  assert.equal(lockedShout?.requirement, 'Requires Level 3');

  // Swap unlocked spell into slot 0 and persist via save payload
  assert.equal(sim.setActiveSlotSpell(0, 'spell_cleave'), true);
  const saved = sim.exportSaveState();
  assert.equal(saved.customLoadouts?.guardian?.[0], 'spell_cleave');

  const sim2 = new GameSimulation(defaultSettings(), undefined, 0x4444);
  sim2.hydrateSaveState(saved);
  assert.equal(sim2.abilityAt(0)?.spellId, 'spell_cleave');

  // Salvage grants gold and removes item from bag
  const bagItem = forgeModularItem({ slot: 'ring_1', baseItemId: 'base_iron_band', iLevel: 5, rarity: 'rare', seed: 12 });
  sim.bag.push(bagItem);
  const goldBefore = sim.gold;
  const gained = sim.salvageItem(bagItem.id);
  assert.ok(gained > 0);
  assert.equal(sim.gold, goldBefore + gained);

  // Death recap records killing blow from live enemy hit and supports immediate respawn
  sim.godMode = false;
  sim.spawnArchetype('enemy_vault_brute');
  const brute = sim.enemies.find((e) => e.archetypeId === 'enemy_vault_brute' && !e.dead)!;
  brute.x = sim.px + 30;
  brute.y = sim.py;
  brute.aggroed = true;
  sim.hp = 5;
  for (let i = 0; i < 240 && !sim.getHudState().player.isDead; i++) {
    sim.step(1 / 60);
  }
  const hudDead = sim.getHudState();
  assert.equal(hudDead.player.isDead, true);
  assert.ok(hudDead.deathRecap !== null);
  assert.ok(hudDead.deathRecap.killingAmount > 0);
  sim.triggerImmediateRespawn();
  assert.equal(sim.getHudState().player.isDead, false);
});

runTest('weapon swing speeds >1.0s, sword > staff hit damage, idle swing stability, inCombat tracking, and clearToasts', () => {
  const sim = new GameSimulation(defaultSettings(), undefined, 0x2026);
  sim.setSpec('guardian');
  const guardSnap = sim.getHudState().player;
  assert.ok(1 / Math.max(0.01, guardSnap.weaponAps) > 1.0, `Guardian swing interval should be >1.0s (got ${(1 / guardSnap.weaponAps).toFixed(2)}s)`);

  // Move away from any enemy so out-of-range auto-attack stays idle (no 0.15s flicker)
  for (const e of sim.enemies) {
    e.x = 1400;
  }
  sim.px = 180;
  for (let i = 0; i < 60; i++) {
    sim.step(1 / 60);
    assert.equal(sim.getFastHudTelemetry().swingFrac, 0, 'idle swing timer stays 0 when out of range');
  }

  // Idle enemy starts out of combat, then flips inCombat once damaged
  const dummy = sim.enemies.find((e) => e.archetypeId === 'enemy_training_dummy')!;
  const idleEnemySnap = sim.getRenderSnapshot().enemies.find((e) => e.id === dummy.id);
  assert.equal(idleEnemySnap?.inCombat, false, 'untouched dummy should not be in combat');

  // Equipping ItemRegistry weapons syncs weaponAps & ranged mode cleanly
  sim.equipTemplateInSlot('item_rime_wand');
  const wandSnap = sim.getHudState().player;
  assert.equal(wandSnap.weaponName, 'Leyglass Wand');
  assert.equal(wandSnap.weaponIsRanged, true);
  assert.ok(1 / Math.max(0.01, wandSnap.weaponAps) > 1.0, 'Leyglass Wand swing interval >1.0s');

  // Compare Guardian Ironroot Sword vs Fire Ember Staff baseline auto-attack hit damage
  const simSword = new GameSimulation(defaultSettings(), undefined, 0x3030);
  simSword.setSpec('guardian');
  const dummySword = simSword.enemies.find((e) => e.archetypeId === 'enemy_training_dummy')!;
  dummySword.x = simSword.px + 48;
  dummySword.y = simSword.py;
  for (let i = 0; i < 120; i++) simSword.step(1 / 60);
  const swordDmg = simSword.getDpsMetrics().totalDamage;
  const dummyCombatSnap = simSword.getRenderSnapshot().enemies.find((e) => e.id === dummySword.id);
  assert.equal(dummyCombatSnap?.inCombat, true, 'damaged dummy enters active combat');

  const simStaff = new GameSimulation(defaultSettings(), undefined, 0x3030);
  simStaff.setSpec('fire');
  const dummyStaff = simStaff.enemies.find((e) => e.archetypeId === 'enemy_training_dummy')!;
  dummyStaff.x = simStaff.px + 48;
  dummyStaff.y = simStaff.py;
  for (let i = 0; i < 120; i++) simStaff.step(1 / 60);
  const staffDmg = simStaff.getDpsMetrics().totalDamage;
  assert.ok(swordDmg > staffDmg * 1.4, `Sword melee swing (${swordDmg.toFixed(1)}) should hit significantly harder than Staff (${staffDmg.toFixed(1)})`);

  // Alerts queue supports clearToasts()
  simSword.pushToast('info', 'Test Drop', 'Iron Relic', '#d99947');
  assert.ok(simSword.getHudState().toasts.length >= 1);
  simSword.clearToasts();
  assert.equal(simSword.getHudState().toasts.length, 0);
});

console.log('ALL SANDBOX TESTS PASSED');
