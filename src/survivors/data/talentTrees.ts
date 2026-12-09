// Class Skill Trees: 9 nodes per class in 3 tiers. Minor nodes have 3 ranks,
// the keystone 1. Spent with Talent Essence. Bonuses aggregate in
// engine/statCalc.ts.

import type { ClassId } from './classes';
import type { StatBonus } from '../engine/statCalc';

export interface TalentNode {
  id: string;
  name: string;
  tier: 1 | 2 | 3;
  maxRank: number;
  /** Talent Essence per rank. */
  cost: number;
  perRank: Partial<StatBonus>;
  text: string;
  keystone?: boolean;
}

/** Points that must be spent in lower tiers before a tier opens. */
export const TIER_GATE: Record<1 | 2 | 3, number> = { 1: 0, 2: 3, 3: 6 };

const shared = (
  names: [string, string, string, string, string, string, string, string, string],
  dashText: string,
  dashRange: number,
): TalentNode[] => [
  { id: 'might', name: names[0], tier: 1, maxRank: 3, cost: 1, perRank: { damage: 0.04 }, text: '+4% damage per rank' },
  { id: 'skin', name: names[1], tier: 1, maxRank: 3, cost: 1, perRank: { defense: 0.03 }, text: '+3% Defense per rank' },
  { id: 'stride', name: names[2], tier: 1, maxRank: 3, cost: 1, perRank: { moveSpeed: 0.03 }, text: '+3% move speed per rank' },
  { id: 'tempo', name: names[3], tier: 2, maxRank: 3, cost: 2, perRank: { haste: 0.04 }, text: '+4% Haste per rank' },
  { id: 'pull', name: names[4], tier: 2, maxRank: 3, cost: 2, perRank: { pull: 0.15 }, text: '+15% Essence pull per rank' },
  { id: 'vigor', name: names[5], tier: 2, maxRank: 3, cost: 2, perRank: { maxHp: 15 }, text: '+15 max HP per rank' },
  { id: 'mastery', name: names[6], tier: 3, maxRank: 3, cost: 3, perRank: { mastery: 0.05 }, text: '+5% Mastery per rank' },
  { id: 'dash', name: names[7], tier: 3, maxRank: 3, cost: 3, perRank: { dashCooldown: 0.1, dashRange }, text: dashText },
  {
    id: 'keystone', name: names[8], tier: 3, maxRank: 1, cost: 6, keystone: true,
    perRank: { synergyDamage: 0.15, rerolls: 1 }, text: 'Keystone: +15% synergy damage and +1 free reroll every run',
  },
];

export const TALENT_TREES: Record<ClassId, TalentNode[]> = {
  warrior: shared(
    ['Brutal Might', 'Iron Skin', 'Swift Stride', 'Relentless Tempo', 'Magnetic Will', "Warlord's Vigor", 'Crimson Mastery', 'Unstoppable Charge', 'Avatar of Dreadspire'],
    '-10% Charge cooldown and +15% wider stun path per rank',
    0.15,
  ),
  mage: shared(
    ['Arcane Acuity', 'Mana Ward', 'Ley-Step', 'Quickening', 'Aether Pull', 'Spellweave Vitality', 'Elemental Mastery', 'Phase Shift', 'Archmage of the Vault'],
    '-10% Blink cooldown and about +8% Blink distance per rank (+25% at rank 3)',
    0.25 / 3,
  ),
  paladin: shared(
    ['Zealous Might', 'Blessed Plate', 'Pilgrim Stride', 'Fervor', 'Tithe of Souls', 'Bulwark of Faith', 'Spire Mastery', 'Crusader Charge', 'Herald of the White Spire'],
    '-10% Charge cooldown and +15% wider stun path per rank',
    0.15,
  ),
};
