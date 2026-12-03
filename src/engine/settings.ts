import type {
  HudGroupId,
  HudGroupLayout,
  HudLayoutMap,
  SettingOptionDef,
  SettingsState,
} from '../types/game';
import { clamp } from './combatMath';

const STORAGE_KEY = 'dstlv_settings_v2';

export const HUD_GROUP_LABELS: Record<HudGroupId, string> = {
  hud_strip: 'HUD Strip',
  joystick_zone: 'Joystick Zone',
  stats: 'Stats Readout',
  ability_grid: 'Ability Grid',
  ultimate: 'Ultimate (Apotheosis)',
  navigation: 'Navigation Row',
};

export const HUD_GROUP_ORDER: HudGroupId[] = [
  'hud_strip',
  'joystick_zone',
  'stats',
  'ability_grid',
  'ultimate',
  'navigation',
];

export function defaultHudLayout(): HudLayoutMap {
  return {
    hud_strip: { x: 0, y: 0, scale: 1, spacing: 8, opacity: 1, z: 22 },
    joystick_zone: { x: 0, y: 0, scale: 1, spacing: 8, opacity: 0.75, z: 20 },
    stats: { x: 0, y: 0, scale: 1, spacing: 4, opacity: 0.52, z: 12 },
    ability_grid: { x: 0, y: 0, scale: 1, spacing: 6, opacity: 1, z: 25 },
    ultimate: { x: 0, y: 0, scale: 1, spacing: 6, opacity: 1, z: 26 },
    navigation: { x: 0, y: 0, scale: 1, spacing: 6, opacity: 1, z: 27 },
  };
}

export const SETTING_SECTIONS: SettingOptionDef['section'][] = [
  'Controls',
  'Interface',
  'Performance',
  'Audio',
  'Developer',
];

export const SETTING_OPTIONS: SettingOptionDef[] = [
  // Controls (T35: joystick is default, pad kept as an option)
  {
    id: 'control_mode',
    section: 'Controls',
    label: 'Movement control',
    type: 'choice',
    choices: ['Joystick', 'Pad'],
    values: ['joystick', 'pad'],
    default: 'joystick',
  },
  {
    id: 'run_speed',
    section: 'Controls',
    label: 'Run speed',
    type: 'range',
    min: 224,
    max: 384,
    step: 8,
    format: 'px',
    default: 288,
  },
  {
    id: 'joystick_radius',
    section: 'Controls',
    label: 'Joystick radius',
    type: 'range',
    min: 44,
    max: 96,
    step: 2,
    format: 'px',
    default: 84,
  },
  {
    id: 'full_speed_at',
    section: 'Controls',
    label: 'Full-speed threshold',
    type: 'range',
    min: 0.05,
    max: 0.40,
    step: 0.01,
    format: 'pct',
    default: 0.10,
  },
  {
    id: 'joystick_deadzone',
    section: 'Controls',
    label: 'Joystick deadzone',
    type: 'range',
    min: 0.0,
    max: 0.20,
    step: 0.01,
    format: 'pct',
    default: 0.02,
  },
  {
    id: 'pad_size',
    section: 'Controls',
    label: 'Pad size',
    type: 'range',
    min: 0.70,
    max: 1.40,
    step: 0.05,
    format: 'pct',
    default: 1.0,
  },
  {
    id: 'pad_opacity',
    section: 'Controls',
    label: 'Control opacity',
    type: 'range',
    min: 0.20,
    max: 1.0,
    step: 0.05,
    format: 'pct',
    default: 0.75,
  },
  {
    id: 'pad_side',
    section: 'Controls',
    label: 'Control side',
    type: 'choice',
    choices: ['Left', 'Right'],
    values: ['left', 'right'],
    default: 'left',
  },
  {
    id: 'jump_button',
    section: 'Controls',
    label: 'Jump button',
    type: 'toggle',
    default: true,
  },
  {
    id: 'haptics',
    section: 'Controls',
    label: 'Haptics',
    type: 'toggle',
    default: true,
  },

  // Interface
  {
    id: 'show_dps_meter',
    section: 'Interface',
    label: 'Live DPS meter',
    type: 'toggle',
    default: true,
  },
  {
    id: 'pause_in_menus',
    section: 'Interface',
    label: 'Pause in popups',
    type: 'toggle',
    default: false,
  },

  // Performance
  {
    id: 'fps_cap',
    section: 'Performance',
    label: 'FPS cap',
    type: 'choice',
    choices: ['30', '60'],
    values: [30, 60],
    default: 60,
  },
  {
    id: 'effects_quality',
    section: 'Performance',
    label: 'Effects quality',
    type: 'choice',
    choices: ['Low', 'Normal', 'High'],
    values: ['low', 'normal', 'high'],
    default: 'normal',
  },
  {
    id: 'particle_cap',
    section: 'Performance',
    label: 'Particle cap',
    type: 'choice',
    choices: ['32', '64', '128'],
    values: [32, 64, 128],
    default: 64,
  },
  {
    id: 'damage_number_density',
    section: 'Performance',
    label: 'Damage number density',
    type: 'choice',
    choices: ['Low', 'Normal', 'High'],
    values: ['low', 'normal', 'high'],
    default: 'normal',
  },

  // Audio
  {
    id: 'master_muted',
    section: 'Audio',
    label: 'Mute audio cues',
    type: 'toggle',
    default: false,
  },
  {
    id: 'cue_volume',
    section: 'Audio',
    label: 'Cue volume',
    type: 'range',
    min: 0,
    max: 1,
    step: 0.05,
    format: 'pct',
    default: 0.75,
  },

  // Developer
  {
    id: 'perf_overlay',
    section: 'Developer',
    label: 'Performance overlay',
    type: 'toggle',
    default: false,
  },
  {
    id: 'tuning_panel',
    section: 'Developer',
    label: 'Dev Inspector button',
    type: 'toggle',
    default: true,
  },
];

