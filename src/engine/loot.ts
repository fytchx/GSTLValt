import type { ItemInstance, LootRarity, LootSlot } from '../types/game';
import { EffectRegistry, ItemRegistry } from './registry';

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
  'intellect',
  'stamina',
  'armor',
  'haste',
  'crit',
  'move_speed_pct',
] as const;

export const STAT_LABELS: Record<string, string> = {
  strength: 'STR',
  intellect: 'INT',
  stamina: 'STA',
  armor: 'ARM',
  haste: 'HASTE',
  crit: 'CRIT',
  move_speed_pct: 'SPD',
};

const RARE_CHANCE = 0.34;
const EPIC_CHANCE = 0.1;

const PREFIXES: Record<LootRarity, string[]> = {
  uncommon: ['Ash-Worn', 'Vaultguard', 'Cindered', 'Bonecast', 'Sootfall'],
  rare: ['Emberforged', 'Leyglass', 'Gravetide', 'Dreadspire', 'Emberwrought'],
  epic: ['Cinderheart', 'Archmage', 'Sovereign', 'Hellforged', 'Leybound'],
};

const PROC_EFFECT_POOL = ['effect_proc_ember_spark', 'effect_proc_frost_chill'] as const;

const STAT_RANGES: Record<string, [number, number]> = {
  strength: [4, 9],
  intellect: [4, 9],
  stamina: [3, 7],
  armor: [6, 16],
  haste: [0.02, 0.06],
  crit: [0.01, 0.04],
  move_speed_pct: [0.03, 0.07],
};

export function rarityColor(rarity: LootRarity): string {
  switch (rarity) {
    case 'rare':
      return '#75a8ff';
    case 'epic':
      return '#c785ff';
    default:
      return '#80db94';
  }
}

export function formatItemBonusText(item: ItemInstance): string {
  const parts: string[] = [];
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
  return parts.length > 0 ? parts.join(' · ') : 'no bonus';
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
): ItemInstance {
  const rRoll = rng();
  const rarity: LootRarity =
    (elite && rRoll < 0.32) || rRoll < EPIC_CHANCE
      ? 'epic'
      : elite || rRoll < RARE_CHANCE + EPIC_CHANCE
        ? 'rare'
        : 'uncommon';

  const slot = SLOT_ORDER[Math.floor(rng() * SLOT_ORDER.length)];
  const slotTemplates = Object.values(ItemRegistry).filter((t) => t.slot === slot);
  const template =
    slotTemplates.length > 0
      ? slotTemplates[Math.floor(rng() * slotTemplates.length)]
      : Object.values(ItemRegistry)[0];

  const prefixes = PREFIXES[rarity];
  const prefix = prefixes[Math.floor(rng() * prefixes.length)];
  const baseWord = template.name.split(' ').slice(-1)[0];
  const displayName = `${prefix} ${baseWord}`;

  const rolls = rarity === 'epic' ? 4 : rarity === 'rare' ? 3 : 2;
  const scale = rarity === 'epic' ? 1.65 : rarity === 'rare' ? 1.35 : 1.0;
  const keys = [...Object.keys(STAT_RANGES)];
  for (let i = keys.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [keys[i], keys[j]] = [keys[j], keys[i]];
  }

  const bonuses: Record<string, number> = { ...template.baseStats };
  for (let i = 0; i < Math.min(rolls, keys.length); i++) {
    const key = keys[i];
    const [min, max] = STAT_RANGES[key];
    let val = (min + rng() * (max - min)) * scale;
    if (key === 'haste' || key === 'crit' || key === 'move_speed_pct') {
      val = Math.round(val * 100) / 100;
    } else {
      val = Math.round(val);
    }
    bonuses[key] = (bonuses[key] ?? 0) + val;
  }

  const qualityBonus = rarity === 'epic' ? 4 : rarity === 'rare' ? 2 : 0;
  const weaponDps =
    slot === 'main_hand' || slot === 'off_hand'
      ? Math.round((template.weaponDps + 4 + rng() * 6) * scale)
      : 0;

  const attachedEffectIds = [...template.attachedEffectIds];
  if (
    (rarity === 'epic' || (rarity === 'rare' && rng() < 0.45)) &&
    (slot === 'main_hand' || slot === 'trinket' || slot === 'ring_1' || slot === 'ring_2')
  ) {
    const procId = PROC_EFFECT_POOL[Math.floor(rng() * PROC_EFFECT_POOL.length)];
    if (!attachedEffectIds.includes(procId)) attachedEffectIds.push(procId);
  }

  return {
    id: `${template.id}_${instanceSeq}_${Math.floor(100 + rng() * 900)}`,
    templateId: template.id,
    display_name: displayName,
    slot,
    rarity,
    qualityBonus,
    bonuses,
    weapon_dps: weaponDps,
    attachedEffectIds,
    onHitSpellId: template.onHitSpellId,
    gold: 0,
    is_coin: false,
  };
}

export function rollGold(base = 6, rng: () => number = Math.random): number {
  return Math.floor(base + rng() * (base + 1));
}
