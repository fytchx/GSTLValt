import affixesRaw from '../../data/affixes.json';
import aspectsRaw from '../../data/aspects.json';
import baseItemsRaw from '../../data/base_items.json';
import effectsRaw from '../../data/effects.json';
import enemiesRaw from '../../data/enemies.json';
import itemsRaw from '../../data/items.json';
import neutralBaselinesRaw from '../../data/neutral_baselines.json';
import spellsRaw from '../../data/spells.json';
import statsRaw from '../../data/stats.json';
import talentsRaw from '../../data/talents.json';
import uniquesRaw from '../../data/uniques.json';
import vestibuleRaw from '../../data/chambers/vestibule.json';
import type {
  AbilityData,
  AffixDef,
  AspectDef,
  BaseItemDef,
  ChamberBlueprint,
  EffectDef,
  EnemyArchetypeDef,
  EnemyArchetypeId,
  EnemyFormulaConfig,
  EnemyTemplateDef,
  ItemInstance,
  ItemTemplateDef,
  NeutralBaselineData,
  NeutralClassDef,
  NeutralClassId,
  OverrideStore,
  SpecDefinition,
  SpellDef,
  StatDef,
  TalentNodeDef,
  UniqueItemDef,
} from '../types/game';

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) {
      deepFreeze(val);
    }
  }
  return obj;
}

export const StatRegistry: Readonly<Record<string, StatDef>> = deepFreeze(
  structuredClone(statsRaw as Record<string, StatDef>),
);

export const EffectRegistry: Readonly<Record<string, EffectDef>> = deepFreeze(
  structuredClone(effectsRaw as Record<string, EffectDef>),
);

export const SpellRegistry: Readonly<Record<string, SpellDef>> = deepFreeze(
  structuredClone(spellsRaw as Record<string, SpellDef>),
);

export const ItemRegistry: Readonly<Record<string, ItemTemplateDef>> = deepFreeze(
  structuredClone(itemsRaw as unknown as Record<string, ItemTemplateDef>),
);

export const BaseItemRegistry: Readonly<Record<string, BaseItemDef>> = deepFreeze(
  structuredClone(baseItemsRaw as unknown as Record<string, BaseItemDef>),
);

export const AffixRegistry: Readonly<Record<string, AffixDef>> = deepFreeze(
  structuredClone(affixesRaw as Record<string, AffixDef>),
);

export const UniqueRegistry: Readonly<Record<string, UniqueItemDef>> = deepFreeze(
  structuredClone(uniquesRaw as Record<string, UniqueItemDef>),
);

export const EnemyRegistry: Readonly<Record<string, EnemyTemplateDef>> = deepFreeze(
  structuredClone(enemiesRaw as Record<string, EnemyTemplateDef>),
);

export const AspectRegistry: Readonly<Record<string, AspectDef>> = deepFreeze(
  structuredClone(aspectsRaw as unknown as Record<string, AspectDef>),
);

export const ChamberRegistry: Readonly<Record<string, ChamberBlueprint>> = deepFreeze({
  vestibule: structuredClone(vestibuleRaw as ChamberBlueprint),
});

export const TalentRegistry: Readonly<Record<string, readonly TalentNodeDef[]>> = deepFreeze(
  structuredClone(talentsRaw as Record<string, TalentNodeDef[]>),
);

const neutralData = neutralBaselinesRaw as NeutralBaselineData;

export const NeutralClassRegistry: Readonly<Record<NeutralClassId, NeutralClassDef>> = deepFreeze(
  structuredClone(neutralData.classes),
);

export const EnemyArchetypeRegistry: Readonly<Record<EnemyArchetypeId, EnemyArchetypeDef>> =
  deepFreeze(structuredClone(neutralData.enemyArchetypes));

export const EnemyBaseFormula: Readonly<EnemyFormulaConfig> = deepFreeze(
  structuredClone(neutralData.enemyFormula),
);

export function resolveNeutralClass(
  classId: NeutralClassId,
  overrides?: OverrideStore | null,
): NeutralClassDef {
  const base = NeutralClassRegistry[classId];
  const cloned = structuredClone(base);
  if (overrides?.stats) {
    if (typeof overrides.stats.stat_armor === 'number') cloned.baseArmor = overrides.stats.stat_armor;
    if (typeof overrides.stats.stat_crit_rating === 'number') {
      cloned.baseCritRating = overrides.stats.stat_crit_rating;
    }
    if (typeof overrides.stats.stat_haste_rating === 'number') {
      cloned.baseHasteRating = overrides.stats.stat_haste_rating;
    }
  }
  return cloned;
}

