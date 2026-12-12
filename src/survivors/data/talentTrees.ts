// Class Skill Trees (SAVE_VERSION 3): 6 nodes per class on one screen.
// Row 1 is the shared core every class has (starter slots, tempo); row 2 is
// four class nodes. Ranks cost Gold + Ley Gems. Bonuses aggregate in
// engine/statCalc.ts (talentBonus).

import type { ClassId } from './classes';
import type { StatBonus } from '../engine/statCalc';

export interface TalentCost {
  gold: number;
  leyGems: number;
}

export interface TalentNode {
  id: string;
  name: string;
  /** 1 = shared core row, 2 = class row. */
  tier: 1 | 2;
  maxRank: number;
  /** Cost of each rank, index 0 = rank 1. */
  costs: TalentCost[];
  perRank: Partial<StatBonus>;
  text: string;
  /** Glyph name for the node icon (UiGlyph / iconFor fallback). */
  icon: string;
}

/** No point gates any more: every node is open from the start. */
export const TIER_GATE: Record<1 | 2, number> = { 1: 0, 2: 0 };

/** Cost of the next rank of `node` at current rank `r`, or null at max. */
export function nextRankCost(node: TalentNode, r: number): TalentCost | null {
  return r >= node.maxRank ? null : node.costs[Math.min(r, node.costs.length - 1)];
}

const CLASS_COSTS: TalentCost[] = [
  { gold: 100, leyGems: 1 },
  { gold: 220, leyGems: 2 },
  { gold: 400, leyGems: 3 },
];

const core = (): TalentNode[] => [
  {
    // id kept from v3 (was +1 starter slot; specs now set the starter, SAVE_VERSION 4)
    id: 'starter_slots', name: 'Vault Arsenal', tier: 1, maxRank: 2, icon: 'multicast',
    costs: [{ gold: 150, leyGems: 2 }, { gold: 400, leyGems: 5 }],
    perRank: { multicast: 0.04 }, text: '+4% Multi-Cast per rank',
  },
  {
    id: 'vault_tempo', name: 'Ley-Swiftness', tier: 1, maxRank: 3, icon: 'haste',
    costs: [{ gold: 80, leyGems: 1 }, { gold: 80, leyGems: 1 }, { gold: 80, leyGems: 1 }],
    perRank: { haste: 0.04, moveSpeed: 0.04 }, text: '+4% Haste and +4% Move Speed per rank',
  },
];

const node = (id: string, name: string, icon: string, perRank: Partial<StatBonus>, text: string): TalentNode => ({
  id, name, tier: 2, maxRank: 3, icon, costs: CLASS_COSTS, perRank, text,
});

export const TALENT_TREES: Record<ClassId, TalentNode[]> = {
  warrior: [
    ...core(),
    node('bloodletting', 'Bloodletting', 'crit', { physicalDamage: 0.06, bleedDamage: 0.06, crit: 0.03 }, '+6% Physical & Bleed damage, +3% Crit per rank'),
    node('juggernaut', 'Juggernaut Plating', 'armor', { maxHp: 35, armorPct: 0.05 }, '+35 Max HP, +5% Armor per rank'),
    node('whirlwind_tempo', 'Whirlwind Tempo', 'attackSpeed', { attackSpeed: 0.05, aoeRadius: 0.05 }, '+5% Attack Speed, +5% AoE radius per rank'),
    node('executioner', "Executioner's Momentum", 'maxHp', { killHeal: 0.004, dashCooldown: 0.08 }, 'Kills heal 0.4% Max HP, -8% manual ability cooldown per rank'),
  ],
  mage: [
    ...core(),
    node('pyreheart', 'Pyreheart', 'mastery', { fireDamage: 0.12, burnDuration: 0.15 }, '+12% Burn & Fire damage, +15% Burn duration per rank'),
    node('rimevein', 'Rimevein', 'armor', { frostDamage: 0.1, chillSlow: 0.2 }, '+10% Frost damage, +20% Chill/Freeze per rank'),
    node('ley_echo', 'Ley-Echo', 'multicast', { multicast: 0.05, haste: 0.05 }, '+5% Multi-Cast, +5% Haste per rank'),
    node('aether_ward', 'Aether Ward', 'pull', { maxHp: 20, pull: 0.12, dashCooldown: 0.08 }, '+20 Max HP, +12% Essence pull, -8% manual ability cooldown per rank'),
  ],
  paladin: [
    ...core(),
    node('sanctified_mend', 'Sanctified Mend', 'maxHp', { healingReceived: 0.2, regenPct: 0.006 }, '+20% healing received, +0.6% Max HP/s regen per rank'),
    node('sacred_pyre', 'Sacred Pyre', 'mastery', { radiantDamage: 0.08, fireDamage: 0.08, mastery: 0.05 }, '+8% Radiant & Fire damage, +5% Mastery per rank'),
    node('bulwark_faith', 'Bulwark of Faith', 'armor', { armorPct: 0.06, thorns: 0.04, maxHp: 40 }, '+6% Armor, +4% Thorns, +40 Max HP per rank'),
    node('zealous_stride', 'Zealous Stride', 'attackSpeed', { attackSpeed: 0.05, dashCooldown: 0.08 }, '+5% Attack Speed, -8% manual ability cooldown per rank'),
  ],
};

/** v1/v2 node ids and their Talent Essence cost per rank (refunded as Ley Gems on migrate). */
export const LEGACY_TALENT_COST: Record<string, number> = {
  might: 1, skin: 1, stride: 1, tempo: 2, pull: 2, vigor: 2, mastery: 3, dash: 3, keystone: 6,
};
