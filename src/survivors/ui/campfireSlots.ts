import type { ClassId } from '../data/index';

export interface CampfireHeroSlot {
  classId: ClassId;
  /** 4-frame horizontal animated idle sprite strip under public/ */
  idleStrip: string;
  /** Single frame aspect ratio (width / height) of idleStrip */
  cellAspect: number;
  /** Portrait thumbnail shown in the scrollable bottom roster rail */
  portrait: string;
  /** Optional horizontal flip to face the center fire */
  flip?: boolean;
}

export interface CampfireStationSlot {
  id: 'portal' | 'merchant' | 'forge' | 'altar';
  label: string;
  color: string;
  /** Clickable hitbox center & size as % of the 9:16 courtyard stage */
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  /** Optional NPC sprite standing cleanly inside the station */
  npc?: {
    sprite: string;
    xPct: number;
    footYPct: number;
    heightPct: number;
    flip?: boolean;
  };
}

/**
 * Data-driven campfire roster for the Single-Hero Live Stage + Scrollable Roster Rail.
 * Scales effortlessly to 10+ classes: add one idleStrip WebP + one portrait WebP + one entry here.
 */
export const CAMPFIRE_HERO_SLOTS: CampfireHeroSlot[] = [
  {
    classId: 'warrior',
    idleStrip: '/assets/campfire/idle_warrior.webp',
    cellAspect: 203 / 348,
    portrait: '/assets/cards/warrior.webp',
  },
  {
    classId: 'mage',
    idleStrip: '/assets/campfire/idle_mage.webp',
    cellAspect: 231 / 348,
    portrait: '/assets/cards/mage.webp',
  },
  {
    classId: 'paladin',
    idleStrip: '/assets/campfire/idle_paladin.webp',
    cellAspect: 226 / 348,
    portrait: '/assets/cards/paladin.webp',
  },
  {
    classId: 'hunter',
    idleStrip: '/assets/campfire/idle_hunter.webp',
    cellAspect: 201 / 348,
    portrait: '/assets/cards/hunter.webp',
  },
];

/**
 * Diegetic clickable courtyard stations — zero floating text pills covering the art.
 */
export const CAMPFIRE_STATIONS: CampfireStationSlot[] = [
  {
    id: 'portal',
    label: 'Descent Portal',
    color: '#67d8ff',
    xPct: 50,
    yPct: 24,
    wPct: 30,
    hPct: 25,
  },
  {
    id: 'merchant',
    label: 'Merchant',
    color: '#f2b85b',
    xPct: 20,
    yPct: 36,
    wPct: 26,
    hPct: 20,
    npc: {
      sprite: '/assets/campfire/npc_merchant.webp',
      xPct: 21.5,
      footYPct: 43,
      heightPct: 12.2,
    },
  },
  {
    id: 'forge',
    label: 'Forge',
    color: '#ff9654',
    xPct: 81,
    yPct: 37,
    wPct: 26,
    hPct: 20,
    npc: {
      sprite: '/assets/campfire/npc_smith.webp',
      xPct: 82.5,
      footYPct: 44.5,
      heightPct: 12.6,
    },
  },
  {
    id: 'altar',
    label: 'Blood Altar',
    color: '#c78cff',
    xPct: 78,
    yPct: 76,
    wPct: 28,
    hPct: 20,
  },
];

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
  { xPct: 8.5, yPct: 48.2, sizePct: 16, color: '#ff9b42', durationSec: 2.3, delaySec: 0.2, opacity: 0.5 },
  { xPct: 91.5, yPct: 48.2, sizePct: 16, color: '#ff9b42', durationSec: 2.7, delaySec: 0.9, opacity: 0.5 },
  { xPct: 12.2, yPct: 35.6, sizePct: 10, color: '#ffd06b', durationSec: 3.1, delaySec: 0.4, opacity: 0.45 },
  { xPct: 30.2, yPct: 31.2, sizePct: 10, color: '#ffd06b', durationSec: 2.6, delaySec: 1.3, opacity: 0.4 },
  { xPct: 89.2, yPct: 33.8, sizePct: 18, color: '#ff6f28', durationSec: 1.9, delaySec: 0.0, opacity: 0.58 },
  { xPct: 76.5, yPct: 79.0, sizePct: 18, color: '#ffb95e', durationSec: 2.9, delaySec: 0.7, opacity: 0.36 },
  { xPct: 4.5, yPct: 81.5, sizePct: 14, color: '#ff9b42', durationSec: 2.5, delaySec: 1.5, opacity: 0.4 },
];
