import React, { useEffect, useRef } from 'react';
import { evaluateJoystick, type JoystickEvaluation } from '../engine/joystickMath';

interface FloatingJoystickProps {
  baseRadius: number;
  fullSpeedAt: number;
  deadzone: number;
  padSizeScale: number;
  opacity: number;
  haptics: boolean;
  onChange: (evalResult: JoystickEvaluation, active: boolean) => void;
  onJumpTrigger: () => void;
  onDropTrigger: () => void;
}

export const FloatingJoystick: React.FC<FloatingJoystickProps> = ({
  baseRadius,
  fullSpeedAt,
  deadzone,
  padSizeScale,
  opacity,
  haptics,
  onChange,
  onJumpTrigger,
  onDropTrigger,
}) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const outerRef = useRef<SVGCircleElement | null>(null);
  const innerRef = useRef<SVGCircleElement | null>(null);
  const knobRef = useRef<SVGCircleElement | null>(null);

  const sizeRef = useRef({ w: 168, h: 210 });
  const pointerIdRef = useRef<number | null>(null);
  const baseCenterRef = useRef({ x: 84, y: 112 });
  const wasJumpHeldRef = useRef(false);
  const wasDropHeldRef = useRef(false);

  // True CSS pixel display radius scaled cleanly for 360x780 thumbs (~42..76px)
  const displayRadius = Math.max(42, Math.min(76, baseRadius * 0.72 * padSizeScale));
  const maxOffset = Math.max(30, displayRadius * 0.84);
  const knobRadius = Math.max(18, displayRadius * 0.38);

  const syncCircles = (
    cx: number,
    cy: number,
    kx: number,
    ky: number,
    active: boolean,
    jumpHeld: boolean,
  ) => {
    outerRef.current?.setAttribute('cx', cx.toFixed(1));
    outerRef.current?.setAttribute('cy', cy.toFixed(1));
    outerRef.current?.setAttribute(
      'stroke',
      jumpHeld ? 'rgba(217, 153, 71, 0.72)' : 'rgba(184, 138, 82, 0.42)',
    );
    innerRef.current?.setAttribute('cx', cx.toFixed(1));
    innerRef.current?.setAttribute('cy', cy.toFixed(1));
    knobRef.current?.setAttribute('cx', kx.toFixed(1));
    knobRef.current?.setAttribute('cy', ky.toFixed(1));
    knobRef.current?.setAttribute(
      'fill',
      active ? 'rgba(217, 153, 71, 0.48)' : 'rgba(176, 134, 78, 0.30)',
    );
  };

  useEffect(() => {
    const el = zoneRef.current;
    if (!el) return;
    const syncSize = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 10 && r.height > 10) {
        sizeRef.current = { w: r.width, h: r.height };
        if (pointerIdRef.current === null) {
          const def = { x: r.width * 0.5, y: r.height * 0.54 };
          baseCenterRef.current = def;
          syncCircles(def.x, def.y, def.x, def.y, false, false);
        }
      }
    };
    syncSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [displayRadius]);

  const toLocal = (clientX: number, clientY: number) => {
    const rect = zoneRef.current?.getBoundingClientRect();
    if (!rect) return { x: sizeRef.current.w * 0.5, y: sizeRef.current.h * 0.54 };
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    const raw = toLocal(e.clientX, e.clientY);
    const pad = Math.min(28, sizeRef.current.w * 0.2);
    const pos = {
      x: Math.max(pad, Math.min(sizeRef.current.w - pad, raw.x)),
      y: Math.max(pad, Math.min(sizeRef.current.h - pad, raw.y)),
    };
    baseCenterRef.current = pos;
    wasJumpHeldRef.current = false;
    wasDropHeldRef.current = false;
    syncCircles(pos.x, pos.y, pos.x, pos.y, true, false);
    if (haptics && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore
      }
    }
    onChange({ axisX: 0, rawX: 0, rawY: 0, jumpHeld: false, dropHeld: false }, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const pos = toLocal(e.clientX, e.clientY);
    let nextBase = baseCenterRef.current;
    let dx = pos.x - nextBase.x;
    let dy = pos.y - nextBase.y;
    const dist = Math.hypot(dx, dy);
    const pad = Math.min(28, sizeRef.current.w * 0.2);

    if (dist > maxOffset && dist > 0.001) {
      const clampedDx = (dx / dist) * maxOffset;
      const clampedDy = (dy / dist) * maxOffset;
      nextBase = {
        x: Math.max(pad, Math.min(sizeRef.current.w - pad, pos.x - clampedDx)),
        y: Math.max(pad, Math.min(sizeRef.current.h - pad, pos.y - clampedDy)),
      };
      dx = pos.x - nextBase.x;
      dy = pos.y - nextBase.y;
      baseCenterRef.current = nextBase;
    }

    const clampedDist = Math.hypot(dx, dy);
    const kx = clampedDist > maxOffset ? nextBase.x + (dx / clampedDist) * maxOffset : pos.x;
    const ky = clampedDist > maxOffset ? nextBase.y + (dy / clampedDist) * maxOffset : pos.y;

    const ev = evaluateJoystick(dx, dy, maxOffset, fullSpeedAt, deadzone);
    syncCircles(nextBase.x, nextBase.y, kx, ky, true, ev.jumpHeld);

    if (ev.jumpHeld && !wasJumpHeldRef.current) {
      onJumpTrigger();
    }
    if (ev.dropHeld && !wasDropHeldRef.current) {
      onDropTrigger();
    }
    wasJumpHeldRef.current = ev.jumpHeld;
    wasDropHeldRef.current = ev.dropHeld;
    onChange(ev, true);
  };

  const endDrag = () => {
    pointerIdRef.current = null;
    const def = { x: sizeRef.current.w * 0.5, y: sizeRef.current.h * 0.54 };
    baseCenterRef.current = def;
    wasJumpHeldRef.current = false;
    wasDropHeldRef.current = false;
    syncCircles(def.x, def.y, def.x, def.y, false, false);
    onChange({ axisX: 0, rawX: 0, rawY: 0, jumpHeld: false, dropHeld: false }, false);
  };

  return (
    <div
      ref={zoneRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 150,
        touchAction: 'none',
        userSelect: 'none',
        opacity,
        cursor: 'pointer',
      }}
      aria-label="Floating Movement Joystick"
    >
      <svg
        width="100%"
        height="100%"
        style={{ display: 'block', pointerEvents: 'none', overflow: 'visible' }}
      >
        <circle
          ref={outerRef}
          cx={84}
          cy={112}
          r={displayRadius}
          fill="rgba(168, 128, 76, 0.14)"
          stroke="rgba(184, 138, 82, 0.42)"
          strokeWidth={2}
        />
        <circle
          ref={innerRef}
          cx={84}
          cy={112}
          r={displayRadius * 0.62}
          fill="rgba(168, 128, 76, 0.08)"
          stroke="rgba(184, 138, 82, 0.22)"
          strokeWidth={1.2}
        />
        <circle
          ref={knobRef}
          cx={84}
          cy={112}
          r={knobRadius}
          fill="rgba(176, 134, 78, 0.30)"
          stroke="rgba(217, 153, 71, 0.55)"
          strokeWidth={1.8}
        />
      </svg>
    </div>
  );
};
