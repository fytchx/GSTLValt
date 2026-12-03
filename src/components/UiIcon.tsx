import React from 'react';
import { UI_STENCIL_ICONS, type StencilSheetIconKey, type UiIconName } from '../data/uiIconCatalog';

interface UiIconProps {
  name: UiIconName;
  size?: number;
  color?: string;
  label?: string;
  style?: React.CSSProperties;
}

function isSheetKey(name: UiIconName): name is StencilSheetIconKey {
  return name in UI_STENCIL_ICONS;
}

export const UiIcon: React.FC<UiIconProps> = ({
  name,
  size = 18,
  color = 'currentColor',
  label,
  style,
}) => {
  if (isSheetKey(name)) {
    const src = UI_STENCIL_ICONS[name];
    return (
      <span
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        style={{
          display: 'inline-block',
          width: size,
          height: size,
          flexShrink: 0,
          backgroundColor: color,
          WebkitMaskImage: `url(${src})`,
          maskImage: `url(${src})`,
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskPosition: 'center',
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
          pointerEvents: 'none',
          ...style,
        }}
      />
    );
  }

  // Matching bold solid-stencil inline SVG glyphs for auxiliary status & inventory actions
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ display: 'inline-block', flexShrink: 0, pointerEvents: 'none', ...style }}
    >
      {name === 'interrupt' && (
        <path d="M4 18.6L18.6 4l1.4 1.4L5.4 20 4 18.6zM6.5 7.5A6.5 6.5 0 0 1 16.2 6l-2.1 2.1A3.6 3.6 0 0 0 8.1 14L6 16.1a6.5 6.5 0 0 1 .5-8.6zm11 9A6.5 6.5 0 0 1 7.8 18l2.1-2.1a3.6 3.6 0 0 0 6-5.9L18 7.9a6.5 6.5 0 0 1-.5 8.6z" />
      )}
      {name === 'daze' && (
        <path d="M12 3a9 9 0 1 0 8.5 11.9l-2.8-.9A6 6 0 1 1 12 6c1.8 0 3.4.8 4.5 2L14 10h7V3l-2.4 2.4A8.9 8.9 0 0 0 12 3z" />
      )}
      {name === 'salvage' && (
        <path d="M14.5 3.5l6 6-2.2 2.2-1.9-1.9-7.8 7.8-2.8-2.8 7.8-7.8-1.9-1.9 2.8-1.6zM3.5 17.5l3 3-1.4 1.4-3-3 1.4-1.4zm11.2-2.2l4.8 4.8-2.1 2.1-4.8-4.8 2.1-2.1z" />
      )}
      {name === 'sort' && (
        <path d="M3 6h18v2.6H3V6zm3 5h12v2.6H6V11zm3 5h6v2.6H9V16z" />
      )}
      {name === 'compare' && (
        <path d="M7 4l-4 4 4 4V9h7V7H7V4zm10 8v3h-7v2h7v3l4-4-4-4z" />
      )}
      {name === 'skull' && (
        <path d="M12 2.5c-4.7 0-8.2 3.3-8.2 7.6 0 2.5 1.2 4.6 3.2 5.9V19h10v-3c2-1.3 3.2-3.4 3.2-5.9C20.2 5.8 16.7 2.5 12 2.5zm-3.2 9.4a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4zm6.4 0a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4zM9 20.5h6v1.8H9v-1.8z" />
      )}
      {name === 'gold' && (
        <path d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm0 3.2a6.3 6.3 0 1 1 0 12.6 6.3 6.3 0 0 1 0-12.6zm-1.2 2.8v7h2.4v-7h-2.4z" />
      )}
    </svg>
  );
};
