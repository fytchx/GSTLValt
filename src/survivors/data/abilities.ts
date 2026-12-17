// Auto-cast combat abilities for every class, Lv1-5 scaling, plus the
// manual movement abilities (Charge, Blink). Pure data: behaviour lives in
// engine/sim.ts keyed by `kind`.

import type { ClassId, DamageTag } from './classes';

export type AbilityKind =
  | 'strike' // Heroic Strike: nearest target + small splash
  | 'cone' // Cleave / Rend: frontal arc
  | 'nova' // Thunder Clap / Frost Nova: ring around the caster
  | 'shout' // Battle Shout: aura pulse + self buff
  | 'axe' // Throwing Axes: piercing projectile(s)
  | 'fireball' // exploding projectile + burn
  | 'orb' // slow piercing orb that zaps nearby foes
  | 'chain' // Chain Lightning: jumps between foes
  | 'trail' // Pyre Trail: burning ground behind the caster
  | 'lance' // Ice Lance: fast piercing shard, crits chilled foes
  | 'volley' // Bone Volley (shared): piercing fan of bone shards
  | 'aegis' // Iron Aegis (shared): knockback ward pulse
  | 'leech' // Blood Leech (shared): drain pulse that heals on hit
  | 'snare' // Ley-Snare (shared): gravity sigil that pulls & slows
  | 'summon' // Companion Hound: loyal pet that inherits stats & fights beside you
  | 'trap'; // Snare Trap: arms on ground and detonates when foes step near

export interface AbilityDef {
  id: string;
  /** 'class' = locked to classId; 'neutral' = Ley-Spell any class can draft. */
  pool: 'class' | 'neutral';
  classId?: ClassId;
  /** Drives tag-weighted drafting now; gear affixes, procs and mutations later. */
  tags: DamageTag[];
  name: string;
  kind: AbilityKind;
  /** 'attack' scales with Attack Speed; 'spell' scales with Haste. */
  speedType: 'attack' | 'spell';
  color: string;
  glyph: string;
  cooldown: number;
  damage: number;
  /** Reach (strike/cone), radius (nova/shout), speed (projectiles). */
  range: number;
  arc?: number;
  /** Projectiles per cast, chain jumps, etc. */
  count?: number;
  pierce?: number;
  /** Seconds of slow/chill (nova), burn/bleed duration, orb life. */
  duration?: number;
  /** Secondary value: splash radius, zap radius, patch radius. */
  radius?: number;
  description: string;
  levelText: string[]; // levels 2..5
}

export type LevelEffect = Partial<{
  damage: number; // multiplier
  cooldown: number; // multiplier
  range: number; // multiplier
  arc: number; // multiplier
  radius: number; // multiplier
  duration: number; // multiplier
  count: number; // additive
  pierce: number; // additive
  /** Unlocks the ability's rank-4 bonus (Frost Nova freeze, Thunder Clap stun...). */
  rankBonus: boolean;
}>;

export const MAX_ABILITY_LEVEL = 5;
export const MAX_ABILITIES = 5;
/** Draft weight bonus for abilities sharing a DamageTag with your build. */
export const TAG_DRAFT_WEIGHT = 1.35;

