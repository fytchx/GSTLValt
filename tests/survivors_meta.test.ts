// Survivors meta-progression: gear rarity stat counts, salvage, enhancement,
// stat aggregation (gear + Skill Tree), enhancers in the sim, rewards, saves.
import assert from 'node:assert/strict';
import {
  CLASSES,
  SLOT_AFFIX_POOLS,
  ENHANCERS,
  ENHANCE_COST,
  GEAR_SLOTS,
  MAX_PLUS,
  RARITIES,
  RARITY,
  SPEC_TALENT_TREES,
  SPEC_TREE_TIER_COSTS,
  type GearStat,
} from '../src/survivors/data/index';
import { dailyQuestsFor } from '../src/survivors/data/dailyQuests';
import { canEquipItem, descentScore, enhance, enhanceCost, generateGear, isOffhandLocked, REROLL_VALUE_COST, rerollAffix, rerollAffixCost, rerollEnchant, rerollValue, statRange, rollRarity, runRewards, salvageValue } from '../src/survivors/engine/lootAndCraft';
import { classLevelForXp, classXpProgress, xpForNextClassLevel } from '../src/survivors/data/altar';
import { canEquip, canSelectSpecTalent, selectSpecTalent, refundSpecTree, activeSpecTalentNodes, claimDaily, recordDailyProgress, syncDaily, checkAltarDiscoveries, recordClassRun, syncProgressionUnlocks, activeSpecIds, equippedItems, loadSave, migrate, newSave, offerAtAltar, writeSave, SAVE_KEY, SAVE_VERSION, type KV } from '../src/survivors/engine/persistence';
import { activeEnhancers, computeRunStats, enhancedValue, gearBonus, specHookStatBonus, specTalentBonus } from '../src/survivors/engine/statCalc';
import { SurvivorsSim, STEP } from '../src/survivors/engine/sim';
import { SPEC_SYNERGIES, specSynergyFor } from '../src/survivors/data/specSynergies';

function runTest(name: string, fn: () => void): void {
  fn();
  console.log(`PASS ${name}`);
}
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
class MemStore implements KV {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}

runTest('overhaul affix counts, 6-stat slot pools, distinct stats, enhancer only on Legendary', () => {
  const rand = seeded(1);
  let n = 0;
  for (const rarity of RARITIES) {
    for (const slot of GEAR_SLOTS) {
      for (let k = 0; k < 40; k++) {
        const it = generateGear(`t${n++}`, rand, { rarity, slot });
        const bonus = it.weaponType === '2h_greatsword' || it.weaponType === 'bow' ? 1 : 0;
        assert.ok(it.stats.length >= RARITY[rarity].minStats + bonus && it.stats.length <= RARITY[rarity].maxStats + bonus, `${rarity} ${slot}`);
        assert.equal(new Set(it.stats.map((s) => s.stat)).size, it.stats.length, 'distinct');
        assert.equal(!!it.enhancer, rarity === 'legendary');
        for (const s of it.stats) assert.ok(s.value > 0);
      }
    }
  }
  for (const slot of GEAR_SLOTS) assert.equal(SLOT_AFFIX_POOLS[slot].length, 6, `${slot} has 6 affixes`);
});

runTest('Legendary enhancer matches the requested class', () => {
  const rand = seeded(2);
  for (const classId of ['warrior', 'mage'] as const) {
    for (let k = 0; k < 30; k++) {
      const it = generateGear(`l${k}`, rand, { rarity: 'legendary', classId });
      assert.equal(ENHANCERS[it.enhancer!].classId, classId);
    }
  }
});

runTest('rarity roll respects weights; caches never give Common', () => {
  const rand = seeded(3);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 5000; i++) {
    const r = rollRarity(rand);
    counts[r] = (counts[r] ?? 0) + 1;
  }
  assert.ok((counts.common ?? 0) > (counts.legendary ?? 0) * 5);
  for (let i = 0; i < 500; i++) assert.notEqual(rollRarity(rand, true), 'common');
});

runTest('salvage yields 5/12/25/50/100 Scrap (+half of enhance Scrap), Legendaries pay Ley Gems', () => {
  const rand = seeded(4);
  assert.deepEqual(RARITIES.map((r) => salvageValue(generateGear('s', rand, { rarity: r })).scrap), [5, 12, 25, 50, 100]);
  assert.deepEqual(RARITIES.map((r) => salvageValue(generateGear('s', rand, { rarity: r })).leyGems), [0, 0, 0, 0, 2]);
  const it = generateGear('s2', rand, { rarity: 'rare' });
  it.plus = 2;
  assert.equal(salvageValue(it).scrap, 25 + Math.floor((10 + 25) / 2));
  const leg = generateGear('s3', rand, { rarity: 'legendary' });
  leg.plus = 3;
  assert.equal(salvageValue(leg).leyGems, 3);
});