export function resolveEnemyArchetype(archetypeId: EnemyArchetypeId): EnemyArchetypeDef {
  return structuredClone(EnemyArchetypeRegistry[archetypeId]);
}

export function createEmptyOverrides(): OverrideStore {
  return {
    spells: {},
    items: {},
    effects: {},
    enemies: {},
    stats: {},
    physics: {},
  };
}

export function cloneOverrides(src?: Partial<OverrideStore> | null): OverrideStore {
  return {
    spells: structuredClone(src?.spells ?? {}),
    items: structuredClone(src?.items ?? {}),
    effects: structuredClone(src?.effects ?? {}),
    enemies: structuredClone(src?.enemies ?? {}),
    stats: structuredClone(src?.stats ?? {}),
    physics: structuredClone(src?.physics ?? {}),
  };
}

export function resolveSpellId(idOrAlias: string): string {
  if (SpellRegistry[idOrAlias]) return idOrAlias;
  for (const [id, def] of Object.entries(SpellRegistry)) {
    if (def.aliasIds?.includes(idOrAlias)) return id;
  }
  return idOrAlias;
}

export function resolveSpell(
  spellIdOrAlias: string,
  aspect?: AspectDef | null,
  overrides?: OverrideStore | null,
): SpellDef | null {
  const id = resolveSpellId(spellIdOrAlias);
  const master = SpellRegistry[id];
  if (!master) return null;
  const aspectDelta = aspect?.spellOverrides?.[id] ?? {};
  const devDelta = overrides?.spells?.[id] ?? {};
  return {
    ...master,
    ...aspectDelta,
    ...devDelta,
    tools: [...master.tools],
    applyEffectIds: [...master.applyEffectIds],
    targetEffectIds: [...master.targetEffectIds],
  };
}

export function resolveEffect(
  effectId: string,
  overrides?: OverrideStore | null,
): EffectDef | null {
  const master = EffectRegistry[effectId];
  if (!master) return null;
  const devDelta = overrides?.effects?.[effectId] ?? {};
  const resolved: EffectDef = {
    ...master,
    ...devDelta,
    statModifiers: master.statModifiers ? structuredClone(master.statModifiers) : undefined,
  };
  if (typeof devDelta.duration === 'number') resolved.duration = devDelta.duration;
  if (typeof devDelta.slowAmount === 'number') resolved.slowAmount = devDelta.slowAmount;
  if (typeof devDelta.absorbPctMaxHp === 'number') resolved.absorbPctMaxHp = devDelta.absorbPctMaxHp;
  if (typeof devDelta.damageTakenMult === 'number') resolved.damageTakenMult = devDelta.damageTakenMult;
  if (typeof devDelta.drainPctMaxHpPerSec === 'number') {
    resolved.drainPctMaxHpPerSec = devDelta.drainPctMaxHpPerSec;
  }
  if (typeof devDelta.procChance === 'number') resolved.procChance = devDelta.procChance;
  if (typeof devDelta.damageMin === 'number') resolved.damageMin = devDelta.damageMin;
  if (typeof devDelta.damageMax === 'number') resolved.damageMax = devDelta.damageMax;
  return resolved;
}

export function resolveEnemy(
  archetypeId: string,
  overrides?: OverrideStore | null,
): EnemyTemplateDef | null {
  const master = EnemyRegistry[archetypeId];
  if (!master) return null;
  const devDelta = overrides?.enemies?.[archetypeId] ?? {};
  return {
    ...master,
    ...devDelta,
  };
}

export function resolveItemTemplate(
  templateId: string,
  overrides?: OverrideStore | null,
): ItemTemplateDef | null {
  const master = ItemRegistry[templateId];
  if (!master) return null;
  const devDelta = overrides?.items?.[templateId] ?? {};
  const resolvedStats = { ...master.baseStats };
  for (const [k, v] of Object.entries(devDelta)) {
    if (k.startsWith('stat:') && typeof v === 'number') {
      resolvedStats[k.slice(5)] = v;
    }
  }
  return {
    ...master,
    weaponDps:
      typeof devDelta.weaponDps === 'number' ? devDelta.weaponDps : master.weaponDps,
    onHitSpellId:
      typeof devDelta.onHitSpellId === 'string'
        ? devDelta.onHitSpellId || null
        : master.onHitSpellId,
    baseStats: resolvedStats,
    attachedEffectIds: [...master.attachedEffectIds],
    tags: [...master.tags],
  };
}

