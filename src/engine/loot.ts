import type {
  AffixDef,
  BaseItemDef,
  ItemInstance,
  LootRarity,
  LootSlot,
  RolledAffixLine,
  StatId,
} from '../types/game';
import {
  AffixRegistry,
  BaseItemRegistry,
  EffectRegistry,
  ItemRegistry,
  UniqueRegistry,
} from './registry';
import { SeededRng } from './rng';

export const SLOT_ORDER: LootSlot[] = [
  'main_hand',
  'off_hand',
  'helm',
  'chest',
  'legs',
  'cloak',
  'ring_1',
  'ring_2',
  'amulet',
  'trinket',
];

export const SLOT_LABELS: Record<LootSlot, string> = {
  main_hand: 'Main Hand',
  off_hand: 'Off Hand',
  helm: 'Helm',
  chest: 'Chest',
  legs: 'Legs',
  cloak: 'Cloak',
  ring_1: 'Ring I',
  ring_2: 'Ring II',
  amulet: 'Amulet',
  trinket: 'Trinket',
};

export const STAT_ORDER = [
  'strength',
  'agility',
  'intellect',
  'stamina',
  'armor',
  'weapon_power',
  'spell_power',
  'crit_rating',
  'haste_rating',
  'haste',
  'crit',
  'move_speed_pct',
] as const;

export const STAT_LABELS: Record<string, string> = {
  strength: 'STR',
  agility: 'AGI',
  intellect: 'INT',
  stamina: 'STA',
  armor: 'ARM',
  weapon_power: 'WP',
  spell_power: 'SP',
  crit_rating: 'CRIT+',
  haste_rating: 'HASTE+',
  haste: 'HASTE',
  crit: 'CRIT',
  move_speed_pct: 'SPD',
};

export const RARITY_MULTIPLIER: Record<LootRarity, number> = {
  normal: 0.65,
  uncommon: 0.9,
  magic: 1.0,
  rare: 1.3,
  epic: 1.6,
  unique: 1.85,
};

const PROC_EFFECT_POOL = ['effect_proc_ember_spark', 'effect_proc_frost_chill'] as const;

export function rarityColor(rarity: LootRarity): string {
  switch (rarity) {
    case 'normal':
      return '#cbd2e0';
    case 'magic':
      return '#64a8ff';
    case 'uncommon':
      return '#80db94';
    case 'rare':
      return '#f0c44d';
    case 'epic':
      return '#c785ff';
    case 'unique':
      return '#ff8b3d';
    default:
      return '#cbd2e0';
  }
}

export function rarityLabel(rarity: LootRarity): string {
  return rarity.charAt(0).toUpperCase() + rarity.slice(1);
}

export function statIdToBonusKey(statId: StatId): string {
  switch (statId) {
    case 'stat_might':
    case 'stat_strength':
      return 'strength';
    case 'stat_agility':
      return 'agility';
    case 'stat_intellect':
      return 'intellect';
    case 'stat_stamina':
      return 'stamina';
    case 'stat_armor':
      return 'armor';
    case 'stat_crit_rating':
      return 'crit_rating';
    case 'stat_haste_rating':
      return 'haste_rating';
    case 'stat_crit':
      return 'crit';
    case 'stat_haste':
      return 'haste';
    case 'stat_weapon_power':
      return 'weapon_power';
    case 'stat_spell_power':
      return 'spell_power';
    case 'stat_move_speed':
      return 'move_speed_pct';
    default:
      return statId.replace(/^stat_/, '');
  }
}

export function computeItemBudget(slotWeight: number, iLevel: number, rarity: LootRarity): number {
  const safeLvl = Math.max(1, Math.min(50, Math.round(iLevel)));
  const mult = RARITY_MULTIPLIER[rarity] ?? 1.0;
  return Math.max(4, Math.round((4 + safeLvl * 0.75) * slotWeight * mult));
}

