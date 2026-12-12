// Gear: 9-slot paperdoll, armor families, weapon/offhand archetypes, 6-stat slot pools,
// zero rarity level gates, and Legendary class enhancers. Pure data; rolling lives in engine/lootAndCraft.ts.

import type { ArmorFamily, ClassId, OffhandType, WeaponType } from './classes';

export type GearSlot = 'helm' | 'armor' | 'gloves' | 'boots' | 'ring1' | 'relic' | 'ring2' | 'weapon' | 'offhand';
/** 9 slots (3x3 Armory Grid: left armor core, center jewelry/relic, right combat/mobility). */
export const GEAR_SLOTS: GearSlot[] = ['helm', 'armor', 'gloves', 'ring1', 'relic', 'ring2', 'weapon', 'offhand', 'boots'];
export const ARMOR_SLOTS: readonly ('helm' | 'armor' | 'gloves' | 'boots')[] = ['helm', 'armor', 'gloves', 'boots'];
export const SLOT_NAMES: Record<GearSlot, string> = {
  helm: 'Helm',
  armor: 'Chest',
  gloves: 'Gloves',
  boots: 'Boots',
  ring1: 'Ring 1',
  ring2: 'Ring 2',
  relic: 'Relic',
  weapon: 'Weapon',
  offhand: 'Offhand',
};

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export interface RarityDef {
  id: Rarity;
  name: string;
  /** No rarity level gates: every dropped item is equippable at Class Level 1. */
  requiredLevel: number;
  /** Default/minimum and maximum affix count for this rarity. */
  stats: number;
  minStats: number;
  maxStats: number;
  salvage: number; // Scrap
  /** Multiplier on base armor/weapon power & affix roll ranges. */
  power: number;
  color: string;
  weight: number;
  cacheWeight: number;
}

export const RARITY: Record<Rarity, RarityDef> = {
  common: { id: 'common', requiredLevel: 1, name: 'Common', stats: 1, minStats: 1, maxStats: 2, salvage: 5, power: 1.0, color: '#c9ccd6', weight: 50, cacheWeight: 0 },
  uncommon: { id: 'uncommon', requiredLevel: 1, name: 'Uncommon', stats: 2, minStats: 1, maxStats: 3, salvage: 12, power: 1.2, color: '#5cd675', weight: 28, cacheWeight: 45 },
  rare: { id: 'rare', requiredLevel: 1, name: 'Rare', stats: 3, minStats: 2, maxStats: 3, salvage: 25, power: 1.45, color: '#4f9dff', weight: 14, cacheWeight: 35 },
  epic: { id: 'epic', requiredLevel: 1, name: 'Epic', stats: 3, minStats: 3, maxStats: 3, salvage: 50, power: 1.75, color: '#b06cff', weight: 6, cacheWeight: 15 },
  legendary: { id: 'legendary', requiredLevel: 1, name: 'Legendary', stats: 3, minStats: 3, maxStats: 3, salvage: 100, power: 2.1, color: '#ff9a2e', weight: 2, cacheWeight: 5 },
};

/** All 13 rollable/displayable gear stats (Defense % retired). */
export type GearStat =
  | 'haste'
  | 'critChance'
  | 'critDamage'
  | 'multicast'
  | 'aoeRange'
  | 'moveSpeed'
  | 'maxHp'
  | 'armorPct'
  | 'regenPct'
  | 'resist'
  | 'thorns'
  | 'elementDamage'
  | 'lifeOnKill';

export interface GearStatDef {
  id: GearStat;
  name: string;
  min: number;
  max: number;
  percent: boolean;
}

export const GEAR_STATS: Record<GearStat, GearStatDef> = {
  haste: { id: 'haste', name: 'Haste', min: 0.02, max: 0.045, percent: true },
  critChance: { id: 'critChance', name: 'Crit Chance', min: 0.015, max: 0.035, percent: true },
  critDamage: { id: 'critDamage', name: 'Crit Damage', min: 0.04, max: 0.09, percent: true },
  multicast: { id: 'multicast', name: 'Multi-Cast', min: 0.02, max: 0.05, percent: true },
  aoeRange: { id: 'aoeRange', name: 'AoE Range', min: 0.02, max: 0.05, percent: true },
  moveSpeed: { id: 'moveSpeed', name: 'Move Speed', min: 0.015, max: 0.035, percent: true },
  maxHp: { id: 'maxHp', name: 'Max HP', min: 10, max: 22, percent: false },
  armorPct: { id: 'armorPct', name: 'Armor %', min: 0.03, max: 0.07, percent: true },
  regenPct: { id: 'regenPct', name: 'Regen', min: 0.002, max: 0.005, percent: true },
  resist: { id: 'resist', name: 'Resist', min: 0.02, max: 0.05, percent: true },
  thorns: { id: 'thorns', name: 'Thorns', min: 0.03, max: 0.08, percent: true },
  elementDamage: { id: 'elementDamage', name: 'Element Damage', min: 0.03, max: 0.06, percent: true },
  lifeOnKill: { id: 'lifeOnKill', name: 'Life on Kill', min: 0.002, max: 0.005, percent: true },
};

