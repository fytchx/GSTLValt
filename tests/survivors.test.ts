// Survivors: classes, 2-of-3 starters, auto-cast, movement abilities,
// Essence/XP, 1-of-3 drafts, every Lv5 synergy, the Warden, perf + caps,
// and statCalc aggregation.
import assert from 'node:assert/strict';
import { SurvivorsSim, STEP } from '../src/survivors/engine/sim';
import { ABILITIES, CLASSES, MAX_ABILITY_LEVEL, MOVEMENT, RUN, SYNERGIES, synergyForPair } from '../src/survivors/data/index';
import { computeRunStats } from '../src/survivors/engine/statCalc';
import { setPieceInCell, setPiecesInRect, solidsInRect } from '../src/survivors/engine/worldLayout';
import { SECRET_TUNING } from '../src/survivors/data/secrets';
import { claimSatchel, migrate } from '../src/survivors/engine/persistence';

function runTest(name: string, fn: () => void): void {
  fn();
  console.log(`PASS ${name}`);
}
function steps(sim: SurvivorsSim, secs: number) {
  const n = Math.round(secs / STEP);
  for (let i = 0; i < n; i++) {
    sim.step();
    if (sim.state === 'levelup') sim.choose(0);
    if (sim.state === 'reliquary') sim.chooseReliquary(0);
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
    assert.ok(MOVEMENT[cls.dash.id]);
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
  // invalid picks fall back to the first starter (one slot, SAVE_VERSION 3)
  const bad = new SurvivorsSim({ classId: 'mage', starters: ['heroicStrike', 'cleave'] });
  assert.deepEqual(bad.abilities.map((a) => a.def.id), CLASSES.mage.starters.slice(0, 1));
  // a single starter is a valid loadout
  const one = new SurvivorsSim({ classId: 'warrior', starters: ['heroicStrike'] });
  assert.deepEqual(one.starters, ['heroicStrike']);
});

runTest('stats: Warrior 240 HP, Mage 180 HP; Armor DR = Armor / (Armor + K)', () => {
  const w = new SurvivorsSim({ classId: 'warrior', bonuses: [{ armor: 100 }] });
  const m = new SurvivorsSim({ classId: 'mage' });
  assert.equal(w.maxHp, 240);
  assert.equal(m.maxHp, 180);
  assert.ok(Math.abs(w.base.armorDr - 0.5) < 1e-9, `expected 50% DR at 100 Armor, got ${w.base.armorDr}`);
  w.spawnEnemy('thrall', w.px + 5, w.py);
  w.step();
  assert.ok(Math.abs(w.maxHp - w.hp - 5 * 0.5) < 0.2, `took ${w.maxHp - w.hp}`);
});