export const ABILITIES: Record<string, AbilityDef> = {
  // ------------------------------------------------------------- Warrior
  heroicStrike: {
    id: 'heroicStrike', pool: 'class', classId: 'warrior', tags: ['physical', 'melee'], speedType: 'attack', name: 'Heroic Strike', kind: 'strike', color: '#ffd147', glyph: 'HS',
    cooldown: 0.85, damage: 32, range: 92, arc: 0.65, radius: 52,
    description: 'Heavy smash on the nearest foe with a small splash.',
    levelText: ['+30% damage', 'Strikes 15% faster', '+30% damage, longer reach', 'Strikes 20% faster'],
  },
  cleave: {
    id: 'cleave', pool: 'class', classId: 'warrior', tags: ['physical', 'melee', 'aoe'], speedType: 'attack', name: 'Cleave', kind: 'cone', color: '#d9dbe6', glyph: 'CL',
    cooldown: 1.6, damage: 22, range: 100, arc: 1.05,
    description: 'Wide arc that hits and knocks back everything in front.',
    levelText: ['+30% damage', 'Wider, longer arc', 'Cleaves 20% faster', '+35% damage, wider arc'],
  },
  thunderClap: {
    id: 'thunderClap', pool: 'class', classId: 'warrior', tags: ['physical', 'aoe'], speedType: 'spell', name: 'Thunder Clap', kind: 'nova', color: '#73ccff', glyph: 'TC',
    cooldown: 3.4, damage: 16, range: 112, duration: 1.6,
    description: 'Shockwave around you that damages and slows.',
    levelText: ['+25% radius', '+30% damage', 'Claps 15% faster, stuns briefly', '+25% radius, +30% damage'],
  },
  throwingAxe: {
    id: 'throwingAxe', pool: 'class', classId: 'warrior', tags: ['physical', 'projectile'], speedType: 'attack', name: 'Throwing Axes', kind: 'axe', color: '#d99947', glyph: 'TA',
    cooldown: 1.8, damage: 16, range: 420, count: 1, pierce: 1,
    description: 'Hurls a piercing axe at the nearest foe.',
    levelText: ['+1 axe', '+25% damage', '+1 axe, +1 pierce', 'Throws 15% faster'],
  },
  battleShout: {
    id: 'battleShout', pool: 'class', classId: 'warrior', tags: ['physical', 'aoe'], speedType: 'spell', name: 'Battle Shout', kind: 'shout', color: '#e0a040', glyph: 'BS',
    cooldown: 7, damage: 12, range: 130, duration: 4,
    description: 'Warcry pulse: damages and weakens nearby foes, +25% Haste and +15% damage for 4s.',
    levelText: ['+25% radius', 'Buff lasts 40% longer', 'Shouts 20% faster', '+50% damage, +25% radius'],
  },
  rend: {
    id: 'rend', pool: 'class', classId: 'warrior', tags: ['physical', 'bleed', 'melee', 'dot'], speedType: 'attack', name: 'Rend', kind: 'cone', color: '#c0392b', glyph: 'RD',
    cooldown: 2.6, damage: 10, range: 115, arc: 0.7, duration: 4,
    description: 'Blood wave that stacks Bleed (up to 5) on everything it hits.',
    levelText: ['+30% damage', 'Wider wave', 'Bleeds last 50% longer', 'Rends 20% faster'],
  },

  // ------------------------------------------------------------- Paladin (crimson zealot)
  zealotStrike: {
    id: 'zealotStrike', pool: 'class', classId: 'paladin', tags: ['radiant', 'melee'], speedType: 'attack', name: "Zealot's Strike", kind: 'strike', color: '#ffe6a8', glyph: 'ZS',
    cooldown: 0.95, damage: 30, range: 84, arc: 0.55, radius: 48,
    description: 'Crushing hammer blow on the nearest foe; holy splash around it.',
    levelText: ['+30% damage', 'Strikes 15% faster', '+30% damage, wider splash', 'Strikes 20% faster'],
  },
  purgingFlame: {
    id: 'purgingFlame', pool: 'class', classId: 'paladin', tags: ['fire', 'radiant', 'aoe'], speedType: 'spell', name: 'Purging Flame', kind: 'cone', color: '#ffc46b', glyph: 'PF',
    cooldown: 1.9, damage: 21, range: 112, arc: 0.95,
    description: 'A wave of white-gold fire rolls out in front and knocks foes back.',
    levelText: ['+30% damage', 'Wider, longer wave', 'Burns 20% faster', '+35% damage, wider wave'],
  },
  judgment: {
    id: 'judgment', pool: 'class', classId: 'paladin', tags: ['radiant', 'projectile'], speedType: 'spell', name: 'Judgment', kind: 'orb', color: '#fff2c2', glyph: 'JD',
    cooldown: 3.2, damage: 9, range: 90, radius: 70, duration: 4, count: 1,
    description: 'A slow hammer of light drifts through the pack, smiting foes around it.',
    levelText: ['+30% smite damage', 'Bigger smite radius', '+1 hammer', 'Hammers last 40% longer'],
  },
  hallowedGround: {
    id: 'hallowedGround', pool: 'class', classId: 'paladin', tags: ['radiant', 'aoe', 'dot'], speedType: 'spell', name: 'Hallowed Ground', kind: 'trail', color: '#fff0b0', glyph: 'HG',
    cooldown: 0.32, damage: 11, range: 0, radius: 32, duration: 2.5,
    description: 'Your steps leave burning holy ground that scorches and slows pursuers.',
    levelText: ['+30% damage', 'Wider ground', 'Burns 40% longer', '+30% damage'],
  },
  blessedBanner: {
    id: 'blessedBanner', pool: 'class', classId: 'paladin', tags: ['radiant', 'aoe'], speedType: 'spell', name: 'Blessed Banner', kind: 'shout', color: '#e04848', glyph: 'BB',
    cooldown: 7, damage: 12, range: 130, duration: 4,
    description: 'Plant the crimson banner: damages and weakens nearby foes, +25% Haste and +15% damage for 4s.',
    levelText: ['+25% radius', 'Blessing lasts 40% longer', 'Plants 20% faster', '+50% damage, +25% radius'],
  },
  brandOfFaith: {
    id: 'brandOfFaith', pool: 'class', classId: 'paladin', tags: ['fire', 'radiant', 'melee', 'dot'], speedType: 'attack', name: 'Brand of Faith', kind: 'cone', color: '#ff5a3a', glyph: 'BF',
    cooldown: 2.6, damage: 10, range: 115, arc: 0.7, duration: 4,
    description: 'Sears the spire sigil into everything in front, stacking a burning brand (up to 5).',
    levelText: ['+30% damage', 'Wider brand', 'Brands last 50% longer', 'Brands 20% faster'],
  },

  // ------------------------------------------------------------- Mage
  fireball: {
    id: 'fireball', pool: 'class', classId: 'mage', tags: ['fire', 'projectile', 'aoe', 'dot'], speedType: 'spell', name: 'Fireball', kind: 'fireball', color: '#f27a2e', glyph: 'FB',
    cooldown: 1.3, damage: 22, range: 330, radius: 52, duration: 3, count: 1,
    description: 'Blazing bolt that explodes on impact and sets foes Burning.',
    levelText: ['+25% damage', 'Bigger explosion', '+1 fireball', 'Casts 20% faster'],
  },
  frostNova: {
    id: 'frostNova', pool: 'class', classId: 'mage', tags: ['frost', 'aoe'], speedType: 'spell', name: 'Frost Nova', kind: 'nova', color: '#9fdcff', glyph: 'FN',
    cooldown: 3.2, damage: 16, range: 120, duration: 2,
    description: 'Frost burst around you that damages and Chills.',
    levelText: ['+25% radius', '+30% damage', 'Freezes foes briefly', 'Novas 20% faster'],
  },
  arcaneOrb: {
    id: 'arcaneOrb', pool: 'class', classId: 'mage', tags: ['arcane', 'projectile'], speedType: 'spell', name: 'Arcane Orb', kind: 'orb', color: '#b37dff', glyph: 'AO',
    cooldown: 3.0, damage: 8, range: 90, radius: 70, duration: 4, count: 1,
    description: 'Slow orb that drifts through packs, zapping foes around it.',
    levelText: ['+30% zap damage', 'Bigger zap radius', '+1 orb', 'Orbs last 40% longer'],
  },
  chainLightning: {
    id: 'chainLightning', pool: 'class', classId: 'mage', tags: ['arcane', 'projectile'], speedType: 'spell', name: 'Chain Lightning', kind: 'chain', color: '#cfe8ff', glyph: 'CH',
    cooldown: 2.2, damage: 20, range: 260, radius: 120, count: 3,
    description: 'Bolt that jumps between up to 3 foes.',
    levelText: ['+1 jump', '+25% damage', '+1 jump, longer jumps', '+1 jump, casts 15% faster'],
  },
  pyreTrail: {
    id: 'pyreTrail', pool: 'class', classId: 'mage', tags: ['fire', 'aoe', 'dot'], speedType: 'spell', name: 'Pyre Trail', kind: 'trail', color: '#ff8a3d', glyph: 'PT',
    cooldown: 0.3, damage: 12, range: 0, radius: 32, duration: 2.5,
    description: 'Leave burning ground as you move that scorches and slows pursuers.',
    levelText: ['+30% damage', 'Bigger flames', 'Flames last 40% longer', '+30% damage'],
  },
  iceLance: {
    id: 'iceLance', pool: 'class', classId: 'mage', tags: ['frost', 'projectile'], speedType: 'attack', name: 'Ice Lance', kind: 'lance', color: '#bfefff', glyph: 'IL',
    cooldown: 1.0, damage: 18, range: 540, pierce: 2, count: 1,
    description: 'Fast piercing shard. Always crits Chilled or Frozen foes.',
    levelText: ['+25% damage', '+2 pierce', '+1 lance', 'Casts 20% faster'],
  },

  // ------------------------------------------------------------------ Hunter
  companionHound: {
    id: 'companionHound', pool: 'class', classId: 'hunter', tags: ['physical', 'melee'], speedType: 'attack', name: 'Companion Hound', kind: 'summon', color: '#7ee695', glyph: 'CH',
    cooldown: 1.0, damage: 22, range: 260, count: 1,
    description: 'Summons a loyal hound that hunts nearby foes, inheriting 60% damage and 50% Max HP.',
    levelText: ['+25% hound damage', '15% faster bites', '+30% hound damage', '20% faster bites'],
  },
  aimedShot: {
    id: 'aimedShot', pool: 'class', classId: 'hunter', tags: ['physical', 'projectile'], speedType: 'attack', name: 'Aimed Shot', kind: 'lance', color: '#a8f0c6', glyph: 'AS',
    cooldown: 1.25, damage: 30, range: 560, pierce: 2, count: 1,
    description: 'High-velocity piercing arrow fired at the nearest threat.',
    levelText: ['+25% damage', '+2 pierce', '+1 arrow', 'Fires 20% faster'],
  },
  snareTrap: {
    id: 'snareTrap', pool: 'class', classId: 'hunter', tags: ['physical', 'aoe'], speedType: 'attack', name: 'Snare Trap', kind: 'trap', color: '#e6b84c', glyph: 'ST',
    cooldown: 3.2, damage: 24, range: 200, radius: 68, count: 1, duration: 2.0,
    description: 'Drops an armed snare that springs on contact, damaging and slowing foes.',
    levelText: ['+30% damage', '+25% trap radius', '+1 trap per cast', 'Drops 20% faster'],
  },
  multiShot: {
    id: 'multiShot', pool: 'class', classId: 'hunter', tags: ['physical', 'projectile'], speedType: 'attack', name: 'Multi-Shot', kind: 'volley', color: '#b7f5a6', glyph: 'MS',
    cooldown: 1.6, damage: 15, range: 440, count: 4, pierce: 1,
    description: 'Fans out a spread of piercing arrows toward the nearest pack.',
    levelText: ['+2 arrows', '+25% damage', '+1 pierce', 'Fires 20% faster'],
  },
  serpentSting: {
    id: 'serpentSting', pool: 'class', classId: 'hunter', tags: ['poison', 'projectile', 'dot'], speedType: 'attack', name: 'Serpent Sting', kind: 'lance', color: '#64e66c', glyph: 'SS',
    cooldown: 1.35, damage: 16, range: 500, pierce: 1, count: 1, duration: 4.0,
    description: 'Venomous arrow that applies a lethal Poison DoT.',
    levelText: ['+30% damage', '+1 arrow', 'Poison lasts 40% longer', 'Fires 20% faster'],
  },
  explosiveShot: {
    id: 'explosiveShot', pool: 'class', classId: 'hunter', tags: ['fire', 'projectile', 'aoe'], speedType: 'attack', name: 'Explosive Shot', kind: 'fireball', color: '#ff9e4a', glyph: 'ES',
    cooldown: 2.0, damage: 24, range: 460, radius: 76, count: 1, duration: 2.0,
    description: 'Incendiary arrow that detonates on impact, scorching nearby foes.',
    levelText: ['+25% damage', '+25% blast radius', '+1 shot', 'Fires 20% faster'],
  },

  // ------------------------------------------------------------- Shared Vault Abilities
  boneVolley: {
    id: 'boneVolley', pool: 'neutral', tags: ['physical', 'projectile'], speedType: 'attack', name: 'Bone Volley', kind: 'volley', color: '#d8cfb8', glyph: 'BV',
    cooldown: 1.9, damage: 13, range: 360, count: 3, pierce: 1,
    description: 'Fires a fan of piercing bone splinters toward the nearest pack.',
    levelText: ['+2 shards', '+25% damage', '+1 pierce', 'Fires 20% faster'],
  },
  ironAegis: {
    id: 'ironAegis', pool: 'neutral', tags: ['physical', 'aoe', 'shield'], speedType: 'spell', name: 'Iron Aegis', kind: 'aegis', color: '#a8b5c8', glyph: 'IA',
    cooldown: 3.6, damage: 14, range: 96,
    description: 'Iron ward pulse that damages and knocks back nearby enemies.',
    levelText: ['+25% radius', '+30% damage', 'Pulses 20% faster', '+30% damage, +20% radius'],
  },
  bloodLeech: {
    id: 'bloodLeech', pool: 'neutral', tags: ['shadow', 'aoe', 'dot'], speedType: 'spell', name: 'Blood Leech', kind: 'leech', color: '#cf3f4a', glyph: 'BL',
    cooldown: 4.5, damage: 15, range: 110, radius: 2,
    description: 'Crimson pulse that drains foes and restores 2 HP per target hit (cap 14).',
    levelText: ['+25% radius', '+30% damage', '+1 HP drained per foe', 'Drains 20% faster'],
  },
  leySnare: {
    id: 'leySnare', pool: 'neutral', tags: ['arcane', 'aoe'], speedType: 'spell', name: 'Ley-Snare', kind: 'snare', color: '#8f7cff', glyph: 'LS',
    cooldown: 5.0, damage: 10, range: 210, radius: 75, duration: 3.0,
    description: 'Drops a gravity sigil that pulls foes inward and slows them.',
    levelText: ['+25% radius', 'Lasts 40% longer', '+35% damage', 'Casts 20% faster'],
  },
  chainFrost: {
    id: 'chainFrost', pool: 'neutral', tags: ['frost', 'projectile'], speedType: 'spell', name: 'Chain Frost', kind: 'chain', color: '#8fe3ff', glyph: 'CF',
    cooldown: 2.8, damage: 17, range: 260, radius: 130, count: 3, duration: 2.2,
    description: 'Rime bolt that bounces between foes and chills every target.',
    levelText: ['+1 bounce', '+25% damage', '+1 bounce, longer chill', '+1 bounce, casts 15% faster'],
  },
  soulHarvest: {
    id: 'soulHarvest', pool: 'neutral', tags: ['shadow', 'bleed', 'aoe'], speedType: 'spell', name: 'Soul Harvest', kind: 'leech', color: '#c47dff', glyph: 'SH',
    cooldown: 4.0, damage: 20, range: 118, radius: 2,
    description: 'Reaping shadow pulse that drains foes and hits harder on wounded targets.',
    levelText: ['+25% radius', '+30% damage', '+1 HP drained per foe', 'Reaps 20% faster'],
  },
  spireBolt: {
    id: 'spireBolt', pool: 'neutral', tags: ['radiant', 'projectile'], speedType: 'spell', name: 'Spire Bolt', kind: 'lance', color: '#ffe6a8', glyph: 'SB',
    cooldown: 1.5, damage: 22, range: 500, pierce: 2, count: 1,
    description: 'Piercing lance of white spire light fired at the nearest threat.',
    levelText: ['+25% damage', '+2 pierce', '+1 bolt', 'Casts 20% faster'],
  },
  cinderRing: {
    id: 'cinderRing', pool: 'neutral', tags: ['fire', 'aoe', 'dot'], speedType: 'spell', name: 'Cinder Ring', kind: 'nova', color: '#ff7a33', glyph: 'CR',
    cooldown: 3.4, damage: 18, range: 105, duration: 3.0,
    description: 'Erupts in a ring of vault embers around you, igniting nearby foes.',
    levelText: ['+25% radius', '+30% damage', 'Longer burn', 'Erupts 20% faster'],
  },
};

