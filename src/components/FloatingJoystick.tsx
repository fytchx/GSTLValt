import React, { useRef, useState } from 'react';
import { evaluateJoystick, type JoystickEvaluation } from '../engine/joystickMath';

interface FloatingJoystickProps {
  baseRadius: number;
  fullSpeedAt: number;
  opacity: number;
  side: 'left' | 'right';
  scaleFactor: number;
  onChange: (evalResult: JoystickEvaluation, active: boolean) => void;
  onJumpTrigger: () => void;
  onDropTrigger: () => void;
}

export const FloatingJoystick: React.FC<FloatingJoystickProps> = ({
  baseRadius,
  fullSpeedAt,
  opacity,
  side,
  scaleFactor,
  onChange,
  onJumpTrigger,
  onDropTrigger,
}) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const wasJumpHeldRef = useRef(false);
  const wasDropHeldRef = useRef(false);

  // Left side below the top HUD strip inside 1080x2340 portrait deck
  const ZONE_W = 472;
  const ZONE_H = 768;
  // Scale joystick ring up cleanly for 1080px phone deck while honoring user radius slider
  const displayRadius = Math.max(124, Math.min(206, baseRadius * 1.82));
  const defaultCenter = { x: 242, y: 404 };
  const baseCenterRef = useRef(defaultCenter);
  const [active, setActive] = useState(false);
  const [baseCenter, setBaseCenter] = useState(defaultCenter);
  const [knobCenter, setKnobCenter] = useState(defaultCenter);
  const [evalState, setEvalState] = useState<JoystickEvaluation>({
    axisX: 0,
    rawX: 0,
    rawY: 0,
    jumpHeld: false,
    dropHeld: false,
  });

  const maxOffset = Math.max(82, displayRadius * 0.84);
  const knobRadius = Math.max(44, displayRadius * 0.36);

  const toLocal = (clientX: number, clientY: number) => {
    const rect = zoneRef.current?.getBoundingClientRect();
    if (!rect) return defaultCenter;
    const inv = scaleFactor > 0 ? 1 / scaleFactor : 1;
    return {
      x: (clientX - rect.left) * inv,
      y: (clientY - rect.top) * inv,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    const raw = toLocal(e.clientX, e.clientY);
    const pos = {
      x: Math.max(64, Math.min(ZONE_W - 64, raw.x)),
      y: Math.max(64, Math.min(ZONE_H - 64, raw.y)),
    };
    baseCenterRef.current = pos;
    setActive(true);
    setBaseCenter(pos);
    setKnobCenter(pos);
    wasJumpHeldRef.current = false;
    wasDropHeldRef.current = false;
    const zero: JoystickEvaluation = {
      axisX: 0,
      rawX: 0,
      rawY: 0,
      jumpHeld: false,
      dropHeld: false,
    };
    setEvalState(zero);
    onChange(zero, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const pos = toLocal(e.clientX, e.clientY);
    let nextBase = baseCenterRef.current;
    let dx = pos.x - nextBase.x;
    let dy = pos.y - nextBase.y;
    const dist = Math.hypot(dx, dy);

    if (dist > maxOffset && dist > 0.001) {
      const clampedDx = (dx / dist) * maxOffset;
      const clampedDy = (dy / dist) * maxOffset;
      nextBase = {
        x: Math.max(64, Math.min(ZONE_W - 64, pos.x - clampedDx)),
        y: Math.max(64, Math.min(ZONE_H - 64, pos.y - clampedDy)),
      };
      dx = pos.x - nextBase.x;
      dy = pos.y - nextBase.y;
      baseCenterRef.current = nextBase;
      setBaseCenter(nextBase);
    }

    const clampedDist = Math.hypot(dx, dy);
    const kx = clampedDist > maxOffset ? nextBase.x + (dx / clampedDist) * maxOffset : pos.x;
    const ky = clampedDist > maxOffset ? nextBase.y + (dy / clampedDist) * maxOffset : pos.y;
    setKnobCenter({ x: kx, y: ky });

    const ev = evaluateJoystick(dx, dy, maxOffset, fullSpeedAt);
    setEvalState(ev);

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
    baseCenterRef.current = defaultCenter;
    setActive(false);
    setBaseCenter(defaultCenter);
    setKnobCenter(defaultCenter);
    wasJumpHeldRef.current = false;
    wasDropHeldRef.current = false;
    const zero: JoystickEvaluation = {
      axisX: 0,
      rawX: 0,
      rawY: 0,
      jumpHeld: false,
      dropHeld: false,
    };
    setEvalState(zero);
    onChange(zero, false);
  };

  const center = active ? baseCenter : defaultCenter;
  const knob = active ? knobCenter : defaultCenter;

  return (
    <div
      ref={zoneRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{
        position: 'absolute',
        left: side === 'left' ? 14 : 594,
        top: 1554,
        width: ZONE_W,
        height: ZONE_H,
        zIndex: 20,
        touchAction: 'none',
        userSelect: 'none',
        opacity,
        cursor: 'pointer',
      }}
      aria-label="Floating Movement Joystick"
    >
      <svg width={ZONE_W} height={ZONE_H} style={{ display: 'block', pointerEvents: 'none' }}>
        {/* Soft translucent inner disc (~35% opacity, no hard borders) */}
        <circle
          cx={center.x}
          cy={center.y}
          r={displayRadius}
          fill="rgba(168, 128, 76, 0.14)"
          stroke={evalState.jumpHeld ? 'rgba(217, 153, 71, 0.48)' : 'rgba(184, 138, 82, 0.35)'}
          strokeWidth={3}
        />

        {/* Soft inner concentric disc */}
        <circle
          cx={center.x}
          cy={center.y}
          r={displayRadius * 0.62}
          fill="rgba(168, 128, 76, 0.08)"
          stroke="rgba(184, 138, 82, 0.18)"
          strokeWidth={1.5}
        />

        {/* Soft translucent thumb knob */}
        <circle
          cx={knob.x}
          cy={knob.y}
          r={knobRadius}
          fill={active ? 'rgba(217, 153, 71, 0.42)' : 'rgba(176, 134, 78, 0.28)'}
          stroke={active ? 'rgba(217, 153, 71, 0.65)' : 'rgba(184, 138, 82, 0.38)'}
          strokeWidth={2}
        />
      </svg>
    </div>
  );
};