runTest('overhaul: zero rarity level gates (every item equippable at Lv 1)', () => {
  const rand = seeded(5);
  assert.deepEqual(RARITIES.map((r) => generateGear('q', rand, { rarity: r }).requiredLevel), [1, 1, 1, 1, 1]);
  assert.equal(canEquipItem('warrior', generateGear('q2', rand, { rarity: 'legendary', classId: 'warrior' })), true);
});

runTest('enhancement +0..+5 costs the curve, needs both currencies, caps at +5', () => {
  assert.deepEqual(ENHANCE_COST, [
    { gold: 50, scrap: 10 }, { gold: 120, scrap: 25 }, { gold: 250, scrap: 50 }, { gold: 450, scrap: 90 }, { gold: 800, scrap: 150 },
  ]);
  const it = generateGear('e', seeded(5), { rarity: 'epic' });
  let w = { gold: 49, scrap: 999 };
  assert.equal(enhance(it, w), null, 'not enough gold');
  w = { gold: 5000, scrap: 5 };
  assert.equal(enhance(it, w), null, 'not enough scrap');
  w = { gold: 5000, scrap: 1000 };
  for (let i = 0; i < MAX_PLUS; i++) w = enhance(it, w)!;
  assert.equal(it.plus, 5);
  assert.deepEqual(w, { gold: 5000 - 1670, scrap: 1000 - 325 });
  assert.equal(enhanceCost(it), null);
  assert.equal(enhance(it, w), null);
  assert.ok(Math.abs(enhancedValue(0.1, 5) - 0.15) < 1e-9, '+10% per rank');
});

runTest('statCalc aggregates class base + gear (with + & dual-wield) + Skill Tree', () => {
  const g1 = { id: 'a', slot: 'weapon' as const, rarity: 'uncommon' as const, name: 'x', plus: 2, requiredLevel: 1, baseWeaponPower: 10, weaponType: '1h_mace' as const, stats: [{ stat: 'haste' as GearStat, value: 0.05 }, { stat: 'critChance' as GearStat, value: 0.02 }] };
  const g1Off = { id: 'a2', slot: 'offhand' as const, rarity: 'common' as const, name: 'x2', plus: 0, requiredLevel: 1, baseWeaponPower: 10, weaponType: '1h_mace' as const, stats: [] };
  const g2 = { id: 'b', slot: 'armor' as const, rarity: 'rare' as const, name: 'y', plus: 0, requiredLevel: 1, baseArmor: 50, stats: [{ stat: 'haste' as GearStat, value: 0.03 }, { stat: 'maxHp' as GearStat, value: 12 }, { stat: 'armorPct' as GearStat, value: 0.05 }] };
  const gb = gearBonus([g1, g1Off, g2, null]);
  assert.ok(Math.abs((gb.haste ?? 0) - (0.05 * 1.2 + 0.03)) < 1e-9);
  assert.equal(gb.weaponPower, 10 * 1.2 + 10 * 0.6, 'dual wield 1.0x + 0.6x');
  const slowBurn = SPEC_TALENT_TREES.spec_pyromancy.find((n) => n.id === 'slow_burn')!;
  const ashenVigor = SPEC_TALENT_TREES.spec_pyromancy.find((n) => n.id === 'ashen_vigor')!;
  const tb = specTalentBonus([slowBurn, ashenVigor]);
  assert.ok(Math.abs((tb.burnDuration ?? 0) - 0.6) < 1e-9);
  assert.ok(Math.abs((tb.killHeal ?? 0) - 0.006) < 1e-9);
  const rs = computeRunStats(CLASSES.warrior, gb, tb);
  assert.equal(rs.maxHp, 240 + 12);
  assert.ok(Math.abs(rs.haste - (0.06 + 0.03)) < 1e-9);
  assert.equal(rs.armor, Math.round(50 * 1.05));
  assert.ok(Math.abs(rs.armorDr - rs.armor / (rs.armor + 100)) < 1e-9);
  assert.ok(Math.abs(rs.crit - (0.08 + 0.024)) < 1e-9);
  assert.ok(Math.abs(rs.burnDurMul - 1.6) < 1e-9);
  const sim = new SurvivorsSim({ classId: 'warrior', bonuses: [gb], specTalents: [slowBurn, ashenVigor], rerollTokens: 2 });
  assert.equal(sim.maxHp, 252);
  assert.equal(sim.rerolls, 2);
  // Sentinel shield armor +25% and thorns +50% from all sources
  const shield = { id: 'sh', slot: 'offhand' as const, offhandType: 'shield' as const, rarity: 'rare' as const, name: 'Tower', plus: 0, requiredLevel: 1, baseArmor: 100, stats: [{ stat: 'thorns' as GearStat, value: 0.2 }] };
  const sentinelHooks = specHookStatBonus(CLASSES.paladin.specs.find((sp) => sp.id === 'spec_sentinel')!.passiveHooks);
  const prs = computeRunStats(CLASSES.paladin, gearBonus([shield]), sentinelHooks);
  assert.equal(prs.armor, 125, 'Sentinel shield armor +25%');
  assert.ok(Math.abs(prs.thorns - 0.3) < 1e-9, 'Sentinel thorns +50% (0.2 -> 0.3)');
});

