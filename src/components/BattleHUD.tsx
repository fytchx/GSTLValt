import React, { useEffect, useRef, useState } from 'react';
import { ArenaCanvas } from '../canvas/ArenaCanvas';
import { NAV_ICON_PATHS } from '../data/iconCatalog';
import { cueBus } from '../engine/cueBus';
import { loadSaveState, persistSaveState } from '../engine/saveState';
import { loadSettings, saveSettings } from '../engine/settings';
import { GameSimulation } from '../engine/simulation';
import { UITokens } from '../theme/tokens';
import type { HudState, SettingsState } from '../types/game';
import { BagOverlay } from './BagOverlay';
import { FloatingJoystick } from './FloatingJoystick';
import { MovementPad } from './MovementPad';
import { PassivesOverlay } from './PassivesOverlay';
import { PerfOverlay } from './PerfOverlay';
import { SettingsOverlay } from './SettingsOverlay';
import { SkillTreeOverlay } from './SkillTreeOverlay';
import { StaircaseHotbar } from './StaircaseHotbar';
import { TuningPanel } from './TuningPanel';

const DESIGN_W = 1080;
const DESIGN_H = 2340;
const ARENA_H = 1451; // 62% of 2340
const DECK_TOP = 1451;
const DECK_H = 889; // 38% of 2340
const GLOBE_SIZE = 130; // ~12% of 1080
const GLOBE_TOP = DECK_TOP - Math.round(GLOBE_SIZE / 3); // 1408 (upper third overlaps game view)

function hudSignature(h: HudState): string {
  const p = h.player;
  const cds = p.cooldowns.map((c) => (c > 0 ? Math.round(c * 10) : 0)).join(',');
  const charges = p.abilityCharges.join(',');
  const buffs = p.buffs.map((b) => `${b.id}:${Math.round(b.remaining)}`).join(',');
  const toggles = p.activeToggles.join(',');
  const equippedCount = Object.keys(h.equipped).length;
  return [
    p.specId,
    p.level ?? 1,
    Math.round(p.hp),
    Math.round(p.maxHp),
    Math.floor(p.resource),
    Math.round(p.resourceMax),
    Math.round(p.absorbRemaining),
    p.charges,
    p.isCasting ? Math.round(p.castProgress * 30) : -1,
    p.isDead ? 1 : 0,
    p.autoTarget ? 1 : 0,
    p.godMode ? 1 : 0,
    p.gearTier,
    p.gcdLeft > 0 ? Math.round(p.gcdLeft * 25) : 0,
    Math.round(p.swingProgress * 20),
    p.hpPotionCharges,
    p.hpPotionCd > 0 ? Math.round(p.hpPotionCd * 10) : 0,
    p.resPotionCharges,
    p.resPotionCd > 0 ? Math.round(p.resPotionCd * 10) : 0,
    cds,
    p.ultCooldown > 0 ? Math.round(p.ultCooldown * 10) : 0,
    charges,
    buffs,
    toggles,
    h.bag.length,
    h.gold,
    equippedCount,
    h.toastNonce,
    h.toastText ?? '',
    h.enemiesCount,
    Math.round(h.dps.rollingDps),
    Math.round(h.dps.totalDamage),
    h.activeOverridesCount,
    h.liveVfxCount,
    h.entityCount,
  ].join('|');
}

