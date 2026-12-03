import React, { useRef, useState } from 'react';
import { evaluateJoystick, type JoystickEvaluation } from '../engine/joystickMath';
import { UITokens } from '../theme/tokens';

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

  const ZONE_W = 314;
  const ZONE_H = 448;
  // Resting center sits comfortably in lower-left console below the vitals bar (y=832+256=1088)
  const defaultCenter = { x: 148, y: 256 };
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

  const maxOffset = Math.max(44, baseRadius * 0.86);
  const knobRadius = Math.max(22, baseRadius * 0.41);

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
      x: Math.max(28, Math.min(ZONE_W - 28, raw.x)),
      y: Math.max(72, Math.min(ZONE_H - 28, raw.y)),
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

    // Drag-follow within non-interactive console zone (may hover over display-only vitals strip)
    if (dist > maxOffset && dist > 0.001) {
      const clampedDx = (dx / dist) * maxOffset;
      const clampedDy = (dy / dist) * maxOffset;
      nextBase = {
        x: Math.max(28, Math.min(ZONE_W - 28, pos.x - clampedDx)),
        y: Math.max(28, Math.min(ZONE_H - 28, pos.y - clampedDy)),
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
        left: side === 'left' ? 0 : 406,
        top: 832,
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
        <path
          d={`M ${center.x} ${center.y} L ${center.x - Math.sin((55 * Math.PI) / 180) * baseRadius} ${
            center.y - Math.cos((55 * Math.PI) / 180) * baseRadius
          } A ${baseRadius} ${baseRadius} 0 0 1 ${
            center.x + Math.sin((55 * Math.PI) / 180) * baseRadius
          } ${center.y - Math.cos((55 * Math.PI) / 180) * baseRadius} Z`}
          fill={evalState.jumpHeld ? 'rgba(217, 153, 71, 0.26)' : 'rgba(120, 130, 160, 0.08)'}
        />

        <circle
          cx={center.x}
          cy={center.y}
          r={baseRadius}
          fill="rgba(36, 38, 48, 0.56)"
          stroke={evalState.jumpHeld ? UITokens.ACCENT : 'rgba(115, 122, 140, 0.78)'}
          strokeWidth={2}
        />

        <circle
          cx={center.x}
          cy={center.y}
          r={maxOffset * fullSpeedAt}
          fill="none"
          stroke="rgba(217, 153, 71, 0.45)"
          strokeWidth={1.2}
          strokeDasharray="3 3"
        />

        <circle
          cx={center.x}
          cy={center.y}
          r={maxOffset}
          fill="none"
          stroke="rgba(115, 122, 140, 0.35)"
          strokeWidth={1}
        />

        <text
          x={center.x}
          y={center.y - baseRadius + 16}
          textAnchor="middle"
          fill={evalState.jumpHeld ? UITokens.ACCENT : 'rgba(200, 208, 224, 0.5)'}
          fontSize="11"
          fontWeight="700"
        >
          JUMP
        </text>
        <text
          x={center.x}
          y={center.y + baseRadius - 8}
          textAnchor="middle"
          fill={evalState.dropHeld ? UITokens.ACCENT : 'rgba(200, 208, 224, 0.4)'}
          fontSize="10"
          fontWeight="700"
        >
          DROP
        </text>

        <circle
          cx={knob.x}
          cy={knob.y}
          r={knobRadius}
          fill={active ? 'rgba(217, 153, 71, 0.82)' : 'rgba(158, 168, 189, 0.86)'}
          stroke="rgba(20, 22, 28, 0.92)"
          strokeWidth={2}
        />
      </svg>
    </div>
  );
};