/** Neutral Ley-Spells, derived from `pool`. Add one to ABILITIES and it joins every class's draft. */
export const SHARED_ABILITIES = Object.values(ABILITIES).filter((a) => a.pool === 'neutral').map((a) => a.id);
export const INITIAL_SHARED_ABILITIES = ['boneVolley', 'ironAegis'] as const;

export const ABILITY_LEVEL_EFFECTS: Record<string, LevelEffect[]> = {
  heroicStrike: [{ damage: 1.3 }, { cooldown: 0.85 }, { damage: 1.3, range: 1.15 }, { cooldown: 0.8 }],
  cleave: [{ damage: 1.3 }, { range: 1.15, arc: 1.15 }, { cooldown: 0.8 }, { damage: 1.35, arc: 1.12 }],
  thunderClap: [{ range: 1.25 }, { damage: 1.3 }, { cooldown: 0.85, rankBonus: true }, { range: 1.25, damage: 1.3 }],
  throwingAxe: [{ count: 1 }, { damage: 1.25 }, { count: 1, pierce: 1 }, { cooldown: 0.85 }],
  battleShout: [{ range: 1.25 }, { duration: 1.4 }, { cooldown: 0.8 }, { damage: 1.5, range: 1.25 }],
  rend: [{ damage: 1.3 }, { arc: 1.25 }, { duration: 1.5 }, { cooldown: 0.8 }],
  fireball: [{ damage: 1.25 }, { radius: 1.3 }, { count: 1 }, { cooldown: 0.8 }],
  frostNova: [{ range: 1.25 }, { damage: 1.3 }, { rankBonus: true }, { cooldown: 0.8 }],
  arcaneOrb: [{ damage: 1.3 }, { radius: 1.25 }, { count: 1 }, { duration: 1.4 }],
  chainLightning: [{ count: 1 }, { damage: 1.25 }, { count: 1, radius: 1.25 }, { count: 1, cooldown: 0.85 }],
  pyreTrail: [{ damage: 1.3 }, { radius: 1.3 }, { duration: 1.4 }, { damage: 1.3 }],
  iceLance: [{ damage: 1.25 }, { pierce: 2 }, { count: 1 }, { cooldown: 0.8 }],
  companionHound: [{ damage: 1.25 }, { cooldown: 0.85 }, { damage: 1.3 }, { cooldown: 0.8 }],
  aimedShot: [{ damage: 1.25 }, { pierce: 2 }, { count: 1 }, { cooldown: 0.8 }],
  snareTrap: [{ damage: 1.3 }, { radius: 1.25 }, { count: 1 }, { cooldown: 0.8 }],
  multiShot: [{ count: 2 }, { damage: 1.25 }, { pierce: 1 }, { cooldown: 0.8 }],
  serpentSting: [{ damage: 1.3 }, { count: 1 }, { duration: 1.4 }, { cooldown: 0.8 }],
  // Paladin (03_CLASSES.md §6.4)
  zealotStrike: [{ damage: 1.3 }, { cooldown: 0.85 }, { damage: 1.3, radius: 1.25 }, { cooldown: 0.8 }],
  purgingFlame: [{ damage: 1.3 }, { range: 1.15, arc: 1.15 }, { cooldown: 0.8 }, { damage: 1.35, arc: 1.12 }],
  judgment: [{ damage: 1.3 }, { radius: 1.25 }, { count: 1 }, { duration: 1.4 }],
  hallowedGround: [{ damage: 1.3 }, { radius: 1.3 }, { duration: 1.4 }, { damage: 1.3 }],
  blessedBanner: [{ range: 1.25 }, { duration: 1.4 }, { cooldown: 0.8 }, { damage: 1.5, range: 1.25 }],
  brandOfFaith: [{ damage: 1.3 }, { arc: 1.25 }, { duration: 1.5 }, { cooldown: 0.8 }],
  explosiveShot: [{ damage: 1.25 }, { radius: 1.25 }, { count: 1 }, { cooldown: 0.8 }],
  boneVolley: [{ count: 2 }, { damage: 1.25 }, { pierce: 1 }, { cooldown: 0.8 }],
  ironAegis: [{ range: 1.25 }, { damage: 1.3 }, { cooldown: 0.8 }, { damage: 1.3, range: 1.2 }],
  bloodLeech: [{ range: 1.25 }, { damage: 1.3 }, { radius: 1.5 }, { cooldown: 0.8 }],
  leySnare: [{ radius: 1.25 }, { duration: 1.4 }, { damage: 1.35 }, { cooldown: 0.8 }],
  chainFrost: [{ count: 1 }, { damage: 1.25 }, { count: 1, duration: 1.4 }, { count: 1, cooldown: 0.85 }],
  soulHarvest: [{ range: 1.25 }, { damage: 1.3 }, { radius: 1.5 }, { cooldown: 0.8 }],
  spireBolt: [{ damage: 1.25 }, { pierce: 2 }, { count: 1 }, { cooldown: 0.8 }],
  cinderRing: [{ range: 1.25 }, { damage: 1.3 }, { duration: 1.4 }, { cooldown: 0.8 }],
};

