import React, { useEffect, useState } from 'react';
import { resolveSpellIconPath } from '../data/iconCatalog';
import { TalentRegistry } from '../engine/registry';
import { schoolColor, UITokens } from '../theme/tokens';
import type { PlayerSnapshot, TalentNodeDef } from '../types/game';
import { UiIcon } from './UiIcon';

interface SkillTreeOverlayProps {
  player: PlayerSnapshot;
  onClose: () => void;
}

export const SkillTreeOverlay: React.FC<SkillTreeOverlayProps> = ({
  player,
  onClose,
}) => {
  const nodes: readonly TalentNodeDef[] =
    TalentRegistry[player.specId] ?? TalentRegistry.guardian ?? [];
  const [selectedId, setSelectedId] = useState<string>(nodes[0]?.id ?? '');

  useEffect(() => {
    if (nodes.length > 0 && !nodes.some((n) => n.id === selectedId)) {
      setSelectedId(nodes[0].id);
    }
  }, [nodes, selectedId]);

  const selectedNode = nodes.find((n) => n.id === selectedId) ?? nodes[0];
  const playerLevel = player.level ?? 1;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 8,
        backgroundColor: 'rgba(13, 14, 19, 0.94)',
        backdropFilter: 'blur(8px)',
        border: `1.5px solid rgba(217, 153, 71, 0.55)`,
        borderRadius: UITokens.RADIUS_LG,
        padding: '12px',
        color: UITokens.TEXT,
        zIndex: 55,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <UiIcon name="nav_skilltree" size={18} color={UITokens.ACCENT} />
            <span className="dstlv-display" style={{ fontSize: UITokens.FONT_TITLE, fontWeight: 700, color: UITokens.ACCENT }}>
              {player.specName} · Skill Tree
            </span>
          </div>
          <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED, marginTop: 2 }}>
            Altar · Level {playerLevel} · {player.aspectPointLabel} ({player.charges}/{player.chargesMax})
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Skill Tree"
          style={{
            minWidth: UITokens.TOUCH_MIN,
            minHeight: UITokens.TOUCH_MIN,
            backgroundColor: 'rgba(37, 38, 47, 0.85)',
            border: `1px solid ${UITokens.BORDER}`,
            borderRadius: UITokens.RADIUS_SM,
            color: UITokens.TEXT,
            fontSize: 16,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          ✕
        </button>
      </div>

      {/* Explicit Preview Banner per Wave 1 spec */}
      <div
        style={{
          padding: '8px 12px',
          borderRadius: 8,
          backgroundColor: 'rgba(217, 153, 71, 0.14)',
          border: `1px solid ${UITokens.BRONZE_BRIGHT}`,
          color: UITokens.ACCENT,
          fontSize: UITokens.FONT_BODY,
          fontWeight: 700,
        }}
      >
        Preview: spending points arrives with talents
      </div>

      {/* Registry-Backed Talent Nodes */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 2 }}>
        {[1, 2, 3].map((tier) => {
          const tierNodes = nodes.filter((n) => n.tier === tier);
          if (tierNodes.length === 0) return null;
          return (
            <div
              key={tier}
              style={{
                padding: '10px',
                borderRadius: 10,
                backgroundColor: 'rgba(24, 26, 33, 0.78)',
                border: '1px solid rgba(140, 99, 48, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 800, letterSpacing: '0.06em', color: UITokens.TEXT_MUTED }}>
                TIER {tier} · {tier === 1 ? 'FOUNDATION' : tier === 2 ? 'MASTERY' : 'APEX STONE'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: tierNodes.length > 1 ? '1fr 1fr' : '1fr', gap: 8 }}>
                {tierNodes.map((node) => {
                  const unlocked = playerLevel >= node.unlockLevel;
                  const active = selectedNode?.id === node.id;
                  const accent = schoolColor(node.school);
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      style={{
                        minHeight: 56,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '8px 10px',
                        borderRadius: 10,
                        textAlign: 'left',
                        cursor: 'pointer',
                        backgroundColor: active
                          ? 'rgba(217, 153, 71, 0.18)'
                          : 'rgba(16, 18, 24, 0.8)',
                        border: `1.5px solid ${
                          active
                            ? UITokens.ACCENT
                            : unlocked
                              ? 'rgba(140, 99, 48, 0.55)'
                              : 'rgba(66, 70, 84, 0.45)'
                        }`,
                        opacity: unlocked ? 1 : 0.65,
                      }}
                    >
                      <img
                        src={resolveSpellIconPath(node.iconSpellId, node.iconKind)}
                        alt={node.title}
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 8,
                          border: `1.5px solid ${unlocked ? accent : UITokens.BORDER}`,
                          objectFit: 'cover',
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: UITokens.FONT_BODY, fontWeight: 700, color: unlocked ? UITokens.TEXT : UITokens.TEXT_MUTED }}>
                          {node.title}
                        </div>
                        <div style={{ fontSize: UITokens.FONT_SMALL, color: unlocked ? UITokens.READY : UITokens.TEXT_DIM }}>
                          {unlocked ? 'Active Preview' : `Unlocks Lv.${node.unlockLevel}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {selectedNode && (
          <div
            style={{
              padding: '12px',
              borderRadius: 10,
              backgroundColor: 'rgba(20, 22, 28, 0.9)',
              border: `1px solid ${UITokens.BRONZE}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: UITokens.FONT_LG, fontWeight: 700, color: UITokens.ACCENT }}>
                {selectedNode.title}
              </span>
              <span style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
                {selectedNode.school} · Req Lv.{selectedNode.unlockLevel}
              </span>
            </div>
            <div style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT, marginTop: 6, lineHeight: 1.45 }}>
              {selectedNode.summary}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