runTest('Haste really shortens cooldowns in the sim', () => {
  const count = (haste: number) => {
    const sim = new SurvivorsSim({ classId: 'mage', seed: 1, bonuses: [{ haste }] });
    // no wave spawns: only the 8 dummies, so a level-up can't pause one run
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (sim as any).act = { ...sim.act, waves: [{ from: 0, name: 'test', spawnMul: 0, mix: { thrall: 1 } }] };
    sim.hp = sim.maxHp = 1e9;
    for (let i = 0; i < 8; i++) sim.spawnEnemy('thrall', sim.px + 40, sim.py + i * 4).hp = 1e6;
    for (let i = 0; i < 60 * 10; i++) sim.step();
    return sim.stats.damageDealt;
  };
  assert.ok(count(0.5) > count(0) * 1.3);
});

runTest('per-spec 3-tier trees: 8 options (3/3/2), 3/6/10 Ley Gems, free tier swap & respec', () => {
  const s = newSave();
  for (const cls of ['warrior', 'mage', 'paladin'] as const) {
    for (const sp of CLASSES[cls].specs) {
      const nodes = SPEC_TALENT_TREES[sp.id];
      assert.equal(nodes.length, 8, `${sp.id} has 8 options`);
      assert.equal(nodes.filter((n) => n.tier === 1).length, 3);
      assert.equal(nodes.filter((n) => n.tier === 2).length, 3);
      assert.equal(nodes.filter((n) => n.tier === 3).length, 2);
    }
  }
  assert.deepEqual(SPEC_TREE_TIER_COSTS, { 1: 3, 2: 6, 3: 10 });
  const t1a = SPEC_TALENT_TREES.spec_arms[0];
  const t1b = SPEC_TALENT_TREES.spec_arms[1];
  const furyT1 = SPEC_TALENT_TREES.spec_fury[0];
  // Not enough Ley Gems
  assert.equal(canSelectSpecTalent(s, 'warrior', t1a).ok, false);
  s.leyGems = 20;
  // Spec 1 (Arms) open at Lv 0, Spec 2 (Fury) locked until Lv 5
  assert.ok(selectSpecTalent(s, 'warrior', t1a));
  assert.equal(s.leyGems, 17);
  assert.equal(selectSpecTalent(s, 'warrior', furyT1), false, 'Fury tree locked while Fury spec is locked');
  // Swapping inside a bought tier is free
  assert.equal(canSelectSpecTalent(s, 'warrior', t1b).freeSwap, true);
  assert.ok(selectSpecTalent(s, 'warrior', t1b));
  assert.equal(s.leyGems, 17);
  assert.deepEqual(activeSpecTalentNodes(s, ['spec_arms']).map((n) => n.id), [t1b.id]);
  // Free Respec refunds 100% of Ley Gems
  refundSpecTree(s, 'spec_arms');
  assert.equal(s.leyGems, 20);
  assert.equal(activeSpecTalentNodes(s, ['spec_arms']).length, 0);
  assert.equal(migrate({ version: 2, talents: { warrior: { might: 3, keystone: 1 } } }).leyGems, 0, 'pre-v5 resets');
});

