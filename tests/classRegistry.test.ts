// Every class entry must be complete and self-consistent, so adding a new
// class to CLASSES fails here (not in-game) when something is missing.
import assert from 'node:assert/strict';
import {
  ABILITIES, CLASSES, CLASS_ORDER, DAMAGE_TAGS, MOVEMENT, SYNERGIES, TALENT_TREES, signatureAbilities,
} from '../src/survivors/data/index';
import { ABILITY_VFX } from '../src/survivors/data/index';
import { VFX_CLIPS } from '../src/survivors/canvas/art/vfxData';

function runTest(name: string, fn: () => void): void {
  fn();
  console.log(`PASS ${name}`);
}

runTest('registry: CLASS_ORDER lists every class once', () => {
  assert.deepEqual([...CLASS_ORDER].sort(), Object.keys(CLASSES).sort());
  for (const [id, cls] of Object.entries(CLASSES)) assert.equal(cls.id, id);
});

runTest('registry: each class is complete', () => {
  for (const cls of Object.values(CLASSES)) {
    const sig = signatureAbilities(cls);
    assert.equal(new Set(sig).size, sig.length, `${cls.id}: duplicate signature ability`);
    for (const a of sig) {
      assert.ok(ABILITIES[a], `${cls.id}: unknown ability ${a}`);
      assert.ok(!ABILITIES[a].shared, `${cls.id}: ${a} is shared, not class-locked`);
    }
    for (const a of cls.initialUnlocks) assert.ok(sig.includes(a), `${cls.id}: unlock ${a} not in its kit`);
    assert.ok(MOVEMENT[cls.dash.id], `${cls.id}: unknown dash ${cls.dash.id}`);
    assert.ok(cls.affinityTags.length > 0, `${cls.id}: no affinity tags`);
    for (const t of cls.affinityTags) assert.ok(DAMAGE_TAGS.includes(t), `${cls.id}: bad tag ${t}`);
    assert.ok(TALENT_TREES[cls.id]?.length, `${cls.id}: no talent tree`);
    for (const k of ['color', 'resourceColor', 'auraColor'] as const) assert.match(cls[k], /^#[0-9a-f]{6}$/i, `${cls.id}.${k}`);
    for (const sp of cls.specs) {
      assert.ok(sig.includes(sp.startingAbilityId), `${cls.id}/${sp.id}: starting ability not in kit`);
      assert.ok(sp.ascendance.charge.amount > 0, `${cls.id}/${sp.id}: Ascendance has no fill rule`);
    }
  }
});

runTest('registry: ability, synergy and class ids never collide', () => {
  const ab = new Set(Object.keys(ABILITIES));
  for (const s of SYNERGIES) {
    assert.ok(!ab.has(s.id), `synergy id ${s.id} reuses an ability id`);
    assert.ok(CLASSES[s.classId], `synergy ${s.id}: unknown class ${s.classId}`);
    const kit = signatureAbilities(CLASSES[s.classId]);
    for (const a of s.pair) assert.ok(kit.includes(a) || ABILITIES[a]?.shared, `synergy ${s.id}: ${a} not in ${s.classId} kit`);
  }
  for (const c of Object.values(CLASSES)) for (const sp of c.specs) {
    assert.ok(!ab.has(sp.id) && !ab.has(sp.ascendance.id), `${sp.id}: spec/ascendance id collides`);
  }
});

runTest('abilities: pool, classId and tags are consistent with class kits', () => {
  for (const a of Object.values(ABILITIES)) {
    assert.ok(a.tags.length > 0, `${a.id}: no tags`);
    for (const t of a.tags) assert.ok(DAMAGE_TAGS.includes(t), `${a.id}: bad tag ${t}`);
    if (a.pool === 'neutral') assert.equal(a.classId, undefined, `${a.id}: neutral with classId`);
    else {
      assert.ok(a.classId && CLASSES[a.classId], `${a.id}: class ability without a class`);
      assert.ok(signatureAbilities(CLASSES[a.classId]).includes(a.id), `${a.id}: not in ${a.classId} kit`);
    }
  }
  for (const cls of Object.values(CLASSES))
    for (const id of signatureAbilities(cls)) assert.equal(ABILITIES[id].classId, cls.id, `${id} classId`);
});

runTest('vfx: every mapped clip exists and every ability id is real', () => {
  for (const [id, set] of Object.entries(ABILITY_VFX)) {
    assert.ok(ABILITIES[id] || MOVEMENT[id as keyof typeof MOVEMENT], `unknown ability ${id}`);
    for (const use of Object.values(set)) assert.ok(VFX_CLIPS[use!.clip], `missing clip ${use!.clip}`);
  }
});