runTest('statCalc aggregates class base + post-total global caps', () => {
  const s = computeRunStats(
    CLASSES.warrior,
    { haste: 0.5, maxHp: 30, armor: 1000 },
    { haste: 0.3, critChance: 0.9, critDamage: 1.5, multicast: 1.5, aoeRange: 0.9, moveSpeed: 0.8, thorns: 1.5, bonusProjectiles: 5 },
  );
  assert.equal(s.maxHp, 270);
  assert.equal(s.haste, 0.6, 'haste capped at 60%');
  assert.equal(s.armorDr, 0.75, 'armorDr capped at 75%');
  assert.equal(s.crit, 0.75, 'crit capped at 75%');
  assert.equal(s.critDamage, 1.0, 'critDamage capped at +100%');
  assert.equal(s.multicast, 1.0, 'multicast capped at 100%');
  assert.equal(s.aoeMul, 1.5, 'aoeMul capped at +50%');
  assert.equal(s.thorns, 1.0, 'thorns capped at 100%');
  assert.equal(s.bonusProjectiles, 3, 'bonusProjectiles capped at +3');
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

runTest('max 5 abilities, Lv5 cap', () => {
  const sim = new SurvivorsSim({ classId: 'mage', seed: 7 });
  for (let i = 0; i < 60; i++) {
    sim.grantLevel();
    while (sim.state === 'levelup') {
      const idx = sim.choices.findIndex((c) => c.type === 'unlock' || c.type === 'upgrade');
      sim.choose(Math.max(0, idx));
    }
  }
  assert.equal(sim.abilities.length, 5);
  for (const a of sim.abilities) assert.ok(a.level <= MAX_ABILITY_LEVEL);
});

runTest('draft flags and always offers a synergy-completing pick on ability levels', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', starters: ['heroicStrike', 'cleave'], seed: 8 });
  sim.setAbilityLevel('heroicStrike', 5);
  sim.setAbilityLevel('cleave', 4);
  for (let k = 0; k < 9; k++) {
    sim.grantLevel();
    if (sim.level % 4 === 2) {
      const c = sim.choices.find((x) => x.completesSynergy);
      assert.ok(c, 'completing pick offered on ability level');
      assert.equal(c!.completesSynergy, 'Sweeping Strikes');
      sim.choose(sim.choices.findIndex((x) => x !== c));
    } else {
      assert.ok(sim.choices.every((x) => x.type === 'passive' || (x.type === 'stat' && !!x.rarity)), 'stat roll level');
      sim.choose(0);
    }
  }
});

runTest('Attack Speed vs Haste separation and Multi-Cast', () => {
  // Attack Speed speeds up Heroic Strike (attack) but not Thunder Clap (spell)
  const a1 = new SurvivorsSim({ seed: 12, classId: 'warrior', starters: ['heroicStrike', 'thunderClap'] });
  const a2 = new SurvivorsSim({ seed: 12, classId: 'warrior', starters: ['heroicStrike', 'thunderClap'], bonuses: [{ attackSpeed: 1.0 }] });
  const hs1 = a1.abilities.find((x) => x.def.id === 'heroicStrike')!;
  const tc1 = a1.abilities.find((x) => x.def.id === 'thunderClap')!;
  const hs2 = a2.abilities.find((x) => x.def.id === 'heroicStrike')!;
  const tc2 = a2.abilities.find((x) => x.def.id === 'thunderClap')!;
  for (let i = 0; i < 15; i++) { a1.step(); a2.step(); }
  assert.ok(hs2.cd < hs1.cd, 'Attack Speed should shorten Heroic Strike cd');
  assert.ok(Math.abs(tc2.cd - tc1.cd) < 1e-6, 'Attack Speed should not affect Thunder Clap cd');

  // Haste speeds up Thunder Clap (spell) but not Heroic Strike (attack)
  const h2 = new SurvivorsSim({ seed: 12, classId: 'warrior', starters: ['heroicStrike', 'thunderClap'], bonuses: [{ haste: 1.0 }] });
  const hhs = h2.abilities.find((x) => x.def.id === 'heroicStrike')!;
  const htc = h2.abilities.find((x) => x.def.id === 'thunderClap')!;
  for (let i = 0; i < 15; i++) h2.step();
  assert.ok(htc.cd < tc1.cd, 'Haste should shorten Thunder Clap cd');
  assert.ok(Math.abs(hhs.cd - hs1.cd) < 1e-6, 'Haste should not affect Heroic Strike cd');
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

runTest('two-pool draft: only own class + neutral; tag-matching abilities drafted more often', () => {
  const count = (bias: any[]) => {
    const hits: Record<string, number> = {};
    for (let seed = 1; seed <= 300; seed++) {
      const sim = new SurvivorsSim({ classId: 'mage', seed, tagBias: bias });
      sim.abilities.length = 0; // isolate the bias from starter tags
      sim.level = 2; (sim as any).pendingLevels = 1;
      for (const c of sim.buildChoices()) {
        if (c.type !== 'unlock') continue;
        const d = ABILITIES[c.id];
        assert.ok(d.pool === 'neutral' || d.classId === 'mage', `${c.id} leaked into mage draft`);
        hits[c.id] = (hits[c.id] ?? 0) + 1;
      }
    }
    return hits;
  };
  const plain = count([]);
  const shielded = count(['shield']);
  assert.ok((shielded.ironAegis ?? 0) > (plain.ironAegis ?? 0), `ironAegis ${shielded.ironAegis} vs ${plain.ironAegis}`);
});

runTest('loadout holds 5 abilities', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 3 });
  for (const id of ['thunderClap', 'throwingAxe', 'rend']) sim.setAbilityLevel(id, 1);
  assert.equal(sim.abilities.length, 5);
});

