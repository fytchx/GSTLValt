import React, { useState } from 'react';
import {
  defaultHudLayout,
  formatSettingValue,
  HUD_GROUP_LABELS,
  HUD_GROUP_ORDER,
  SETTING_OPTIONS,
} from '../engine/settings';
import { UITokens } from '../theme/tokens';
import type { HudGroupId, HudGroupLayout, SettingOptionDef, SettingsState } from '../types/game';
import {
  OrnateButton,
  OrnateCloseButton,
  OrnateDivider,
  OrnateHeaderPlaque,
  OrnateModalFrame,
  OrnateTabButton,
} from './OrnateChrome';
import { UiIcon } from './UiIcon';

interface SettingsOverlayProps {
  settings: SettingsState;
  specName: string;
  onChange: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void;
  onCycleSpec: () => void;
  onOpenDevInspector: () => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

type SettingsTabId = 'combat_ui' | 'controls' | 'performance' | 'audio' | 'developer';

const TABS: { id: SettingsTabId; label: string }[] = [
  { id: 'combat_ui', label: 'Combat UI' },
  { id: 'controls', label: 'Controls' },
  { id: 'performance', label: 'Perf' },
  { id: 'audio', label: 'Audio' },
  { id: 'developer', label: 'Dev' },
];

export const SettingsOverlay: React.FC<SettingsOverlayProps> = ({
  settings,
  specName,
  onChange,
  onCycleSpec,
  onOpenDevInspector,
  onResetDefaults,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTabId>('combat_ui');
  const [selectedGroup, setSelectedGroup] = useState<HudGroupId>('ability_grid');

  const activeLayout: HudGroupLayout =
    settings.hud_layout?.[selectedGroup] ?? defaultHudLayout()[selectedGroup];

  const updateGroupProp = (prop: keyof HudGroupLayout, value: number) => {
    const nextLayout = {
      ...(settings.hud_layout ?? defaultHudLayout()),
      [selectedGroup]: {
        ...activeLayout,
        [prop]: value,
      },
    };
    onChange('hud_layout', nextLayout);
  };

  const resetCombatInterface = () => {
    onChange('hud_layout', defaultHudLayout());
  };

  const renderSettingRow = (opt: SettingOptionDef) => {
    const val = settings[opt.id];
    return (
      <div
        key={opt.id}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: UITokens.TOUCH_MIN + 4,
          padding: '6px 10px',
          backgroundColor: 'rgba(26, 28, 36, 0.72)',
          border: '1px solid rgba(66, 70, 84, 0.45)',
          borderRadius: UITokens.RADIUS_SM,
          gap: 10,
        }}
      >
        <span style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT }}>{opt.label}</span>