/** Strictly 6 stats per pool as defined in the Systems Overhaul spec. */
export const OFFENSE_POOL: readonly GearStat[] = ['haste', 'critChance', 'critDamage', 'multicast', 'aoeRange', 'elementDamage'];
export const DEFENSE_POOL: readonly GearStat[] = ['maxHp', 'armorPct', 'regenPct', 'lifeOnKill', 'resist', 'thorns'];

export const SLOT_AFFIX_POOLS: Record<GearSlot, readonly GearStat[]> = {
  helm: ['critChance', 'critDamage', 'aoeRange', 'maxHp', 'armorPct', 'elementDamage'],
  armor: ['maxHp', 'armorPct', 'regenPct', 'resist', 'thorns', 'elementDamage'],
  gloves: ['haste', 'critChance', 'multicast', 'critDamage', 'elementDamage', 'lifeOnKill'],
  boots: ['moveSpeed', 'haste', 'armorPct', 'maxHp', 'regenPct', 'resist'],
  ring1: OFFENSE_POOL,
  ring2: OFFENSE_POOL,
  weapon: OFFENSE_POOL,
  relic: DEFENSE_POOL,
  offhand: DEFENSE_POOL,
};

export interface WeaponArchetypeDef {
  id: WeaponType;
  name: string;
  isTwoHanded: boolean;
  powerMul: number;
  bonusAffixes: number;
  locksOffhand: boolean;
  allowedOffhandOverrides?: OffhandType[];
  icon: string;
}

export const WEAPON_ARCHETYPES: Record<WeaponType, WeaponArchetypeDef> = {
  '2h_greatsword': {
    id: '2h_greatsword',
    name: '2H Greatsword',
    isTwoHanded: true,
    powerMul: 1.6,
    bonusAffixes: 1,
    locksOffhand: true,
    icon: '/assets/ui-pixel/icons/weapons/weapon_2h_greatsword.png',
  },
  '1h_mace': {
    id: '1h_mace',
    name: '1H Mace',
    isTwoHanded: false,
    powerMul: 1.0,
    bonusAffixes: 0,
    locksOffhand: false,
    icon: '/assets/ui-pixel/icons/weapons/weapon_1h_mace.png',
  },
  '1h_dagger': {
    id: '1h_dagger',
    name: '1H Dagger',
    isTwoHanded: false,
    powerMul: 1.0,
    bonusAffixes: 0,
    locksOffhand: false,
    icon: '/assets/ui-pixel/icons/weapons/weapon_1h_dagger.png',
  },
  bow: {
    id: 'bow',
    name: 'Bow',
    isTwoHanded: true,
    powerMul: 1.6,
    bonusAffixes: 1,
    locksOffhand: false,
    allowedOffhandOverrides: ['quiver'],
    icon: '/assets/ui-pixel/icons/weapons/weapon_bow.png',
  },
};

export interface OffhandArchetypeDef {
  id: OffhandType;
  name: string;
  grantsBaseArmor: boolean;
  affixPool: readonly GearStat[];
  icon: string;
}

export const OFFHAND_ARCHETYPES: Record<OffhandType, OffhandArchetypeDef> = {
  shield: {
    id: 'shield',
    name: 'Shield',
    grantsBaseArmor: true,
    affixPool: DEFENSE_POOL,
    icon: '/assets/ui-pixel/icons/offhands/offhand_shield.png',
  },
  tome: {
    id: 'tome',
    name: 'Arcane Tome',
    grantsBaseArmor: false,
    affixPool: OFFENSE_POOL,
    icon: '/assets/ui-pixel/icons/offhands/offhand_tome.png',
  },
  quiver: {
    id: 'quiver',
    name: 'Quiver',
    grantsBaseArmor: false,
    affixPool: OFFENSE_POOL,
    icon: '/assets/ui-pixel/icons/offhands/offhand_quiver.png',
  },
};

export const ARMOR_FAMILY_NAMES: Record<ArmorFamily, string> = {
  light: 'Cloth',
  medium: 'Leather',
  heavy: 'Plate',
};

