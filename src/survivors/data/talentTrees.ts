// Class Spec Trees (SAVE_VERSION 5):
// - Tier 0: Vault Core (shared 2 nodes, open at Class Lv 0)
// - Tiers 1 / 2 / 3: 3-tier mutually exclusive Class Spec Tree
//   unlocked at Class Lv 1 / 10 / 20 (with Spec Synergy at Lv 25).
// - Free Campfire Respec refunds 100% of spent Gold + Ley Gems.

import type { ClassId } from './classes';
import type { StatBonus } from '../engine/statCalc';

export interface TalentCost {
  gold: number;
  leyGems: number;
}

export type TalentTier = 0 | 1 | 2 | 3;

export interface TalentNode {
  id: string;
  name: string;
  /** 0 = Vault Core (non-exclusive), 1..3 = mutually exclusive Spec Tree tiers. */
  tier: TalentTier;
  maxRank: number;
  /** Cost of each rank, index 0 = rank 1. */
  costs: TalentCost[];
  perRank: Partial<StatBonus>;
  text: string;
  /** Glyph name for the node icon (UiGlyph / iconFor fallback). */
  icon: string;
  /** Optional spec label shown in UI (e.g. 'Arms', 'Protection'). */
  specLabel?: string;
}

/** Class level required to unlock each tier (Lv 1 / 10 / 20 cadence). */
export const SPEC_TREE_TIER_LEVELS: Record<TalentTier, number> = {
  0: 0,
  1: 1,
  2: 10,
  3: 20,
};

/** @deprecated kept for compatibility; use SPEC_TREE_TIER_LEVELS. */
export const TIER_GATE: Record<TalentTier, number> = SPEC_TREE_TIER_LEVELS;

/** Cost of the next rank of `node` at current rank `r`, or null at max. */
export function nextRankCost(node: TalentNode, r: number): TalentCost | null {
  return r >= node.maxRank ? null : node.costs[Math.min(r, node.costs.length - 1)];
}

/** Returns the conflicting ranked node in the same exclusive tier (1..3), if any. */
export function exclusiveConflict(
  ranks: Record<string, number>,
  tree: readonly TalentNode[],
  node: TalentNode,
): TalentNode | undefined {
  if (node.tier === 0) return undefined;
  return tree.find((other) => other.tier === node.tier && other.id !== node.id && (ranks[other.id] ?? 0) > 0);
}

const CLASS_COSTS: TalentCost[] = [
  { gold: 100, leyGems: 1 },
  { gold: 220, leyGems: 2 },
  { gold: 400, leyGems: 3 },
];

const core = (): TalentNode[] => [
  {
    id: 'starter_slots',
    name: 'Vault Arsenal',
    tier: 0,
    maxRank: 2,
    icon: 'multicast',
    costs: [{ gold: 150, leyGems: 2 }, { gold: 400, leyGems: 5 }],
    perRank: { multicast: 0.04 },
    text: '+4% Multi-Cast per rank',
  },
  {
    id: 'vault_tempo',
    name: 'Ley-Swiftness',
    tier: 0,
    maxRank: 3,
    icon: 'haste',
    costs: [{ gold: 80, leyGems: 1 }, { gold: 80, leyGems: 1 }, { gold: 80, leyGems: 1 }],
    perRank: { haste: 0.04, moveSpeed: 0.04 },
    text: '+4% Haste and +4% Move Speed per rank',
  },
];

const node = (
  tier: 1 | 2 | 3,
  id: string,
  name: string,
  icon: string,
  specLabel: string,
  perRank: Partial<StatBonus>,
  text: string,
): TalentNode => ({
  id,
  name,
  tier,
  maxRank: 3,
  icon,
  specLabel,
  costs: CLASS_COSTS,
  perRank,
  text,
});

