import React, { useState } from 'react';
import { resolveSpellIconPath } from '../data/iconCatalog';
import { schoolColor, UITokens } from '../theme/tokens';
import type { PlayerSnapshot } from '../types/game';

interface SkillTreeOverlayProps {
  player: PlayerSnapshot;
  onCycleSpec: () => void;
  onClose: () => void;
}

interface TalentNodeDef {
  id: string;
  tier: number;
  title: string;
  unlockLevel: number;
  iconSpellId?: string;
  iconKind: string;
  school: string;
  summary: string;
}

const GUARDIAN_NODES: TalentNodeDef[] = [
  {
    id: 'g_t1_vanguard',
    tier: 1,
    title: 'Vanguard Stance',
    unlockLevel: 1,
    iconSpellId: 'spell_heroic_strike',
    iconKind: 'slash',
    school: 'Physical',
    summary: 'Heroic Strike & Cleave generate Rage cleanly while melee hits build Bastion tempo.',
  },
  {
    id: 'g_t1_aegis',
    tier: 1,
    title: 'Bronze Aegis',
    unlockLevel: 1,
    iconSpellId: 'spell_iron_fortress',
    iconKind: 'shield',
    school: 'Holy',
    summary: 'Shield Slam reduces incoming damage by 20% and reinforces guard posture.',
  },
  {
    id: 'g_t2_momentum',
    tier: 2,
    title: 'Crushing Momentum',
    unlockLevel: 5,
    iconSpellId: 'spell_charge',
    iconKind: 'dash',
    school: 'Physical',
    summary: 'Charge closes distance across platforms and interrupts priority enemy casts.',
  },
  {
    id: 'g_t2_retaliation',
    tier: 2,
    title: 'Crucible Counter',
    unlockLevel: 10,
    iconSpellId: 'spell_slam',
    iconKind: 'hammer',
    school: 'Fire',
    summary: 'Pairs with Plate & Unique Retaliation hooks to punish melee attackers.',
  },
  {
    id: 'g_t3_apotheosis',
    tier: 3,
    title: 'Warlord Apotheosis',
    unlockLevel: 20,
    iconSpellId: 'spell_warrior_apotheosis',
    iconKind: 'ult',
    school: 'Holy',
    summary: 'Unleashes Titan endurance and amplified Weapon Power across your entire kit.',
  },
];

const FIRE_NODES: TalentNodeDef[] = [
  {
    id: 'f_t1_kindle',
    tier: 1,
    title: 'Kindling Conduit',
    unlockLevel: 1,
    iconSpellId: 'spell_scorch',
    iconKind: 'flame',
    school: 'Fire',
    summary: 'Scorch weaves castable embers on the move to build 3 Flame Charges.',
  },
  {
    id: 'f_t1_ward',
    tier: 1,
    title: 'Frost-Glass Ward',
    unlockLevel: 1,
    iconSpellId: 'spell_frost_shield',
    iconKind: 'barrier',
    school: 'Frost',
    summary: 'Frost Shield surrounds you in a crystalline absorb barrier against burst hits.',
  },
  {
    id: 'f_t2_instant_pyro',
    tier: 2,
    title: 'Flash Pyromancy',
    unlockLevel: 5,
    iconSpellId: 'spell_fireball',
    iconKind: 'fireball',
    school: 'Fire',
    summary: 'At 3 Charges, Fireball detonates instantly with amplified Spell Power scaling.',
  },
  {
    id: 'f_t2_conflagrate',
    tier: 2,
    title: 'Scorching Zones',
    unlockLevel: 10,
    iconSpellId: 'spell_flamestrike',
    iconKind: 'zone',
    school: 'Fire',
    summary: 'Flamestrike & Blast Wave control packs and trigger Crit Echo discharges.',
  },
  {
    id: 'f_t3_phoenix',
    tier: 3,
    title: 'Phoenix Combustion',
    unlockLevel: 20,
    iconSpellId: 'spell_combustion',
    iconKind: 'ult',
    school: 'Fire',
    summary: 'Ignites guaranteed critical strikes and massive AoE burn pressure.',
  },
];

