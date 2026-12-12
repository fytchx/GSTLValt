// UI pack v2 primitives (Gemini drop 12-09, scripts/art/import_ui_v2.py).
// Thin 9-slice frames, paging instead of scrolling, sheets and popovers.

import React, { useEffect, useState } from 'react';
import type { Rarity } from '../data/index';
import { UI_V2, type V2Key } from './uiV2.gen';

const cls = (key: V2Key) => 'v2-' + key.replace(/_/g, '-');

/** A box drawn with one v2 frame (9-slice when the manifest gives insets). */
export const V2Frame: React.FC<{
  frame: V2Key;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  children?: React.ReactNode;
}> = ({ frame, className = '', style, onClick, children }) => (
  <div className={`${cls(frame)} ${className}`} style={style} onClick={onClick}>
    {children}
  </div>
);

type BtnTone = 'gold' | 'dark' | 'red';
/** Standard v2 button: wide or small, gold/dark/red; disabled swaps to the disabled art. */
export const V2Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: BtnTone; size?: 'wide' | 'small' }
> = ({ tone = 'dark', size = 'small', className = '', disabled, children, ...rest }) => {
  const key = `btn_${size}_${disabled ? 'disabled' : tone}` as V2Key;
  return (
    <button type="button" className={`v2-btn ${cls(key)} ${className}`} disabled={disabled} {...rest}>
      {children}
    </button>
  );
};

/** Round icon socket button (settings, sort, close, reforge). */
export const V2IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string; glyph?: string }> = ({
  icon,
  glyph,
  className = '',
  ...rest
}) => (
  <button type="button" className={`v2-iconbtn v2-btn-icon-round ${className}`} {...rest}>
    {icon ? <img src={icon} alt="" draggable={false} /> : <span>{glyph}</span>}
  </button>
);

/** Segmented sub-tabs using the tab pill art. */
export function V2Tabs<T extends string>({ value, options, onChange }: { value: T; options: [T, string, string?][]; onChange: (v: T) => void }) {
  return (
    <div className="v2-tabs" role="tablist">
      {options.map(([id, label, icon]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={id === value}
          className={`v2-tab ${id === value ? 'v2-tab-pill-on on' : 'v2-tab-pill-off'}`}
          onClick={() => onChange(id)}
        >
          {icon && <img src={icon} alt="" aria-hidden="true" className="v2-tab-icon" />}
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

/** Page arrows + dots. Renders nothing when there is one page. */
export const V2Pager: React.FC<{ page: number; pages: number; onPage: (p: number) => void; className?: string }> = ({
  page,
  pages,
  onPage,
  className = '',
}) => {
  if (pages <= 1) return null;
  return (
    <div className={`v2-pager ${className}`}>
      <button type="button" className="v2-pager-arrow v2-page-arrow-left" aria-label="Previous page" disabled={page <= 0} onClick={() => onPage(page - 1)} />
      <div className="v2-pager-dots">
        {Array.from({ length: pages }, (_, i) => (
          <button key={i} type="button" aria-label={`Page ${i + 1}`} className={i === page ? 'v2-page-dot-on' : 'v2-page-dot-off'} onClick={() => onPage(i)} />
        ))}
      </div>
      <button type="button" className="v2-pager-arrow v2-page-arrow-right" aria-label="Next page" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} />
    </div>
  );
};

/** Page state that clamps when the list shrinks. */
export function usePaged<T>(items: T[], perPage: number) {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (page > pages - 1) setPage(pages - 1);
  }, [page, pages]);
  const p = Math.min(page, pages - 1);
  return { page: p, pages, setPage, slice: items.slice(p * perPage, p * perPage + perPage) };
}

/** Bottom sheet over the current screen (tap outside to close). */
export const V2Sheet: React.FC<{ open: boolean; onClose: () => void; title?: string; className?: string; children: React.ReactNode }> = ({
  open,
  onClose,
  title,
  className = '',
  children,
}) => {
  if (!open) return null;
  return (
    <div className="v2-sheet-backdrop" onClick={onClose}>
      <div className={`v2-sheet v2-frame-sheet-bottom ${className}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="v2-sheet-handle" aria-label="Close" onClick={onClose} />
        {title && <div className="v2-sheet-title">{title}</div>}
        <div className="v2-sheet-body">{children}</div>
      </div>
    </div>
  );
};

/** Centered popover for inspect/details (tap outside to close). */
export const V2Popover: React.FC<{ open: boolean; onClose: () => void; className?: string; children: React.ReactNode }> = ({
  open,
  onClose,
  className = '',
  children,
}) => {
  if (!open) return null;
  return (
    <div className="v2-pop-backdrop" onClick={onClose}>
      <div className={`v2-pop v2-frame-popover ${className}`} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
};

/** Bag / list item square with rarity frame and optional level badge. */
export const V2ItemSquare: React.FC<{
  rarity?: Rarity | null;
  selected?: boolean;
  badge?: string | number;
  check?: boolean;
  onClick?: () => void;
  title?: string;
  children?: React.ReactNode;
}> = ({ rarity, selected, badge, check, onClick, title, children }) => {
  const key = (selected ? 'frame_item_sq_selected' : `frame_item_sq_${rarity ?? 'empty'}`) as V2Key;
  return (
    <button type="button" className={`v2-isq ${cls(key)}`} onClick={onClick} disabled={!onClick} title={title}>
      <span className="v2-isq-in">{children}</span>
      {badge !== undefined && badge !== '' && <span className="v2-isq-badge">{badge}</span>}
      {check && <span className="v2-isq-check">✓</span>}
    </button>
  );
};

/** Skull-topped equipment slot with name plaque. */
export const V2SkullSlot: React.FC<{
  rarity?: Rarity | null;
  label: string;
  selected?: boolean;
  locked?: boolean;
  badge?: string | number;
  onClick?: () => void;
  children?: React.ReactNode;
}> = ({ rarity, label, selected, locked, badge, onClick, children }) => (
  <button
    type="button"
    className={`v2-skull ${cls(`frame_slot_skull_${rarity ?? 'empty'}` as V2Key)}${selected ? ' sel' : ''}${locked ? ' locked' : ''}`}
    onClick={onClick}
    disabled={!onClick}
    title={label}
  >
    <span className="v2-skull-in">{children}</span>
    {badge !== undefined && badge !== '' && <span className="v2-skull-badge">{badge}</span>}
    <span className="v2-skull-lbl">{label}</span>
  </button>
);

export { UI_V2 };