export function defaultSettings(): SettingsState {
  const state: Record<string, unknown> = {};
  for (const opt of SETTING_OPTIONS) {
    state[opt.id] = opt.default;
  }
  state.hud_layout = defaultHudLayout();
  return state as unknown as SettingsState;
}

function coerceHudGroup(
  raw: Partial<HudGroupLayout> | undefined,
  fallback: HudGroupLayout,
): HudGroupLayout {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  return {
    x: clamp(Number(raw.x ?? fallback.x) || 0, -120, 120),
    y: clamp(Number(raw.y ?? fallback.y) || 0, -120, 120),
    scale: clamp(Number(raw.scale ?? fallback.scale) || 1, 0.7, 1.35),
    spacing: clamp(Number(raw.spacing ?? fallback.spacing) || 0, 0, 20),
    opacity: clamp(Number(raw.opacity ?? fallback.opacity) || 1, 0.2, 1),
    z: Math.round(clamp(Number(raw.z ?? fallback.z) || 1, 1, 40)),
  };
}

function coerceOption(opt: SettingOptionDef, raw: unknown): string | number | boolean {
  if (opt.type === 'range') {
    return clamp(Number(raw), opt.min ?? 0, opt.max ?? 1);
  }
  if (opt.type === 'toggle') {
    return Boolean(raw);
  }
  if (opt.type === 'choice' && opt.values) {
    if (opt.values.includes(raw as string | number)) {
      return raw as string | number;
    }
    return opt.default;
  }
  return opt.default;
}

export function loadSettings(): SettingsState {
  const base = defaultSettings();
  if (typeof window === 'undefined') {
    return base;
  }
  try {
    const storage = window.localStorage;
    if (!storage) return base;
    const raw = storage.getItem(STORAGE_KEY) ?? storage.getItem('dstlv_settings_v1');
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const next: Record<string, unknown> = { ...base };
    for (const opt of SETTING_OPTIONS) {
      if (opt.id in parsed) {
        next[opt.id] = coerceOption(opt, parsed[opt.id]);
      }
    }
    const baseLayout = defaultHudLayout();
    const rawLayout = (parsed.hud_layout ?? {}) as Partial<Record<HudGroupId, Partial<HudGroupLayout>>>;
    const mergedLayout = {} as HudLayoutMap;
    for (const id of HUD_GROUP_ORDER) {
      mergedLayout[id] = coerceHudGroup(rawLayout[id], baseLayout[id]);
    }
    next.hud_layout = mergedLayout;
    return next as unknown as SettingsState;
  } catch {
    return base;
  }
}

export function saveSettings(state: SettingsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage access or quota errors
  }
}

export function formatSettingValue(opt: SettingOptionDef, val: unknown): string {
  if (opt.type === 'range') {
    const n = Number(val);
    if (opt.format === 'px') {
      return `${Math.round(n)} px`;
    }
    return `${Math.round(n * 100)}%`;
  }
  if (opt.type === 'toggle') {
    return val ? 'On' : 'Off';
  }
  if (opt.type === 'choice' && opt.values && opt.choices) {
    const idx = opt.values.indexOf(val as string | number);
    return opt.choices[Math.max(idx, 0)] ?? String(val);
  }
  return String(val);
}
