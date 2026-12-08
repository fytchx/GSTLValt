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

/** Seconds as m:ss. */
export function fmtTime(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
