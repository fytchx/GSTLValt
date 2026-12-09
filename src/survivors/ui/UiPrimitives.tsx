import React, { useRef } from 'react';
import type { Rarity } from '../data/index';
import { CURRENCY_ICONS, rarityFrame, UI_PACK, type CurrencyKey } from './uiTheme';

export const UiWindow: React.FC<{
  variant?: 'default' | 'ornate';
  corners?: keyof typeof UI_PACK.ornaments.corners | null;
  className?: string;
  children: React.ReactNode;
}> = ({ variant = 'default', corners = 'ornateGoldGem', className = '', children }) => {
  const cornerSrc = corners ? UI_PACK.ornaments.corners[corners] : null;
  return (
    <div className={`ui-window${variant === 'ornate' ? ' ui-window-ornate' : ''} ${className}`}>
      {cornerSrc && (
        <>
          <img src={cornerSrc} alt="" aria-hidden="true" className="ui-corner tl" />
          <img src={cornerSrc} alt="" aria-hidden="true" className="ui-corner tr" />
          <img src={cornerSrc} alt="" aria-hidden="true" className="ui-corner bl" />
          <img src={cornerSrc} alt="" aria-hidden="true" className="ui-corner br" />
        </>
      )}
      {children}
    </div>
  );
};

export const UiHeader: React.FC<{
  variant?: keyof typeof UI_PACK.frames.headers | 'plaque';
  className?: string;
  children: React.ReactNode;
}> = ({ variant = 'bronze', className = '', children }) => {
  const bg = variant === 'plaque' ? UI_PACK.ornaments.plaques.bannerLarge : UI_PACK.frames.headers[variant];
  return (
    <div className={`ui-header ui-px ${className}`} style={{ backgroundImage: `url(${bg})` }}>
      {children}
    </div>
  );
};

export const UiPanel: React.FC<{
  variant?: 'dark' | 'square' | 'nameplate';
  className?: string;
  children: React.ReactNode;
}> = ({ variant = 'dark', className = '', children }) => {
  const cls =
    variant === 'square'
      ? 'ui-panel ui-panel-square'
      : variant === 'nameplate'
        ? 'ui-panel ui-panel-nameplate'
        : 'ui-panel';
  return <div className={`${cls} ${className}`}>{children}</div>;
};

export const UiCard: React.FC<{
  variant?: 'medium' | 'thin' | 'ornate';
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}> = ({ variant = 'medium', className = '', onClick, children }) => {
  const cls = variant === 'thin' ? 'ui-card ui-card-thin' : variant === 'ornate' ? 'ui-card ui-card-ornate' : 'ui-card';
  return (
    <div className={`${cls} ${className}`} onClick={onClick}>
      {children}
    </div>
  );
};

export const UiButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'gold' | 'dark' | 'red' | 'back' | 'close';
  }
> = ({ variant = 'dark', className = '', children, ...rest }) => {
  if (variant === 'back' || variant === 'close') {
    const src = variant === 'back' ? UI_PACK.panelsButtons.buttonBack : UI_PACK.panelsButtons.buttonClose;
    return (
      <button type="button" className={`ui-icon-btn ${className}`} {...rest}>
        <img src={src} alt="" />
        {children}
      </button>
    );
  }
  const vCls = variant === 'gold' ? 'ui-btn-gold' : variant === 'red' ? 'ui-btn-red' : 'ui-btn-dark';
  return (
    <button type="button" className={`ui-btn ${vCls} ${className}`} {...rest}>
      {children}
    </button>
  );
};

export type SlotFrameKind =
  | { type: 'rarity'; rarity?: Rarity | null }
  | { type: 'square'; state: keyof typeof UI_PACK.frames.squareStates }
  | { type: 'ring'; state: keyof typeof UI_PACK.frames.ringStates };

