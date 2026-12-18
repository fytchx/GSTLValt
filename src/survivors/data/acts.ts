// Acts: one data object per stage. Act 1 (The Prison) is live; Acts 2-5 reuse
// the same schema later (new enemy mixes, elites, boss, floor).
//
// A run is a 10:00 timeline split into 2:30 waves. Timeline events fire once
// each, in order, when the run clock passes `at`:
//   elite  -> a named Champion with one random affix (drops a Gear Chest + TE)
//   boss   -> the act boss; normal spawning stops; killing it wins the act
//   random -> a mid-run event (chunk 6: Mimic chest, Dark Trader). The sim
//             calls whatever handler is registered for the event's `kind`
//             (sim.onRandomEvent), so new events plug in without touching
//             the timeline code.

import type { EnemyKind } from './enemies';

export type ActId = 'prison';
export type AffixId = 'hasted' | 'molten' | 'juggernaut' | 'vampiric';
export type RandomEventKind = 'mimic' | 'darkTrader' | 'cursedObelisk' | 'wanderingPriest' | 'leyStormSurge';

export interface EliteDef {
  id: string;
  name: string;
  /** Body + behaviour it borrows (a hexer elite still shoots). */
  base: EnemyKind;
  hpMul: number; // on top of the base enemy's time-scaled HP
  speedMul: number;
  damageMul: number;
  radiusMul: number;
  xp: number;
  /** Aura / nameplate colour. */
  color: string;
  /** Atlas sheet with this elite's own body (else the base enemy's, scaled by radiusMul). */
  sprite?: string;
}

export interface AffixDef {
  id: AffixId;
  name: string;
  desc: string;
  color: string;
  hpMul?: number;
  speedMul?: number;
  damageMul?: number;
  /** Extra CC resistance (multiplies stun/slow durations again). */
  ccMul?: number;
  /** Knockback immunity. */
  unstoppable?: boolean;
  /** Fraction of max HP healed whenever it hits the player. */
  lifesteal?: number;
  /** Telegraphed fire burst around itself: every `cooldown` s, `radius`, `damage`. */
  burst?: { cooldown: number; telegraph: number; radius: number; damage: number };
}

export interface WavePhase {
  /** Wave starts at this run time (s). */
  from: number;
  name: string;
  /** Multiplies the base spawn curve (data/enemies.ts spawnRate). */
  spawnMul: number;
  /** Relative spawn weights. */
  mix: Partial<Record<EnemyKind, number>>;
}

export type ActEvent =
  | { at: number; type: 'elite'; elite: string }
  | { at: number; type: 'boss'; boss: EnemyKind }
  | { at: number; type: 'random'; kind: RandomEventKind; chance: number };

export interface ActDefinition {
  id: ActId;
  index: number; // 1..5
  name: string;
  duration: number; // s until the boss
  waves: WavePhase[];
  timeline: ActEvent[];
  elites: Record<string, EliteDef>;
  /** Affixes an elite of this act can roll (one each). */
  affixPool: AffixId[];
  /** Floor sheet in the atlas (chunk 5b: infinite tiled floor). */
  floor: string;
}

/** Shared elite rules. Bosses use 0.3 stun / 0.5 slow (see sim). */
export const ELITE_RULES = {
  stunMul: 0.4, // stun lasts 40%
  slowMul: 0.6, // chill lasts 60%, freeze becomes a chill
  knockbackMul: 0.25,
  gold: 15, // Gold found on kill
  essenceMul: 1.15, // XP Essence from elites (+15% so 5 skills can rank up)
  chestGrabRadius: 26,
  bannerSeconds: 2.6,
};

/** Chunk 6: Vault Mimic (ambush elite from a fake chest, drops 2 Gear Chests). */
export const MIMIC_ELITE: EliteDef = {
  id: 'mimic',
  name: 'Vault Mimic',
  base: 'stalker',
  hpMul: 30,
  speedMul: 1.05,
  damageMul: 2.1,
  radiusMul: 1.45,
  xp: 30,
  color: '#d48cff',
  sprite: 'mimic',
};

/** Chunk 6: Dark Trader NPC (spawns mid-run, offers 3 deals for run Gold). */
export const TRADER_RULES = {
  interactRadius: 30,
  healCost: 30,
  healFraction: 0.6,
  rerollCost: 45,
  levelCost: 60,
};

