// The Blood Altar: dark gothic lore, hidden class-level & milestone secrets,
// and an economy sink that awakens sealed class spells and shared Vault relics.
// Nothing here spoils exact unlock rules before discovery; players read
// cryptic whispers and either stumble onto secrets in-run or pay the offering.

import type { ClassId } from './classes';

export interface AltarCost {
  gold?: number;
  scrap?: number;
  leyGems?: number;
}

export interface AltarContext {
  classXp: Record<ClassId, number>;
  runs: number;
  wins: number;
  bestTime: number;
  kragSlain: boolean;
  vexSlain: boolean;
  vaneSlain: boolean;
  mimicSlain: boolean;
  wardenSlain: boolean;
  maxRunLevel: number;
  secretsFound?: string[];
}

export interface AltarSeal {
  id: string;
  title: string;
  kind: 'ability' | 'shared' | 'lore';
  classId?: ClassId;
  targetId?: string;
  /** Cryptic hint shown while the seal is still closed. */
  whisper: string;
  /** Gothic story fragment revealed once awakened. */
  lore: string;
  /** What awakening this seal grants (in-game description). */
  rewardText: string;
  /** Economy offering that can break the seal early at the Altar. */
  cost: AltarCost;
  /** Bonus currency granted if awakened via hidden milestone (lore seals). */
  bonusTokens?: number;
  /** Hidden trigger evaluated after every run. */
  secretCheck: (ctx: AltarContext) => boolean;
}

/** XP needed to go from class level `lv` to `lv + 1` (Level 0 based, uncapped). */
export function xpForNextClassLevel(lv: number): number {
  return Math.round(60 + lv * 35 + Math.pow(lv, 1.55) * 12);
}

export interface ClassXpProgress {
  level: number;
  /** XP into the current level. */
  current: number;
  /** XP the current level needs. */
  needed: number;
  /** 0..1 */
  pct: number;
}

/** Visible class level and progress for accumulated classXp. Level 0 at 0 XP. */
export function classXpProgress(xp: number): ClassXpProgress {
  let lv = 0;
  let rem = Math.max(0, Math.floor(xp));
  let need = xpForNextClassLevel(0);
  while (rem >= need && lv < 999) {
    rem -= need;
    lv++;
    need = xpForNextClassLevel(lv);
  }
  return { level: lv, current: rem, needed: need, pct: need > 0 ? rem / need : 0 };
}

/** Visible class level from accumulated classXp (0 at 0 XP). */
export function classLevelForXp(xp: number): number {
  return classXpProgress(xp).level;
}