        {opt.type === 'range' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="range"
              aria-label={opt.label}
              min={opt.min}
              max={opt.max}
              step={opt.step}
              value={Number(val)}
              onChange={(e) =>
                onChange(opt.id, Number(e.target.value) as SettingsState[typeof opt.id])
              }
              style={{ width: 112, accentColor: UITokens.ACCENT }}
            />
            <span
              className="dstlv-mono"
              style={{
                width: 52,
                textAlign: 'right',
                fontSize: UITokens.FONT_SMALL,
                color: UITokens.TEXT_MUTED,
              }}
            >
              {formatSettingValue(opt, val)}
            </span>
          </div>
        )}

        {opt.type === 'toggle' && (
          <button
            type="button"
            onClick={() => onChange(opt.id, (!val) as SettingsState[typeof opt.id])}
            style={{
              minWidth: 74,
              minHeight: UITokens.TOUCH_MIN,
              backgroundColor: val ? 'rgba(217, 153, 71, 0.24)' : 'rgba(37, 38, 47, 0.85)',
              border: `1px solid ${val ? UITokens.ACCENT : UITokens.BORDER}`,
              borderRadius: UITokens.RADIUS_SM,
              color: val ? UITokens.ACCENT : UITokens.TEXT_MUTED,
              fontSize: UITokens.FONT_BODY,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {val ? 'On' : 'Off'}
          </button>
        )}

        {opt.type === 'choice' && opt.values && (
          <button
            type="button"
            onClick={() => {
              const idx = opt.values!.indexOf(val as string | number);
              const next = opt.values![(idx + 1) % opt.values!.length];
              onChange(opt.id, next as SettingsState[typeof opt.id]);
            }}
            style={{
              minWidth: 108,
              minHeight: UITokens.TOUCH_MIN,
              padding: '0 10px',
              backgroundColor: 'rgba(37, 38, 47, 0.85)',
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: UITokens.RADIUS_SM,
              color: UITokens.TEXT,
              fontSize: UITokens.FONT_BODY,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {formatSettingValue(opt, val)}
          </button>
        )}
      </div>
    );
  };

  const sectionForTab: Record<SettingsTabId, SettingOptionDef['section']> = {
    combat_ui: 'Interface',
    controls: 'Controls',
    performance: 'Performance',
    audio: 'Audio',
    developer: 'Developer',
  };

  const tabOptions = SETTING_OPTIONS.filter((o) => o.section === sectionForTab[tab]);

  return (
    <OrnateModalFrame zIndex={60}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <OrnateHeaderPlaque>
          <UiIcon name="nav_settings" size={16} color={UITokens.ACCENT} />
          <span className="dstlv-display" style={{ fontSize: UITokens.FONT_LG, fontWeight: 700, color: UITokens.ACCENT }}>
            Settings
          </span>
        </OrnateHeaderPlaque>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <OrnateButton
            variant="secondary"
            onClick={onResetDefaults}
            style={{ padding: '0 10px', fontSize: UITokens.FONT_SMALL }}
          >
            Reset All
          </OrnateButton>
          <OrnateCloseButton onClick={onClose} ariaLabel="Close Settings" />
        </div>
      </div>

      {/* Category Tabs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
        {TABS.map((t) => (
          <OrnateTabButton key={t.id} selected={tab === t.id} onClick={() => setTab(t.id)} style={{ padding: '0 4px' }}>
            {t.label}
          </OrnateTabButton>
        ))}
      </div>

      <OrnateDivider />

      {/* Scrollable Tab Body */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 2 }}>
        {tab === 'developer' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              padding: '10px',
              borderRadius: 10,
              backgroundColor: '#181a21',
              border: `1px solid ${UITokens.BRONZE}`,
            }}
          >
            <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 800, color: UITokens.ACCENT }}>
              DEVELOPER ACTIONS
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <OrnateButton
                variant="primary"
                onClick={onCycleSpec}
                style={{ fontSize: UITokens.FONT_SMALL }}
              >
                Swap Spec ({specName})
              </OrnateButton>
              <OrnateButton
                variant="secondary"
                onClick={onOpenDevInspector}
                style={{ fontSize: UITokens.FONT_SMALL }}
              >
                Open Dev Inspector
              </OrnateButton>
            </div>
          </div>
        )}

        {tabOptions.map(renderSettingRow)}

        {tab === 'combat_ui' && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              padding: '10px',
              borderRadius: 10,
              backgroundColor: 'rgba(22, 24, 31, 0.88)',
              border: `1px solid rgba(140, 99, 48, 0.45)`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: UITokens.FONT_BODY, fontWeight: 700, color: UITokens.ACCENT }}>
                Combat Interface Layout
              </span>
              <button
                type="button"
                onClick={resetCombatInterface}
                style={{
                  minHeight: UITokens.TOUCH_MIN,
                  padding: '0 10px',
                  borderRadius: 8,
                  backgroundColor: 'rgba(37, 38, 47, 0.85)',
                  border: `1px solid ${UITokens.BORDER}`,
                  color: UITokens.TEXT,
                  fontSize: UITokens.FONT_SMALL,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Reset to Default
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {HUD_GROUP_ORDER.map((gid) => (
                <button
                  key={gid}
                  type="button"
                  onClick={() => setSelectedGroup(gid)}
                  style={{
                    minHeight: UITokens.TOUCH_MIN,
                    padding: '4px 8px',
                    borderRadius: 8,
                    fontSize: UITokens.FONT_SMALL,
                    fontWeight: 700,
                    textAlign: 'left',
                    backgroundColor:
                      selectedGroup === gid ? 'rgba(217, 153, 71, 0.22)' : 'rgba(16, 18, 24, 0.8)',
                    border: `1px solid ${selectedGroup === gid ? UITokens.ACCENT : UITokens.BORDER}`,
                    color: selectedGroup === gid ? UITokens.ACCENT : UITokens.TEXT_MUTED,
                    cursor: 'pointer',
                  }}
                >
                  {HUD_GROUP_LABELS[gid]}
                </button>
              ))}
            </div>

            <HudNumberSlider
              label="X Offset"
              value={activeLayout.x}
              min={-120}
              max={120}
              step={2}
              format={(v) => `${Math.round(v)} px`}
              onChange={(v) => updateGroupProp('x', v)}
            />
            <HudNumberSlider
              label="Y Offset"
              value={activeLayout.y}
              min={-120}
              max={120}
              step={2}
              format={(v) => `${Math.round(v)} px`}
              onChange={(v) => updateGroupProp('y', v)}
            />
            <HudNumberSlider
              label="Scale"
              value={activeLayout.scale}
              min={0.7}
              max={1.35}
              step={0.05}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => updateGroupProp('scale', v)}
            />
            <HudNumberSlider
              label="Spacing"
              value={activeLayout.spacing}
              min={0}
              max={20}
              step={1}
              format={(v) => `${Math.round(v)} px`}
              onChange={(v) => updateGroupProp('spacing', v)}
            />
            <HudNumberSlider
              label="Opacity"
              value={activeLayout.opacity}
              min={0.2}
              max={1}
              step={0.05}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => updateGroupProp('opacity', v)}
            />
            <HudNumberSlider
              label="Z-Order (Top gets tap)"
              value={activeLayout.z}
              min={1}
              max={40}
              step={1}
              format={(v) => `z${Math.round(v)}`}
              onChange={(v) => updateGroupProp('z', v)}
            />
          </div>
        )}
      </div>
    </OrnateModalFrame>
  );
};

const HudNumberSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, format, onChange }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: UITokens.TOUCH_MIN,
      gap: 8,
      padding: '0 6px',
    }}
  >
    <span style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT }}>{label}</span>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: 112, accentColor: UITokens.ACCENT }}
      />
      <span className="dstlv-mono" style={{ width: 48, textAlign: 'right', fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
        {format(value)}
      </span>
    </div>
  </div>
);
