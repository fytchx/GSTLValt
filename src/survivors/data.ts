// Survivors slice: all tunable game data lives here, data-driven so new
// legends, abilities, upgrades and synergies are table edits, not code edits.

export type AbilityKind = 'strike' | 'cone' | 'nova' | 'projectile';

export interface AbilityDef {
  id: string;
  name: string;
  kind: AbilityKind;
  color: string;
  /** Short glyph drawn on the HUD chip. */
  glyph: string;
  cooldown: number;
  damage: number;
  /** Reach for strike/cone, radius for nova, travel speed for projectile. */
  range: number;
  /** Cone half-angle (radians) for cone abilities. */
  arc?: number;
  /** Projectile count / pierce for projectile abilities. */
  count?: number;
  pierce?: number;
  /** Seconds of slow applied to hit enemies (nova). */
  slow?: number;
  /** One line per level 2..5, shown on the level-up card. */
  levelText: string[];
  description: string;
}

export interface LevelScaling {
  damage: number; // multiplier per level above 1
  cooldown: number; // multiplier per level above 1 (<1 = faster)
  range: number; // multiplier per level above 1
  count?: number; // extra projectiles at levels listed
}

export const MAX_ABILITY_LEVEL = 5;
export const MAX_PASSIVE_LEVEL = 5;
export const MAX_ABILITIES = 4; // starters + unlockables carried in one run

export const ABILITIES: Record<string, AbilityDef> = {
  heroicStrike: {
    id: 'heroicStrike',
    name: 'Heroic Strike',
    kind: 'strike',
    color: '#ffd147',
    glyph: 'HS',
    cooldown: 0.85,
    damage: 32,
    range: 84,
    arc: 0.55,
    description: 'A heavy blow at the nearest foe.',
    levelText: ['+25% damage', 'Strikes 12% faster', '+25% damage, longer reach', 'Strikes 15% faster'],
  },
  cleave: {
    id: 'cleave',
    name: 'Cleave',
    kind: 'cone',
    color: '#d9dbe6',
    glyph: 'CL',
    cooldown: 1.6,
    damage: 22,
    range: 100,
    arc: 1.05,
    description: 'A wide arc that hits everything in front.',
    levelText: ['+20% damage', 'Wider, longer arc', 'Cleaves 15% faster', '+30% damage, wider arc'],
  },
  thunderClap: {
    id: 'thunderClap',
    name: 'Thunder Clap',
    kind: 'nova',
    color: '#73ccff',
    glyph: 'TC',
    cooldown: 3.6,
    damage: 14,
    range: 112,
    slow: 1.5,
    description: 'Slams the ground, damaging and slowing all nearby.',
    levelText: ['+25% radius', '+30% damage', 'Claps 15% faster', '+25% radius, +30% damage'],
  },
  throwingAxe: {
    id: 'throwingAxe',
    name: 'Throwing Axes',
    kind: 'projectile',
    color: '#d99947',
    glyph: 'TA',
    cooldown: 1.8,
    damage: 16,
    range: 420,
    count: 1,
    pierce: 1,
    description: 'Hurls an axe at the nearest foe, piercing one enemy.',
    levelText: ['+1 axe', '+25% damage', '+1 axe, +1 pierce', 'Throws 15% faster'],
  },
};

/** Per-level effects, index 0 = going to level 2. Applied cumulatively. */
export const ABILITY_LEVEL_EFFECTS: Record<string, Array<Partial<{ damage: number; cooldown: number; range: number; arc: number; count: number; pierce: number }>>> = {
  heroicStrike: [{ damage: 1.3 }, { cooldown: 0.85 }, { damage: 1.3, range: 1.15 }, { cooldown: 0.8 }],
  cleave: [{ damage: 1.3 }, { range: 1.15, arc: 1.15 }, { cooldown: 0.8 }, { damage: 1.35, arc: 1.12 }],
  thunderClap: [{ range: 1.25 }, { damage: 1.3 }, { cooldown: 0.85 }, { range: 1.25, damage: 1.3 }],
  throwingAxe: [{ count: 1 }, { damage: 1.25 }, { count: 1, pierce: 1 }, { cooldown: 0.85 }],
};

