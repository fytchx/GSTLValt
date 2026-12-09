import React, { useState } from 'react';
import { resetSettings, setSettings, type Settings } from '../settings';
import { OrnatePanel } from './OrnateUI';
import { useSettings } from './useSettings';

function Seg<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div className="sv-seg">
      {options.map(([v, label]) => (
        <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ label, hint, k, s }: { label: string; hint?: string; k: keyof Settings; s: Settings }) {
  const on = Boolean(s[k]);
  return (
    <label className="sv-set-row">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <button
        type="button"
        className={`sv-toggle${on ? ' on' : ''}`}
        role="switch"
        aria-checked={on}
        onClick={() => setSettings({ [k]: !on } as Partial<Settings>)}
      >
        <i />
      </button>
    </label>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  fmt,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="sv-set-row sv-set-slider">
      <span>
        {label}
        <b>{fmt(value)}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

const STICK_HINT: Record<Settings['stickMode'], string> = {
  floating: 'Appears where your thumb lands.',
  dynamic: 'Appears where you touch and follows your thumb if you drag past the edge.',
  fixed: 'Always in the same spot at the bottom of the screen.',
};

export const SettingsModal: React.FC<{ onClose?: () => void; embedded?: boolean }> = ({
  onClose,
  embedded = false,
}) => {
  const s = useSettings();
  const [confirmReset, setConfirmReset] = useState(false);

  const content = (
    <div className="sv-settings">
      <div className="sv-section-header">
        <div>
          <h2 className="sv-section-title">Settings</h2>
          <span className="sv-section-sub">Touch controls, graphics, and combat feedback</span>
        </div>
        {!embedded && onClose && (
          <button className="sv-x" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        )}
      </div>

      <OrnatePanel className="sv-set-card" simpleCorners>
        <h3>Joystick</h3>
        <Seg
          value={s.stickMode}
          options={[
            ['floating', 'Floating'],
            ['dynamic', 'Dynamic'],
            ['fixed', 'Fixed'],
          ]}
          onChange={(v) => setSettings({ stickMode: v })}
        />
        <p className="sv-set-hint">{STICK_HINT[s.stickMode]}</p>
        <Slider
          label="Dead zone"
          value={s.deadzone}
          min={0}
          max={0.3}
          step={0.01}
          fmt={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => setSettings({ deadzone: v })}
        />
        <Slider
          label="Stick size"
          value={s.stickSize}
          min={36}
          max={90}
          step={2}
          fmt={(v) => `${v}px`}
          onChange={(v) => setSettings({ stickSize: v })}
        />
        <Slider
          label="Stick opacity"
          value={s.stickOpacity}
          min={0.15}
          max={1}
          step={0.05}
          fmt={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => setSettings({ stickOpacity: v })}
        />
        <Toggle label="Always full speed" hint="Any push past the dead zone runs at top speed." k="fullSpeed" s={s} />
        <Toggle label="Left-handed" hint="Dash button on the left." k="leftHanded" s={s} />
      </OrnatePanel>

      <OrnatePanel className="sv-set-card" simpleCorners>
        <h3>Display</h3>
        <div className="sv-set-row">
          <span>
            Graphics quality<small>Lower = smoother on older phones.</small>
          </span>
        </div>
        <Seg
          value={s.quality}
          options={[
            ['low', 'Low'],
            ['medium', 'Medium'],
            ['high', 'High'],
          ]}
          onChange={(v) => setSettings({ quality: v })}
        />
        <div className="sv-set-row">
          <span>Ability effects</span>
        </div>
        <Seg
          value={s.effects}
          options={[
            ['full', 'Full'],
            ['reduced', 'Reduced'],
          ]}
          onChange={(v) => setSettings({ effects: v })}
        />
        <Toggle label="Damage numbers" k="damageNumbers" s={s} />
        <Toggle label="Screen shake" k="screenShake" s={s} />
        <Toggle label="Show FPS" k="showFps" s={s} />
      </OrnatePanel>

      <OrnatePanel className="sv-set-card" simpleCorners>
        <h3>Gameplay</h3>
        <Toggle label="Sound Effects" hint="Combat, pickup and boss sounds" k="sfx" s={s} />
        {s.sfx && (
          <Slider
            label="SFX Volume"
            value={s.sfxVolume}
            min={0}
            max={1}
            step={0.05}
            fmt={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => setSettings({ sfxVolume: v })}
          />
        )}
        <Toggle label="Music" k="music" s={s} />
        {s.music && (
          <Slider
            label="Music Volume"
            value={s.musicVolume}
            min={0}
            max={1}
            step={0.05}
            fmt={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => setSettings({ musicVolume: v })}
          />
        )}
        <Toggle label="Vibration" hint="Buzz on dash, hits and level-ups." k="vibration" s={s} />
        <Toggle label="Pause when leaving the app" k="autoPause" s={s} />
      </OrnatePanel>

      <div className="sv-set-footer">
        {!confirmReset ? (
          <button className="sv-btn sv-btn-danger sv-set-reset" onClick={() => setConfirmReset(true)}>
            Reset to Defaults
          </button>
        ) : (
          <div className="sv-confirm-row">
            <button
              className="sv-btn sv-btn-danger"
              onClick={() => {
                resetSettings();
                setConfirmReset(false);
              }}
            >
              Confirm Reset
            </button>
            <button className="sv-btn" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        )}
        <p className="sv-set-hint">Sound and music settings arrive with audio.</p>
      </div>
    </div>
  );

  if (embedded) return <div className="sv-tab-panel">{content}</div>;
  return <div className="sv-overlay">{content}</div>;
};
