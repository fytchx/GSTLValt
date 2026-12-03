export type CombatLayoutGroup = {
  x: number; y: number; scale: number; spacing: number; opacity: number; z: number;
};
export type CombatLayout = { version: 1; groups: Record<'hudStrip'|'joystickZone'|'stats'|'abilityGrid'|'ultimate'|'navigation', CombatLayoutGroup> };
export const DEFAULT_COMBAT_LAYOUT: CombatLayout = {
  version: 1,
  groups: {
    hudStrip: { x: 0, y: 0, scale: 1, spacing: 8, opacity: 1, z: 10 },
    joystickZone: { x: 0, y: 104, scale: 1, spacing: 0, opacity: 1, z: 20 },
    stats: { x: 24, y: 172, scale: 1, spacing: 8, opacity: 0.58, z: 21 },
    abilityGrid: { x: 430, y: 140, scale: 1, spacing: 8, opacity: 1, z: 30 },
    ultimate: { x: 348, y: 126, scale: 1, spacing: 0, opacity: 1, z: 31 },
    navigation: { x: 440, y: 382, scale: 1, spacing: 18, opacity: 0.88, z: 35 },
  },
};
const KEY = 'dstlv_combat_layout_v1';
export function loadCombatLayout(): CombatLayout {
  if (typeof window === 'undefined') return DEFAULT_COMBAT_LAYOUT;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_COMBAT_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<CombatLayout>;
    if (parsed.version !== 1 || !parsed.groups) return DEFAULT_COMBAT_LAYOUT;
    const groups = { ...DEFAULT_COMBAT_LAYOUT.groups };
    for (const key of Object.keys(groups) as (keyof CombatLayout['groups'])[]) {
      const candidate = parsed.groups[key];
      if (candidate) groups[key] = { ...groups[key], ...candidate };
    }
    return { version: 1, groups };
  } catch { return DEFAULT_COMBAT_LAYOUT; }
}
export function saveCombatLayout(layout: CombatLayout): void {
  try { window.localStorage.setItem(KEY, JSON.stringify(layout)); } catch { /* storage unavailable */ }
}
export function resetCombatLayout(): CombatLayout {
  saveCombatLayout(DEFAULT_COMBAT_LAYOUT);
  return DEFAULT_COMBAT_LAYOUT;
}