export function resolveBaseItem(baseItemId: string): BaseItemDef | null {
  const master = BaseItemRegistry[baseItemId];
  return master ? structuredClone(master) : null;
}

export function resolveAffix(affixId: string): AffixDef | null {
  const master = AffixRegistry[affixId];
  return master ? structuredClone(master) : null;
}

export function resolveUniqueItem(uniqueId: string): UniqueItemDef | null {
  const master = UniqueRegistry[uniqueId];
  return master ? structuredClone(master) : null;
}

export function resolveItemInstance(
  instance: ItemInstance,
  overrides?: OverrideStore | null,
): ItemInstance {
  const tpl = resolveItemTemplate(instance.templateId, overrides);
  if (!tpl) {
    return {
      ...instance,
      bonuses: { ...instance.bonuses, ...(instance.statOverrides ?? {}) },
      attachedEffectIds: [...(instance.attachedEffectIds ?? [])],
      affixes: instance.affixes ? structuredClone(instance.affixes) : undefined,
      uniqueHook: instance.uniqueHook ? { ...instance.uniqueHook } : undefined,
    };
  }
  const mergedBonuses: Record<string, number> = {};
  for (const [k, v] of Object.entries(tpl.baseStats)) {
    mergedBonuses[k] = v + (instance.qualityBonus > 0 && k !== 'haste' && k !== 'crit' && k !== 'move_speed_pct' ? Math.round(instance.qualityBonus * 0.5) : 0);
  }
  for (const [k, v] of Object.entries(instance.bonuses ?? {})) {
    mergedBonuses[k] = v;
  }
  for (const [k, v] of Object.entries(instance.statOverrides ?? {})) {
    mergedBonuses[k] = v;
  }
  const devDelta = overrides?.items?.[instance.templateId];
  const weaponDps =
    typeof devDelta?.weaponDps === 'number'
      ? devDelta.weaponDps + instance.qualityBonus
      : instance.weapon_dps;

  return {
    ...instance,
    bonuses: mergedBonuses,
    weapon_dps: weaponDps,
    attachedEffectIds: Array.from(
      new Set([...tpl.attachedEffectIds, ...(instance.attachedEffectIds ?? [])]),
    ),
    onHitSpellId: instance.onHitSpellId ?? tpl.onHitSpellId ?? null,
  };
}