export const UiSlot: React.FC<{
  frame: SlotFrameKind;
  size?: number;
  badge?: keyof typeof UI_PACK.status | null;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  children?: React.ReactNode;
}> = ({ frame, size = 56, badge = null, className = '', onClick, disabled, title, children }) => {
  const frameSrc =
    frame.type === 'rarity'
      ? rarityFrame(frame.rarity)
      : frame.type === 'square'
        ? UI_PACK.frames.squareStates[frame.state]
        : UI_PACK.frames.ringStates[frame.state];
  return (
    <button
      type="button"
      className={`ui-slot ${className}`}
      style={{ width: size, height: size }}
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      <img src={frameSrc} alt="" aria-hidden="true" className="ui-slot-frame" />
      <span className="ui-slot-inner">{children}</span>
      {badge && <img src={UI_PACK.status[badge]} alt="" aria-hidden="true" className="ui-slot-badge" />}
    </button>
  );
};

export const UiBadge: React.FC<{
  kind: keyof typeof UI_PACK.status;
  size?: number;
  className?: string;
}> = ({ kind, size = 16, className = '' }) => (
  <img
    src={UI_PACK.status[kind]}
    alt=""
    aria-hidden="true"
    className={`ui-px ${className}`}
    style={{ width: size, height: size, objectFit: 'contain' }}
  />
);

export const UiDivider: React.FC<{
  variant?: keyof typeof UI_PACK.ornaments.dividers;
  className?: string;
}> = ({ variant = 'ornateScroll', className = '' }) => (
  <img src={UI_PACK.ornaments.dividers[variant]} alt="" aria-hidden="true" className={`ui-divider ${className}`} />
);

export const UiToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    className="ui-toggle-btn"
    onClick={() => onChange(!checked)}
  >
    <img src={checked ? UI_PACK.controls.toggleOn : UI_PACK.controls.toggleOff} alt={checked ? 'On' : 'Off'} />
  </button>
);

export const UiCheckbox: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    className="ui-checkbox-btn"
    onClick={() => onChange(!checked)}
  >
    <img src={checked ? UI_PACK.controls.checkboxChecked : UI_PACK.controls.checkboxUnchecked} alt="" />
    {label && <span>{label}</span>}
  </button>
);

export const UiSlider: React.FC<{
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
  ariaLabel?: string;
}> = ({ value, min = 0, max = 1, step = 0.05, onChange, ariaLabel }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const pct = Math.max(0, Math.min(1, (value - min) / Math.max(1e-6, max - min)));
  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const raw = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const stepped = Math.round((min + raw * (max - min)) / step) * step;
    onChange(Number(Math.max(min, Math.min(max, stepped)).toFixed(4)));
  };
  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      className="ui-slider"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.buttons > 0) updateFromClientX(e.clientX);
      }}
    >
      <div className="ui-slider-track">
        <div className="ui-slider-fill" style={{ width: `${pct * 100}%` }} />
      </div>
      <img
        src={UI_PACK.controls.sliderHandle}
        alt=""
        aria-hidden="true"
        className="ui-slider-handle"
        style={{ left: `${pct * 100}%` }}
      />
    </div>
  );
};

export const UiInput: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { wrapClassName?: string }> = ({
  wrapClassName = '',
  ...rest
}) => (
  <div className={`ui-input-wrap ${wrapClassName}`}>
    <input {...rest} />
  </div>
);

export const UiTopBar: React.FC<{
  title?: string;
  onBack?: () => void;
  backLabel?: string;
  currencies: Partial<Record<CurrencyKey, number>>;
  rightSlot?: React.ReactNode;
}> = ({ title = 'Dreadspire', onBack, backLabel = 'Return to Campfire', currencies, rightSlot }) => (
  <header className="ui-topbar">
    <div className="ui-topbar-left">
      {onBack && <UiButton variant="back" onClick={onBack} title={backLabel} aria-label={backLabel} />}
      <span className="ui-topbar-title">{title}</span>
    </div>
    <div className="ui-currencies" aria-label="Currencies">
      {(Object.keys(currencies) as CurrencyKey[]).map((key) => {
        const val = currencies[key];
        if (val === undefined) return null;
        const meta = CURRENCY_ICONS[key];
        return (
          <span key={key} className="ui-currency-pill" title={meta.label}>
            <img src={meta.src} alt={meta.label} />
            <span>{val.toLocaleString()}</span>
          </span>
        );
      })}
      {rightSlot}
    </div>
  </header>
);
