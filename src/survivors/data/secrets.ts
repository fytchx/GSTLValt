// Act secrets (Acts plan step 2, 2026-12-11; docs/ACTS_CONCEPT.md section 5).
// Secrets are ALWAYS optional detours. Their rewards go into the run's satchel
// ("carried") and are only claimed if the run is survived (Warden slain or the
// Act timer reached). Dying loses the satchel.
//
// Touches: set pieces (Gallows Yard braziers, Oubliette Grate), enemies and
// elites (ambushes, Kael), the HUD satchel, the save (altarPoints, secretsFound)
// and later the Altar Tree (step 4 spends Altar Points; seals unlock lore).

import type { ActId, EliteDef } from './acts';

export type SecretId = 'crimsonTrail' | 'whisperingGrate' | 'penitentBrazier';

export interface SecretReward {
  /** Altar Points (spent on the account-wide Altar Tree, step 4). */
  ap: number;
  gold?: number;
  leyGems?: number;
  scrap?: number;
}

export interface SecretDef {
  id: SecretId;
  act: ActId;
  name: string;
  /** Banner sub-line when the challenge starts. */
  start: string;
  reward: SecretReward;
  /** Altar Seal this secret awakens once claimed (lore, step 4). */
  seal: string;
}

export const SECRETS: Record<SecretId, SecretDef> = {
  crimsonTrail: {
    id: 'crimsonTrail', act: 'prison', name: 'The Crimson Trail',
    start: 'Slay 25 inside the ring before it fades',
    reward: { ap: 1, gold: 60 },
    seal: 'firstMartyr',
  },
  whisperingGrate: {
    id: 'whisperingGrate', act: 'prison', name: 'The Whispering Grate',
    start: 'The chains close in. Break them all',
    reward: { ap: 2, leyGems: 3 },
    seal: 'sunkenCell',
  },
  penitentBrazier: {
    id: 'penitentBrazier', act: 'prison', name: 'Brazier of the Penitent',
    start: 'Pyre-Apostate Kael rises',
    reward: { ap: 1, gold: 120, scrap: 20 },
    seal: 'ashenPenance',
  },
};

/** First-guess tuning. Distances in world units (the hero is ~30 tall). */
export const SECRET_TUNING = {
  trail: {
    /** Trail start / end distance from the run origin (middle ring -> outer ring). */
    startDist: 1150,
    endDist: 2150,
    /** Gap between footprints, and the sideways wander of the path. */
    step: 46,
    wander: 0.35,
    ringRadius: 150,
    /** Kills inside the ring needed, and the time to get them. */
    kills: 25,
    time: 25,
    /** Blood Hounds (stalkers) per wave and seconds between waves. */
    houndsPerWave: 5,
    waveEvery: 2.2,
    /** After a failed attempt the ring re-awakens after this long. */
    retryAfter: 30,
  },
  grate: {
    /** Stand still this close to the grate's centre for standTime. */
    standRadius: 42,
    standTime: 4,
    /** Lockdown fence radius; the hero cannot leave it until it breaks. */
    fenceRadius: 210,
    hexers: 2,
    thralls: 15,
    /** Safety: the lockdown breaks (no reward) after this long. */
    maxTime: 60,
  },
  brazier: {
    /** Touch range of a brazier; touching the lit one kindles you. */
    touch: 34,
    kindleTime: 18,
  },
};

/** Secret mini-boss summoned by the Brazier of the Penitent. */
export const KAEL_ELITE: EliteDef = {
  id: 'kael',
  name: 'Pyre-Apostate Kael',
  base: 'hexer',
  hpMul: 26,
  speedMul: 1.15,
  damageMul: 1.8,
  radiusMul: 1.6,
  xp: 30,
  color: '#ff7a2a',
};