runTest('class resources fill from their gains and fire their burst', () => {
  // Warrior: Fury from being hurt, Bloodrage boosts attack speed for 4s
  const w = new SurvivorsSim({ classId: 'warrior', seed: 5 });
  w.hp = w.maxHp = 1e9;
  const h0 = w.haste;
  for (let i = 0; i < 9; i++) w.gainResource('hurt');
  assert.equal(w.resourceCaps, 1);
  assert.ok(w.burstTime > 3.9 && w.haste > h0, 'Bloodrage active');
  // Mage: only every 3rd spell cast pays 1 charge; 4 charges = surge
  const m = new SurvivorsSim({ classId: 'mage', seed: 5 });
  const fb = ABILITIES.fireball;
  for (let i = 0; i < 2; i++) m.gainResource('cast', fb);
  assert.equal(m.resource, 0);
  m.gainResource('cast', fb);
  assert.equal(m.resource, 1);
  for (let i = 0; i < 9; i++) m.gainResource('cast', fb);
  assert.equal(m.resourceCaps, 1);
  // attack-type casts never feed Ley-Charges
  const m2 = new SurvivorsSim({ classId: 'mage', seed: 5 });
  for (let i = 0; i < 30; i++) m2.gainResource('cast', ABILITIES.heroicStrike);
  assert.equal(m2.resource, 0);
  // Paladin: blocks feed Zeal
  const p = new SurvivorsSim({ classId: 'paladin', seed: 5 });
  p.onBlock();
  assert.equal(p.resource, 1);
});

runTest('a burst in a real run: resources cap within 3 minutes for every class', () => {
  for (const classId of ['warrior', 'mage', 'paladin'] as const) {
    const sim = new SurvivorsSim({ classId, seed: 11 });
    sim.hp = sim.maxHp = 1e9;
    steps(sim, 180);
    assert.ok(sim.resourceCaps > 0, `${classId} never filled its resource`);
  }
});

runTest('specs: every class has 3 specs whose ids and ability refs resolve', () => {
  const seen = new Set<string>();
  for (const cls of Object.values(CLASSES)) {
    assert.equal(cls.specs.length, 3, cls.id);
    for (const sp of cls.specs) {
      for (const id of [sp.id]) {
        assert.ok(!seen.has(id) && !ABILITIES[id], `id clash ${id}`);
        seen.add(id);
      }
      assert.ok(cls.starters.includes(sp.startingAbilityId as never), `${sp.id} start`);
      const h = sp.passiveHooks;
      for (const ref of [h.onCritAbilityId, h.everyNthCast?.abilityId, h.onHurt?.abilityId]) {
        if (ref) assert.ok(ABILITIES[ref], `${sp.id} -> ${ref}`);
      }
    }
  }
});

runTest('specs: starting ability is locked in (slot count kept)', () => {
  for (const cls of Object.values(CLASSES)) {
    for (const sp of cls.specs) {
      const sim = new SurvivorsSim({ classId: cls.id, specId: sp.id, starters: cls.starters.filter((s) => s !== sp.startingAbilityId).slice(0, 2), seed: 3 });
      assert.ok(sim.starters.includes(sp.startingAbilityId), `${sp.id} lock`);
      assert.equal(sim.starters.length, 2);
      sim.hp = sim.maxHp = 1e9;
      steps(sim, 20);
    }
  }
});

runTest('no spec = base class (parity safe)', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 1 });
  assert.equal(sim.spec, null);
});

runTest('chunk1: string seed produces identical draft cards and isolated sub-streams', () => {
  const a = new SurvivorsSim({ classId: 'mage', seed: 'LEY-94K' });
  const b = new SurvivorsSim({ classId: 'mage', seed: 'ley-94k' });
  assert.equal(a.seedCode, 'LEY-94K');
  assert.equal(b.seedCode, 'LEY-94K');
  // Consume combat/spawn RNG in `a` only — draftRng must remain untouched!
  for (let i = 0; i < 20; i++) a.rand();
  steps(a, 5);
  a.grantLevel();
  b.grantLevel();
  assert.deepEqual(
    a.choices.map((c) => c.id),
    b.choices.map((c) => c.id),
  );
});