export type MovementKind =
  | 'charge'
  | 'blink'
  | 'vindicationSprint'
  | 'sentinelBarrier'
  | 'inquisitionBlind'
  | 'pyromancyToggle'
  | 'arcanistBlink'
  | 'cryomancyIceBlock'
  | 'armsCharge'
  | 'furyEnrage'
  | 'protectionBulwark'
  | 'disengage'
  | 'packRush'
  | 'trapRoll';

export interface MovementDef {
  id: MovementKind;
  name: string;
  cooldown: number;
  distance: number;
  /** Seconds the move takes (0 = instant). */
  duration: number;
  /** Seconds of invulnerability. */
  invuln: number;
  damage: number;
  /** Stun (charge) or chill (blink afterimage) seconds. */
  control: number;
  width: number;
  color: string;
}

export const MOVEMENT: Record<MovementKind, MovementDef> = {
  charge: { id: 'charge', name: 'Charge', cooldown: 5, distance: 230, duration: 0.18, invuln: 0.18, damage: 24, control: 0.6, width: 34, color: '#ffd147' },
  blink: { id: 'blink', name: 'Blink', cooldown: 4.5, distance: 190, duration: 0, invuln: 0.35, damage: 20, control: 2, width: 64, color: '#9fdcff' },
  // Spec-tied movement / utility abilities
  vindicationSprint: { id: 'vindicationSprint', name: 'Sprint', cooldown: 4.5, distance: 0, duration: 2.0, invuln: 0, damage: 0, control: 0.65, width: 0, color: '#ffd27a' },
  sentinelBarrier: { id: 'sentinelBarrier', name: 'Barrier', cooldown: 6.0, distance: 0, duration: 6.0, invuln: 0, damage: 0, control: 0, width: 0, color: '#fff2c2' },
  inquisitionBlind: { id: 'inquisitionBlind', name: 'Blind', cooldown: 6.0, distance: 0, duration: 0, invuln: 0, damage: 18, control: 1.0, width: 150, color: '#ffe6a8' },
  pyromancyToggle: { id: 'pyromancyToggle', name: 'Cinder', cooldown: 0.4, distance: 0, duration: 0, invuln: 0, damage: 0, control: 0.45, width: 0, color: '#ff6a2e' },
  arcanistBlink: { id: 'arcanistBlink', name: 'Blink', cooldown: 5.0, distance: 190, duration: 0, invuln: 1.5, damage: 20, control: 2.0, width: 64, color: '#b37dff' },
  cryomancyIceBlock: { id: 'cryomancyIceBlock', name: 'Ice Block', cooldown: 9.0, distance: 0, duration: 3.0, invuln: 3.0, damage: 15, control: 2.0, width: 95, color: '#9fdcff' },
  armsCharge: { id: 'armsCharge', name: 'Charge', cooldown: 5.0, distance: 230, duration: 0.18, invuln: 0.18, damage: 28, control: 1.0, width: 36, color: '#ffd147' },
  furyEnrage: { id: 'furyEnrage', name: 'Enrage', cooldown: 8.0, distance: 0, duration: 4.0, invuln: 0, damage: 0, control: 0, width: 0, color: '#e04848' },
  protectionBulwark: { id: 'protectionBulwark', name: 'Shield Wall', cooldown: 8.0, distance: 0, duration: 4.0, invuln: 0, damage: 20, control: 0, width: 110, color: '#a8b5c8' },
  disengage: { id: 'disengage', name: 'Disengage', cooldown: 4.5, distance: 200, duration: 0.16, invuln: 0.35, damage: 0, control: 0, width: 0, color: '#7ee695' },
  packRush: { id: 'packRush', name: 'Pack Rush', cooldown: 5.0, distance: 0, duration: 2.0, invuln: 0, damage: 0, control: 0.30, width: 0, color: '#5cd675' },
  trapRoll: { id: 'trapRoll', name: 'Trap Roll', cooldown: 5.0, distance: 170, duration: 0.16, invuln: 0.25, damage: 0, control: 0, width: 0, color: '#e6b84c' },
};
