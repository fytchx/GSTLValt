// Discovery Director tuning (Acts plan step 1, 2026-12-11).
// Landmarks are no longer placed at run start. A hidden luck meter fills from
// time, kills and walking into unexplored ground; when it is full the Director
// rolls for a find somewhere just off screen. Misses raise the next roll's
// odds (pity). Undiscovered finds show no marker, only a faint glow at the
// screen edge (the "tell"); once seen they get the normal edge pointer.
//
// Touches: landmarks (data/runEvents.ts), set pieces (landmarkSlot), crates
// (power-ups), the Altar Tree later (Discovery branch: luck, earlier tells).

import type { LandmarkKind } from './runEvents';
import type { Ring } from './setPieces';

export type DiscoveryTier = 'uncommon' | 'rare';

export const DISCOVERY = {
  /** No landmark can appear before this (seconds). */
  minTime: 75,
  /** Rare landmarks unlock at this time (seconds). */
  rareMinTime: 210,
  /** Luck meter: a roll happens each time it reaches `threshold`. */
  threshold: 100,
  luckPerSec: 0.55,
  luckPerKill: 0.22,
  /** Walking into a never-visited explore cell. */
  luckPerNewCell: 5,
  exploreCell: 260,
  /** Roll odds: base + pity per earlier miss. */
  baseChance: 0.5,
  pityStep: 0.2,
  /** At most this many unused landmarks wait in the world at once. */
  maxActive: 2,
  /** Spawn distance from the hero (world units): always off screen. */
  spawnMin: 640,
  spawnMax: 1250,
  /** Bias toward where the hero is heading (0 = any direction, 1 = straight ahead). */
  forwardBias: 0.6,
  /** Unused landmarks further than this are quietly removed. */
  despawn: 2600,
  /** Tell (edge glow) starts at this distance and grows as you close in. */
  tellRange: 1150,
  /** Counts as "seen" once this close (about the visible half-height). */
  seenRange: 330,
  tierWeights: { uncommon: 72, rare: 28 } as Record<DiscoveryTier, number>,
  /** Rings where each tier may appear. */
  tierRings: { uncommon: ['inner', 'middle', 'outer'], rare: ['middle', 'outer'] } as Record<DiscoveryTier, Ring[]>,
};

/** Rarity tier per landmark (docs/ACTS_CONCEPT.md section 4). */
export const LANDMARK_TIER: Record<LandmarkKind, DiscoveryTier> = {
  bloodShrine: 'uncommon',
  cursedAnvil: 'uncommon',
  shatteredReliquary: 'uncommon',
  leyCrystalVein: 'uncommon',
  soulBrazier: 'rare',
  forgottenArmory: 'rare',
};

/** Breakable crates (power-ups) follow the same "found, not handed out" idea. */
export const CRATE_DISCOVERY = {
  first: [70, 110] as [number, number],
  every: [55, 120] as [number, number],
  /** Chance a spawn is a pair instead of one crate. */
  pairChance: 0.3,
  spawnMin: 470,
  spawnMax: 780,
};
