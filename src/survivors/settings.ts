// Player settings: controls, display, gameplay. Saved on the device (not in
// the run save, so wiping progress never resets your controls).

export type StickMode = 'floating' | 'dynamic' | 'fixed';
export type GraphicsPreset = 'battery' | 'balanced' | 'crisp' | 'ultra' | 'custom';
export type CameraZoom = 430 | 500 | 560;
export type DprScale = 1 | 1.25 | 1.5 | 2;
export type FogLevel = 'off' | 'low' | 'high';
export type HudPreset = 'minimal' | 'optimal' | 'full';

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
  /** Scale factor for bottom HUD Health Globe & Manual Ability Medallion (0.8..1.35). */
  hudControlScale: number;
  /** Bottom taskbar preset: minimal, optimal (default), or full. */
  hudPreset: HudPreset;
  /** Move Gold / Ley Gems / Kills from bottom taskbar up to the top bar. */
  hudCurrencyTop: boolean;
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
  /** Performance preset; editing an individual display control switches to 'custom'. */
  preset: GraphicsPreset;
  /** World units visible across the narrow screen axis (430 close, 500 normal, 560 wide). */
  cameraZoom: CameraZoom;
  /** Logical DPR cap for the single direct canvas. */
  dprScale: DprScale;
  /** 'smooth' uses high-quality bilinear filtering (2B); 'crisp' uses nearest-neighbor. */
  smoothing: 'crisp' | 'smooth';
  /** Drifting floor fog and ley-glow blobs. */
  fog: FogLevel;
  /** Decorative additive lights & glow layer (enemy telegraphs always stay visible). */
  glow: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  stickMode: 'floating',
  deadzone: 0.06,
  stickSize: 52,
  stickOpacity: 0.6,
  fullSpeed: false,
  leftHanded: false,
  hudControlScale: 1,
  hudPreset: 'optimal',
  hudCurrencyTop: false,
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
  preset: 'balanced',
  cameraZoom: 500,
  dprScale: 1.5,
  smoothing: 'smooth',
  fog: 'low',
  glow: true,
};

export const GRAPHICS_PRESETS: Record<Exclude<GraphicsPreset, 'custom'>, Pick<Settings, 'quality' | 'effects' | 'dprScale' | 'smoothing' | 'fog' | 'glow' | 'damageNumbers' | 'screenShake'>> = {
  battery:  { quality: 'low',    effects: 'reduced', dprScale: 1,    smoothing: 'crisp',  fog: 'off',  glow: false, damageNumbers: false, screenShake: false },
  balanced: { quality: 'medium', effects: 'full',    dprScale: 1.5,  smoothing: 'smooth', fog: 'low',  glow: true,  damageNumbers: true,  screenShake: true },
  crisp:    { quality: 'high',   effects: 'full',    dprScale: 1.5,  smoothing: 'smooth', fog: 'high', glow: true,  damageNumbers: true,  screenShake: true },
  ultra:    { quality: 'high',   effects: 'full',    dprScale: 2,    smoothing: 'smooth', fog: 'high', glow: true,  damageNumbers: true,  screenShake: true },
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
    hudControlScale: clamp(s.hudControlScale, 0.8, 1.35, DEFAULT_SETTINGS.hudControlScale),
    hudPreset: (['minimal', 'optimal', 'full'].includes(s.hudPreset) ? s.hudPreset : DEFAULT_SETTINGS.hudPreset) as HudPreset,
    hudCurrencyTop: typeof s.hudCurrencyTop === 'boolean' ? s.hudCurrencyTop : DEFAULT_SETTINGS.hudCurrencyTop,
    effects: s.effects === 'reduced' ? 'reduced' : 'full',
    quality: s.quality in QUALITY_DPR ? s.quality : DEFAULT_SETTINGS.quality,
    sfx: typeof s.sfx === 'boolean' ? s.sfx : DEFAULT_SETTINGS.sfx,
    sfxVolume: clamp(s.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
    music: typeof s.music === 'boolean' ? s.music : DEFAULT_SETTINGS.music,
    musicVolume: clamp(s.musicVolume, 0, 1, DEFAULT_SETTINGS.musicVolume),
    preset: ['battery', 'balanced', 'crisp', 'ultra', 'custom'].includes(s.preset) ? s.preset : DEFAULT_SETTINGS.preset,
    cameraZoom: ([430, 500, 560].includes(s.cameraZoom) ? s.cameraZoom : DEFAULT_SETTINGS.cameraZoom) as CameraZoom,
    dprScale: ([1, 1.25, 1.5, 2].includes(s.dprScale) ? s.dprScale : DEFAULT_SETTINGS.dprScale) as DprScale,
    smoothing: s.smoothing === 'crisp' ? 'crisp' : 'smooth',
    fog: (['off', 'low', 'high'].includes(s.fog) ? s.fog : DEFAULT_SETTINGS.fog) as FogLevel,
    glow: typeof s.glow === 'boolean' ? s.glow : DEFAULT_SETTINGS.glow,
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

export function applyGraphicsPreset(preset: Exclude<GraphicsPreset, 'custom'>): Settings {
  return setSettings({ ...GRAPHICS_PRESETS[preset], preset });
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