export const ALTAR_SEALS: AltarSeal[] = [
  // ------------------------------------------------------------- Warrior Seals
  {
    id: 'seal_thunderClap',
    title: 'Oath of the Storm-Cell',
    kind: 'ability',
    classId: 'warrior',
    targetId: 'thunderClap',
    whisper: 'Something iron-bound rumbles beneath the Cells. Break the first jailer, or spill coin and essence.',
    lore: 'Before the Vaults flooded with ash, the outer guard struck their shields in unison to crack stone and bone alike. Krag kept the rhythm; now it answers your hand.',
    rewardText: 'Unlocks Warrior Starter: Thunder Clap (and Seismic Shatter / Colossus Smash synergies).',
    cost: { gold: 80, leyGems: 2 },
    secretCheck: (c) => c.kragSlain || classLevelForXp(c.classXp.warrior) >= 2,
  },
  {
    id: 'seal_battleShout',
    title: 'The Bloodied Standard',
    kind: 'ability',
    classId: 'warrior',
    targetId: 'battleShout',
    whisper: 'A torn war-banner hangs silent in the Yard. Endure five minutes of iron, or offer gold and essence.',
    lore: 'No horn survived the first riot, only throats raw with defiance. Those who stood past the fifth bell learned to turn breath itself into a weapon.',
    rewardText: 'Unlocks Warrior Draft Skill: Battle Shout.',
    cost: { gold: 120, leyGems: 3 },
    secretCheck: (c) => c.bestTime >= 300 && classLevelForXp(c.classXp.warrior) >= 2 || classLevelForXp(c.classXp.warrior) >= 3,
  },
  {
    id: 'seal_rend',
    title: 'Crimson Etchings',
    kind: 'ability',
    classId: 'warrior',
    targetId: 'rend',
    whisper: 'Vex carved his tally into the Pits. Outlast him, or feed the Altar steel and blood.',
    lore: 'A dull blade kills slow; a jagged one teaches fear. The Pit-fighters honed their edges on prison grates so no wound would ever close.',
    rewardText: 'Unlocks Warrior Draft Skill: Rend.',
    cost: { gold: 160, scrap: 30, leyGems: 4 },
    secretCheck: (c) => c.vexSlain || classLevelForXp(c.classXp.warrior) >= 4,
  },

  // ------------------------------------------------------------- Mage Seals
  {
    id: 'seal_arcaneOrb',
    title: 'Sphere of the Ley-Core',
    kind: 'ability',
    classId: 'mage',
    targetId: 'arcaneOrb',
    whisper: 'A hum lingers behind the iron bars. Felling the first keeper or mastering the arcane stirs it.',
    lore: 'The Ley-Vaults were never meant to hold prisoners—they were built to bottle a dying star. A single shard still drifts through the stone.',
    rewardText: 'Unlocks Mage Starter: Arcane Orb (and Arcane Meteor / Glacial Singularity synergies).',
    cost: { gold: 80, leyGems: 2 },
    secretCheck: (c) => c.kragSlain || classLevelForXp(c.classXp.mage) >= 2,
  },
  {
    id: 'seal_pyreTrail',
    title: 'Ashes of the Pits',
    kind: 'ability',
    classId: 'mage',
    targetId: 'pyreTrail',
    whisper: 'Footsteps that burn never fade. Walk deep into the Yard as a scholar of flame, or pay the tithe.',
    lore: 'When the pyre-keepers sealed the lower grates, the stone drank their fire. Even now, the floor remembers how to ignite.',
    rewardText: 'Unlocks Mage Draft Skill: Pyre Trail.',
    cost: { gold: 120, leyGems: 3 },
    secretCheck: (c) => (c.bestTime >= 300 && classLevelForXp(c.classXp.mage) >= 2) || classLevelForXp(c.classXp.mage) >= 3,
  },
  {
    id: 'seal_iceLance',
    title: 'Rime-Vault Shard',
    kind: 'ability',
    classId: 'mage',
    targetId: 'iceLance',
    whisper: 'Vane hoards the ember, yet the deepest cell freezes. Topple him, or offer crystal and iron.',
    lore: 'Fire draws the eye, but cold finishes the sentence. Where the ley-lines thin, frost sharpens into glass.',
    rewardText: 'Unlocks Mage Draft Skill: Ice Lance.',
    cost: { gold: 160, scrap: 30, leyGems: 4 },
    secretCheck: (c) => c.vaneSlain || classLevelForXp(c.classXp.mage) >= 4,
  },

  // ------------------------------------------------------------- Shared Vault Relics
  {
    id: 'seal_bloodLeech',
    title: 'Chalice of the Leech',
    kind: 'shared',
    targetId: 'bloodLeech',
    whisper: 'Greed wears teeth in the dark. Unmask a false chest, or grow strong enough in a single climb.',
    lore: 'The Mimics were bred from prison coffers soaked in Warden tithes. Drink from what they guard, and even pain turns to marrow.',
    rewardText: 'Unlocks Shared Vault Skill (All Classes): Blood Leech.',
    cost: { gold: 100, scrap: 25 },
    secretCheck: (c) => c.mimicSlain || c.maxRunLevel >= 8,
  },
  {
    id: 'seal_leySnare',
    title: "The Warden's Tether",
    kind: 'shared',
    targetId: 'leySnare',
    whisper: 'Chains pull even without hands. Reach the Deep Block, or pay the Altar in full.',
    lore: 'No inmate escapes the tenth bell on foot alone. The Vaults bend space inward toward anyone who lingers too long.',
    rewardText: 'Unlocks Shared Vault Skill (All Classes): Ley-Snare.',
    cost: { gold: 140, scrap: 35, leyGems: 2 },
    secretCheck: (c) => c.bestTime >= 450 || classLevelForXp(c.classXp.warrior) >= 3 || classLevelForXp(c.classXp.mage) >= 3,
  },

  {
    id: 'firstMartyr',
    title: 'Seal of the First Martyr',
    kind: 'shared',
    targetId: 'soulHarvest',
    whisper: 'Follow the crimson drag marks to the Sacrifice Ring and feed it twenty-five souls.',
    lore: 'The first prisoner to bleed willingly inside the Oubliette taught the chains to drink back.',
    rewardText: 'Unlocks Shared Vault Skill (All Classes): Soul Harvest.',
    cost: { gold: 180, scrap: 35, leyGems: 3 },
    secretCheck: (c) => (c.secretsFound ?? []).includes('crimsonTrail'),
  },
  {
    id: 'sunkenCell',
    title: 'Seal of the Sunken Cell',
    kind: 'shared',
    targetId: 'chainFrost',
    whisper: 'Step over the Whispering Grate and break every chain that closes in.',
    lore: 'Frost gathers in the iron shafts below the drains where no lantern stays lit.',
    rewardText: 'Unlocks Shared Vault Skill (All Classes): Chain Frost.',
    cost: { gold: 180, scrap: 35, leyGems: 3 },
    secretCheck: (c) => (c.secretsFound ?? []).includes('whisperingGrate'),
  },
  {
    id: 'ashenPenance',
    title: 'Seal of Ashen Penance',
    kind: 'shared',
    targetId: 'cinderRing',
    whisper: 'Carry the dying candle flame to the Gallows braziers and face what rises.',
    lore: 'Pyre-Apostate Kael burned the ledger of sins, only for the embers to ring his bones forever.',
    rewardText: 'Unlocks Shared Vault Skill (All Classes): Cinder Ring.',
    cost: { gold: 200, scrap: 40, leyGems: 3 },
    secretCheck: (c) => (c.secretsFound ?? []).includes('penitentBrazier'),
  },
  {
    id: 'blindJailer',
    title: 'Seal of the Blind Jailer',
    kind: 'shared',
    targetId: 'spireBolt',
    whisper: 'Break the final guard of the Oubliette to pry loose the spire-light within.',
    lore: 'The Iron Warden welded his visor shut after staring too long into the first white bolt.',
    rewardText: 'Unlocks Shared Vault Skill (All Classes): Spire Bolt.',
    cost: { gold: 220, scrap: 45, leyGems: 4 },
    secretCheck: (c) => c.wardenSlain,
  },

  // ------------------------------------------------------------- Gothic Lore Chapters
  {
    id: 'lore_vaults',
    title: 'Chronicle I: Stone & Chain',
    kind: 'lore',
    whisper: 'Step once into the Cells to awaken the first memory.',
    lore: 'Dreadspire was raised upside-down into the earth, each tier a lock upon a older sin. The Campfire at the threshold is the last warmth that remembers your name.',
    rewardText: 'Awakens Chronicle I (+1 Reroll Token).',
    cost: { gold: 25 },
    bonusTokens: 1,
    secretCheck: (c) => c.runs >= 1,
  },
  {
    id: 'lore_warden',
    title: 'Chronicle II: The Tenth Bell',
    kind: 'lore',
    whisper: 'Stand before The Warden at the tenth minute to read his true name.',
    lore: 'He was not appointed—he was forged into the gate itself. Every slam shakes the Cells above; every chain reminds the Vaults who still holds the key.',
    rewardText: 'Awakens Chronicle II (+1 Reroll Token).',
    cost: { gold: 60, scrap: 15 },
    bonusTokens: 1,
    secretCheck: (c) => c.bestTime >= 600 || c.wardenSlain,
  },
];
