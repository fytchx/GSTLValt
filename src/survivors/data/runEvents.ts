// Chunk 3: Seeded Floor Mutators, Interactive Arena Landmarks & Reliquary Chest Choices.

export type FloorMutatorId = 'surchargedLeyVeins' | 'ironTithe' | 'bloodHaze' | 'volatileCorpses' | 'swarmingTide' | 'gildedVaults';

export interface FloorMutatorDef {
  id: FloorMutatorId;
  name: string;
  desc: string;
  color: string;
  hasteBonus?: number;
  defenseBonus?: number;
  damageBonus?: number;
  critBonus?: number;
  maxHpMul?: number;
  goldMul?: number;
  enemySpeedMul?: number;
  enemyDmgMul?: number;
  enemyHpMul?: number;
  spawnMul?: number;
  /** Non-boss corpses burst for this much damage to nearby foes. */
  corpseBurst?: number;
}

export const FLOOR_MUTATORS: Record<FloorMutatorId, FloorMutatorDef> = {
  surchargedLeyVeins: {
    id: 'surchargedLeyVeins',
    name: 'Surcharged Ley-Veins',
    desc: '+25% Haste · Enemies +15% Move Speed',
    color: '#7fd6ff',
    hasteBonus: 0.25,
    enemySpeedMul: 1.15,
  },
  ironTithe: {
    id: 'ironTithe',
    name: 'Iron Tithe',
    desc: '+25% Defense · +35% Gold · -15% Max HP',
    color: '#e6b84c',
    defenseBonus: 0.25,
    goldMul: 1.35,
    maxHpMul: 0.85,
  },
  bloodHaze: {
    id: 'bloodHaze',
    name: 'Blood-Haze',
    desc: '+25% Damage · +15% Crit · Enemies +20% Damage',
    color: '#eb5757',
    damageBonus: 0.25,
    critBonus: 0.15,
    enemyDmgMul: 1.2,
  },
  volatileCorpses: {
    id: 'volatileCorpses',
    name: 'Volatile Corpses',
    desc: 'Corpses burst and hurt nearby foes · Enemies +15% HP',
    color: '#ff8a3d',
    corpseBurst: 18,
    enemyHpMul: 1.15,
  },
  swarmingTide: {
    id: 'swarmingTide',
    name: 'Swarming Tide',
    desc: '+30% enemies · +30% Gold',
    color: '#9be36b',
    spawnMul: 1.3,
    goldMul: 1.3,
  },
  gildedVaults: {
    id: 'gildedVaults',
    name: 'Gilded Vaults',
    desc: '+60% Gold · Enemies +20% HP',
    color: '#ffd147',
    goldMul: 1.6,
    enemyHpMul: 1.2,
  },
};

export const FLOOR_MUTATOR_LIST: FloorMutatorDef[] = Object.values(FLOOR_MUTATORS);

export type LandmarkKind = 'bloodShrine' | 'cursedAnvil' | 'shatteredReliquary' | 'leyCrystalVein' | 'soulBrazier' | 'forgottenArmory';

export interface LandmarkDef {
  kind: LandmarkKind;
  name: string;
  desc: string;
  color: string;
  glyph: string;
}

export const LANDMARKS: Record<LandmarkKind, LandmarkDef> = {
  bloodShrine: {
    kind: 'bloodShrine',
    name: 'Blood Shrine',
    desc: 'Sacrifice 25% HP for +20% Damage & +10% Crit',
    color: '#eb5757',
    glyph: '♦',
  },
  cursedAnvil: {
    kind: 'cursedAnvil',
    name: 'Cursed Anvil',
    desc: '+1 Ability Level (or +15% Atk Spd) & Stalker Ambush',
    color: '#e0a040',
    glyph: '⚒',
  },
  shatteredReliquary: {
    kind: 'shatteredReliquary',
    name: 'Shattered Reliquary',
    desc: '+1 Gear Chest, +1 Reroll & +20 Gold',
    color: '#a676e0',
    glyph: '◈',
  },
  leyCrystalVein: {
    kind: 'leyCrystalVein',
    name: 'Ley-Crystal Vein',
    desc: '+1 Ley Gem & +60 XP burst',
    color: '#5fc8ff',
    glyph: '◆',
  },
  soulBrazier: {
    kind: 'soulBrazier',
    name: 'Soul Brazier',
    desc: '20s Frenzy & +10% Multi-Cast',
    color: '#ff9a2e',
    glyph: '🜂',
  },
  forgottenArmory: {
    kind: 'forgottenArmory',
    name: 'Forgotten Armory',
    desc: '+1 Ability Level (or +10% Dmg) & +25 Gold',
    color: '#c8a46a',
    glyph: '⚔',
  },
};

export const LANDMARK_KINDS: LandmarkKind[] = [
  'bloodShrine',
  'cursedAnvil',
  'shatteredReliquary',
  'leyCrystalVein',
  'soulBrazier',
  'forgottenArmory',
];

export type ReliquaryChoiceId = 'empowerment' | 'awakening' | 'spoils';

export interface ReliquaryChoiceDef {
  id: ReliquaryChoiceId;
  name: string;
  desc: string;
  glyph: string;
  color: string;
}

export const RELIQUARY_CHOICES: ReliquaryChoiceDef[] = [
  {
    id: 'empowerment',
    name: 'Empowerment',
    desc: '+12% All Damage & +8% Haste for this run.',
    glyph: '⚔',
    color: '#eb5757',
  },
  {
    id: 'awakening',
    name: 'Awakening',
    desc: 'Heal 35% Max HP & gain +1 Level-Up Draft.',
    glyph: '★',
    color: '#7fd6ff',
  },
  {
    id: 'spoils',
    name: 'Spoils',
    desc: '+1 Gear Chest, +25 Gold & +1 Reroll.',
    glyph: '◈',
    color: '#ffd147',
  },
];
