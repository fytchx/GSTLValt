import React from 'react';
import { UITokens } from '../theme/tokens';

interface PerfOverlayProps {
  fps: number;
  frameMs: number;
  liveVfx: number;
  entities: number;
  hudRendersPerSec: number;
  /** Average sim step time per frame (ms). */
  simMs?: number;
  /** Average canvas render time per frame (ms). */
  renderMs?: number;
}

export const PerfOverlay: React.FC<PerfOverlayProps> = ({
  fps,
  frameMs,
  liveVfx,
  entities,
  hudRendersPerSec,
  simMs = 0,
  renderMs = 0,
}) => {
  return (
    <div
      style={{
        position: 'absolute',
        right: 8,
        top: 64,
        minWidth: 132,
        padding: '8px 10px',
        backgroundColor: 'rgba(10, 11, 15, 0.86)',
        border: `1px solid ${UITokens.BORDER}`,
        borderRadius: 8,
        pointerEvents: 'none',
        zIndex: 52,
      }}
    >
      <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 800, color: UITokens.ACCENT }}>
        PERF
      </div>
      <div className="dstlv-mono" style={{ fontSize: UITokens.FONT_LG, fontWeight: 800, color: UITokens.TEXT, marginTop: 2 }}>
        {fps} FPS
      </div>
      <div className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
        {frameMs.toFixed(1)} ms
      </div>
      <div className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
        sim {simMs.toFixed(2)} · draw {renderMs.toFixed(2)}
      </div>
      <div className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
        {liveVfx} fx · {entities} ent
      </div>
      <div className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.READY }}>
        HUD {hudRendersPerSec}/s
      </div>
    </div>
  );
};