export const SLOT_ITEM_NAMES: Record<GearSlot, string[]> = {
  weapon: ['Warden-Breaker', 'Chainsplitter', 'Ley-Edge', 'Cell Cleaver', 'Ashen Rod', 'Oathblade'],
  helm: ['Iron Visor', 'Cage Bascinet', 'Ash Cowl', 'Ley-Crown', 'Gaoler Greathelm'],
  armor: ['Gaoler Plate', 'Ironbound Hauberk', 'Vaultweave Robe', 'Ashcloth Mantle', 'Thrall-Hide Vest'],
  gloves: ['Gaoler Gauntlets', 'Chain-Wrapped Grips', 'Ley-Touched Handwraps', 'Cinder Fists', 'Turnkey Gloves'],
  offhand: ['Cell-Door Buckler', 'Ward Tome', 'Ley Censer', 'Ironbound Grimoire', 'Ashen Aegis'],
  boots: ['Shackle Greaves', 'Pit-Runner Boots', 'Ley-Striders', 'Iron Sabatons', 'Cinder Treads'],
  relic: ['Ley Shard', 'Shackle Idol', 'Dread Lantern', 'Vault Sigil', 'Ember Phylactery'],
  ring1: ['Band of the Pit', 'Turnkey Loop', 'Ley-Ring', 'Ember Signet', 'Frostbound Ring'],
  ring2: ['Band of the Pit', 'Turnkey Loop', 'Ley-Ring', 'Ember Signet', 'Frostbound Ring'],
};

export interface EnhancerDef {
  id: string;
  name: string;
  classId: ClassId;
  description: string;
}

export const ENHANCERS: Record<string, EnhancerDef> = {
  juggernautsWake: { id: 'juggernautsWake', name: "Juggernaut's Wake", classId: 'warrior', description: 'Charge leaves a burning fissure that damages and slows.' },
  executionersOath: { id: 'executionersOath', name: "Executioner's Oath", classId: 'warrior', description: 'Fusion kills refund 0.5s of Charge cooldown.' },
  ironBastion: { id: 'ironBastion', name: 'Iron Bastion', classId: 'warrior', description: 'Taking damage triggers a free mini Thunder Clap (3s cooldown).' },
  rimeblink: { id: 'rimeblink', name: 'Rimeblink', classId: 'mage', description: 'Blink triggers a free mini Frost Nova at your destination.' },
  cinderheart: { id: 'cinderheart', name: 'Cinderheart', classId: 'mage', description: 'Burning enemies explode on death for 35% of their max HP.' },
  leyConduit: { id: 'leyConduit', name: 'Ley-Conduit', classId: 'mage', description: 'Every 4th auto-cast fires twice at 70% power.' },
  sanguineEdge: { id: 'sanguineEdge', name: 'Sanguine Edge', classId: 'warrior', description: 'Bleeding enemies take 20% more damage.' },
  warlordsBanner: { id: 'warlordsBanner', name: "Warlord's Banner", classId: 'warrior', description: 'Elites and bosses take 25% more damage.' },
  frostbiteCirclet: { id: 'frostbiteCirclet', name: 'Frostbite Circlet', classId: 'mage', description: 'Chilled enemies take 20% more damage.' },
  arcaneOverflow: { id: 'arcaneOverflow', name: 'Arcane Overflow', classId: 'mage', description: 'Critical hits refund 0.3s of your manual ability cooldown.' },
  dawnbreaker: { id: 'dawnbreaker', name: 'Dawnbreaker', classId: 'paladin', description: 'Your manual ability releases a radiant burst around you.' },
  martyrsCenser: { id: 'martyrsCenser', name: "Martyr's Censer", classId: 'paladin', description: 'Below 50% HP you deal 25% more damage.' },
  oathkeepersPlate: { id: 'oathkeepersPlate', name: "Oathkeeper's Plate", classId: 'paladin', description: 'Every 8s gain a holy barrier that blocks one hit.' },
  beaconOfZeal: { id: 'beaconOfZeal', name: 'Beacon of Zeal', classId: 'paladin', description: 'Kills have an 8% chance to heal 3% of max HP.' },
  serpentFang: { id: 'serpentFang', name: 'Serpent Fang', classId: 'hunter', description: 'Poisoned enemies take 20% more damage from all sources.' },
  hawkEye: { id: 'hawkEye', name: 'Hawk Eye', classId: 'hunter', description: 'Projectile crits refund 0.3s of your manual ability cooldown.' },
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
/** Each + rank adds 10% to base power/armor and every rolled stat. */
export const ENHANCE_STEP = 0.1;

export const SHOP = {
  cacheCost: 150,
  rerollTokenCost: 60,
  maxRerollTokens: 5,
  inventoryCap: 60,
};