export const SkillTreeOverlay: React.FC<SkillTreeOverlayProps> = ({
  player,
  onCycleSpec,
  onClose,
}) => {
  const isFire = player.specId === 'fire';
  const nodes = isFire ? FIRE_NODES : GUARDIAN_NODES;
  const [selectedId, setSelectedId] = useState<string>(nodes[0].id);
  const selectedNode = nodes.find((n) => n.id === selectedId) ?? nodes[0];
  const playerLevel = player.level ?? 1;

  return (
    <div
      style={{
        position: 'absolute',
        left: 28,
        right: 28,
        top: 86,
        height: 1270,
        backgroundColor: 'rgba(13, 14, 19, 0.84)',
        backdropFilter: 'blur(7px)',
        border: `1.5px solid rgba(217, 153, 71, 0.55)`,
        borderRadius: UITokens.RADIUS_LG,
        padding: '22px 26px',
        color: UITokens.TEXT,
        zIndex: 55,
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div className="dstlv-display" style={{ fontSize: 26, fontWeight: 700, color: UITokens.ACCENT }}>
            {player.specName} · Skill Tree
          </div>
          <div style={{ fontSize: 14, color: UITokens.TEXT_MUTED, marginTop: 4 }}>
            Level {playerLevel} · {player.aspectPointLabel} ({player.charges} / {player.chargesMax})
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            onClick={onCycleSpec}
            style={{
              height: 44,
              padding: '0 16px',
              backgroundColor: 'rgba(217, 153, 71, 0.16)',
              border: `1px solid ${UITokens.ACCENT}`,
              borderRadius: UITokens.RADIUS_SM,
              color: UITokens.ACCENT,
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Swap Spec
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 46,
              height: 44,
              backgroundColor: 'rgba(37, 38, 47, 0.8)',
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: UITokens.RADIUS_SM,
              color: UITokens.TEXT,
              fontSize: 18,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>
      </div>

      {/* Tier Progression Grid */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {[1, 2, 3].map((tier) => {
          const tierNodes = nodes.filter((n) => n.tier === tier);
          return (
            <div
              key={tier}
              style={{
                padding: '14px 16px',
                borderRadius: 10,
                backgroundColor: 'rgba(24, 26, 33, 0.72)',
                border: '1px solid rgba(140, 99, 48, 0.32)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: UITokens.TEXT_MUTED }}>
                TIER {tier} · {tier === 1 ? 'FOUNDATION' : tier === 2 ? 'MASTERY' : 'APEX STONE'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${tierNodes.length}, minmax(0, 1fr))`, gap: 12 }}>
                {tierNodes.map((node) => {
                  const unlocked = playerLevel >= node.unlockLevel;
                  const active = selectedNode.id === node.id;
                  const accent = schoolColor(node.school);
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 14,
                        padding: '12px 14px',
                        borderRadius: 10,
                        textAlign: 'left',
                        cursor: 'pointer',
                        backgroundColor: active
                          ? 'rgba(217, 153, 71, 0.16)'
                          : 'rgba(16, 18, 24, 0.78)',
                        border: `1.5px solid ${
                          active
                            ? UITokens.ACCENT
                            : unlocked
                              ? 'rgba(140, 99, 48, 0.55)'
                              : 'rgba(66, 70, 84, 0.45)'
                        }`,
                        opacity: unlocked ? 1 : 0.62,
                      }}
                    >
                      <img
                        src={resolveSpellIconPath(node.iconSpellId, node.iconKind)}
                        alt={node.title}
                        style={{
                          width: 52,
                          height: 52,
                          borderRadius: 8,
                          border: `1.5px solid ${unlocked ? accent : UITokens.BORDER}`,
                          objectFit: 'cover',
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 16, fontWeight: 700, color: unlocked ? UITokens.TEXT : UITokens.TEXT_MUTED }}>
                          {node.title}
                        </div>
                        <div style={{ fontSize: 12, color: unlocked ? UITokens.READY : UITokens.TEXT_DIM, marginTop: 3 }}>
                          {unlocked ? 'Active' : `Unlocks Lv.${node.unlockLevel}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Selected Node Details */}
        <div
          style={{
            padding: '16px 18px',
            borderRadius: 10,
            backgroundColor: 'rgba(20, 22, 28, 0.85)',
            border: `1px solid ${UITokens.BRONZE}`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 18, fontWeight: 700, color: UITokens.ACCENT }}>
              {selectedNode.title}
            </span>
            <span style={{ fontSize: 13, color: UITokens.TEXT_MUTED }}>
              {selectedNode.school} · Req Lv.{selectedNode.unlockLevel}
            </span>
          </div>
          <div style={{ fontSize: 14, color: UITokens.TEXT, marginTop: 8, lineHeight: 1.55 }}>
            {selectedNode.summary}
          </div>
        </div>
      </div>
    </div>
  );
};
