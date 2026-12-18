import React, { useState } from 'react';
import { applyGraphicsPreset, resetSettings, setSettings, type CameraZoom, type DprScale, type FogLevel, type GraphicsPreset, type Settings } from '../settings';
import { UiButton, UiCard, UiDivider, UiHeader, UiSlider, UiToggle, UiWindow } from './UiPrimitives';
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
    <div className="ui-seg-row">
      {options.map(([v, label]) => (
        <UiButton
          key={v}
          variant={v === value ? 'gold' : 'dark'}
          className="ui-seg-btn"
          onClick={() => onChange(v)}
        >
          {label}
        </UiButton>
      ))}
    </div>
  );
}

function ToggleRow({ label, hint, k, s }: { label: string; hint?: string; k: keyof Settings; s: Settings }) {
  const on = Boolean(s[k]);
  return (
    <div className="ui-set-row">
      <div className="ui-set-label">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </div>
      <UiToggle checked={on} label={label} onChange={(next) => setSettings({ [k]: next } as Partial<Settings>)} />
    </div>
  );
}

function SliderRow({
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
    <div className="ui-set-slider-row">
      <div className="ui-set-slider-head">
        <span>{label}</span>
        <b>{fmt(value)}</b>
      </div>
      <UiSlider value={value} min={min} max={max} step={step} ariaLabel={label} onChange={onChange} />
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
    <UiWindow variant="default" corners="ornateGoldGem" className="ui-subscreen-win">
      <div className="ui-subscreen-head">
        <UiHeader variant="bronze" className="ui-subscreen-banner">Settings</UiHeader>
        {!embedded && onClose && <UiButton variant="close" onClick={onClose} aria-label="Close Settings" />}
      </div>
      <p className="ui-subscreen-sub">Touch controls, graphics, and combat feedback</p>

      <UiCard variant="medium" className="ui-set-card">
        <h3 className="ui-card-h3">Joystick</h3>
        <Seg
          value={s.stickMode}
          options={[
            ['floating', 'Floating'],
            ['dynamic', 'Dynamic'],
            ['fixed', 'Fixed'],
          ]}
          onChange={(v) => setSettings({ stickMode: v })}
        />
        <p className="ui-set-hint">{STICK_HINT[s.stickMode]}</p>
        <SliderRow
          label="Dead zone"
          value={s.deadzone}
          min={0}
          max={0.3}
          step={0.01}
          fmt={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => setSettings({ deadzone: v })}
        />
        <SliderRow
          label="Stick size"
          value={s.stickSize}
          min={36}
          max={90}
          step={2}
          fmt={(v) => `${v}px`}
          onChange={(v) => setSettings({ stickSize: v })}
        />
        <SliderRow
          label="Stick opacity"
          value={s.stickOpacity}
          min={0.15}
          max={1}
          step={0.05}
          fmt={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => setSettings({ stickOpacity: v })}
        />
        <ToggleRow label="Always full speed" hint="Any push past the dead zone runs at top speed." k="fullSpeed" s={s} />
        <ToggleRow label="Left-handed" hint="Swaps Manual Ability (left) and Health Globe (right)." k="leftHanded" s={s} />
        <div className="ui-set-row">
          <div>
            <div className="ui-set-label">HUD Layout</div>
            <div className="ui-set-hint">Minimal hides currency & resource bar; Optimal is default.</div>
          </div>
          <div className="ui-seg">
            {(['minimal', 'optimal', 'full'] as const).map((p) => (
              <button
                key={p}
                type="button"
                className={s.hudPreset === p ? 'on' : ''}
                onClick={() => setSettings({ hudPreset: p })}
              >
                {p[0].toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <ToggleRow label="Currency at Top" hint="Moves Gold, Ley Gems & Kills from the bottom taskbar to the top bar." k="hudCurrencyTop" s={s} />
        <SliderRow
          label="Globe & Ability Size"
          value={s.hudControlScale}
          min={0.8}
          max={1.35}
          step={0.05}
          fmt={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => setSettings({ hudControlScale: v })}
        />
      </UiCard>

      <UiCard variant="medium" className="ui-set-card">
        <h3 className="ui-card-h3">Display</h3>
        <div className="ui-set-label">
          <span>Performance preset</span>
          <small>Manual edits below switch to Custom.</small>
        </div>
        <Seg<Exclude<GraphicsPreset, 'custom'>>
          value={(s.preset === 'custom' ? 'balanced' : s.preset) as Exclude<GraphicsPreset, 'custom'>}
          options={[
            ['battery', 'Battery'],
            ['balanced', 'Balanced'],
            ['crisp', 'Crisp'],
            ['ultra', 'Ultra'],
          ]}
          onChange={(v) => applyGraphicsPreset(v)}
        />
        <div className="ui-set-label">
          <span>Camera zoom</span>
          <small>Wider gives spells &amp; warnings more room.</small>
        </div>
        <Seg<string>
          value={String(s.cameraZoom)}
          options={[
            ['430', 'Close'],
            ['500', 'Normal'],
            ['560', 'Wide'],
          ]}
          onChange={(v) => setSettings({ cameraZoom: Number(v) as CameraZoom })}
        />
        <div className="ui-set-label">
          <span>Resolution scale</span>
          <small>Lower = smoother on budget GPUs.</small>
        </div>
        <Seg<string>
          value={String(s.dprScale)}
          options={[
            ['1', '1.0×'],
            ['1.25', '1.25×'],
            ['1.5', '1.5×'],
            ['2', '2.0×'],
          ]}
          onChange={(v) => setSettings({ dprScale: Number(v) as DprScale, preset: 'custom' })}
        />
        <div className="ui-set-label">
          <span>Sprite filter</span>
        </div>
        <Seg<'crisp' | 'smooth'>
          value={s.smoothing}
          options={[
            ['crisp', 'Crisp'],
            ['smooth', 'Smooth'],
          ]}
          onChange={(v) => setSettings({ smoothing: v, preset: 'custom' })}
        />
        <div className="ui-set-label">
          <span>Floor fog</span>
        </div>
        <Seg<FogLevel>
          value={s.fog}
          options={[
            ['off', 'Off'],
            ['low', 'Low'],
            ['high', 'High'],
          ]}
          onChange={(v) => setSettings({ fog: v, preset: 'custom' })}
        />
        <div className="ui-set-label">
          <span>Ability effects</span>
        </div>
        <Seg
          value={s.effects}
          options={[
            ['full', 'Full'],
            ['reduced', 'Reduced'],
          ]}
          onChange={(v) => setSettings({ effects: v, preset: 'custom' })}
        />
        <ToggleRow label="Spell glow &amp; lights" hint="Dynamic glow blobs (warnings stay visible)." k="glow" s={s} />
        <ToggleRow label="Damage numbers" k="damageNumbers" s={s} />
        <ToggleRow label="Screen shake" k="screenShake" s={s} />
        <ToggleRow label="Show FPS" k="showFps" s={s} />
      </UiCard>

      <UiCard variant="medium" className="ui-set-card">
        <h3 className="ui-card-h3">Gameplay &amp; Audio</h3>
        <ToggleRow label="Sound Effects" hint="Combat, pickup and boss sounds" k="sfx" s={s} />
        {s.sfx && (
          <SliderRow
            label="SFX Volume"
            value={s.sfxVolume}
            min={0}
            max={1}
            step={0.05}
            fmt={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => setSettings({ sfxVolume: v })}
          />
        )}
        <ToggleRow label="Music" k="music" s={s} />
        {s.music && (
          <SliderRow
            label="Music Volume"
            value={s.musicVolume}
            min={0}
            max={1}
            step={0.05}
            fmt={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => setSettings({ musicVolume: v })}
          />
        )}
        <ToggleRow label="Vibration" hint="Buzz on dash, hits and level-ups." k="vibration" s={s} />
        <ToggleRow label="Pause when leaving the app" k="autoPause" s={s} />
      </UiCard>

      <UiDivider variant="chain" />

      <div className="ui-set-footer">
        {!confirmReset ? (
          <UiButton variant="red" className="ui-set-reset-btn" onClick={() => setConfirmReset(true)}>
            Reset to Defaults
          </UiButton>
        ) : (
          <div className="ui-confirm-row">
            <UiButton
              variant="red"
              onClick={() => {
                resetSettings();
                setConfirmReset(false);
              }}
            >
              Confirm Reset
            </UiButton>
            <UiButton variant="dark" onClick={() => setConfirmReset(false)}>
              Cancel
            </UiButton>
          </div>
        )}
      </div>
      <p className="ui-build-tag">Build {__BUILD_ID__} · {__BUILD_DATE__}</p>
    </UiWindow>
  );

  if (embedded) return <div className="sv-tab-panel">{content}</div>;
  return <div className="sv-overlay">{content}</div>;
};