runTest('enhancers: only the matching class activates; each does something', () => {
  const leg = (enhancer: string) => ({ id: enhancer, slot: 'relic' as const, rarity: 'legendary' as const, name: 'L', plus: 0, stats: [], enhancer });
  assert.deepEqual(activeEnhancers([leg('rimeblink'), leg('ironBastion')], 'mage'), ['rimeblink']);

  // Rimeblink: foes at the destination get hit
  const m = new SurvivorsSim({ classId: 'mage', enhancers: ['rimeblink'] });
  const far = m.spawnEnemy('thrall', m.px + 190, m.py);
  m.input.mx = 1;
  m.input.dash = true;
  m.step();
  assert.ok(far.hp < far.maxHp && far.chill > 0);

  // Iron Bastion: getting hit claps nearby foes
  const w = new SurvivorsSim({ classId: 'warrior', enhancers: ['ironBastion'] });
  w.abilities.length = 0;
  const near = w.spawnEnemy('thrall', w.px + 10, w.py);
  near.hp = near.maxHp = 1e6;
  w.step();
  w.step();
  assert.ok(near.hp < 1e6, 'bastion clap');

  // Juggernaut's Wake: charge leaves fissures
  const j = new SurvivorsSim({ classId: 'warrior', enhancers: ['juggernautsWake'] });
  j.input.mx = 1;
  j.input.dash = true;
  for (let i = 0; i < 6; i++) j.step();
  assert.ok(j.zones.some((z) => z.kind === 'fissure'));

  // Ley-Conduit: more output than without
  const dmg = (enh: string[]) => {
    const s = new SurvivorsSim({ classId: 'mage', seed: 4, enhancers: enh });
    s.hp = s.maxHp = 1e9;
    for (let i = 0; i < 12; i++) s.spawnEnemy('thrall', s.px + 60 + i * 3, s.py).hp = 1e6;
    for (const e of s.enemies) e.maxHp = 1e6;
    (s as unknown as { spawnAcc: number }).spawnAcc = -1e9;
    for (let i = 0; i < 60 * 10; i++) s.step();
    return s.stats.damageDealt;
  };
  assert.ok(dmg(['leyConduit']) > dmg([]) * 1.05);

  // Cinderheart: burning deaths explode
  const c = new SurvivorsSim({ classId: 'mage', enhancers: ['cinderheart'] });
  c.abilities.length = 0;
  const victim = c.spawnEnemy('thrall', c.px + 200, c.py);
  const bystander = c.spawnEnemy('thrall', c.px + 230, c.py);
  bystander.hp = bystander.maxHp = 1e6;
  victim.burn = 2;
  victim.burnDps = 1;
  c.hurtEnemy(victim, 1e4);
  c.step();
  assert.ok(bystander.hp < 1e6, 'cinder blast');

  // Executioner's Oath: synergy kill refunds charge CD
  const x = new SurvivorsSim({ classId: 'warrior', enhancers: ['executionersOath'] });
  x.dashCd = 3;
  const v = x.spawnEnemy('thrall', x.px + 300, x.py);
  x.hurtEnemy(v, 1e4, true);
  assert.ok(Math.abs(x.dashCd - 2.5) < 1e-9);
});

runTest('gold is found in runs and rewards scale with time and wins', () => {
  const sim = new SurvivorsSim({ seed: 2 });
  for (let i = 0; i < 60 * 60; i++) {
    sim.step();
    if (sim.state === 'levelup') sim.choose(0);
  }
  assert.ok(sim.goldFound > 0, `gold ${sim.goldFound}`);
  let id = 0;
  const next = () => `r${id++}`;
  const short = runRewards({ time: 30, level: 3, kills: 20, won: false, goldFound: 2, classId: 'warrior' }, seeded(1), next);
  const long = runRewards({ time: 420, level: 20, kills: 900, won: false, goldFound: 80, classId: 'warrior' }, seeded(1), next);
  const win = runRewards({ time: 640, level: 28, kills: 1800, won: true, goldFound: 150, classId: 'mage' }, seeded(1), next);
  assert.equal(short.items.length, 0);
  assert.ok(long.gold > short.gold && long.runScore > short.runScore && long.items.length >= 2);
  assert.ok(win.gold > long.gold && win.runScore > long.runScore && win.leyGems >= 3);
  assert.equal(win.classXpEarned, Math.round(win.runScore * 0.25));
  assert.ok(RARITIES.indexOf(win.items[win.items.length - 1].rarity) >= 2, 'win guarantees a Rare+');
});