runTest('chunk1: banish removes ability from draft pool and pin holds Slot 1 across reroll', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 'PIN-77X', rerollTokens: 3 });
  sim.grantLevel();
  assert.equal(sim.state, 'levelup');
  assert.equal(sim.banishesLeft, 2);

  // Pin card at index 1 and reroll -> must appear at index 0
  const pinnedId = sim.choices[1].id;
  assert.equal(sim.togglePin(1), true);
  assert.equal(sim.reroll(), true);
  assert.equal(sim.choices[0].id, pinnedId);

  // Banish card at index 1 -> consumes 1 charge and excludes it from future drafts
  const banishedId = sim.choices[1].id;
  assert.equal(sim.banish(1), true);
  assert.equal(sim.banishesLeft, 1);
  assert.ok(sim.banishedIds.has(banishedId));
  assert.ok(!sim.choices.some((c) => c.id === banishedId));

  // Choosing clears pin
  sim.choose(0);
  assert.equal(sim.pinnedChoice, null);
});

runTest('chunk2: stalker telegraphs 0.45s claw-line before lunging', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 'STK-200' });
  sim.devGod = true;
  const st = sim.spawnEnemy('stalker', sim.px + 120, sim.py);
  st.hp = st.maxHp = 500;
  st.aiCd = 0;
  sim.step(1 / 60);
  assert.ok(st.aiTele > 0.4, 'stalker entered 0.45s telegraph');
  assert.ok(sim.fx.some((f) => f.kind === 'line'), 'crimson line telegraph emitted');
  steps(sim, 0.5);
  assert.ok(st.aiTime > 0, 'stalker lunged after telegraph');
});

runTest('chunk2: hexer backpedals under 120px and channels 0.85s purple rune', () => {
  const sim = new SurvivorsSim({ classId: 'mage', seed: 'HEX-240' });
  sim.devGod = true;
  const hx = sim.spawnEnemy('hexer', sim.px + 80, sim.py);
  hx.shotCd = 0.01;
  const startDist = Math.hypot(hx.x - sim.px, hx.y - sim.py);
  steps(sim, 0.2);
  const endDist = Math.hypot(hx.x - sim.px, hx.y - sim.py);
  assert.ok(hx.aiTele > 0, 'hexer channeling purple rune telegraph');
  assert.ok(sim.fx.some((f) => f.kind === 'slam' && f.color === '#a676e0'), 'purple slam rune emitted');
  assert.ok(endDist > startDist, 'hexer backpedaled when under 120px');
});

runTest('chunk2: seeded formation wave fires at 75s', () => {
  const sim = new SurvivorsSim({ classId: 'paladin', seed: 'FRM-075' });
  sim.devGod = true;
  sim.devJumpTo(74.9);
  steps(sim, 0.25);
  assert.ok(sim.lastFormationKind === 'breachRing' || sim.lastFormationKind === 'stalkerPhalanx', 'formation spawned at 75s');
});

runTest('discovery: no landmarks at run start; the Director finds them later, off screen, deterministically', () => {
  const a = new SurvivorsSim({ classId: 'warrior', seed: 'MUT-300' });
  const b = new SurvivorsSim({ classId: 'warrior', seed: 'MUT-300' });
  assert.ok(a.mutator && b.mutator && a.mutator.id === b.mutator.id);
  assert.equal(a.landmarks.length, 0, 'nothing handed out at the start');
  for (const sim of [a, b]) {
    sim.devGod = true;
    steps(sim, 70);
    assert.equal(sim.landmarks.length, 0, 'nothing before minTime');
    // walk east to earn explore luck
    for (let i = 0; i < 240 * 60 && sim.discoveriesSpawned === 0; i++) {
      sim.px += 1.2;
      sim.faceX = 1;
      sim.faceY = 0;
      sim.step();
      if (sim.state === 'levelup') sim.choose(0);
      if (sim.state === 'reliquary') sim.chooseReliquary(0);
    }
  }
  assert.ok(a.discoveriesSpawned >= 1, 'the Director spawned a find');
  assert.deepEqual(a.landmarks.map((l) => [l.kind, l.x, l.y]), b.landmarks.map((l) => [l.kind, l.x, l.y]));
});

runTest('discovery: spawnDiscovery places finds off screen and walking onto one uses it', () => {
  const sim = new SurvivorsSim({ classId: 'mage', seed: 'DSC-001' });
  sim.devGod = true;
  steps(sim, 1);
  const lm = sim.spawnDiscovery()!;
  const d = Math.hypot(lm.x - sim.px, lm.y - sim.py);
  assert.ok(d >= 600, `spawned ${Math.round(d)} away (off screen)`);
  assert.equal(lm.seen, false);
  sim.px = lm.x;
  sim.py = lm.y;
  sim.step(1 / 60);
  assert.equal(lm.used, true);
  assert.equal(lm.seen, true);
});