export function spellToAbilityData(
  spell: SpellDef,
  overrides?: OverrideStore | null,
): AbilityData {
  // Derive UI/summary numbers from referenced EffectRegistry entries
  let duration = spell.zoneDuration;
  let magnitude = 0;
  let magnitudeHp = 0;
  let hasteBonus = 0;
  let critBonus = 0;
  let grantsGuaranteedCrit = 0;

  for (const effId of [...spell.applyEffectIds, ...spell.targetEffectIds]) {
    const eff = resolveEffect(effId, overrides);
    if (!eff) continue;
    duration = Math.max(duration, eff.duration);
    if (eff.kind === 'absorb_shield') {
      magnitude = Math.max(magnitude, eff.absorbPctMaxHp ?? eff.absorbFlat ?? 0);
    }
    if (eff.kind === 'damage_taken_mod' && typeof eff.damageTakenMult === 'number') {
      magnitude = Math.max(magnitude, 1 - eff.damageTakenMult);
    }
    if (eff.kind === 'guaranteed_crit') {
      grantsGuaranteedCrit = Math.max(grantsGuaranteedCrit, eff.duration);
    }
    if (eff.statModifiers) {
      if (eff.statModifiers.stat_strength) magnitude += eff.statModifiers.stat_strength.value;
      if (eff.statModifiers.stat_max_hp) magnitudeHp += eff.statModifiers.stat_max_hp.value;
      if (eff.statModifiers.stat_haste) hasteBonus += eff.statModifiers.stat_haste.value;
      if (eff.statModifiers.stat_crit) critBonus += eff.statModifiers.stat_crit.value;
    }
  }

  return {
    id: spell.id,
    spellId: spell.id,
    name: spell.name,
    short: spell.short,
    description: spell.description,
    kind: spell.kind,
    cost: spell.cost,
    cast_time: spell.castTime,
    cooldown: spell.cooldown,
    haste_reduces_cd: spell.hasteReducesCd,
    can_cast_while_moving: spell.canCastWhileMoving,
    off_gcd: spell.offGcd,
    is_toggle: spell.isToggle,
    is_ultimate: spell.isUltimate,
    damage_min: spell.damageMin,
    damage_max: spell.damageMax,
    range_tiles: spell.rangeTiles,
    radius_tiles: spell.radiusTiles,
    distance_tiles: spell.distanceTiles,
    duration,
    tick_interval: spell.zoneTickInterval,
    magnitude,
    magnitude_hp: magnitudeHp,
    haste_bonus: hasteBonus,
    crit_bonus: critBonus,
    charge_damage_bonus: spell.aspectPointDamageBonus,
    charges_gained: spell.aspectPointsGain,
    grants_guaranteed_crit: grantsGuaranteedCrit,
    rage_gain: spell.resourceGain,
    max_charges: spell.maxCharges,
    recharge: spell.recharge,
    requires_target: spell.requiresTarget,
    max_targets: spell.maxTargets,
    school: spell.school,
    tools: [...spell.tools],
    anim: spell.anim,
    anim_speed: spell.animSpeed,
    fx_color: spell.fxColor,
    fx_style: spell.fxStyle,
    iconKind: spell.iconKind,
  };
}

export function buildAspectSpecDefinition(
  aspectId: string,
  overrides?: OverrideStore | null,
): SpecDefinition | null {
  const aspect =
    AspectRegistry[aspectId] ??
    Object.values(AspectRegistry).find((a) => a.registryId === aspectId);
  if (!aspect) return null;

  const abilities: AbilityData[] = [];
  for (const sId of aspect.specSpellIds) {
    const sp = resolveSpell(sId, aspect, overrides);
    if (sp) abilities.push(spellToAbilityData(sp, overrides));
  }
  const ultSpell = aspect.ultSpellId ? resolveSpell(aspect.ultSpellId, aspect, overrides) : null;
  const ultAbility = ultSpell ? spellToAbilityData(ultSpell, overrides) : null;

  const stats = { ...aspect.stats };
  if (overrides?.stats) {
    if (typeof overrides.stats.stat_max_hp === 'number') stats.max_hp = overrides.stats.stat_max_hp;
    if (typeof overrides.stats.stat_armor === 'number') stats.armor = overrides.stats.stat_armor;
    if (typeof overrides.stats.stat_strength === 'number') stats.strength = overrides.stats.stat_strength;
    if (typeof overrides.stats.stat_intellect === 'number') stats.intellect = overrides.stats.stat_intellect;
    if (typeof overrides.stats.stat_stamina === 'number') stats.stamina = overrides.stats.stat_stamina;
    if (typeof overrides.stats.stat_haste === 'number') stats.haste = overrides.stats.stat_haste;
    if (typeof overrides.stats.stat_crit === 'number') stats.crit_chance = overrides.stats.stat_crit;
    if (typeof overrides.stats.stat_move_speed === 'number') stats.move_speed = overrides.stats.stat_move_speed;
  }

  return {
    id: aspect.id,
    display_name: aspect.displayName,
    role: aspect.className,
    classId: aspect.classId,
    blurb: aspect.blurb,
    aspectPoints: { ...aspect.aspectPoints },
    stats,
    weapon: { ...aspect.weapon },
    resource: { ...aspect.resource },
    abilities,
    ultAbility,
    spellIds: [...aspect.specSpellIds],
    ultSpellId: aspect.ultSpellId,
    passives: [...aspect.passives],
  };
}

export function countActiveOverrides(overrides: OverrideStore): number {
  let count = 0;
  for (const map of [overrides.spells, overrides.items, overrides.effects, overrides.enemies]) {
    for (const fields of Object.values(map)) {
      count += Object.keys(fields).length;
    }
  }
  count += Object.keys(overrides.stats).length;
  count += Object.keys(overrides.physics).length;
  return count;
}
