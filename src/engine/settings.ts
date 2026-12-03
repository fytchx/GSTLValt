import type { SettingOptionDef, SettingsState } from '../types/game';
import { clamp } from './combatMath';

const STORAGE_KEY = 'dstlv_settings_v1';

export const SETTING_SECTIONS: SettingOptionDef['section'][] = [
  'Controls',
  'Interface',
  'Audio',
  'Performance',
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
    min: 56,
    max: 128,
    step: 4,
    format: 'px',
    default: 84,
  },
  {
    id: 'full_speed_at',
    section: 'Controls',
    label: 'Full speed at',
    type: 'range',
    min: 0.05,
    max: 0.40,
    step: 0.01,
    format: 'pct',
    default: 0.10,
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
  {
    id: 'damage_number_density',
    section: 'Interface',
    label: 'Damage numbers',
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
    label: 'Dev tool button',
    type: 'toggle',
    default: true,
  },
];

export function defaultSettings(): SettingsState {
  const state: Record<string, unknown> = {};
  for (const opt of SETTING_OPTIONS) {
    state[opt.id] = opt.default;
  }
  return state as unknown as SettingsState;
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
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const next: Record<string, unknown> = { ...base };
    for (const opt of SETTING_OPTIONS) {
      if (opt.id in parsed) {
        next[opt.id] = coerceOption(opt, parsed[opt.id]);
      }
    }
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
