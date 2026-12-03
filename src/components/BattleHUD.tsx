import React, { useEffect, useRef, useState } from 'react';
import { ArenaCanvas } from '../canvas/ArenaCanvas';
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
import { StaircaseHotbar } from './StaircaseHotbar';
import { TuningPanel } from './TuningPanel';

function hudSignature(h: HudState): string {
  const p = h.player;
  const cds = p.cooldowns.map((c) => (c > 0 ? Math.round(c * 10) : 0)).join(',');
  const charges = p.abilityCharges.join(',');
  const buffs = p.buffs.map((b) => `${b.id}:${Math.round(b.remaining)}`).join(',');
  const toggles = p.activeToggles.join(',');
  const equippedCount = Object.keys(h.equipped).length;
  return [
    p.specId,
    Math.round(p.hp),
    Math.round(p.maxHp),
    Math.floor(p.resource),
    Math.round(p.absorbRemaining),
    p.charges,
    p.isCasting ? Math.round(p.castProgress * 25) : -1,
    p.isDead ? 1 : 0,
    p.autoTarget ? 1 : 0,
    p.godMode ? 1 : 0,
    p.gearTier,
    p.gcdLeft > 0 ? Math.round(p.gcdLeft * 20) : 0,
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
  const [bagOpen, setBagOpen] = useState(false);
  const [bagTab, setBagTab] = useState<'equip' | 'bag'>('equip');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tuningOpen, setTuningOpen] = useState(false);
  const [flashSlot, setFlashSlot] = useState<number | null>(null);
  const [perf, setPerf] = useState({ fps: 60, frameMs: 16.7 });

  const anyPopupOpen = passivesOpen || bagOpen || settingsOpen || tuningOpen;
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

  // Keep CueBus synced with Audio settings
  useEffect(() => {
    cueBus.muted = settings.master_muted;
    cueBus.volume = settings.cue_volume;
  }, [settings.master_muted, settings.cue_volume]);

  // Viewport scale so 720x1280 portrait fits cleanly in any browser window
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const updateScale = () => {
      const sx = (window.innerWidth - 12) / 720;
      const sy = (window.innerHeight - 12) / 1280;
      setScale(Math.max(0.25, Math.min(1, sx, sy)));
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

  const openPanel = (panel: 'equip' | 'bag' | 'spells' | 'settings' | 'dev') => {
    if (panel === 'equip' || panel === 'bag') {
      if (bagOpen && bagTab === panel) {
        setBagOpen(false);
      } else {
        setBagTab(panel);
        setBagOpen(true);
        setPassivesOpen(false);
        setSettingsOpen(false);
        setTuningOpen(false);
      }
      return;
    }
    if (panel === 'spells') {
      const next = !passivesOpen;
      setPassivesOpen(next);
      if (next) {
        setBagOpen(false);
        setSettingsOpen(false);
        setTuningOpen(false);
      }
      return;
    }
    if (panel === 'settings') {
      const next = !settingsOpen;
      setSettingsOpen(next);
      if (next) {
        setBagOpen(false);
        setPassivesOpen(false);
        setTuningOpen(false);
      }
      return;
    }
    if (panel === 'dev') {
      const next = !tuningOpen;
      setTuningOpen(next);
      if (next) {
        setBagOpen(false);
        setPassivesOpen(false);
        setSettingsOpen(false);
      }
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

  // Main simulation loop with pause-in-menus & queued audio cue drain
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

  // Keyboard shortcuts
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
        setPassivesOpen(false);
        setBagOpen(false);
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
      } else if (!e.repeat && key === 'o') {
        openPanel('settings');
      } else if (
        !e.repeat &&
        (key === 'k' || e.key === '`' || e.key === '~') &&
        settingsRef.current.tuning_panel
      ) {
        openPanel('dev');
      } else if (e.key === 'Escape') {
        setTuningOpen(false);
        setSettingsOpen(false);
        setBagOpen(false);
        setPassivesOpen(false);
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
  }, [bagOpen, bagTab, passivesOpen, safeSimRef, settingsOpen, tuningOpen]);

  const p = hud.player;
  const hpFrac = Math.max(0, Math.min(1, p.hp / Math.max(p.maxHp, 1)));
  const shieldFrac =
    p.absorbRemaining > 0
      ? Math.max(0, Math.min(1, p.absorbRemaining / Math.max(p.maxHp, 1)))
      : 0;
  const resFrac = Math.max(0, Math.min(1, p.resource / Math.max(p.resourceMax, 1)));
  const resColor = p.resourceKind === 'rage' ? UITokens.RAGE : UITokens.MANA;

  const padLeft = settings.pad_side === 'left';
  const vitalsLeft = padLeft ? 16 : 404;
  const panelsLeft = padLeft ? 16 : 344;
  const hotbarLeft = padLeft ? 398 : 14;
  const jumpLeft = padLeft ? 320 : 330;
  const aspectLeft = padLeft ? 398 : 14;
  const autoLeft = padLeft ? 580 : 200;

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: UITokens.BG,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: 720,
          height: 1280,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          position: 'relative',
          backgroundColor: UITokens.BG,
          boxShadow: '0 24px 80px rgba(0,0,0,0.75)',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {/* Top 65% Combat Arena — Completely Unobstructed Center */}
        <ArenaCanvas simRef={safeSimRef} />

        {/* Live DPS Meter Card in Arena Top-Right */}
        {settings.show_dps_meter && (
          <div
            style={{
              position: 'absolute',
              right: 14,
              top: 12,
              minWidth: 204,
              padding: '7px 10px',
              backgroundColor: 'rgba(13, 14, 19, 0.72)',
              backdropFilter: 'blur(4px)',
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: 10,
              zIndex: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ pointerEvents: 'none' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 6,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span style={{ fontSize: 10, fontWeight: 700, color: UITokens.TEXT_MUTED }}>
                  DPS
                </span>
                <span style={{ fontSize: 18, fontWeight: 800, color: UITokens.ACCENT }}>
                  {Math.round(hud.dps.rollingDps)}
                </span>
              </div>
              <div
                style={{
                  fontSize: 10,
                  color: UITokens.TEXT_MUTED,
                  fontVariantNumeric: 'tabular-nums',
                  marginTop: 1,
                }}
              >
                PEAK {Math.round(hud.dps.peakDps)} · DMG {Math.round(hud.dps.totalDamage)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                safeSimRef.current.resetDpsMeter();
                refreshHud();
              }}
              style={{
                height: 24,
                padding: '0 8px',
                backgroundColor: 'rgba(37, 38, 47, 0.78)',
                border: `1px solid ${UITokens.BORDER}`,
                borderRadius: 6,
                color: UITokens.TEXT_MUTED,
                fontSize: 10,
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
              left: 120,
              top: 556,
              width: 480,
              textAlign: 'center',
              fontSize: UITokens.FONT_BODY,
              fontWeight: 700,
              color: UITokens.ACCENT,
              textShadow: '0 2px 6px rgba(0,0,0,0.9)',
              pointerEvents: 'none',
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
              inset: 0,
              backgroundColor: 'rgba(13, 5, 8, 0.55)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              paddingBottom: 240,
              pointerEvents: 'none',
              zIndex: 30,
            }}
          >
            <div style={{ fontSize: UITokens.FONT_DISPLAY, fontWeight: 800, color: UITokens.HEALTH }}>
              FALLEN
            </div>
            <div style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED, marginTop: 8 }}>
              Returning to the chamber entrance…
            </div>
          </div>
        )}

        {/* Bottom 35% Action Console Backdrop */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 832,
            width: 720,
            height: 448,
            backgroundColor: UITokens.SURFACE,
            borderTop: `2px solid ${UITokens.BORDER_STRONG}`,
          }}
        />

        {/* Integrated Display-Only HP & Mana/Rage Strip (Joystick can hover cleanly over at zIndex 20) */}
        <div
          style={{
            position: 'absolute',
            left: vitalsLeft,
            top: 842,
            width: 300,
            pointerEvents: 'none',
            zIndex: 10,
          }}
        >
          {/* HP Bar + Shield Absorb */}
          <div
            style={{
              height: 22,
              backgroundColor: UITokens.HEALTH_MISS,
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: 5,
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${hpFrac * 100}%`,
                height: '100%',
                backgroundColor: UITokens.HEALTH,
              }}
            />
            {shieldFrac > 0 && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 0,
                  bottom: 0,
                  width: `${Math.min(100, shieldFrac * 100)}%`,
                  backgroundColor: 'rgba(115, 204, 255, 0.52)',
                  borderLeft: '1.5px solid #c9f0ff',
                }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                padding: '0 8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12,
                fontWeight: 700,
                color: UITokens.TEXT,
                fontVariantNumeric: 'tabular-nums',
                textShadow: '0 1px 2px rgba(0,0,0,0.85)',
              }}
            >
              <span>
                {Math.ceil(p.hp)} / {Math.round(p.maxHp)}
              </span>
              {p.absorbRemaining > 0 && (
                <span style={{ color: '#c4f1ff' }}>+{Math.ceil(p.absorbRemaining)}</span>
              )}
            </div>
          </div>

          {/* Resource Bar */}
          <div
            style={{
              marginTop: 5,
              height: 17,
              backgroundColor: '#121319',
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: 4,
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${resFrac * 100}%`,
                height: '100%',
                backgroundColor: resColor,
              }}
            />
            <span
              style={{
                position: 'absolute',
                left: 8,
                top: 0,
                fontSize: 11,
                fontWeight: 700,
                color: UITokens.TEXT,
                fontVariantNumeric: 'tabular-nums',
                textShadow: '0 1px 2px rgba(0,0,0,0.85)',
              }}
            >
              {Math.floor(p.resource)} {p.resourceKind === 'rage' ? 'RAGE' : 'MANA'}
            </span>
          </div>

          {/* Minimal Buff Summary (display-only) */}
          {p.buffs.length > 0 && (
            <div style={{ display: 'flex', gap: 5, marginTop: 5, flexWrap: 'wrap' }}>
              {p.buffs.slice(0, 3).map((b) => (
                <span
                  key={b.id}
                  style={{
                    padding: '1px 6px',
                    backgroundColor: 'rgba(20, 22, 30, 0.72)',
                    border: `1px solid ${b.color}88`,
                    borderRadius: 4,
                    fontSize: 10,
                    fontWeight: 700,
                    color: b.color,
                  }}
                >
                  {b.name.split(' ')[0].toUpperCase()}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Right-Side Panel Buttons (never inside Joystick reach) */}
        <div
          style={{
            position: 'absolute',
            left: panelsLeft,
            top: 842,
            width: 362,
            height: 44,
            zIndex: 25,
            display: 'flex',
            gap: 6,
          }}
        >
          <button
            type="button"
            className="dstlv-btn"
            onClick={() => openPanel('equip')}
            style={{
              flex: 1,
              height: 44,
              fontSize: 12,
              borderRadius: 8,
              borderColor: bagOpen && bagTab === 'equip' ? UITokens.ACCENT : UITokens.BORDER,
              color: bagOpen && bagTab === 'equip' ? UITokens.ACCENT : UITokens.TEXT,
            }}
          >
            EQUIP
          </button>
          <button
            type="button"
            className="dstlv-btn"
            onClick={() => openPanel('bag')}
            style={{
              flex: 1,
              height: 44,
              fontSize: 12,
              borderRadius: 8,
              borderColor: bagOpen && bagTab === 'bag' ? UITokens.ACCENT : UITokens.BORDER,
              color: bagOpen && bagTab === 'bag' ? UITokens.ACCENT : UITokens.TEXT,
            }}
          >
            BAG{hud.bag.length > 0 ? ` (${hud.bag.length})` : ''}
          </button>
          <button
            type="button"
            className="dstlv-btn"
            onClick={() => openPanel('spells')}
            style={{
              flex: 1,
              height: 44,
              fontSize: 12,
              borderRadius: 8,
              borderColor: passivesOpen ? UITokens.ACCENT : UITokens.BORDER,
              color: passivesOpen ? UITokens.ACCENT : UITokens.TEXT,
            }}
          >
            SPELLS
          </button>
          <button
            type="button"
            className="dstlv-btn"
            onClick={() => openPanel('settings')}
            style={{
              flex: 0.9,
              height: 44,
              fontSize: 12,
              borderRadius: 8,
              borderColor: settingsOpen ? UITokens.ACCENT : UITokens.BORDER,
              color: settingsOpen ? UITokens.ACCENT : UITokens.TEXT,
            }}
          >
            SET
          </button>
          {settings.tuning_panel && (
            <button
              type="button"
              className="dstlv-btn"
              onClick={() => openPanel('dev')}
              style={{
                flex: 0.9,
                height: 44,
                fontSize: 12,
                borderRadius: 8,
                borderColor: tuningOpen ? UITokens.ACCENT : UITokens.BORDER,
                color: tuningOpen ? UITokens.ACCENT : UITokens.TEXT,
              }}
            >
              DEV
            </button>
          )}
        </div>

        {/* Movement Control: Floating Joystick (zIndex 20, strictly inside non-button zone) */}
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

        {/* Aspect Points (above) + 2x3 Abilities + Ult Button */}
        <StaircaseHotbar
          abilities={p.abilities}
          ultAbility={p.ultAbility}
          cooldowns={p.cooldowns}
          cooldownTotals={p.cooldownTotals}
          ultCooldown={p.ultCooldown}
          ultCooldownTotal={p.ultCooldownTotal}
          abilityCharges={p.abilityCharges}
          abilityChargeMaxes={p.abilityChargeMaxes}
          gcdLeft={p.gcdLeft}
          resource={p.resource}
          aspectPoints={p.charges}
          aspectPointsMax={p.chargesMax}
          aspectPointLabel={p.aspectPointLabel}
          aspectPointColor={p.aspectPointColor}
          activeToggles={p.activeToggles}
          flashSlot={flashSlot}
          leftOffset={hotbarLeft}
          onActivate={activateSlot}
          onActivateUlt={activateUlt}
        />

        {/* Lower Utility Row: Jump + Aspect Switcher + Auto-Target */}
        {settings.jump_button && (
          <button
            type="button"
            className="dstlv-btn"
            onPointerDown={(e) => {
              e.preventDefault();
              safeSimRef.current.triggerJumpPress();
              safeSimRef.current.input.buttonJumpHeld = true;
            }}
            onPointerUp={() => {
              safeSimRef.current.input.buttonJumpHeld = false;
            }}
            onPointerLeave={() => {
              safeSimRef.current.input.buttonJumpHeld = false;
            }}
            onPointerCancel={() => {
              safeSimRef.current.input.buttonJumpHeld = false;
            }}
            style={{
              position: 'absolute',
              left: jumpLeft,
              top: 1136,
              width: 68,
              height: 68,
              fontSize: 14,
              borderRadius: 12,
              zIndex: 25,
              touchAction: 'none',
            }}
          >
            JUMP
          </button>
        )}

        <button
          type="button"
          className="dstlv-btn"
          onClick={() => {
            safeSimRef.current.cycleSpec();
            setPassivesOpen(false);
            setBagOpen(false);
            refreshHud();
          }}
          style={{
            position: 'absolute',
            left: aspectLeft,
            top: 1136,
            width: 174,
            height: 52,
            fontSize: 14,
            borderRadius: 10,
            color: UITokens.ACCENT,
            zIndex: 25,
          }}
        >
          {p.specName.toUpperCase()} · SWAP
        </button>

        <button
          type="button"
          className="dstlv-btn"
          onClick={() => {
            safeSimRef.current.toggleAutoTarget();
            refreshHud();
          }}
          style={{
            position: 'absolute',
            left: autoLeft,
            top: 1136,
            width: 126,
            height: 52,
            fontSize: 12,
            borderRadius: 10,
            zIndex: 25,
          }}
        >
          {p.autoTarget ? 'AUTO: TARGET' : 'AUTO: FACING'}
        </button>

        {/* Transparent Floating Popups */}
        {passivesOpen && (
          <PassivesOverlay player={p} onClose={() => setPassivesOpen(false)} />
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
