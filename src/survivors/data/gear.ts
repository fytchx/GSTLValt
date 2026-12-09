// Gear: 8 slots, shared stats, strict rarity stat counts, Legendary class
// enhancers, enhancement costs. Pure data; rolling lives in engine/lootAndCraft.ts.

import type { ClassId } from './classes';

export type GearSlot = 'weapon' | 'offhand' | 'helm' | 'armor' | 'gloves' | 'boots' | 'ring' | 'relic';
/** 8 slots (DECISIONS 12-09). Paper doll: first 4 left column, last 4 right. */
export const GEAR_SLOTS: GearSlot[] = ['weapon', 'helm', 'armor', 'gloves', 'offhand', 'boots', 'ring', 'relic'];
export const SLOT_NAMES: Record<GearSlot, string> = { weapon: 'Weapon', offhand: 'Offhand', helm: 'Helm', armor: 'Armor', gloves: 'Gloves', boots: 'Boots', ring: 'Ring', relic: 'Relic' };

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export interface RarityDef {
  id: Rarity;
  name: string;
  /** Class level needed to equip. */
  requiredLevel: number;
  /** EXACT number of rolled stats (tested). */
  stats: number;
  salvage: number; // Scrap
  /** Multiplier on stat roll ranges. */
  power: number;
  color: string;
  /** Drop weight from run rewards. */
  weight: number;
  /** Drop weight from a bought Armory Cache. */
  cacheWeight: number;
}

/** Class level needed to equip, by rarity (SAVE_VERSION 3). */
export const RARITY: Record<Rarity, RarityDef> = {
  common: { id: 'common', requiredLevel: 0, name: 'Common', stats: 1, salvage: 5, power: 1, color: '#c9ccd6', weight: 50, cacheWeight: 0 },
  uncommon: { id: 'uncommon', requiredLevel: 3, name: 'Uncommon', stats: 2, salvage: 12, power: 1.2, color: '#5cd675', weight: 28, cacheWeight: 45 },
  rare: { id: 'rare', requiredLevel: 7, name: 'Rare', stats: 3, salvage: 25, power: 1.45, color: '#4f9dff', weight: 14, cacheWeight: 35 },
  epic: { id: 'epic', requiredLevel: 12, name: 'Epic', stats: 4, salvage: 50, power: 1.75, color: '#b06cff', weight: 6, cacheWeight: 15 },
  legendary: { id: 'legendary', requiredLevel: 17, name: 'Legendary', stats: 5, salvage: 100, power: 2.1, color: '#ff9a2e', weight: 2, cacheWeight: 5 },
};

/** Stats gear can roll. The first four are the core stats. */
export type GearStat = 'haste' | 'attackSpeed' | 'mastery' | 'crit' | 'defense' | 'maxHp' | 'moveSpeed' | 'multicast' | 'pull';
export const CORE_STATS: GearStat[] = ['haste', 'attackSpeed', 'mastery', 'crit', 'defense'];
/** Secondary stats only roll on Rare and better. */
export const SECONDARY_STATS: GearStat[] = ['maxHp', 'moveSpeed', 'multicast', 'pull'];

export interface GearStatDef {
  id: GearStat;
  name: string;
  /** Base roll range before rarity power (fraction, or flat for maxHp). */
  min: number;
  max: number;
  percent: boolean;
}

export const GEAR_STATS: Record<GearStat, GearStatDef> = {
  haste: { id: 'haste', name: 'Haste', min: 0.02, max: 0.04, percent: true },
  attackSpeed: { id: 'attackSpeed', name: 'Attack Speed', min: 0.02, max: 0.045, percent: true },
  mastery: { id: 'mastery', name: 'Mastery', min: 0.03, max: 0.05, percent: true },
  crit: { id: 'crit', name: 'Crit', min: 0.015, max: 0.03, percent: true },
  defense: { id: 'defense', name: 'Defense', min: 0.015, max: 0.03, percent: true },
  maxHp: { id: 'maxHp', name: 'Max HP', min: 8, max: 16, percent: false },
  moveSpeed: { id: 'moveSpeed', name: 'Move Speed', min: 0.015, max: 0.03, percent: true },
  multicast: { id: 'multicast', name: 'Multi-Cast', min: 0.02, max: 0.05, percent: true },
  pull: { id: 'pull', name: 'Essence Pull', min: 0.06, max: 0.12, percent: true },
};

/** Each slot's guaranteed first stat comes from its theme. */
export const SLOT_THEME: Record<GearSlot, GearStat[]> = {
  weapon: ['attackSpeed', 'crit', 'mastery'],
  helm: ['defense', 'haste', 'maxHp'],
  armor: ['defense', 'maxHp'],
  boots: ['moveSpeed', 'attackSpeed', 'haste'],
  gloves: ['attackSpeed', 'crit', 'multicast'],
  offhand: ['defense', 'mastery', 'maxHp'],
  relic: ['mastery', 'haste', 'multicast'],
  ring: ['haste', 'crit', 'multicast'],
};