runTest('save round-trips, migrates junk, and drops dangling equips', () => {
  const store = new MemStore();
  const s = newSave();
  s.gold = 321;
  s.specTrees.spec_pyromancy = { boughtTiers: [1], picks: { 1: 'twin_embers' } };
  const it = generateGear('g1', seeded(9), { slot: 'ring1', rarity: 'epic' });
  s.inventory.push(it);
  s.equipped.mage.ring1 = 'g1';
  s.equipped.warrior.weapon = 'nope';
  writeSave(s, store);
  const back = loadSave(store);
  assert.equal(back.gold, 321);
  assert.equal(back.specTrees.spec_pyromancy?.picks?.[1], 'twin_embers');
  assert.equal(equippedItems(back, 'mage')[GEAR_SLOTS.indexOf('ring1')]?.id, 'g1');
  assert.equal(back.equipped.warrior.weapon, null);
  store.setItem(SAVE_KEY, '{not json');
  assert.equal(loadSave(store).gold, 0);
  assert.equal(migrate({ version: SAVE_VERSION, gold: -5, rerollTokens: 99 }).gold, 0);
  assert.equal(migrate({ version: SAVE_VERSION, rerollTokens: 99 }).rerollTokens, 5);
  assert.equal(loadSave(null).version, SAVE_VERSION);
  void STEP;
});

runTest('save v5: 9 slots, auto-salvage filter, and clean reset of pre-v5 saves', () => {
  const old = migrate({
    version: 4,
    gold: 999,
    inventory: [{ id: 'a', slot: 'ring1', rarity: 'rare', name: 'Ley-Ring', stats: [{ stat: 'defense', value: 0.02 }], plus: 0 }],
    equipped: { mage: { weapon: null, helm: null, armor: null, boots: null, relic: null, ring: 'a' } },
  });
  assert.equal(old.version, SAVE_VERSION);
  assert.equal(old.gold, 0);
  assert.equal(old.inventory.length, 0);
  assert.equal(old.equipped.mage.ring1, null);
  assert.equal(old.equipped.mage.ring2, null);
  assert.equal(GEAR_SLOTS.length, 9);
  const v5 = migrate({ version: SAVE_VERSION, leyGems: 7, lootFilter: { enabled: true, minRarity: 'rare' } });
  assert.equal(v5.leyGems, 7);
  assert.equal(v5.lootFilter.enabled, true);
  // plain short runs pay no gems; 5:00 survival pays one
  let n = 0;
  const next = () => `x${n++}`;
  assert.equal(runRewards({ time: 240, level: 10, kills: 200, won: false, goldFound: 0, classId: 'mage' }, seeded(2), next).leyGems, 0);
  assert.equal(runRewards({ time: 300, level: 10, kills: 200, won: false, goldFound: 0, classId: 'mage' }, seeded(2), next).leyGems, 1);
  assert.ok(runRewards({ time: 600, level: 25, kills: 900, won: true, goldFound: 0, classId: 'mage' }, seeded(2), next).leyGems > 0);
  // Altar discoveries grant Embers
  const d = newSave();
  d.milestones.mimicSlain = true;
  const found = checkAltarDiscoveries(d);
  assert.ok(found.length > 0 && d.leyGems > 0);
});

runTest('variable frame steps (90/120 Hz) keep time exact and state sane', () => {
  for (const hz of [90, 120]) {
    const sim = new SurvivorsSim({ seed: 5, classId: 'mage' });
    for (let i = 0; i < hz * 20; i++) {
      sim.step(1 / hz);
      if (sim.state === 'levelup') sim.choose(0);
    }
    assert.ok(Math.abs(sim.time - 20) < 1e-6 || sim.state !== 'playing');
    assert.ok(Number.isFinite(sim.px) && Number.isFinite(sim.hp));
  }
});

runTest('chunk 8: progressive unlocks, Blood Altar offerings & hidden discoveries', () => {
  const s = newSave();
  assert.deepEqual(s.unlockedAbilities.warrior, ['heroicStrike', 'cleave', 'throwingAxe']);
  assert.deepEqual(s.unlockedShared, ['boneVolley', 'ironAegis']);

  // Cannot offer without currency
  assert.equal(offerAtAltar(s, 'seal_thunderClap'), null);
  s.gold = 100;
  s.leyGems = 3;
  const awakened = offerAtAltar(s, 'seal_thunderClap');
  assert.ok(awakened);
  assert.equal(s.gold, 20);
  assert.equal(s.leyGems, 1);
  assert.ok(s.unlockedAbilities.warrior.includes('thunderClap'));

  // Hidden milestone discovery (slaying Mimic awakens Blood Leech)
  s.milestones.mimicSlain = true;
  const found = checkAltarDiscoveries(s);
  assert.ok(found.some((x) => x.id === 'seal_bloodLeech'));
  assert.ok(s.unlockedShared.includes('bloodLeech'));
});

