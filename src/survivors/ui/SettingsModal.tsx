import React from 'react';
import { resetSettings, setSettings, type Settings } from '../settings';
import { useSettings } from './useSettings';

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="sv-seg">
      {options.map(([v, label]) => (
        <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  );
}

function Toggle({ label, hint, k, s }: { label: string; hint?: string; k: keyof Settings; s: Settings }) {
  const on = Boolean(s[k]);
  return (
    <label className="sv-set-row">
      <span>{label}{hint && <small>{hint}</small>}</span>
      <button className={`sv-toggle${on ? ' on' : ''}`} role="switch" aria-checked={on} onClick={() => setSettings({ [k]: !on } as Partial<Settings>)}>
        <i />
      </button>
    </label>
  );
}

function Slider({ label, value, min, max, step, fmt, onChange }: { label: string; value: number; min: number; max: number; step: number; fmt: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <div className="sv-set-row sv-set-slider">
      <span>{label}<b>{fmt(value)}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

const STICK_HINT: Record<Settings['stickMode'], string> = {
  floating: 'Appears where your thumb lands.',
  dynamic: 'Appears where you touch and follows your thumb if you drag past the edge.',
  fixed: 'Always in the same spot at the bottom of the screen.',
};

export const SettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const s = useSettings();
  return (
    <div className="sv-overlay sv-settings">
      <div className="sv-ov-head">
        <h2>Settings</h2>
        <button className="sv-x" aria-label="Close" onClick={onClose}>✕</button>
      </div>

      <h3>Joystick</h3>
      <Seg value={s.stickMode} options={[['floating', 'Floating'], ['dynamic', 'Dynamic'], ['fixed', 'Fixed']]} onChange={(v) => setSettings({ stickMode: v })} />
      <p className="sv-set-hint">{STICK_HINT[s.stickMode]}</p>
      <Slider label="Dead zone" value={s.deadzone} min={0} max={0.3} step={0.01} fmt={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setSettings({ deadzone: v })} />
      <Slider label="Stick size" value={s.stickSize} min={36} max={90} step={2} fmt={(v) => `${v}px`} onChange={(v) => setSettings({ stickSize: v })} />
      <Slider label="Stick opacity" value={s.stickOpacity} min={0.15} max={1} step={0.05} fmt={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setSettings({ stickOpacity: v })} />
      <Toggle label="Always full speed" hint="Any push past the dead zone runs at top speed." k="fullSpeed" s={s} />
      <Toggle label="Left-handed" hint="Dash button on the left." k="leftHanded" s={s} />

      <h3>Display</h3>
      <div className="sv-set-row"><span>Graphics quality<small>Lower = smoother on older phones.</small></span></div>
      <Seg value={s.quality} options={[['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]} onChange={(v) => setSettings({ quality: v })} />
      <div className="sv-set-row"><span>Ability effects</span></div>
      <Seg value={s.effects} options={[['full', 'Full'], ['reduced', 'Reduced']]} onChange={(v) => setSettings({ effects: v })} />
      <Toggle label="Damage numbers" k="damageNumbers" s={s} />
      <Toggle label="Screen shake" k="screenShake" s={s} />
      <Toggle label="Show FPS" k="showFps" s={s} />

      <h3>Gameplay</h3>
      <Toggle label="Vibration" hint="Buzz on dash, hits and level-ups." k="vibration" s={s} />
      <Toggle label="Pause when leaving the app" k="autoPause" s={s} />

      <button className="sv-btn sv-btn-danger sv-set-reset" onClick={() => resetSettings()}>Reset to defaults</button>
      <p className="sv-set-hint">Sound and music settings arrive with audio.</p>
    </div>
  );
};