runTest('world layout: start cell is the Act start piece and layout is seeded', () => {
  const ox = RUN.arenaW / 2;
  const oy = RUN.arenaH / 2;
  const s0 = setPieceInCell(0, 0, 123, 'prison', ox, oy)!;
  assert.equal(s0.def.id, 'guardhouseEntry');
  const near1 = setPiecesInRect(ox - 3000, oy - 3000, ox + 3000, oy + 3000, 123, 'prison', ox, oy).map((p) => `${p.def.id}@${p.x},${p.y}`);
  const near2 = setPiecesInRect(ox - 3000, oy - 3000, ox + 3000, oy + 3000, 123, 'prison', ox, oy).map((p) => `${p.def.id}@${p.x},${p.y}`);
  const other = setPiecesInRect(ox - 3000, oy - 3000, ox + 3000, oy + 3000, 999, 'prison', ox, oy).map((p) => `${p.def.id}@${p.x},${p.y}`);
  assert.deepEqual(near1, near2);
  assert.notDeepEqual(near1, other);
  assert.ok(near1.length >= 12, `pieces around the start: ${near1.length}`);
  // footprints never overlap
  const ps = setPiecesInRect(ox - 3000, oy - 3000, ox + 3000, oy + 3000, 123, 'prison', ox, oy);
  for (let i = 0; i < ps.length; i++)
    for (let j = i + 1; j < ps.length; j++)
      assert.ok(Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y) >= ps[i].def.radius + ps[j].def.radius, 'no overlap');
});

runTest('solids: only set-piece props marked solid block the hero and enemies', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 'SOLID-1' });
  sim.devGod = true;
  sim.step(1 / 60);
  sim.solids = [{ x: sim.px + 40, y: sim.py, r: 20 }];
  (sim as unknown as { solidKey: string }).solidKey = `${Math.floor(sim.px / 500)},${Math.floor(sim.py / 500)}`;
  sim.px += 35;
  sim.step(1 / 60);
  const so = sim.solids[0];
  assert.ok(Math.hypot(sim.px - so.x, sim.py - so.y) >= so.r + 9.9, 'hero pushed out');
  for (const e of sim.enemies) if (e.alive && !ENEMIES[e.kind].boss) assert.ok(Math.hypot(e.x - so.x, e.y - so.y) >= so.r + e.radius * 0.8 - 0.01);
  // real layouts: solids exist only inside set pieces, and stay rare
  const ox = RUN.arenaW / 2;
  const oy = RUN.arenaH / 2;
  const all = solidsInRect(ox - 4000, oy - 4000, ox + 4000, oy + 4000, 77, 'prison', ox, oy);
  assert.ok(all.length < 40, `solids in an 8000u square: ${all.length}`);
  assert.ok(all.every((q) => Math.hypot(q.x - ox, q.y - oy) > 200), 'start area is clear');
});

function findPiece(seed: number, id: string) {
  const ox = RUN.arenaW / 2;
  const oy = RUN.arenaH / 2;
  for (let R = 1500; R <= 6000; R += 1500) {
    const p = setPiecesInRect(ox - R, oy - R, ox + R, oy + R, seed, 'prison', ox, oy).find((q) => q.def.id === id);
    if (p) return p;
  }
  return null;
}
function killAll(sim: SurvivorsSim, list: { alive: boolean; hp: number }[]) {
  const s = sim as unknown as { hurtEnemy: (e: unknown, d: number, a: boolean, b: boolean, c: boolean) => void };
  for (const e of list) if (e.alive) s.hurtEnemy(e, 1e9, false, false, false);
}

