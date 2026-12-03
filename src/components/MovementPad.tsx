import React, { useRef, useState } from 'react';
import { UITokens } from '../theme/tokens';

interface MovementPadProps {
  padSizeScale: number;
  opacity: number;
  haptics: boolean;
  onChange: (axisX: number, jumpHeld: boolean, active: boolean) => void;
  onJumpTrigger: () => void;
  onDropTrigger: () => void;
}

const ARROWS = ['↖', '↑', '↗', '←', '', '→', '↙', '↓', '↘'];

export const MovementPad: React.FC<MovementPadProps> = ({
  padSizeScale,
  opacity,
  haptics,
  onChange,
  onJumpTrigger,
  onDropTrigger,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [region, setRegion] = useState<[number, number]>([1, 1]);
  const regionRef = useRef<[number, number]>([1, 1]);

  // Ensure each 3x3 cell stays comfortably >= 44px on mobile
  const size = Math.max(134, Math.min(184, Math.round(144 * padSizeScale)));

  const cellAt = (clientX: number, clientY: number): [number, number] | null => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return null;
    const lx = clientX - rect.left;
    const ly = clientY - rect.top;
    if (lx < 0 || ly < 0 || lx > rect.width || ly > rect.height) return null;
    const cx = Math.max(0, Math.min(2, Math.floor(lx / (rect.width / 3))));
    const cy = Math.max(0, Math.min(2, Math.floor(ly / (rect.height / 3))));
    return [cx, cy];
  };

  const applyCell = (next: [number, number]) => {
    const [px, py] = regionRef.current;
    if (next[0] === px && next[1] === py) return;
    const wasUp = py === 0;
    regionRef.current = next;
    setRegion(next);
    const axis = next[0] - 1;
    const jumpHeld = next[1] === 0;
    if (next[1] === 0 && !wasUp) onJumpTrigger();
    if (next[1] === 2) onDropTrigger();
    if (haptics && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore
      }
    }
    onChange(axis, jumpHeld, true);
  };

  const release = () => {
    pointerIdRef.current = null;
    regionRef.current = [1, 1];
    setRegion([1, 1]);
    onChange(0, false, false);
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        ref={ref}
        onPointerDown={(e) => {
          if (pointerIdRef.current !== null) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          pointerIdRef.current = e.pointerId;
          const c = cellAt(e.clientX, e.clientY);
          if (c) applyCell(c);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          const c = cellAt(e.clientX, e.clientY);
          if (c) applyCell(c);
          else release();
        }}
        onPointerUp={release}
        onPointerCancel={release}
        style={{
          width: size,
          height: size,
          opacity,
          backgroundColor: 'rgba(10, 13, 18, 0.42)',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gridTemplateRows: 'repeat(3, 1fr)',
          border: '1.5px solid rgba(184, 138, 82, 0.36)',
          borderRadius: 10,
          touchAction: 'none',
          userSelect: 'none',
          cursor: 'pointer',
          overflow: 'hidden',
        }}
        aria-label="Eight-way Movement Pad"
      >
        {ARROWS.map((arrow, idx) => {
          const cx = idx % 3;
          const cy = Math.floor(idx / 3);
          const isActive = region[0] === cx && region[1] === cy && !(cx === 1 && cy === 1);
          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRight: cx < 2 ? '1px solid rgba(158, 173, 209, 0.22)' : 'none',
                borderBottom: cy < 2 ? '1px solid rgba(158, 173, 209, 0.22)' : 'none',
                backgroundColor: isActive ? 'rgba(217, 153, 71, 0.30)' : 'transparent',
                color: isActive ? UITokens.ACCENT : 'rgba(204, 214, 235, 0.65)',
                fontSize: 16,
                fontWeight: 700,
                pointerEvents: 'none',
              }}
            >
              {arrow}
            </div>
          );
        })}
      </div>
    </div>
  );
};
