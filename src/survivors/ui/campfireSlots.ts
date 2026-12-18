import type { ClassId } from '../data/index';

export interface CampfireHeroSlot {
  classId: ClassId;
  /** Asset path under public/ */
  sprite: string;
  /** Horizontal center as % of the 9:16 courtyard stage (0-100) */
  xPct: number;
  /** Foot anchor Y as % from top of the 9:16 courtyard stage (0-100) */
  footYPct: number;
  /** Target rendered height as % of stage height */
  heightPct: number;
  /** Optional horizontal flip to face the center fire */
  flip?: boolean;
  /** Subtle idle breathing animation delay in seconds */
  breathDelaySec: number;
}

export interface CampfireStationSlot {
  id: 'portal' | 'merchant' | 'forge' | 'altar';
  label: string;
  /** Accent tint for subtle pulse ring / label */
  color: string;
  /** Hitbox center % */
  xPct: number;
  yPct: number;
  /** Hitbox size % */
  wPct: number;
  hPct: number;
  /** Label pill anchor relative to stage */
  labelXPct: number;
  labelYPct: number;
  /** Optional NPC sprite rendered inside the station */
  npc?: {
    sprite: string;
    xPct: number;
    footYPct: number;
    heightPct: number;
    flip?: boolean;
  };
}

/**
 * Data-driven campfire seating ring around the central Ley-fire.
 * To add a new playable class later (e.g. Rogue), drop its idle WebP into
 * public/assets/campfire/hero_<id>.webp and append one entry below.
 */
export const CAMPFIRE_HERO_SLOTS: CampfireHeroSlot[] = [
  {
    classId: 'warrior',
    sprite: '/assets/campfire/hero_warrior.webp',
    xPct: 30,
    footYPct: 56.5,
    heightPct: 17.5,
    breathDelaySec: 0,
  },
  {
    classId: 'mage',
    sprite: '/assets/campfire/hero_mage.webp',
    xPct: 71,
    footYPct: 57.5,
    heightPct: 17.5,
    breathDelaySec: 1.1,
  },
  {
    classId: 'paladin',
    sprite: '/assets/campfire/hero_paladin.webp',
    xPct: 28,
    footYPct: 71.5,
    heightPct: 18.5,
    breathDelaySec: 2.3,
  },
  {
    classId: 'hunter',
    sprite: '/assets/campfire/hero_hunter.webp',
    xPct: 68,
    footYPct: 69.5,
    heightPct: 14.5,
    breathDelaySec: 0.6,
  },
];

/**
 * Direct-tap interactive courtyard stations (no walking required).
 */
export const CAMPFIRE_STATIONS: CampfireStationSlot[] = [
  {
    id: 'portal',
    label: 'DESCENT',
    color: '#67d8ff',
    xPct: 50,
    yPct: 23.5,
    wPct: 29,
    hPct: 24,
    labelXPct: 50,
    labelYPct: 35.8,
  },
  {
    id: 'merchant',
    label: 'MERCHANT',
    color: '#f2b85b',
    xPct: 19,
    yPct: 35,
    wPct: 24,
    hPct: 18,
    labelXPct: 17,
    labelYPct: 26.2,
    npc: {
      sprite: '/assets/campfire/npc_merchant.webp',
      xPct: 21,
      footYPct: 42.5,
      heightPct: 12.2,
    },
  },
  {
    id: 'forge',
    label: 'FORGE',
    color: '#ff9654',
    xPct: 82,
    yPct: 36,
    wPct: 24,
    hPct: 18,
    labelXPct: 83,
    labelYPct: 27.2,
    npc: {
      sprite: '/assets/campfire/npc_smith.webp',
      xPct: 83,
      footYPct: 44.5,
      heightPct: 12.8,
    },
  },
  {
    id: 'altar',
    label: 'ALTAR',
    color: '#c78cff',
    xPct: 78,
    yPct: 77,
    wPct: 28,
    hPct: 19,
    labelXPct: 78,
    labelYPct: 86.2,
  },
];

/**
 * Subtle warm/cool light anchors matching the painted braziers, lanterns,
 * forge coals, and altar candles so every light source flickers organically.
 */
export interface CampfireLightSpot {
  xPct: number;
  yPct: number;
  sizePct: number;
  color: string;
  durationSec: number;
  delaySec: number;
  opacity: number;
}

export const CAMPFIRE_LIGHTS: CampfireLightSpot[] = [
  // Left courtyard brazier
  { xPct: 8.5, yPct: 48.2, sizePct: 16, color: '#ff9b42', durationSec: 2.3, delaySec: 0.2, opacity: 0.5 },
  // Right courtyard brazier
  { xPct: 91.5, yPct: 48.2, sizePct: 16, color: '#ff9b42', durationSec: 2.7, delaySec: 0.9, opacity: 0.5 },
  // Merchant lanterns
  { xPct: 12.2, yPct: 35.6, sizePct: 10, color: '#ffd06b', durationSec: 3.1, delaySec: 0.4, opacity: 0.45 },
  { xPct: 30.2, yPct: 31.2, sizePct: 10, color: '#ffd06b', durationSec: 2.6, delaySec: 1.3, opacity: 0.4 },
  // Forge coal pit
  { xPct: 89.2, yPct: 33.8, sizePct: 18, color: '#ff6f28', durationSec: 1.9, delaySec: 0.0, opacity: 0.58 },
  // Foreground altar candles & left stair brazier
  { xPct: 76.5, yPct: 79.0, sizePct: 18, color: '#ffb95e', durationSec: 2.9, delaySec: 0.7, opacity: 0.36 },
  { xPct: 4.5, yPct: 81.5, sizePct: 14, color: '#ff9b42', durationSec: 2.5, delaySec: 1.5, opacity: 0.4 },
];