export function filterEligibleAffixes(
  itemTags: readonly string[],
  hybridSpecOverride = false,
): AffixDef[] {
  const tagSet = new Set(itemTags);
  return Object.values(AffixRegistry).filter((affix) => {
    const allowed =
      affix.allowedTags.includes('universal') ||
      affix.allowedTags.some((tag) => tagSet.has(tag));
    if (!allowed) return false;
    if (!hybridSpecOverride && affix.excludedTags.some((tag) => tagSet.has(tag))) {
      return false;
    }
    return true;
  });
}

export function formatItemBonusText(item: ItemInstance): string {
  const parts: string[] = [];
  if (typeof item.iLevel === 'number') {
    parts.push(`iLvl ${item.iLevel}`);
  }
  for (const key of STAT_ORDER) {
    const val = item.bonuses[key];
    if (!val) continue;
    if (key === 'haste' || key === 'crit' || key === 'move_speed_pct') {
      parts.push(`+${Math.round(val * 100)}% ${STAT_LABELS[key]}`);
    } else {
      parts.push(`+${Math.round(val)} ${STAT_LABELS[key]}`);
    }
  }
  if (item.weapon_dps > 0) {
    parts.push(`${Math.round(item.weapon_dps)} DPS`);
  }
  for (const effId of item.attachedEffectIds ?? []) {
    const eff = EffectRegistry[effId];
    if (eff) parts.push(eff.name);
  }
  if (item.uniqueHook) {
    parts.push(`Unique: ${item.uniqueHook.kind.replace(/_/g, ' ')}`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'no bonus';
}

export interface ForgeModularParams {
  slot?: LootSlot;
  baseItemId?: string;
  uniqueId?: string;
  iLevel?: number;
  rarity?: LootRarity;
  seed?: number;
  hybridSpecOverride?: boolean;
  instanceSeq?: number;
  rng?: () => number;
}

export function forgeModularItem(params: ForgeModularParams = {}): ItemInstance {
  const seed = typeof params.seed === 'number' ? params.seed : Math.floor(Math.random() * 999999);
  const seeded = new SeededRng(seed);
  const rand = params.rng ?? (() => seeded.next());
  const iLevel = Math.max(1, Math.min(50, Math.round(params.iLevel ?? 1)));
  const seq = params.instanceSeq ?? Math.floor(rand() * 100000);

  // Unique path when explicitly requested or when rarity === 'unique'
  if (params.uniqueId || params.rarity === 'unique') {
    const allUniques = Object.values(UniqueRegistry);
    let chosenUnique = params.uniqueId ? UniqueRegistry[params.uniqueId] : undefined;
    if (!chosenUnique && params.slot) {
      const bySlot = allUniques.filter((u) => u.slot === params.slot);
      if (bySlot.length > 0) {
        chosenUnique = bySlot[Math.floor(rand() * bySlot.length)];
      }
    }
    if (!chosenUnique) {
      chosenUnique = allUniques[Math.floor(rand() * allUniques.length)];
    }
    const baseTpl: BaseItemDef | undefined = BaseItemRegistry[chosenUnique.baseItemId];
    const effILvl = Math.max(chosenUnique.minILevel, iLevel);
    const bonuses: Record<string, number> = {};
    for (const [k, perLvl] of Object.entries(chosenUnique.baseStatsPerLevel)) {
      bonuses[k] = Math.round(perLvl * effILvl);
    }
    for (const [k, flatVal] of Object.entries(chosenUnique.flatStats)) {
      bonuses[k] = (bonuses[k] ?? 0) + flatVal;
    }
    const weaponDps =
      chosenUnique.weaponDpsBase > 0 || chosenUnique.weaponDpsPerLevel > 0
        ? Math.round(chosenUnique.weaponDpsBase + (effILvl - 1) * chosenUnique.weaponDpsPerLevel)
        : 0;
    const budgetMax = computeItemBudget(baseTpl?.slotWeight ?? 1.2, effILvl, 'unique');

    return {
      id: `forge_${chosenUnique.id}_${seq}`,
      templateId: chosenUnique.baseItemId,
      baseItemId: chosenUnique.baseItemId,
      uniqueId: chosenUnique.id,
      display_name: chosenUnique.name,
      slot: chosenUnique.slot,
      rarity: 'unique',
      iLevel: effILvl,
      qualityBonus: Math.round(effILvl * 0.25),
      bonuses,
      uniqueHook: { ...chosenUnique.uniqueHook },
      budgetUsed: budgetMax,
      budgetMax,
      tags: [...chosenUnique.tags],
      weapon_dps: weaponDps,
      attachedEffectIds: [...chosenUnique.attachedEffectIds],
      onHitSpellId: chosenUnique.onHitSpellId,
      gold: 0,
      is_coin: false,
    };
  }

  const rarity: LootRarity = params.rarity ?? 'rare';
  const slot: LootSlot = params.slot ?? SLOT_ORDER[Math.floor(rand() * SLOT_ORDER.length)];
  const basePool = Object.values(BaseItemRegistry).filter((b) => b.slot === slot);
  const chosenBase: BaseItemDef =
    (params.baseItemId && BaseItemRegistry[params.baseItemId]) ||
    (basePool.length > 0 ? basePool[Math.floor(rand() * basePool.length)] : Object.values(BaseItemRegistry)[0]);

  const bonuses: Record<string, number> = {};
  const implicitArmor = Math.round(chosenBase.baseArmor + (iLevel - 1) * chosenBase.armorPerLevel);
  if (implicitArmor > 0) {
    bonuses.armor = implicitArmor;
  }
  if (typeof chosenBase.baseSpellPower === 'number' && chosenBase.baseSpellPower > 0) {
    bonuses.spell_power = Math.round(
      chosenBase.baseSpellPower + (iLevel - 1) * (chosenBase.spellPowerPerLevel ?? 0),
    );
  }

  const rarityDpsMult =
    rarity === 'normal' ? 0.85 : rarity === 'epic' ? 1.28 : rarity === 'rare' ? 1.15 : 1.0;
  const weaponDps =
    chosenBase.baseWeaponDps > 0 || chosenBase.weaponDpsPerLevel > 0
      ? Math.round((chosenBase.baseWeaponDps + (iLevel - 1) * chosenBase.weaponDpsPerLevel) * rarityDpsMult)
      : 0;

  const budgetMax = computeItemBudget(chosenBase.slotWeight, iLevel, rarity);
  const targetAffixCount =
    rarity === 'normal'
      ? 0
      : rarity === 'magic' || rarity === 'uncommon'
        ? rand() < 0.45
          ? 1
          : 2
        : rarity === 'rare'
          ? rand() < 0.5
            ? 3
            : 4
          : 4;

  const eligible = filterEligibleAffixes(chosenBase.tags, Boolean(params.hybridSpecOverride));
  const prefixes = eligible.filter((a) => a.kind === 'prefix');
  const suffixes = eligible.filter((a) => a.kind === 'suffix');

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const pickedAffixes: AffixDef[] = [];
  const shuffledPrefixes = shuffle(prefixes);
  const shuffledSuffixes = shuffle(suffixes);
  const wantPrefixes = Math.min(2, Math.ceil(targetAffixCount / 2), shuffledPrefixes.length);
  const wantSuffixes = Math.min(
    2,
    targetAffixCount - wantPrefixes,
    shuffledSuffixes.length,
  );
  pickedAffixes.push(...shuffledPrefixes.slice(0, wantPrefixes));
  pickedAffixes.push(...shuffledSuffixes.slice(0, wantSuffixes));
  // Fill remaining slots if one side had fewer entries
  if (pickedAffixes.length < targetAffixCount) {
    const remainingPool = shuffle([...shuffledPrefixes.slice(wantPrefixes), ...shuffledSuffixes.slice(wantSuffixes)]);
    for (const extra of remainingPool) {
      if (pickedAffixes.length >= targetAffixCount) break;
      if (!pickedAffixes.some((p) => p.statId === extra.statId)) {
        pickedAffixes.push(extra);
      }
    }
  }

  let budgetUsed = 0;
  const rolledAffixes: RolledAffixLine[] = [];
  for (let idx = 0; idx < pickedAffixes.length; idx++) {
    const af = pickedAffixes[idx];
    const remainingBudget = Math.max(0, budgetMax - budgetUsed);
    if (remainingBudget < 1) break;
    const isLast = idx === pickedAffixes.length - 1;
    const ratio = af.minRatio + rand() * (af.maxRatio - af.minRatio);
    const maxAllowedCost = Math.floor(budgetMax * af.maxShare);
    const rawSpend = isLast ? remainingBudget : Math.round(budgetMax * ratio);
    const spend = Math.max(1, Math.min(remainingBudget, maxAllowedCost, rawSpend));

    let value = spend * af.valuePerBudget;
    if (af.precision === 'pct2') {
      value = Math.max(0.01, Math.round(value * 100) / 100);
    } else {
      value = Math.max(1, Math.round(value));
    }
    const bonusKey = statIdToBonusKey(af.statId);
    bonuses[bonusKey] = (bonuses[bonusKey] ?? 0) + value;
    budgetUsed += spend;

    rolledAffixes.push({
      affixId: af.id,
      kind: af.kind,
      name: af.displayName,
      statId: af.statId,
      stage: af.stage,
      value,
      budgetCost: spend,
    });
  }

  const firstPrefix = rolledAffixes.find((a) => a.kind === 'prefix');
  const firstSuffix = rolledAffixes.find((a) => a.kind === 'suffix');
  const displayName = [firstPrefix?.name, chosenBase.name, firstSuffix?.name]
    .filter(Boolean)
    .join(' ');

  const attachedEffectIds: string[] = [];
  let onHitSpellId: string | null = null;
  if (
    (rarity === 'epic' || (rarity === 'rare' && rand() < 0.35)) &&
    (chosenBase.slot === 'main_hand' ||
      chosenBase.slot === 'trinket' ||
      chosenBase.slot === 'ring_1' ||
      chosenBase.slot === 'ring_2')
  ) {
    const procId = PROC_EFFECT_POOL[Math.floor(rand() * PROC_EFFECT_POOL.length)];
    attachedEffectIds.push(procId);
    onHitSpellId =
      procId === 'effect_proc_frost_chill' ? 'spell_frost_chill_proc' : 'spell_ember_spark_proc';
  }

  return {
    id: `forge_${chosenBase.id}_${seq}_${Math.floor(100 + rand() * 900)}`,
    templateId: chosenBase.id,
    baseItemId: chosenBase.id,
    display_name: displayName || chosenBase.name,
    slot: chosenBase.slot,
    rarity,
    iLevel,
    qualityBonus: rarity === 'epic' ? 4 : rarity === 'rare' ? 2 : 0,
    bonuses,
    affixes: rolledAffixes,
    budgetUsed,
    budgetMax,
    tags: [...chosenBase.tags],
    weapon_dps: weaponDps,
    attachedEffectIds,
    onHitSpellId,
    gold: 0,
    is_coin: false,
  };
}

export function forgeModularKitForClass(
  classOrSpecId: string,
  iLevel: number,
  rarity: LootRarity = 'rare',
  seed = 4242,
  includeUnique = false,
): ItemInstance[] {
  const norm = classOrSpecId.toLowerCase();
  const isCaster = norm === 'mage' || norm === 'fire' || norm.includes('pyro');
  const isRogue = norm === 'rogue' || norm.includes('shadow');

  const slotBaseMap: Record<LootSlot, string> = isCaster
    ? {
        main_hand: 'base_runestaff',
        off_hand: 'base_spell_tome',
        helm: 'base_arcane_cowl',
        chest: 'base_arcane_vestments',
        legs: 'base_finesse_leggings',
        cloak: 'base_sootfall_cloak',
        ring_1: 'base_iron_band',
        ring_2: 'base_signet_ring',
        amulet: 'base_ley_amulet',
        trinket: 'base_ember_trinket',
      }
    : isRogue
      ? {
          main_hand: 'base_shadow_dagger',
          off_hand: 'base_heater_shield',
          helm: 'base_arcane_cowl',
          chest: 'base_finesse_leggings',
          legs: 'base_finesse_leggings',
          cloak: 'base_sootfall_cloak',
          ring_1: 'base_iron_band',
          ring_2: 'base_signet_ring',
          amulet: 'base_ley_amulet',
          trinket: 'base_ember_trinket',
        }
      : {
          main_hand: 'base_longsword',
          off_hand: 'base_heater_shield',
          helm: 'base_plate_helm',
          chest: 'base_plate_cuirass',
          legs: 'base_plate_greaves',
          cloak: 'base_sootfall_cloak',
          ring_1: 'base_iron_band',
          ring_2: 'base_signet_ring',
          amulet: 'base_ley_amulet',
          trinket: 'base_ember_trinket',
        };

  const uniqueSlotMap: Partial<Record<LootSlot, string>> =
    includeUnique || rarity === 'unique'
      ? isCaster
        ? {
            off_hand: 'unique_sanguine_catalyst',
            ring_1: 'unique_chronospire_band',
          }
        : isRogue
          ? {
              main_hand: 'unique_nightveil_fang',
              ring_1: 'unique_chronospire_band',
            }
          : {
              main_hand: 'unique_ironbound_oathbreaker',
              chest: 'unique_sunfire_battleguard',
              ring_1: 'unique_chronospire_band',
            }
      : {};

  return SLOT_ORDER.map((slot, idx) => {
    const uniqueId = uniqueSlotMap[slot];
    if (uniqueId) {
      return forgeModularItem({
        slot,
        uniqueId,
        iLevel,
        rarity: 'unique',
        seed: seed + idx * 31,
        instanceSeq: 1000 + idx,
      });
    }
    return forgeModularItem({
      slot,
      baseItemId: slotBaseMap[slot],
      iLevel,
      rarity: rarity === 'unique' ? 'epic' : rarity,
      seed: seed + idx * 31,
      instanceSeq: 1000 + idx,
    });
  });
}

export function createItemInstanceFromTemplate(
  templateId: string,
  instanceSeq: number,
  qualityBonus = 0,
  extraBonuses: Record<string, number> = {},
): ItemInstance | null {
  const tpl = ItemRegistry[templateId];
  if (!tpl) return null;
  const bonuses: Record<string, number> = { ...tpl.baseStats };
  for (const [k, v] of Object.entries(extraBonuses)) {
    bonuses[k] = (bonuses[k] ?? 0) + v;
  }
  return {
    id: `inst_${tpl.id}_${instanceSeq}`,
    templateId: tpl.id,
    display_name: qualityBonus > 0 ? `${tpl.name} +${qualityBonus}` : tpl.name,
    slot: tpl.slot,
    rarity: tpl.rarity,
    qualityBonus,
    bonuses,
    weapon_dps: tpl.weaponDps + qualityBonus,
    attachedEffectIds: [...tpl.attachedEffectIds],
    onHitSpellId: tpl.onHitSpellId,
    gold: 0,
    is_coin: false,
  };
}

export function rollGear(
  elite = false,
  rng: () => number = Math.random,
  instanceSeq = Math.floor(rng() * 100000),
  iLevel = 1,
): ItemInstance {
  const rRoll = rng();
  const rarity: LootRarity = elite
    ? rRoll < 0.14
      ? 'unique'
      : rRoll < 0.48
        ? 'epic'
        : 'rare'
    : rRoll < 0.04
      ? 'unique'
      : rRoll < 0.14
        ? 'epic'
        : rRoll < 0.44
          ? 'rare'
          : rRoll < 0.78
            ? 'magic'
            : 'normal';

  const slot = SLOT_ORDER[Math.floor(rng() * SLOT_ORDER.length)];
  return forgeModularItem({
    slot,
    iLevel,
    rarity,
    rng,
    instanceSeq,
  });
}

export function rollGold(base = 6, rng: () => number = Math.random): number {
  return Math.floor(base + rng() * (base + 1));
}