export interface PassiveDef {
  id: string;
  name: string;
  glyph: string;
  color: string;
  description: string;
}

export const PASSIVES: Record<string, PassiveDef> = {
  vitality: { id: 'vitality', name: 'Vitality', glyph: '+', color: '#cf3f34', description: '+20 max health and heal 20.' },
  swiftness: { id: 'swiftness', name: 'Swiftness', glyph: '»', color: '#6fd182', description: '+8% move speed.' },
  greed: { id: 'greed', name: 'Essence Pull', glyph: '◇', color: '#9e85f2', description: '+35% Essence pickup radius.' },
  fury: { id: 'fury', name: 'Battle Fury', glyph: '!', color: '#d45238', description: '+10% damage with all abilities.' },
};

export interface SynergyDef {
  id: string;
  name: string;
  /** Both abilities must reach MAX_ABILITY_LEVEL. */
  pair: [string, string];
  color: string;
  description: string;
}

export const SYNERGIES: SynergyDef[] = [
  {
    id: 'sweepingStrikes',
    name: 'Sweeping Strikes',
    pair: ['heroicStrike', 'cleave'],
    color: '#ffb347',
    description: 'Heroic Strike also cleaves around its target for full damage and strikes 25% faster.',
  },
  {
    id: 'thunderAxes',
    name: 'Thunderstruck Axes',
    pair: ['thunderClap', 'throwingAxe'],
    color: '#9fdcff',
    description: 'Axes burst into a small Thunder Clap on every hit.',
  },
];

export interface LegendDef {
  id: string;
  name: string;
  title: string;
  maxHp: number;
  speed: number;
  starters: string[];
  unlockables: string[];
  color: string;
}

export const LEGENDS: Record<string, LegendDef> = {
  warrior: {
    id: 'warrior',
    name: 'Warrior',
    title: 'Ironbound Vanguard',
    maxHp: 160,
    speed: 150,
    starters: ['heroicStrike', 'cleave'],
    unlockables: ['thunderClap', 'throwingAxe'],
    color: '#c8a46a',
  },
};

export const CHARGE = {
  cooldown: 5,
  distance: 230,
  duration: 0.18,
  damage: 24,
  stun: 0.6,
  width: 34,
};

export type EnemyKind = 'thrall' | 'stalker' | 'hexer' | 'warden';

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  radius: number;
  contactDamage: number;
  xp: number;
  color: string;
  /** Ranged enemies hold this distance band. */
  keepMin?: number;
  keepMax?: number;
  shotCooldown?: number;
  shotDamage?: number;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  thrall: { kind: 'thrall', name: 'Chain Thrall', hp: 30, speed: 52, radius: 13, contactDamage: 4, xp: 1, color: '#8a8f7a' },
  stalker: { kind: 'stalker', name: 'Cell Stalker', hp: 18, speed: 118, radius: 10, contactDamage: 3, xp: 2, color: '#b5564a' },
  hexer: {
    kind: 'hexer', name: 'Ash Hexer', hp: 26, speed: 60, radius: 12, contactDamage: 5, xp: 3, color: '#a676e0',
    keepMin: 170, keepMax: 250, shotCooldown: 2.8, shotDamage: 10,
  },
  warden: { kind: 'warden', name: 'The Warden', hp: 2600, speed: 46, radius: 34, contactDamage: 18, xp: 0, color: '#eb5757' },
};

export const RUN = {
  duration: 600, // seconds; the Warden arrives at 10:00
  arenaW: 1536,
  arenaH: 1536,
  wall: 48,
  maxEnemies: 260,
  baseMagnet: 115,
  hpScalePerMinute: 0.15,
};

/** XP required to go from `level` to `level+1`. */
export function xpToNext(level: number): number {
  return 3 + (level - 1) * 3 + Math.floor((level - 1) * (level - 1) * 0.35);
}
