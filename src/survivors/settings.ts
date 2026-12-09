// Player settings: controls, display, gameplay. Saved on the device (not in
// the run save, so wiping progress never resets your controls).

export type StickMode = 'floating' | 'dynamic' | 'fixed';

export interface Settings {
  /** floating: appears where you touch. dynamic: also follows your thumb.
   *  fixed: always sits bottom-left (bottom-right when left-handed). */
  stickMode: StickMode;
  /** Dead zone as a share of the stick radius (0 to 0.3). */
  deadzone: number;
  /** Stick radius in CSS px: how far you push for full speed. */
  stickSize: number;
  stickOpacity: number;
  /** Any push past the dead zone moves at full speed. */
  fullSpeed: boolean;
  /** Charge/Blink button on the left, fixed stick on the right. */
  leftHanded: boolean;
  damageNumbers: boolean;
  /** reduced hides decorative ability flashes (enemy warnings stay). */
  effects: 'full' | 'reduced';
  /** Render resolution: low 1x, medium 1.5x, high 2x. */
  quality: 'low' | 'medium' | 'high';
  screenShake: boolean;
  vibration: boolean;
  sfx: boolean;
  sfxVolume: number;
  music: boolean;
  musicVolume: number;
  showFps: boolean;
  /** Pause when you switch apps or lock the phone. */
  autoPause: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  stickMode: 'floating',
  deadzone: 0.06,
  stickSize: 52,
  stickOpacity: 0.6,
  fullSpeed: false,
  leftHanded: false,
  damageNumbers: true,
  effects: 'full',
  quality: 'medium',
  screenShake: true,
  vibration: true,
  sfx: true,
  sfxVolume: 0.55,
  music: true,
  musicVolume: 0.45,
  showFps: false,
  autoPause: true,
};

export const QUALITY_DPR: Record<Settings['quality'], number> = { low: 1, medium: 1.5, high: 2 };

const KEY = 'dstlv.settings.v1';
let current: Settings = load();
const listeners = new Set<(s: Settings) => void>();

function load(): Settings {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw) return sanitize({ ...DEFAULT_SETTINGS, ...JSON.parse(raw) });
  } catch {
    /* private mode or bad JSON: defaults */
  }
  return { ...DEFAULT_SETTINGS };
}

function sanitize(s: Settings): Settings {
  const clamp = (v: number, lo: number, hi: number, d: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  return {
    ...s,
    stickMode: ['floating', 'dynamic', 'fixed'].includes(s.stickMode) ? s.stickMode : DEFAULT_SETTINGS.stickMode,
    deadzone: clamp(s.deadzone, 0, 0.3, DEFAULT_SETTINGS.deadzone),
    stickSize: clamp(s.stickSize, 36, 90, DEFAULT_SETTINGS.stickSize),
    stickOpacity: clamp(s.stickOpacity, 0.15, 1, DEFAULT_SETTINGS.stickOpacity),
    effects: s.effects === 'reduced' ? 'reduced' : 'full',
    quality: s.quality in QUALITY_DPR ? s.quality : DEFAULT_SETTINGS.quality,
    sfx: typeof s.sfx === 'boolean' ? s.sfx : DEFAULT_SETTINGS.sfx,
    sfxVolume: clamp(s.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
    music: typeof s.music === 'boolean' ? s.music : DEFAULT_SETTINGS.music,
    musicVolume: clamp(s.musicVolume, 0, 1, DEFAULT_SETTINGS.musicVolume),
  };
}

export function getSettings(): Settings {
  return current;
}

export function setSettings(patch: Partial<Settings>): Settings {
  current = sanitize({ ...current, ...patch });
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l(current));
  return current;
}

export function resetSettings(): Settings {
  return setSettings({ ...DEFAULT_SETTINGS });
}

export function onSettings(fn: (s: Settings) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Stick vector from a thumb offset: dead zone, then the rest of the throw
 * rescaled to 0..1 so movement starts smoothly right at the dead-zone edge.
 */
export function stickVector(dx: number, dy: number, s: Pick<Settings, 'deadzone' | 'stickSize' | 'fullSpeed'>): [number, number] {
  const len = Math.hypot(dx, dy);
  const R = s.stickSize;
  const dz = s.deadzone * R;
  if (len <= dz || len === 0) return [0, 0];
  const m = s.fullSpeed ? 1 : Math.min(1, (len - dz) / Math.max(1, R - dz));
  return [(dx / len) * m, (dy / len) * m];
}

/** Short buzz, if the player allows it and the phone supports it. */
export function buzz(ms: number): void {
  if (!current.vibration) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* ignore */
  }
}