runTest('v3 forge: reroll value, affix and enchant', () => {
  const item = generateGear('g1', () => 0.1, { rarity: 'rare', classId: 'warrior' });
  const before = item.stats[0].stat;
  // affix: Gold + Scrap, a distinct stat
  assert.equal(rerollAffix(item, 0, { gold: 0, scrap: 0 }, () => 0.9), null);
  const c0 = rerollAffixCost(item);
  const w = rerollAffix(item, 0, { gold: c0.gold, scrap: c0.scrap }, () => 0.9);
  assert.deepEqual(w, { gold: 0, scrap: 0 });
  const c1 = rerollAffixCost(item);
  assert.equal(c1.scrap, Math.round(c0.scrap * 1.5), '+50% reroll escalation');
  assert.notEqual(item.stats[0].stat, before);
  assert.equal(new Set(item.stats.map((x) => x.stat)).size, item.stats.length);
  // value: Gold by rarity, stays inside the range
  assert.equal(rerollValue(item, 0, REROLL_VALUE_COST.rare - 1, () => 0.5), null);
  assert.equal(rerollValue(item, 0, REROLL_VALUE_COST.rare, () => 0.999), 0);
  const rg = statRange(item, 0)!;
  assert.ok(item.stats[0].value >= rg.min - 1e-9 && item.stats[0].value <= rg.max + 1e-9);
  // enchant: Legendary only, different enhancer of the same class
  assert.equal(rerollEnchant(item, 99, () => 0.5), null);
  const leg = generateGear('L', () => 0.2, { rarity: 'legendary', classId: 'mage' });
  const e0 = leg.enhancer;
  assert.equal(rerollEnchant(leg, 1, () => 0.5), null);
  const left = rerollEnchant(leg, 2, () => 0.5);
  assert.equal(left, 0);
  assert.notEqual(leg.enhancer, e0);
});

runTest('chunk 8: shared abilities cast and unlockedAbilities restricts draft pool', () => {
  const sim = new SurvivorsSim({
    seed: 9,
    classId: 'warrior',
    starters: ['heroicStrike', 'cleave'],
    unlockedAbilities: ['heroicStrike', 'cleave', 'throwingAxe', 'boneVolley', 'ironAegis'],
  });
  assert.deepEqual(sim.draftPool(), ['throwingAxe', 'boneVolley', 'ironAegis']);

  // Test all 4 shared abilities deal damage / heal / create snare zone
  const s2 = new SurvivorsSim({ seed: 10 });
  s2.devGod = true;
  s2.hp = 100;
  for (const id of ['boneVolley', 'ironAegis', 'bloodLeech', 'leySnare']) {
    s2.setAbilityLevel(id, 1);
  }
  const t = s2.spawnEnemy('thrall', s2.px + 50, s2.py);
  t.hp = 500;
  for (let i = 0; i < 320; i++) {
    s2.step();
    if (s2.state === 'levelup') s2.choose(0);
  }
  assert.ok(t.hp < 500, 'Shared abilities should damage enemy');
  assert.ok(s2.hp > 100, 'Blood Leech should heal player');
});