export const TALENT_TREES: Record<ClassId, TalentNode[]> = {
  warrior: [
    ...core(),
    // Tier 1 (Class Lv 1, pick 1)
    node(1, 'arms_edge', 'Keen Edge', 'critChance', 'Arms', { critChance: 0.04, critDamage: 0.1 }, '+4% Crit Chance, +10% Crit Damage per rank'),
    node(1, 'fury_rush', "Berserker's Tempo", 'attackSpeed', 'Fury', { attackSpeed: 0.05, moveSpeed: 0.04 }, '+5% Attack Speed, +4% Move Speed per rank'),
    node(1, 'prot_plate', 'Ironclad Plate', 'armor', 'Protection', { maxHp: 40, armorPct: 0.06 }, '+40 Max HP, +6% Armor % per rank'),
    // Tier 2 (Class Lv 10, pick 1)
    node(2, 'bloodletting', 'Bloodletting', 'crit', 'Arms', { physicalDamage: 0.06, bleedDamage: 0.06, critChance: 0.03 }, '+6% Physical & Bleed damage, +3% Crit per rank'),
    node(2, 'whirlwind_tempo', 'Whirlwind Tempo', 'attackSpeed', 'Fury', { attackSpeed: 0.05, aoeRange: 0.05 }, '+5% Attack Speed, +5% AoE Range per rank'),
    node(2, 'juggernaut', 'Juggernaut Bulwark', 'thorns', 'Protection', { armorPct: 0.06, thorns: 0.06 }, '+6% Armor %, +6% Thorns per rank'),
    // Tier 3 (Class Lv 20, pick 1)
    node(3, 'executioner', "Executioner's Momentum", 'lifeOnKill', 'Arms', { lifeOnKill: 0.004, dashCooldown: 0.08 }, 'Kills heal 0.4% Max HP, -8% manual cooldown per rank'),
    node(3, 'fury_multicast', 'Frenzied Echo', 'multicast', 'Fury', { multicast: 0.04, damage: 0.05 }, '+4% Multi-Cast, +5% Damage per rank'),
    node(3, 'prot_bastion', 'Living Bastion', 'resist', 'Protection', { resist: 0.05, armorPct: 0.08, maxHp: 35 }, '+5% Resist, +8% Armor %, +35 Max HP per rank'),
  ],
  mage: [
    ...core(),
    // Tier 1 (Class Lv 1, pick 1)
    node(1, 'pyro_spark', 'Ember Spark', 'fireDamage', 'Pyromancy', { fireDamage: 0.08, critChance: 0.04 }, '+8% Fire damage, +4% Crit Chance per rank'),
    node(1, 'cryo_chill', 'Frostbite', 'frostDamage', 'Cryomancy', { frostDamage: 0.08, chillSlow: 0.15 }, '+8% Frost damage, +15% Chill slow per rank'),
    node(1, 'arcane_flow', 'Ley-Flow', 'haste', 'Arcanist', { haste: 0.05, aoeRange: 0.04 }, '+5% Haste, +4% AoE Range per rank'),
    // Tier 2 (Class Lv 10, pick 1)
    node(2, 'pyreheart', 'Pyreheart', 'mastery', 'Pyromancy', { fireDamage: 0.12, burnDuration: 0.15 }, '+12% Fire damage, +15% Burn duration per rank'),
    node(2, 'rimevein', 'Rimevein', 'resist', 'Cryomancy', { frostDamage: 0.1, resist: 0.05 }, '+10% Frost damage, +5% Resist per rank'),
    node(2, 'ley_echo', 'Ley-Echo', 'multicast', 'Arcanist', { multicast: 0.05, haste: 0.05 }, '+5% Multi-Cast, +5% Haste per rank'),
    // Tier 3 (Class Lv 20, pick 1)
    node(3, 'pyro_nova', 'Wildfire', 'elementDamage', 'Pyromancy', { elementDamage: 0.06, critDamage: 0.08 }, '+6% Element Damage, +8% Crit Damage per rank'),
    node(3, 'cryo_ward', 'Glacial Ward', 'armor', 'Cryomancy', { maxHp: 25, armorPct: 0.05, dashCooldown: 0.08 }, '+25 Max HP, +5% Armor %, -8% manual cooldown per rank'),
    node(3, 'aether_ward', 'Aether Mastery', 'pull', 'Arcanist', { mastery: 0.05, pull: 0.12, dashCooldown: 0.08 }, '+5% Mastery, +12% Essence pull, -8% manual cooldown per rank'),
  ],
  paladin: [
    ...core(),
    // Tier 1 (Class Lv 1, pick 1)
    node(1, 'vind_zeal', 'Zealous Might', 'critChance', 'Vindication', { attackSpeed: 0.05, critChance: 0.04 }, '+5% Attack Speed, +4% Crit Chance per rank'),
    node(1, 'sent_aegis', 'Sacred Aegis', 'armor', 'Sentinel', { maxHp: 40, armorPct: 0.06 }, '+40 Max HP, +6% Armor % per rank'),
    node(1, 'inq_flame', 'Cinder Brand', 'elementDamage', 'Inquisition', { radiantDamage: 0.08, fireDamage: 0.08 }, '+8% Radiant & Fire damage per rank'),
    // Tier 2 (Class Lv 10, pick 1)
    node(2, 'zealous_stride', 'Zealous Stride', 'attackSpeed', 'Vindication', { attackSpeed: 0.05, dashCooldown: 0.08 }, '+5% Attack Speed, -8% manual cooldown per rank'),
    node(2, 'bulwark_faith', 'Bulwark of Faith', 'thorns', 'Sentinel', { armorPct: 0.06, thorns: 0.06, maxHp: 40 }, '+6% Armor %, +6% Thorns, +40 Max HP per rank'),
    node(2, 'sacred_pyre', 'Sacred Pyre', 'mastery', 'Inquisition', { radiantDamage: 0.08, fireDamage: 0.08, mastery: 0.05 }, '+8% Radiant & Fire damage, +5% Mastery per rank'),
    // Tier 3 (Class Lv 20, pick 1)
    node(3, 'vind_judgment', 'Radiant Verdict', 'critDamage', 'Vindication', { critDamage: 0.1, elementDamage: 0.05 }, '+10% Crit Damage, +5% Element Damage per rank'),
    node(3, 'sanctified_mend', 'Sanctified Mend', 'maxHp', 'Sentinel', { healingReceived: 0.2, regenPct: 0.006 }, '+20% healing received, +0.6% Max HP/s regen per rank'),
    node(3, 'inq_harvest', 'Purifying Ash', 'lifeOnKill', 'Inquisition', { lifeOnKill: 0.004, resist: 0.05 }, 'Kills heal 0.4% Max HP, +5% Resist per rank'),
  ],
};

/** v1/v2 node ids and their Talent Essence cost per rank (refunded as Ley Gems on migrate). */
export const LEGACY_TALENT_COST: Record<string, number> = {
  might: 1, skin: 1, stride: 1, tempo: 2, pull: 2, vigor: 2, mastery: 3, dash: 3, keystone: 6,
};
