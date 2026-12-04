import React from 'react';
import { UITokens } from '../theme/tokens';

interface OrnateModalFrameProps {
  children: React.ReactNode;
  zIndex?: number;
  inset?: number;
  padding?: string | number;
  gap?: number;
  borderColor?: string;
  backgroundColor?: string;
  role?: string;
  ariaLabel?: string;
}

export const OrnateModalFrame: React.FC<OrnateModalFrameProps> = ({
  children,
  zIndex = 55,
  inset = 8,
  padding = 12,
  gap = 10,
  borderColor = '#8d682a',
  backgroundColor = '#111218',
  role,
  ariaLabel,
}) => {
  const cornerStyle: React.CSSProperties = {
    position: 'absolute',
    width: 22,
    height: 22,
    pointerEvents: 'none',
    zIndex: 4,
  };

  return (
    <div
      role={role}
      aria-label={ariaLabel}
      style={{
        position: 'absolute',
        inset,
        backgroundColor,
        border: `1.5px solid ${borderColor}`,
        borderRadius: 8,
        padding,
        zIndex,
        display: 'flex',
        flexDirection: 'column',
        gap,
        color: UITokens.TEXT,
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.92)',
      }}
    >
      <img
        src="/assets/ui/borders/corner-ornate.svg"
        alt=""
        aria-hidden="true"
        style={{ ...cornerStyle, top: -2, left: -2 }}
      />
      <img
        src="/assets/ui/borders/corner-ornate.svg"
        alt=""
        aria-hidden="true"
        style={{ ...cornerStyle, top: -2, right: -2, transform: 'scaleX(-1)' }}
      />
      <img
        src="/assets/ui/borders/corner-ornate.svg"
        alt=""
        aria-hidden="true"
        style={{ ...cornerStyle, bottom: -2, left: -2, transform: 'scaleY(-1)' }}
      />
      <img
        src="/assets/ui/borders/corner-ornate.svg"
        alt=""
        aria-hidden="true"
        style={{ ...cornerStyle, bottom: -2, right: -2, transform: 'scale(-1, -1)' }}
      />
      {children}
    </div>
  );
};

export const OrnateHeaderPlaque: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ children, style }) => (
  <div
    style={{
      position: 'relative',
      minHeight: 40,
      padding: '4px 16px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      flex: 1,
      minWidth: 0,
      ...style,
    }}
  >
    <img
      src="/assets/ui/utility/header-plaque.svg"
      alt=""
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'fill',
        pointerEvents: 'none',
      }}
    />
    <div
      style={{
        position: 'relative',
        zIndex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        minWidth: 0,
      }}
    >
      {children}
    </div>
  </div>
);

export const OrnateDivider: React.FC<{ style?: React.CSSProperties }> = ({ style }) => (
  <img
    src="/assets/ui/borders/divider-ornate.svg"
    alt=""
    aria-hidden="true"
    style={{
      width: '100%',
      height: 12,
      objectFit: 'fill',
      display: 'block',
      pointerEvents: 'none',
      flexShrink: 0,
      ...style,
    }}
  />
);

export const OrnateTabButton: React.FC<{
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ selected, onClick, children, style }) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      position: 'relative',
      minHeight: UITokens.TOUCH_MIN,
      padding: '0 6px',
      border: 'none',
      backgroundColor: 'transparent',
      color: selected ? '#f2cf7c' : UITokens.TEXT_MUTED,
      fontSize: UITokens.FONT_SMALL,
      fontWeight: 700,
      whiteSpace: 'nowrap',
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      ...style,
    }}
  >
    <img
      src={selected ? '/assets/ui/buttons/tab-selected.svg' : '/assets/ui/buttons/tab-default.svg'}
      alt=""
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'fill',
        pointerEvents: 'none',
      }}
    />
    <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {children}
    </span>
  </button>
);

export const OrnateButton: React.FC<{
  variant?: 'primary' | 'secondary';
  active?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  ariaLabel?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({
  variant = 'secondary',
  active = false,
  onClick,
  disabled,
  ariaLabel,
  children,
  style,
}) => {
  const bg =
    variant === 'primary'
      ? active
        ? '/assets/ui/buttons/button-primary-active.svg'
        : '/assets/ui/buttons/button-primary.svg'
      : active
        ? '/assets/ui/buttons/button-secondary-active.svg'
        : '/assets/ui/buttons/button-secondary.svg';

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
      style={{
        position: 'relative',
        minHeight: UITokens.TOUCH_MIN,
        padding: '0 12px',
        border: 'none',
        backgroundColor: 'transparent',
        color: variant === 'primary' || active ? '#f2cf7c' : UITokens.TEXT,
        fontSize: UITokens.FONT_BODY,
        fontWeight: 700,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.55 : 1,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        ...style,
      }}
    >
      <img
        src={bg}
        alt=""
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'fill',
          pointerEvents: 'none',
        }}
      />
      <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        {children}
      </span>
    </button>
  );
};

export const OrnateCloseButton: React.FC<{
  onClick: () => void;
  ariaLabel: string;
}> = ({ onClick, ariaLabel }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={ariaLabel}
    style={{
      minWidth: UITokens.TOUCH_MIN,
      width: UITokens.TOUCH_MIN,
      minHeight: UITokens.TOUCH_MIN,
      height: UITokens.TOUCH_MIN,
      padding: 0,
      borderRadius: 4,
      backgroundColor: '#17181f',
      backgroundImage: 'linear-gradient(180deg, #252730 0%, #121318 100%)',
      border: '1.5px solid #9b7335',
      boxShadow: 'inset 0 1px 0 rgba(235, 208, 136, 0.25), 0 2px 6px rgba(0, 0, 0, 0.7)',
      color: '#f2cf7c',
      fontSize: 17,
      fontWeight: 800,
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    }}
  >
    ✕
  </button>
);

export const OrnateSlotTile: React.FC<{
  selected?: boolean;
  size?: number;
  accentBorder?: string;
  children: React.ReactNode;
}> = ({ selected = false, size = 36, accentBorder, children }) => (
  <div
    style={{
      position: 'relative',
      width: size,
      height: size,
      flexShrink: 0,
      backgroundImage: `url(${
        selected
          ? '/assets/ui/utility/inventory-slot-selected.svg'
          : '/assets/ui/utility/inventory-slot.svg'
      })`,
      backgroundSize: '100% 100%',
      backgroundRepeat: 'no-repeat',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: accentBorder ? `inset 0 0 0 1px ${accentBorder}99` : undefined,
      borderRadius: 3,
    }}
  >
    {children}
  </div>
);