export const AFFIXES: Record<AffixId, AffixDef> = {
  hasted: { id: 'hasted', name: 'Hasted', desc: 'Moves 45% faster.', color: '#f2d06b', speedMul: 1.45 },
  molten: {
    id: 'molten', name: 'Molten', desc: 'Erupts in fire around itself.', color: '#ff7a2e',
    burst: { cooldown: 3.4, telegraph: 0.9, radius: 78, damage: 14 },
  },
  juggernaut: {
    id: 'juggernaut', name: 'Juggernaut', desc: '+80% HP, unstoppable, shrugs off CC.', color: '#9aa7b8',
    hpMul: 1.8, ccMul: 0.5, unstoppable: true,
  },
  vampiric: { id: 'vampiric', name: 'Vampiric', desc: 'Heals 8% max HP when it hits you.', color: '#c2304a', lifesteal: 0.08, damageMul: 1.15 },
};

export const ACTS: Record<ActId, ActDefinition> = {
  prison: {
    id: 'prison',
    index: 1,
    name: 'The Prison',
    duration: 600,
    floor: 'floor',
    // a wave shift every 2:30
    waves: [
      // Wave 1 kept identical for seeded parity guard (0..90s), no Hexers in Wave 1
      { from: 0, name: 'The Cells', spawnMul: 1, mix: { thrall: 85, stalker: 15 } },
      { from: 150, name: 'The Yard', spawnMul: 1.08, mix: { thrall: 42, stalker: 20, imp: 18, volatile: 10, hexer: 10 } },
      { from: 300, name: 'The Pits', spawnMul: 1.14, mix: { thrall: 30, stalker: 20, imp: 16, brute: 12, volatile: 10, hexer: 12 } },
      { from: 450, name: 'The Deep Block', spawnMul: 1.2, mix: { thrall: 22, stalker: 20, imp: 18, brute: 14, volatile: 12, hexer: 14 } },
    ],
    timeline: [
      { at: 150, type: 'elite', elite: 'jailerKrag' },
      { at: 200, type: 'random', kind: 'mimic', chance: 1 },
      { at: 240, type: 'random', kind: 'cursedObelisk', chance: 1 },
      { at: 300, type: 'elite', elite: 'vexIronBound' },
      { at: 340, type: 'random', kind: 'wanderingPriest', chance: 1 },
      { at: 380, type: 'random', kind: 'darkTrader', chance: 1 },
      { at: 450, type: 'elite', elite: 'pyreKeeperVane' },
      { at: 490, type: 'random', kind: 'leyStormSurge', chance: 1 },
      { at: 600, type: 'boss', boss: 'warden' },
    ],
    elites: {
      jailerKrag: { id: 'jailerKrag', name: 'Jailer Krag', base: 'thrall', hpMul: 22, speedMul: 1.1, damageMul: 2, radiusMul: 1.5, xp: 20, color: '#e0a040', sprite: 'krag' },
      vexIronBound: { id: 'vexIronBound', name: 'Vex the Iron-Bound', base: 'stalker', hpMul: 40, speedMul: 0.85, damageMul: 2.4, radiusMul: 1.7, xp: 35, color: '#7fb3d5', sprite: 'vex' },
      pyreKeeperVane: { id: 'pyreKeeperVane', name: 'Pyre-Keeper Vane', base: 'hexer', hpMul: 45, speedMul: 1, damageMul: 2, radiusMul: 1.6, xp: 50, color: '#ff7a2e', sprite: 'vane' },
    },
    affixPool: ['hasted', 'molten', 'juggernaut', 'vampiric'],
  },
};

/** The wave active at run time `t`. */
export function waveAt(act: ActDefinition, t: number): WavePhase {
  let w = act.waves[0];
  for (const p of act.waves) if (t >= p.from) w = p;
  return w;
}

/** Chunk 7: Signature lesson kits for each 2:30 elite (separate from affixes). */
export const ELITE_KITS = {
  jailerKrag: { cooldown: 4.2, telegraph: 1.0, radius: 78, damage: 24 },
  vexIronBound: { cooldown: 4.0, telegraph: 0.85, dashTime: 0.35, dashSpeed: 340, length: 165, width: 28, damage: 22 },
  pyreKeeperVane: { cooldown: 4.4, telegraph: 0.95, bolts: 8, speed: 165, damage: 13 },
};

/** Chunk 7: The Warden's 3-pattern rotation + <35% Enrage. */
export const WARDEN_PATTERNS = {
  slamRadius: 105,
  slamDamage: 125,
  slamDamageEnraged: 175,
  ringInner: 100,
  ringOuter: 185,
  ringDelay: 0.55,
  ringDamage: 85,
  pullLength: 230,
  pullWidth: 34,
  pullDistance: 95,
  pullSweepRadius: 85,
  pullDamage: 85,
  volleyBolts: 12,
  volleyBoltsEnraged: 16,
  volleySpeed: 175,
  volleyDamage: 42,
};
