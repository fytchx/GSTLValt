import React from 'react';
import { UITokens } from '../theme/tokens';

interface PerfOverlayProps {
  fps: number;
  frameMs: number;
  liveVfx: number;
  entities: number;
}

export const PerfOverlay: React.FC<PerfOverlayProps> = ({
  fps,
  frameMs,
  liveVfx,
  entities,
}) => {
  return (
    <div
      style={{
        position: 'absolute',
        right: 20,
        top: 108,
        width: 196,
        padding: '8px 12px',
        backgroundColor: 'rgba(10, 11, 15, 0.82)',
        border: `1px solid ${UITokens.BORDER}`,
        borderRadius: 8,
        pointerEvents: 'none',
        zIndex: 55,
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 700, color: UITokens.ACCENT }}>PERFORMANCE</div>
      <div style={{ fontSize: 15, fontWeight: 700, color: UITokens.TEXT, marginTop: 2 }}>
        {fps} FPS
      </div>
      <div style={{ fontSize: 12, color: UITokens.TEXT_MUTED }}>{frameMs.toFixed(1)} ms</div>
      <div style={{ fontSize: 12, color: UITokens.TEXT_MUTED }}>
        {liveVfx} fx / {entities} nodes
      </div>
    </div>
  );
};
