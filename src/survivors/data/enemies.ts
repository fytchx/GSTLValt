// Prison enemies and the 10-minute run arc.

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
  /** Bosses/elites shrug off most crowd control. */
  boss?: boolean;
  keepMin?: number;
  keepMax?: number;
  shotCooldown?: number;
  shotDamage?: number;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  thrall: { kind: 'thrall', name: 'Chain Thrall', hp: 30, speed: 52, radius: 13, contactDamage: 5, xp: 1, color: '#8a8f7a' },
  stalker: { kind: 'stalker', name: 'Cell Stalker', hp: 18, speed: 118, radius: 10, contactDamage: 4, xp: 2, color: '#b5564a' },
  hexer: {
    kind: 'hexer', name: 'Ash Hexer', hp: 26, speed: 60, radius: 12, contactDamage: 4, xp: 3, color: '#a676e0',
    keepMin: 170, keepMax: 250, shotCooldown: 2.8, shotDamage: 10,
  },
  warden: { kind: 'warden', name: 'The Warden', hp: 3400, speed: 46, radius: 34, contactDamage: 20, xp: 0, color: '#eb5757', boss: true },
};

export const RUN = {
  duration: 600, // seconds; the Warden arrives at 10:00
  arenaW: 1536,
  arenaH: 1536,
  wall: 48,
  maxEnemies: 260,
  baseMagnet: 115,
  hpScalePerMinute: 0.24,
  dmgScalePerMinute: 0.12,
  contactCooldown: 1.0,
  regenPerSecond: 0.65,
  baseCrit: 0.08,
  critMultiplier: 1.75,
};

/** XP required to go from `level` to `level+1`. */
export function xpToNext(level: number): number {
  return 3 + (level - 1) * 3 + Math.floor((level - 1) * (level - 1) * 0.35);
}

/** Enemies spawned per second at a given run time. */
export function spawnRate(time: number): number {
  const m = time / 60;
  return 0.6 + m * 0.45 + m * m * 0.04;
}