runTest('secrets: Crimson Trail runs middle -> outer ring and its Sacrifice Ring pays the satchel', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 'TRAIL-1' });
  sim.devGod = true;
  sim.step(1 / 60);
  const tr = sim.trail!;
  assert.ok(tr.pts.length >= 3 * 15, 'a real trail');
  const d0 = Math.hypot(tr.pts[0] - sim.originX, tr.pts[1] - sim.originY);
  const d1 = Math.hypot(tr.rx - sim.originX, tr.ry - sim.originY);
  assert.ok(d0 > 1000 && d0 < 1300, `starts in the middle ring (${Math.round(d0)})`);
  assert.ok(d1 > 2000, `ends in the outer ring (${Math.round(d1)})`);
  sim.px = tr.rx;
  sim.py = tr.ry;
  sim.step(1 / 60);
  assert.equal(tr.state, 'active');
  for (let n = 0; n < 40 && tr.state === 'active'; n++) {
    const e = sim.spawnEnemy('thrall', tr.rx + 20, tr.ry);
    killAll(sim, [e]);
    sim.step(1 / 60);
    if (sim.state === 'levelup') sim.choose(0);
    if (sim.state === 'reliquary') sim.chooseReliquary(0);
  }
  assert.equal(tr.state, 'done', `kills ${tr.kills}`);
  assert.ok(sim.secretsDone.includes('crimsonTrail'));
  assert.equal(sim.satchel.ap, 1);
  assert.equal(sim.claimSatchel(), null, 'not claimable unless the run is survived');
});

runTest('secrets: Whispering Grate locks you in on the spot until the chains break', () => {
  const sim = new SurvivorsSim({ classId: 'mage', seed: 'GRATE-1' });
  sim.devGod = true;
  sim.step(1 / 60);
  const g = findPiece(sim.rng.seed, 'oublietteGrate');
  assert.ok(g, 'an Oubliette Grate exists in the layout');
  sim.px = g!.x;
  sim.py = g!.y;
  for (let i = 0; i < 60 * 5 && !sim.grateLock; i++) {
    sim.px = g!.x;
    sim.py = g!.y;
    sim.step(1 / 60);
    if (sim.state === 'levelup') sim.choose(0);
  }
  const L = sim.grateLock!;
  assert.ok(L, 'lockdown started');
  assert.equal(L.foes.length, 17);
  sim.px = g!.x + 900;
  sim.step(1 / 60);
  assert.ok(Math.hypot(sim.px - g!.x, sim.py - g!.y) <= SECRET_TUNING.grate.fenceRadius, 'cannot leave the fence');
  killAll(sim, L.foes);
  for (let i = 0; i < 5 && sim.grateLock; i++) {
    if (sim.state === 'levelup') sim.choose(0);
    if (sim.state === 'reliquary') sim.chooseReliquary(0);
    sim.step(1 / 60);
  }
  assert.equal(sim.grateLock, null);
  assert.ok(sim.secretsDone.includes('whisperingGrate'));
  assert.equal(sim.satchel.ap, 2);
});

runTest('secrets: carry the candle flame to 4 Gallows braziers, Kael rises, slaying him fills the satchel', () => {
  const sim = new SurvivorsSim({ classId: 'warrior', seed: 'PYRE-1' });
  sim.devGod = true;
  sim.step(1 / 60);
  const y = findPiece(sim.rng.seed, 'gallowsYard')!;
  assert.ok(y, 'a Gallows Yard exists');
  const candle = y.def.parts.find((p) => p.light)!;
  sim.px = y.x + candle.dx;
  sim.py = y.y + candle.dy;
  sim.step(1 / 60);
  assert.ok(sim.kindled > 0, 'kindled at the candle');
  for (const part of y.def.parts.filter((p) => p.name === 'prop_brazier_unlit')) {
    sim.px = y.x + part.dx;
    sim.py = y.y + part.dy + 25;
    sim.step(1 / 60);
  }
  assert.equal(sim.braziers.filter((b) => b.lit).length, 4);
  const kael = sim.elitesAlive.find((e) => e.eliteId === 'kael');
  assert.ok(kael, 'Kael rose');
  killAll(sim, [kael!]);
  for (let i = 0; i < 5 && !sim.secretsDone.includes('penitentBrazier'); i++) {
    if (sim.state === 'levelup') sim.choose(0);
    if (sim.state === 'reliquary') sim.chooseReliquary(0);
    sim.step(1 / 60);
  }
  assert.ok(sim.secretsDone.includes('penitentBrazier'));
  assert.equal(sim.satchel.ap, 1);
});