runTest('v4: class levels gate specs (Lv 0/5/15), manuals (Lv 5/10/15) and Spec Synergy (Lv 25)', () => {
  assert.equal(classLevelForXp(0), 0);
  assert.equal(xpForNextClassLevel(0), 60);
  const p = classXpProgress(70);
  assert.equal(p.level, 1);
  assert.equal(p.current, 10);
  assert.equal(p.needed, xpForNextClassLevel(1));
  const s = newSave();
  syncProgressionUnlocks(s);
  const W = CLASSES.warrior;
  assert.deepEqual(s.unlockedSpecs.warrior, [W.specs[0].id], 'spec 1 open from the start');
  assert.deepEqual(s.unlockedMoves.warrior, [W.dash.id]);
  assert.equal(s.synergyUnlocked.warrior, false);
  const xpAt = (lv: number) => {
    let x = 0;
    for (let i = 0; i < lv; i++) x += xpForNextClassLevel(i);
    return x;
  };
  s.classXp.warrior = xpAt(5);
  syncProgressionUnlocks(s);
  assert.deepEqual(s.unlockedSpecs.warrior, [W.specs[0].id, W.specs[1].id]);
  assert.deepEqual(s.unlockedMoves.warrior, [W.dash.id, W.specs[0].dashId]);
  s.classXp.warrior = xpAt(10);
  syncProgressionUnlocks(s);
  assert.equal(s.unlockedMoves.warrior.length, 3);
  assert.equal(s.unlockedSpecs.warrior.length, 2);
  s.classXp.warrior = xpAt(15);
  syncProgressionUnlocks(s);
  assert.equal(s.unlockedSpecs.warrior.length, 3);
  assert.equal(s.unlockedMoves.warrior.length, 4);
  assert.equal(s.synergyUnlocked.warrior, false);
  s.classXp.warrior = xpAt(25);
  syncProgressionUnlocks(s);
  assert.equal(s.synergyUnlocked.warrior, true);
  // active specs: last pick, or last two with Synergy
  assert.deepEqual(activeSpecIds(s, 'warrior', ['spec_arms', 'spec_fury', 'spec_protection']), ['spec_fury', 'spec_protection']);
  assert.deepEqual(activeSpecIds(s, 'mage', ['spec_cryomancy']), ['spec_pyromancy'], 'locked spec falls back to spec 1');
  // Altar ranks grant specs + Synergy to every class regardless of level
  const a = newSave();
  a.altarSpecRank = 3;
  syncProgressionUnlocks(a);
  for (const c of ['warrior', 'mage', 'paladin'] as const) {
    assert.equal(a.unlockedSpecs[c].length, 3);
    assert.equal(a.synergyUnlocked[c], true);
  }
  assert.equal(a.unlockedMoves.mage.length, 1, 'Altar ranks do not grant manuals');
  // v3 -> v4 migrate keeps working and opens spec 1
  const m = migrate({ version: SAVE_VERSION, classXp: { mage: xpAt(6) } });
  assert.equal(m.version, SAVE_VERSION);
  assert.deepEqual(m.unlockedSpecs.warrior, ['spec_arms']);
  assert.equal(m.unlockedSpecs.mage.length, 2);
  assert.equal(m.altarSpecRank, 0);
  assert.equal('starterSlots' in m, false);
  // no rarity level gates; class armor/weapon rules govern equipping
  const leg = generateGear('L', seeded(3), { rarity: 'legendary', slot: 'armor', classId: 'mage' });
  assert.equal(canEquip(s, 'mage', leg), true);
  assert.equal(canEquip(s, 'warrior', leg), false, 'Warrior cannot equip Light armor');
  // per-class records
  recordClassRun(s, 'mage', { won: true, time: 610, score: 4000, endlessTime: 10 });
  assert.deepEqual(s.classRecords.mage, { runs: 1, wins: 1, bestTime: 610, bestScore: 4000, bestEndlessTime: 10 });
  assert.equal(s.classRecords.warrior.runs, 0);
  assert.equal(migrate(JSON.parse(JSON.stringify(s))).classRecords.mage.bestScore, 4000);
});

runTest('v3: Descent Score follows the formula', () => {
  const r = { time: 600, level: 20, kills: 1000, won: true, goldFound: 0, classId: 'warrior' as const, elitesSlain: 3, mimicsSlain: 1, actIndex: 2, actDuration: 600 };
  const base = 900 + 600 + 360 + 240 + 60 + 1200;
  const d = descentScore(r);
  assert.equal(d.base, base);
  assert.equal(d.runScore, Math.round(base * 1.45));
  assert.equal(d.classXpEarned, Math.round(d.runScore * 0.25));
  // endless time multiplies
  assert.ok(descentScore({ ...r, time: 900 }).endlessMul > 1);
});

runTest('v3 Endless Descent: the Warden does not end the run, elites keep coming', () => {
  const sim = new SurvivorsSim({ classId: 'mage', endless: true, seed: 7 });
  const w = sim.spawnEnemy('warden', sim.px + 300, sim.py);
  (sim as unknown as { killEnemy(e: unknown): void }).killEnemy(w);
  assert.equal(sim.wardenSlain, true);
  assert.notEqual(sim.state, 'won');
  const normal = new SurvivorsSim({ classId: 'mage', seed: 7 });
  const w2 = normal.spawnEnemy('warden', normal.px + 300, normal.py);
  (normal as unknown as { killEnemy(e: unknown): void }).killEnemy(w2);
  assert.equal(normal.state, 'won');
});