function circularCooldownPath(cx: number, cy: number, r: number, fraction: number): string {
  if (fraction >= 0.999) {
    return `M ${cx} ${cy} m -${r}, 0 a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 -${r * 2},0`;
  }
  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + Math.PI * 2 * fraction;
  const x1 = cx + Math.cos(startAngle) * r;
  const y1 = cy + Math.sin(startAngle) * r;
  const x2 = cx + Math.cos(endAngle) * r;
  const y2 = cy + Math.sin(endAngle) * r;
  const largeArc = fraction > 0.5 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

export const BattleHUD: React.FC = () => {
  const [settings, setSettings] = useState<SettingsState>(() => loadSettings());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const simRef = useRef<GameSimulation | null>(null);
  if (!simRef.current) {
    const sim = new GameSimulation(settings, (patch) => {
      setSettings((prev) => ({ ...prev, ...patch }));
    });
    sim.hydrateSaveState(loadSaveState());
    sim.setSaveCallback(() => persistSaveState(sim.exportSaveState()));
    simRef.current = sim;
  }
  const safeSimRef = simRef as React.MutableRefObject<GameSimulation>;

  const [hud, setHud] = useState<HudState>(() => safeSimRef.current.getHudState());
  const lastSigRef = useRef<string>(hudSignature(hud));

  const [passivesOpen, setPassivesOpen] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagTab, setBagTab] = useState<'equip' | 'bag'>('equip');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tuningOpen, setTuningOpen] = useState(false);
  const [flashSlot, setFlashSlot] = useState<number | null>(null);
  const [perf, setPerf] = useState({ fps: 60, frameMs: 16.7 });

  const anyPopupOpen = passivesOpen || skillsOpen || bagOpen || settingsOpen || tuningOpen;
  const anyPopupOpenRef = useRef(anyPopupOpen);
  anyPopupOpenRef.current = anyPopupOpen;

  const refreshHud = () => {
    const next = safeSimRef.current.getHudState();
    const sig = hudSignature(next);
    if (sig !== lastSigRef.current) {
      lastSigRef.current = sig;
      setHud(next);
    }
  };

  useEffect(() => {
    cueBus.muted = settings.master_muted;
    cueBus.volume = settings.cue_volume;
  }, [settings.master_muted, settings.cue_volume]);

  // Responsive uniform scaling for 1080x2340 portrait viewport
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const updateScale = () => {
      const sx = window.innerWidth / DESIGN_W;
      const sy = window.innerHeight / DESIGN_H;
      setScale(Math.max(0.18, Math.min(1, sx, sy)));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const updateSetting = <K extends keyof SettingsState>(key: K, val: SettingsState[K]) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: val };
      saveSettings(next);
      safeSimRef.current.applySettings(next);
      return next;
    });
    if (key === 'tuning_panel' && !val) {
      setTuningOpen(false);
    }
  };

  const resetSettingsDefaults = () => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage?.removeItem('dstlv_settings_v1');
      }
    } catch {
      // Ignore storage access errors
    }
    const defaults = loadSettings();
    saveSettings(defaults);
    setSettings(defaults);
    safeSimRef.current.applySettings(defaults);
  };

  const closeAllPanels = () => {
    setBagOpen(false);
    setPassivesOpen(false);
    setSkillsOpen(false);
    setSettingsOpen(false);
    setTuningOpen(false);
  };

  const openPanel = (panel: 'equip' | 'bag' | 'spells' | 'skills' | 'settings' | 'dev') => {
    if (panel === 'equip' || panel === 'bag') {
      if (bagOpen && bagTab === panel) {
        setBagOpen(false);
      } else {
        closeAllPanels();
        setBagTab(panel);
        setBagOpen(true);
      }
      return;
    }
    if (panel === 'spells') {
      const next = !passivesOpen;
      closeAllPanels();
      setPassivesOpen(next);
      return;
    }
    if (panel === 'skills') {
      const next = !skillsOpen;
      closeAllPanels();
      setSkillsOpen(next);
      return;
    }
    if (panel === 'settings') {
      const next = !settingsOpen;
      closeAllPanels();
      setSettingsOpen(next);
      return;
    }
    if (panel === 'dev') {
      const next = !tuningOpen;
      closeAllPanels();
      setTuningOpen(next);
    }
  };

  const activateSlot = (idx: number) => {
    const ok = safeSimRef.current.tryActivate(idx);
    if (!ok) {
      setFlashSlot(idx);
      setTimeout(() => setFlashSlot((curr) => (curr === idx ? null : curr)), 240);
    }
    refreshHud();
  };

  const activateUlt = () => {
    const ok = safeSimRef.current.tryActivateUlt();
    if (!ok) {
      setFlashSlot(-1);
      setTimeout(() => setFlashSlot((curr) => (curr === -1 ? null : curr)), 240);
    }
    refreshHud();
  };

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let frameAccum = 0;
    let frameCount = 0;
    let fpsTimer = 0;
    let smoothedMs = 16.7;

    const tick = (now: number) => {
      const rawDt = Math.max(0, (now - lastTime) * 0.001);
      lastTime = now;

      const cap = settingsRef.current.fps_cap;
      const minStep = cap === 30 ? 1 / 30 : 0;
      frameAccum += rawDt;

      if (cap === 60 || frameAccum >= minStep) {
        const dt = cap === 30 ? frameAccum : rawDt;
        frameAccum = 0;

        const paused = settingsRef.current.pause_in_menus && anyPopupOpenRef.current;
        if (!paused) {
          safeSimRef.current.step(dt);
          const events = safeSimRef.current.drainSimEvents();
          for (const ev of events) {
            if (ev.type === 'cue') cueBus.play(ev.cue);
          }
          refreshHud();
        }

        smoothedMs = smoothedMs * 0.9 + dt * 1000 * 0.1;
        frameCount += 1;
        fpsTimer += dt;
        if (fpsTimer >= 0.25) {
          setPerf({
            fps: Math.round(frameCount / fpsTimer),
            frameMs: smoothedMs,
          });
          frameCount = 0;
          fpsTimer = 0;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [safeSimRef]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const sim = safeSimRef.current;
      const key = e.key.toLowerCase();
      if (key === 'a' || e.key === 'ArrowLeft') sim.input.keyboardLeft = true;
      else if (key === 'd' || e.key === 'ArrowRight') sim.input.keyboardRight = true;
      else if (key === 'w' || e.key === 'ArrowUp' || e.code === 'Space') {
        if (!e.repeat) sim.triggerJumpPress();
        sim.input.keyboardJumpHeld = true;
        if (e.code === 'Space') e.preventDefault();
      } else if (key === 's' || e.key === 'ArrowDown') {
        sim.input.keyboardDownHeld = true;
      } else if (!e.repeat && e.key >= '1' && e.key <= '6') {
        activateSlot(Number(e.key) - 1);
      } else if (!e.repeat && (e.key === '7' || key === 'r')) {
        activateUlt();
      } else if (!e.repeat && key === 'q') {
        sim.cycleSpec();
        closeAllPanels();
        refreshHud();
      } else if (!e.repeat && key === 'h') {
        sim.useHpPotion();
        refreshHud();
      } else if (!e.repeat && key === 'm') {
        sim.useResourcePotion();
        refreshHud();
      } else if (!e.repeat && key === 't') {
        sim.toggleAutoTarget();
        refreshHud();
      } else if (!e.repeat && (key === 'e' || key === 'i')) {
        openPanel('equip');
      } else if (!e.repeat && key === 'b') {
        openPanel('bag');
      } else if (!e.repeat && key === 'p') {
        openPanel('spells');
      } else if (!e.repeat && key === 'n') {
        openPanel('skills');
      } else if (!e.repeat && key === 'o') {
        openPanel('settings');
      } else if (
        !e.repeat &&
        (key === 'k' || e.key === '`' || e.key === '~') &&
        settingsRef.current.tuning_panel
      ) {
        openPanel('dev');
      } else if (e.key === 'Escape') {
        closeAllPanels();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const sim = safeSimRef.current;
      const key = e.key.toLowerCase();
      if (key === 'a' || e.key === 'ArrowLeft') sim.input.keyboardLeft = false;
      else if (key === 'd' || e.key === 'ArrowRight') sim.input.keyboardRight = false;
      else if (key === 'w' || e.key === 'ArrowUp' || e.code === 'Space') {
        sim.input.keyboardJumpHeld = false;
      } else if (key === 's' || e.key === 'ArrowDown') {
        sim.input.keyboardDownHeld = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [bagOpen, bagTab, passivesOpen, skillsOpen, safeSimRef, settingsOpen, tuningOpen]);

  const p = hud.player;
  const hpFrac = Math.max(0, Math.min(1, p.hp / Math.max(p.maxHp, 1)));
  const shieldFrac =
    p.absorbRemaining > 0
      ? Math.max(0, Math.min(1, p.absorbRemaining / Math.max(p.maxHp, 1)))
      : 0;
  const resFrac = Math.max(0, Math.min(1, p.resource / Math.max(p.resourceMax, 1)));
  const hpPotionCdFrac =
    p.hpPotionCdTotal > 0 && p.hpPotionCd > 0
      ? Math.max(0, Math.min(1, p.hpPotionCd / p.hpPotionCdTotal))
      : 0;
  const resPotionCdFrac =
    p.resPotionCdTotal > 0 && p.resPotionCd > 0
      ? Math.max(0, Math.min(1, p.resPotionCd / p.resPotionCdTotal))
      : 0;

  const gcdSweepFrac =
    p.gcdLeft > 0 && p.gcdTotal > 0
      ? Math.max(0, Math.min(1, 1 - p.gcdLeft / p.gcdTotal))
      : 0;
  const swingFrac = Math.max(0, Math.min(1, p.swingProgress));

  const navButtons = [
    {
      id: 'equip' as const,
      label: 'Character',
      icon: NAV_ICON_PATHS.character,
      active: bagOpen && bagTab === 'equip',
    },
    {
      id: 'bag' as const,
      label: 'Inventory',
      icon: NAV_ICON_PATHS.inventory,
      active: bagOpen && bagTab === 'bag',
    },
    {
      id: 'spells' as const,
      label: 'Powers',
      icon: NAV_ICON_PATHS.powers,
      active: passivesOpen,
    },
    {
      id: 'skills' as const,
      label: 'Skill Tree',
      icon: NAV_ICON_PATHS.skillTree,
      active: skillsOpen,
    },
  ];

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: '#090a0d',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: DESIGN_W,
          height: DESIGN_H,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          position: 'relative',
          backgroundColor: UITokens.BG,
          boxShadow: '0 28px 90px rgba(0,0,0,0.85)',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {/* Top 62% Flat 2D Side-View Dungeon Viewport */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: DESIGN_W,
            height: ARENA_H,
            overflow: 'hidden',
          }}
        >
          <ArenaCanvas simRef={safeSimRef} />
        </div>

        {/* Subtle Top-Left Utility Triggers (keeps center unobstructed & bottom-right strictly 4 nav icons) */}
        <div
          style={{
            position: 'absolute',
            left: 20,
            top: 18,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            zIndex: 28,
          }}
        >
          <button
            type="button"
            onClick={() => {
              safeSimRef.current.cycleSpec();
              closeAllPanels();
              refreshHud();
            }}
            style={{
              height: 40,
              padding: '0 14px',
              backgroundColor: 'rgba(16, 17, 22, 0.72)',
              border: `1px solid ${UITokens.BRONZE}`,
              borderRadius: 8,
              color: UITokens.ACCENT,
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.04em',
              cursor: 'pointer',
            }}
          >
            {p.specName.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={() => {
              safeSimRef.current.toggleAutoTarget();
              refreshHud();
            }}
            style={{
              height: 40,
              padding: '0 12px',
              backgroundColor: 'rgba(16, 17, 22, 0.72)',
              border: '1px solid rgba(110, 114, 130, 0.48)',
              borderRadius: 8,
              color: p.autoTarget ? UITokens.TEXT : UITokens.TEXT_MUTED,
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {p.autoTarget ? 'Target: Auto' : 'Target: Facing'}
          </button>

          <button
            type="button"
            onClick={() => openPanel('settings')}
            style={{
              height: 40,
              padding: '0 12px',
              backgroundColor: settingsOpen ? 'rgba(217, 153, 71, 0.2)' : 'rgba(16, 17, 22, 0.72)',
              border: `1px solid ${settingsOpen ? UITokens.ACCENT : 'rgba(110, 114, 130, 0.48)'}`,
              borderRadius: 8,
              color: settingsOpen ? UITokens.ACCENT : UITokens.TEXT_MUTED,
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Settings
          </button>

          {settings.tuning_panel && (
            <button
              type="button"
              onClick={() => openPanel('dev')}
              style={{
                height: 40,
                padding: '0 12px',
                backgroundColor: tuningOpen ? 'rgba(217, 153, 71, 0.22)' : 'rgba(16, 17, 22, 0.72)',
                border: `1px solid ${tuningOpen ? UITokens.ACCENT : 'rgba(140, 99, 48, 0.65)'}`,
                borderRadius: 8,
                color: tuningOpen ? UITokens.ACCENT : UITokens.TEXT_MUTED,
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Dev
            </button>
          )}
        </div>

        {/* Live DPS Meter Card in Arena Top-Right */}
        {settings.show_dps_meter && (
          <div
            style={{
              position: 'absolute',
              right: 20,
              top: 18,
              minWidth: 236,
              padding: '8px 12px',
              backgroundColor: 'rgba(14, 15, 20, 0.72)',
              backdropFilter: 'blur(4px)',
              border: `1px solid rgba(140, 99, 48, 0.48)`,
              borderRadius: 10,
              zIndex: 28,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ pointerEvents: 'none' }}>
              <div className="dstlv-mono" style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: UITokens.TEXT_MUTED }}>
                  DPS
                </span>
                <span style={{ fontSize: 22, fontWeight: 800, color: UITokens.ACCENT }}>
                  {Math.round(hud.dps.rollingDps).toLocaleString()}
                </span>
              </div>
              <div
                className="dstlv-mono"
                style={{ fontSize: 11, color: UITokens.TEXT_MUTED, marginTop: 1 }}
              >
                PEAK {Math.round(hud.dps.peakDps).toLocaleString()} · DMG{' '}
                {Math.round(hud.dps.totalDamage).toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                safeSimRef.current.resetDpsMeter();
                refreshHud();
              }}
              style={{
                height: 28,
                padding: '0 10px',
                backgroundColor: 'rgba(34, 36, 44, 0.8)',
                border: `1px solid ${UITokens.BORDER}`,
                borderRadius: 6,
                color: UITokens.TEXT_MUTED,
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Reset
            </button>
          </div>
        )}

        {/* Performance Overlay */}
        {settings.perf_overlay && (
          <PerfOverlay
            fps={perf.fps}
            frameMs={perf.frameMs}
            liveVfx={hud.liveVfxCount}
            entities={hud.entityCount}
          />
        )}

        {/* Toast */}
        {hud.toastText && (
          <div
            style={{
              position: 'absolute',
              left: 160,
              top: 1290,
              width: 760,
              textAlign: 'center',
              fontSize: 22,
              fontWeight: 700,
              color: UITokens.ACCENT,
              textShadow: '0 2px 8px rgba(0,0,0,0.92)',
              pointerEvents: 'none',
              zIndex: 32,
            }}
          >
            {hud.toastText}
          </div>
        )}

        {/* Fallen Death Overlay */}
        {p.isDead && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: DESIGN_W,
              height: ARENA_H,
              backgroundColor: 'rgba(13, 5, 8, 0.55)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              zIndex: 34,
            }}
          >
            <div className="dstlv-display" style={{ fontSize: 54, fontWeight: 800, color: UITokens.HEALTH }}>
              FALLEN
            </div>
            <div style={{ fontSize: 20, color: UITokens.TEXT_MUTED, marginTop: 10 }}>
              Returning to the chamber entrance…
            </div>
          </div>
        )}

        {/* Bottom 38% Dark-Iron Control Panel with Thin Bronze Trim */}
        <div
          className="dstlv-dark-iron-deck"
          style={{
            position: 'absolute',
            left: 0,
            top: DECK_TOP,
            width: DESIGN_W,
            height: DECK_H,
            borderTop: `2px solid ${UITokens.BRONZE}`,
            boxShadow: 'inset 0 1px 0 rgba(217, 153, 71, 0.22)',
            zIndex: 10,
          }}
        />

        {/* HUD Strip Along Panel's Top Edge: Center Three Stacked Rows (NO glow, NO frames, NO text/icons on bars) */}
        {/* Row 1: Three small flame icons level with globe tops (y = 1408..1436) */}
        <div
          style={{
            position: 'absolute',
            left: 180,
            right: 180,
            top: GLOBE_TOP + 2,
            height: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 20,
            pointerEvents: 'none',
            zIndex: 22,
          }}
        >
          {Array.from({ length: Math.max(3, p.chargesMax) }, (_, idx) => {
            const lit = idx < p.charges;
            return (
              <svg
                key={idx}
                width={24}
                height={24}
                viewBox="0 0 24 24"
                fill="none"
                style={{ display: 'block' }}
              >
                <path
                  d="M12.2 2.5C14.1 6.1 17.5 8.5 17.5 13.1C17.5 17.2 14.9 20.5 12 21.3C9.1 20.5 6.5 17.2 6.5 13.1C6.5 10.1 8.1 7.8 9.9 6.1C10.2 7.8 11.1 9.0 12.2 9.6C11.9 7.3 11.7 4.9 12.2 2.5Z"
                  fill={lit ? '#df732b' : 'rgba(116, 98, 76, 0.34)'}
                />
              </svg>
            );
          })}
        </div>

        {/* Row 2: Slim clear purple cast bar level with panel's top edge (y = 1447) */}
        <div
          style={{
            position: 'absolute',
            left: 196,
            right: 196,
            top: DECK_TOP - 4,
            height: 8,
            backgroundColor: 'rgba(26, 22, 34, 0.52)',
            pointerEvents: 'none',
            zIndex: 22,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${(p.isCasting ? p.castProgress : 0) * 100}%`,
              height: '100%',
              backgroundColor: UITokens.CAST_PURPLE,
            }}
          />
        </div>

        {/* Row 3: Discreet 4px auto-attack bar (~35% bronze-grey) with 2px lighter GCD hairline sweeping left-to-right */}
        <div
          style={{
            position: 'absolute',
            left: 196,
            right: 196,
            top: DECK_TOP + 16,
            height: 4,
            backgroundColor: 'rgba(156, 138, 114, 0.35)',
            pointerEvents: 'none',
            zIndex: 22,
            overflow: 'hidden',
          }}
        >
          {/* Auto-attack swing fill */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: `${swingFrac * 100}%`,
              backgroundColor: 'rgba(182, 160, 130, 0.42)',
            }}
          />
          {/* 2px lighter hairline sweeping left to right for Global Cooldown */}
          {gcdSweepFrac > 0 && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 1,
                height: 2,
                width: `${gcdSweepFrac * 100}%`,
                backgroundColor: 'rgba(235, 228, 214, 0.8)',
              }}
            />
          )}
        </div>

        {/* Far-Left Health Potion Globe (upper third overlaps game view) */}
        <button
          type="button"
          aria-label="Health Potion Globe"
          onPointerDown={(e) => {
            e.preventDefault();
            safeSimRef.current.useHpPotion();
            refreshHud();
          }}
          style={{
            position: 'absolute',
            left: 20,
            top: GLOBE_TOP,
            width: GLOBE_SIZE,
            height: GLOBE_SIZE,
            borderRadius: '50%',
            backgroundColor: '#1b1113',
            border: `3px solid ${p.hpPotionCharges > 0 ? '#9c7036' : '#58442a'}`,
            padding: 0,
            overflow: 'visible',
            cursor: 'pointer',
            outline: 'none',
            zIndex: 26,
            touchAction: 'none',
          }}
          title={`Health Potion (${p.hpPotionCharges}/${p.hpPotionMax}) — Restores 35% HP [H]`}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              overflow: 'hidden',
            }}
          >
            {/* Red health liquid fill */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: `${hpFrac * 100}%`,
                background: 'linear-gradient(180deg, #cf3f34 0%, #8f1f19 100%)',
              }}
            />
            {/* Shield absorb fill hint */}
            {shieldFrac > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 0,
                  height: `${Math.min(100, shieldFrac * 100)}%`,
                  backgroundColor: 'rgba(115, 204, 255, 0.36)',
                  borderBottom: '1.5px solid rgba(201, 240, 255, 0.72)',
                }}
              />
            )}
            {/* Faint circular cooldown sweep */}
            {hpPotionCdFrac > 0 && (
              <svg
                width={GLOBE_SIZE}
                height={GLOBE_SIZE}
                style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
              >
                <path
                  d={circularCooldownPath(
                    GLOBE_SIZE * 0.5,
                    GLOBE_SIZE * 0.5,
                    GLOBE_SIZE * 0.52,
                    hpPotionCdFrac,
                  )}
                  fill="rgba(8, 8, 12, 0.55)"
                />
              </svg>
            )}
            {/* Current / Max Number */}
            <div
              className="dstlv-mono"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 20,
                fontWeight: 800,
                lineHeight: 1.05,
                color: '#f7f8fb',
                textShadow: '0 1px 4px rgba(0,0,0,0.92)',
                pointerEvents: 'none',
              }}
            >
              <span>{Math.ceil(p.hp)}</span>
              <span style={{ fontSize: 13, color: 'rgba(240, 234, 230, 0.78)' }}>
                /{Math.round(p.maxHp)}
              </span>
            </div>
          </div>

          {/* Tiny Potion Count Badge at Bottom Edge */}
          <div
            className="dstlv-mono"
            style={{
              position: 'absolute',
              left: '50%',
              bottom: -8,
              transform: 'translateX(-50%)',
              minWidth: 26,
              height: 22,
              padding: '0 6px',
              borderRadius: 6,
              backgroundColor: '#191a20',
              border: `1.5px solid ${p.hpPotionCharges > 0 ? '#a8783a' : '#4a453f'}`,
              color: p.hpPotionCharges > 0 ? '#f0c67a' : UITokens.TEXT_DIM,
              fontSize: 13,
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            {p.hpPotionCharges}
          </div>
        </button>

        {/* Far-Right Blue Resource Potion Globe (upper third overlaps game view) */}
        <button
          type="button"
          aria-label="Resource Potion Globe"
          onPointerDown={(e) => {
            e.preventDefault();
            safeSimRef.current.useResourcePotion();
            refreshHud();
          }}
          style={{
            position: 'absolute',
            right: 20,
            top: GLOBE_TOP,
            width: GLOBE_SIZE,
            height: GLOBE_SIZE,
            borderRadius: '50%',
            backgroundColor: '#101521',
            border: `3px solid ${p.resPotionCharges > 0 ? '#9c7036' : '#58442a'}`,
            padding: 0,
            overflow: 'visible',
            cursor: 'pointer',
            outline: 'none',
            zIndex: 26,
            touchAction: 'none',
          }}
          title={`Resource Potion (${p.resPotionCharges}/${p.resPotionMax}) — Restores 35% Resource [M]`}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              overflow: 'hidden',
            }}
          >
            {/* Blue resource liquid fill */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: `${resFrac * 100}%`,
                background: 'linear-gradient(180deg, #3c78de 0%, #1d438f 100%)',
              }}
            />
            {/* Faint circular cooldown sweep */}
            {resPotionCdFrac > 0 && (
              <svg
                width={GLOBE_SIZE}
                height={GLOBE_SIZE}
                style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
              >
                <path
                  d={circularCooldownPath(
                    GLOBE_SIZE * 0.5,
                    GLOBE_SIZE * 0.5,
                    GLOBE_SIZE * 0.52,
                    resPotionCdFrac,
                  )}
                  fill="rgba(8, 8, 12, 0.55)"
                />
              </svg>
            )}
            {/* Current / Max Number */}
            <div
              className="dstlv-mono"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 20,
                fontWeight: 800,
                lineHeight: 1.05,
                color: '#f7f8fb',
                textShadow: '0 1px 4px rgba(0,0,0,0.92)',
                pointerEvents: 'none',
              }}
            >
              <span>{Math.floor(p.resource)}</span>
              <span style={{ fontSize: 13, color: 'rgba(230, 238, 250, 0.78)' }}>
                /{Math.round(p.resourceMax)}
              </span>
            </div>
          </div>

          {/* Tiny Potion Count Badge at Bottom Edge */}
          <div
            className="dstlv-mono"
            style={{
              position: 'absolute',
              left: '50%',
              bottom: -8,
              transform: 'translateX(-50%)',
              minWidth: 26,
              height: 22,
              padding: '0 6px',
              borderRadius: 6,
              backgroundColor: '#191a20',
              border: `1.5px solid ${p.resPotionCharges > 0 ? '#a8783a' : '#4a453f'}`,
              color: p.resPotionCharges > 0 ? '#8bc2ff' : UITokens.TEXT_DIM,
              fontSize: 13,
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            {p.resPotionCharges}
          </div>
        </button>

        {/* Left Side Below Strip: Plain Unboxed Faint Low-Contrast Stats Visibly Overlapped by Joystick */}
        <div
          className="dstlv-mono"
          style={{
            position: 'absolute',
            left: settings.pad_side === 'left' ? 148 : 728,
            top: 1858,
            width: 220,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            color: 'rgba(210, 198, 178, 0.28)',
            fontSize: 24,
            fontWeight: 700,
            lineHeight: 1.25,
            pointerEvents: 'none',
            zIndex: 12,
          }}
        >
          <div>DPS {Math.round(hud.dps.rollingDps).toLocaleString()}</div>
          <div>Haste {Math.round(p.stats.haste * 100)}%</div>
          <div>Crit {Math.round(p.stats.crit_chance * 100)}%</div>
          <div>Move {Math.round(p.effectiveRunSpeed)}</div>
        </div>

        {/* Movement Control: Large Faint Translucent Bronze Joystick Overlapping Stats (zIndex 20) */}
        {settings.control_mode === 'joystick' ? (
          <FloatingJoystick
            baseRadius={settings.joystick_radius}
            fullSpeedAt={settings.full_speed_at}
            opacity={settings.pad_opacity}
            side={settings.pad_side}
            scaleFactor={scale}
            onChange={(ev, active) => {
              const sim = safeSimRef.current;
              sim.input.controlAxisX = ev.axisX;
              sim.input.controlActive = active;
              sim.input.controlDigital = Math.abs(ev.axisX) >= 0.999;
              sim.input.controlJumpHeld = ev.jumpHeld;
            }}
            onJumpTrigger={() => safeSimRef.current.triggerJumpPress()}
            onDropTrigger={() => safeSimRef.current.triggerDropPress()}
          />
        ) : (
          <MovementPad
            padSizeScale={settings.pad_size}
            opacity={settings.pad_opacity}
            side={settings.pad_side}
            haptics={settings.haptics}
            scaleFactor={scale}
            onChange={(axisX, jumpHeld, active) => {
              const sim = safeSimRef.current;
              sim.input.controlAxisX = axisX;
              sim.input.controlActive = active;
              sim.input.controlDigital = true;
              sim.input.controlJumpHeld = jumpHeld;
            }}
            onJumpTrigger={() => safeSimRef.current.triggerJumpPress()}
            onDropTrigger={() => safeSimRef.current.triggerDropPress()}
          />
        )}

        {/* Right Side: Larger Round Star ULT Above-Left + 3x2 Square Bronze Ability Grid */}
        <StaircaseHotbar
          abilities={p.abilities}
          ultAbility={p.ultAbility}
          cooldowns={p.cooldowns}
          cooldownTotals={p.cooldownTotals}
          ultCooldown={p.ultCooldown}
          ultCooldownTotal={p.ultCooldownTotal}
          abilityCharges={p.abilityCharges}
          abilityChargeMaxes={p.abilityChargeMaxes}
          resource={p.resource}
          activeToggles={p.activeToggles}
          flashSlot={flashSlot}
          onActivate={activateSlot}
          onActivateUlt={activateUlt}
        />

        {/* Bottom-Right Thin Divider Separating Ability Grid From Four Tiny Nav Icons */}
        <div
          style={{
            position: 'absolute',
            right: 26,
            top: 2178,
            width: 282,
            height: 1,
            backgroundColor: 'rgba(140, 99, 48, 0.44)',
            pointerEvents: 'none',
            zIndex: 25,
          }}
        />

        {/* Bottom-Right Corner: Strictly Four Tiny Icon-Only Navigation Buttons */}
        <div
          style={{
            position: 'absolute',
            right: 26,
            top: 2204,
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            zIndex: 26,
          }}
        >
          {navButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              aria-label={btn.label}
              title={btn.label}
              onClick={() => openPanel(btn.id)}
              style={{
                width: 56,
                height: 56,
                padding: 4,
                borderRadius: 10,
                backgroundColor: btn.active ? 'rgba(217, 153, 71, 0.22)' : '#1c1d24',
                border: `1.5px solid ${btn.active ? UITokens.BRONZE_BRIGHT : 'rgba(140, 99, 48, 0.65)'}`,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={btn.icon}
                alt={btn.label}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 6,
                  objectFit: 'cover',
                  display: 'block',
                  pointerEvents: 'none',
                }}
              />
            </button>
          ))}
        </div>

        {/* Translucent Floating Overlays Inside Top 62% Arena */}
        {passivesOpen && (
          <PassivesOverlay player={p} onClose={() => setPassivesOpen(false)} />
        )}

        {skillsOpen && (
          <SkillTreeOverlay
            player={p}
            onCycleSpec={() => {
              safeSimRef.current.cycleSpec();
              refreshHud();
            }}
            onClose={() => setSkillsOpen(false)}
          />
        )}

        {bagOpen && (
          <BagOverlay
            key={`bag-${bagTab}`}
            initialTab={bagTab}
            player={p}
            bag={hud.bag}
            equipped={hud.equipped}
            gold={hud.gold}
            onEquip={(item) => {
              safeSimRef.current.equipItem(item);
              refreshHud();
            }}
            onUnequip={(slot) => {
              safeSimRef.current.unequipSlot(slot);
              refreshHud();
            }}
            onSetGearTier={(tier) => {
              safeSimRef.current.setGearTier(tier);
              refreshHud();
            }}
            onClose={() => setBagOpen(false)}
          />
        )}

        {settingsOpen && (
          <SettingsOverlay
            settings={settings}
            onChange={updateSetting}
            onResetDefaults={resetSettingsDefaults}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {tuningOpen && (
          <TuningPanel
            simRef={safeSimRef}
            onForceRefresh={refreshHud}
            onClose={() => setTuningOpen(false)}
          />
        )}
      </div>
    </div>
  );
};