runTest('secrets: satchel claims only on survival; save migrates altarPoints + secretsFound', () => {
  const legacy = migrate({ version: 3, gold: 5 });
  assert.equal(legacy.gold, 0, 'pre-v5 save resets cleanly');
  const cur = migrate({ version: 5, gold: 5 });
  assert.equal(cur.altarPoints, 0);
  assert.deepEqual(cur.secretsFound, []);
  claimSatchel(cur, { ap: 3, gold: 10, leyGems: 2, scrap: 4, secrets: ['crimsonTrail', 'crimsonTrail'] });
  assert.equal(cur.altarPoints, 3);
  assert.equal(cur.gold, 15);
  assert.equal(cur.leyGems, 2);
  assert.equal(cur.scrap, 4);
  assert.deepEqual(cur.secretsFound, ['crimsonTrail']);
  const again = migrate(JSON.parse(JSON.stringify(cur)));
  assert.equal(again.altarPoints, 3);
  assert.deepEqual(again.secretsFound, ['crimsonTrail']);
});

runTest('chunk3: reliquary chest opens 3 tactical choices and applies selection', () => {
  const sim = new SurvivorsSim({ classId: 'paladin', seed: 'REL-123' });
  sim.dropChest(sim.px, sim.py, false);
  sim.step(1 / 60);
  assert.equal(sim.chestsFound, 1);
  assert.equal(sim.state, 'reliquary');
  assert.equal(sim.reliquaryChoices.length, 3);
  const prevGold = sim.goldFound;
  assert.equal(sim.chooseReliquary(2), true); // Spoils: +1 Chest, +25 Gold, +1 Reroll
  assert.equal(sim.chestsFound, 2);
  assert.equal(sim.goldFound, prevGold + 25);
  assert.equal(sim.state, 'playing');
});

runTest('chunk3: soul-echo spawns past minute 3 and drops rewards on kill', () => {
  const sim = new SurvivorsSim({
    classId: 'mage',
    seed: 'ECH-180',
    lastEcho: { classId: 'warrior', level: 12, damageMul: 1.4, label: 'Warrior Echo (Lv 12)' },
  });
  sim.devGod = true;
  sim.devJumpTo(179.95);
  steps(sim, 0.2);
  const echo = sim.enemies.find((e) => e.alive && e.isEcho);
  assert.ok(echo, 'Soul-Echo spawned past 180s');
  const prevChests = sim.chestsFound;
  echo!.hp = 1;
  sim.hurtEnemy(echo!, 50, false, false, false);
  assert.equal(sim.chestsFound, prevChests + 1);
});

runTest('hunter: companion hound, snare trap, serpent sting poison, and disengage', () => {
  // 1. Companion Hound spawns pet with 50% HP / 60% damage inheritance and bites foes
  const bm = new SurvivorsSim({ classId: 'hunter', specId: 'spec_beastmaster', seed: 11 });
  bm.hp = bm.maxHp = 1e9;
  crowd(bm, 6, 45);
  steps(bm, 2.5);
  assert.ok(bm.pets.length >= 1, 'companionHound spawned at least 1 pet');
  assert.ok(Math.abs(bm.pets[0].hpInherit - 0.75) < 1e-6, 'pet HP inherit is 75%');
  assert.ok(Math.abs(bm.pets[0].damageInherit - 0.6) < 1e-6, 'pet damage inherit is 60%');
  assert.ok(bm.stats.damageDealt > 0, 'hound dealt damage');

  // 2. Snare Trap arms and detonates on nearby foes, applying chill/slow
  const tw = new SurvivorsSim({ classId: 'hunter', specId: 'spec_trapwright', seed: 12 });
  tw.hp = tw.maxHp = 1e9;
  const trapped = tw.spawnEnemy('thrall', tw.px + 30, tw.py);
  trapped.hp = trapped.maxHp = 5000;
  steps(tw, 4.0);
  assert.ok(tw.stats.damageDealt > 0, 'snareTrap detonated and dealt damage');

  // 3. Serpent Sting applies poison DoT
  const mm = new SurvivorsSim({ classId: 'hunter', specId: 'spec_marksman', seed: 13 });
  mm.setAbilityLevel('serpentSting', 1);
  mm.hp = mm.maxHp = 1e9;
  const poisoned = mm.spawnEnemy('thrall', mm.px + 80, mm.py);
  poisoned.hp = poisoned.maxHp = 5000;
  steps(mm, 2.0);
  assert.ok(poisoned.poison > 0, 'serpentSting applied poison DoT');

  // 4. Disengage leaps backward cleanly
  const x0 = mm.px;
  mm.input.mx = 1;
  mm.input.my = 0;
  mm.input.dash = true;
  mm.step();
  steps(mm, 0.25);
  assert.ok(mm.px < x0 - 100, `disengage leaped backward (${x0} -> ${mm.px})`);
});