export const SLOT_ITEM_NAMES: Record<GearSlot, string[]> = {
  weapon: ['Warden-Breaker', 'Chainsplitter', 'Ley-Edge', 'Cell Cleaver', 'Ashen Rod', 'Ember Staff'],
  helm: ['Iron Visor', 'Cage Bascinet', 'Ash Cowl', 'Ley-Crown', 'Gaoler Greathelm'],
  armor: ['Gaoler Plate', 'Ironbound Hauberk', 'Vaultweave Robe', 'Ashcloth Mantle', 'Thrall-Hide Vest'],
  gloves: ['Gaoler Gauntlets', 'Chain-Wrapped Grips', 'Ley-Touched Handwraps', 'Cinder Fists', 'Turnkey Gloves'],
  offhand: ['Cell-Door Buckler', 'Ward Tome', 'Ley Censer', 'Ironbound Grimoire', 'Ashen Aegis'],
  boots: ['Shackle Greaves', 'Pit-Runner Boots', 'Ley-Striders', 'Iron Sabatons', 'Cinder Treads'],
  relic: ['Ley Shard', 'Shackle Idol', 'Dread Lantern', 'Vault Sigil', 'Ember Phylactery'],
  ring: ['Band of the Pit', 'Turnkey Loop', 'Ley-Ring', 'Ember Signet', 'Frostbound Ring'],
};

export interface EnhancerDef {
  id: string;
  name: string;
  classId: ClassId;
  description: string;
}

export const ENHANCERS: Record<string, EnhancerDef> = {
  juggernautsWake: { id: 'juggernautsWake', name: "Juggernaut's Wake", classId: 'warrior', description: 'Charge leaves a burning fissure that damages and slows.' },
  executionersOath: { id: 'executionersOath', name: "Executioner's Oath", classId: 'warrior', description: 'Synergy kills refund 0.5s of Charge cooldown.' },
  ironBastion: { id: 'ironBastion', name: 'Iron Bastion', classId: 'warrior', description: 'Taking damage triggers a free mini Thunder Clap (3s cooldown).' },
  rimeblink: { id: 'rimeblink', name: 'Rimeblink', classId: 'mage', description: 'Blink triggers a free mini Frost Nova at your destination.' },
  cinderheart: { id: 'cinderheart', name: 'Cinderheart', classId: 'mage', description: 'Burning enemies explode on death for 35% of their max HP.' },
  leyConduit: { id: 'leyConduit', name: 'Ley-Conduit', classId: 'mage', description: 'Every 4th auto-cast fires twice at 70% power.' },
  // Progression v3 (section 8): 2 more each for Warrior and Mage, 4 for Paladin
  sanguineEdge: { id: 'sanguineEdge', name: 'Sanguine Edge', classId: 'warrior', description: 'Bleeding enemies take 20% more damage.' },
  warlordsBanner: { id: 'warlordsBanner', name: "Warlord's Banner", classId: 'warrior', description: 'Elites and bosses take 25% more damage.' },
  frostbiteCirclet: { id: 'frostbiteCirclet', name: 'Frostbite Circlet', classId: 'mage', description: 'Chilled enemies take 20% more damage.' },
  arcaneOverflow: { id: 'arcaneOverflow', name: 'Arcane Overflow', classId: 'mage', description: 'Critical hits refund 0.3s of your manual ability cooldown.' },
  dawnbreaker: { id: 'dawnbreaker', name: 'Dawnbreaker', classId: 'paladin', description: 'Your manual ability releases a radiant burst around you.' },
  martyrsCenser: { id: 'martyrsCenser', name: "Martyr's Censer", classId: 'paladin', description: 'Below 50% HP you deal 25% more damage.' },
  oathkeepersPlate: { id: 'oathkeepersPlate', name: "Oathkeeper's Plate", classId: 'paladin', description: 'Every 8s gain a holy barrier that blocks one hit.' },
  beaconOfZeal: { id: 'beaconOfZeal', name: 'Beacon of Zeal', classId: 'paladin', description: 'Kills have an 8% chance to heal 3% of max HP.' },
};

export const MAX_PLUS = 5;
/** Cost to go from +n to +(n+1), indexed by n. */
export const ENHANCE_COST: { gold: number; scrap: number }[] = [
  { gold: 50, scrap: 10 },
  { gold: 120, scrap: 25 },
  { gold: 250, scrap: 50 },
  { gold: 450, scrap: 90 },
  { gold: 800, scrap: 150 },
];
/** Each + rank adds 10% to every rolled stat. */
export const ENHANCE_STEP = 0.1;

export const SHOP = {
  cacheCost: 150, // Gold for an Armory Cache (Uncommon or better)
  rerollTokenCost: 60,
  maxRerollTokens: 5,
  inventoryCap: 60,
};
