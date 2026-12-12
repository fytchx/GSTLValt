import { GEAR_STATS, type GearStat } from '../data/index';

export function fmtStat(stat: GearStat, value: number): string {
  const d = GEAR_STATS[stat];
  return d.percent ? `+${(value * 100).toFixed(1)}% ${d.name}` : `+${Math.round(value)} ${d.name}`;
}

export function fmtDelta(stat: GearStat, delta: number): string {
  const d = GEAR_STATS[stat];
  const sign = delta >= 0 ? '+' : '−';
  const v = Math.abs(delta);
  return d.percent ? `${sign}${(v * 100).toFixed(1)}% ${d.name}` : `${sign}${Math.round(v)} ${d.name}`;
}

export function fmtBaseStat(kind: 'armor' | 'weaponPower', value: number): string {
  return kind === 'armor' ? `+${Math.round(value)} Armor` : `+${Math.round(value)} Weapon Power`;
}

export function fmtBaseDelta(kind: 'armor' | 'weaponPower', delta: number): string {
  const sign = delta >= 0 ? '+' : '−';
  const label = kind === 'armor' ? 'Armor' : 'Weapon Power';
  return `${sign}${Math.round(Math.abs(delta))} ${label}`;
}

/** Seconds as m:ss. */
export function fmtTime(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