runTest('v3 daily quests: 3 distinct per UTC day, progress, claim once, reset next day', () => {
  const qs = dailyQuestsFor('2026-12-10');
  assert.equal(qs.length, 3);
  assert.equal(new Set(qs.map((q) => q.metric)).size, 3);
  assert.deepEqual(dailyQuestsFor('2026-12-10').map((q) => q.id), qs.map((q) => q.id));
  const s = newSave();
  for (let i = 0; i < 20; i++) recordDailyProgress(s, { kills: 2000, elites: 5, time: 610, won: true, gold: 400, level: 25 }, '2026-12-10');
  const g0 = s.gold;
  const gems0 = s.leyGems;
  assert.ok(claimDaily(s, qs[0].id, '2026-12-10'));
  assert.equal(claimDaily(s, qs[0].id, '2026-12-10'), false);
  assert.equal(s.gold, g0 + qs[0].gold);
  assert.equal(s.leyGems, gems0 + 1);
  syncDaily(s, '2026-12-11');
  assert.deepEqual(s.daily.claimed, []);
  assert.equal(migrate({ version: 2 }).daily.day, '');
});

runTest('v4 Spec Synergy: two specs give both starters, both passives, and the pair bonus', () => {
  // every class has exactly one synergy per spec pair
  for (const cls of Object.values(CLASSES)) {
    const ids = cls.specs.map((sp) => sp.id);
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) assert.ok(specSynergyFor(ids[i], ids[j]), `${ids[i]}+${ids[j]}`);
  }
  for (const syn of SPEC_SYNERGIES) assert.ok(syn.description.length <= 90, syn.id);

  const one = new SurvivorsSim({ classId: 'warrior', specIds: ['spec_fury'], seed: 2 });
  assert.deepEqual(one.starters, ['cleave'], 'the spec sets the starter');
  assert.equal(one.specSynergy, null);

  const two = new SurvivorsSim({ classId: 'paladin', specIds: ['spec_vindication', 'spec_sentinel'], bonuses: [{ thorns: 0.1 }], seed: 2 });
  assert.deepEqual(two.starters, ['zealotStrike', 'judgment']);
  assert.equal(two.specSynergy?.id, 'syn_bastion');
  assert.ok(two.base.thorns > new SurvivorsSim({ classId: 'paladin', specIds: ['spec_vindication'], bonuses: [{ thorns: 0.1 }], seed: 2 }).base.thorns, 'Sentinel passive applies');

  // Hammer of the Bastion: Judgment casts stack Defense
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (two as any).act = { ...two.act, waves: [{ from: 0, name: 'test', spawnMul: 0, mix: { thrall: 1 } }] };
  two.hp = two.maxHp = 1e9;
  for (let i = 0; i < 6; i++) two.spawnEnemy('thrall', two.px + 60, two.py + i * 6).hp = 1e6;
  for (let i = 0; i < 60 * 8; i++) two.step();
  assert.ok(two.synBuffStacks('bastionDef') >= 1, 'Judgment stacked Defense');

  // Thermal Rupture fires on Burning + Chilled foes without recursing
  const mg = new SurvivorsSim({ classId: 'mage', specIds: ['spec_pyromancy', 'spec_cryomancy'], seed: 4 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (mg as any).act = { ...mg.act, waves: [{ from: 0, name: 'test', spawnMul: 0, mix: { thrall: 1 } }] };
  mg.hp = mg.maxHp = 1e9;
  const foes = Array.from({ length: 6 }, (_, i) => mg.spawnEnemy('thrall', mg.px + 50 + i * 8, mg.py));
  for (const f of foes) f.hp = f.maxHp = 1e6;
  for (let i = 0; i < 60 * 8; i++) mg.step();
  assert.ok(foes.some((f) => f.hp < 1e6));
});

runTest('overhaul: auto-salvage filter and 2H offhand lock', () => {
  const r = runRewards({ time: 300, level: 8, kills: 200, won: true, goldFound: 50, classId: 'warrior', chests: 2 }, seeded(9), () => 'id', { enabled: true, minRarity: 'epic' });
  assert.ok(r.autoSalvagedCount > 0 && r.scrap > 0, 'filtered drops auto-salvaged into Scrap');
  const gs = generateGear('w2h', seeded(1), { slot: 'weapon', classId: 'warrior' });
  assert.equal(isOffhandLocked(gs), true, '2H Greatsword locks offhand');
});
