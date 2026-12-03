import React, { useEffect, useRef, useState } from 'react';
import { ArenaCanvas } from '../canvas/ArenaCanvas';
import { cueBus } from '../engine/cueBus';
import { loadSaveState, persistSaveState } from '../engine/saveState';
import { defaultHudLayout, loadSettings, saveSettings } from '../engine/settings';
import { GameSimulation } from '../engine/simulation';
import { UITokens } from '../theme/tokens';
import type { FastHudTelemetry, HudGroupId, HudState, SettingsState } from '../types/game';
import { BagOverlay } from './BagOverlay';
import { DeathRecapOverlay } from './DeathRecapOverlay';
import { FloatingJoystick } from './FloatingJoystick';
import { MovementPad } from './MovementPad';
import { PassivesOverlay } from './PassivesOverlay';
import { PerfOverlay } from './PerfOverlay';
import { SettingsOverlay } from './SettingsOverlay';
import { SkillTreeOverlay } from './SkillTreeOverlay';
import { type HotbarTelemetryRefs, StaircaseHotbar, wedgePath } from './StaircaseHotbar';
import { TargetFrame } from './TargetFrame';
import { TooltipProvider, useLongPressHandlers, useTooltip } from './TooltipProvider';
import { TuningPanel } from './TuningPanel';
import { UiIcon } from './UiIcon';

const GLOBE_SIZE = 56;
const SLOT_SIZE = 50;
const ULT_SIZE = 56;

/**
 * Intentionally excludes high-frequency continuous floats (castProgress, gcdLeft,
 * swingProgress, fractional cooldowns) so 60fps HUD animation NEVER triggers React re-renders.
 */
function hudSignature(h: HudState): string {
  const p = h.player;
  const cdActive = p.cooldowns.map((c) => (c > 0.001 ? 1 : 0)).join(',');
  const charges = p.abilityCharges.join(',');
  const buffs = p.buffs.map((b) => `${b.id}:${Math.ceil(b.remaining)}`).join(',');
  const toggles = p.activeToggles.join(',');
  const abilities = p.abilities.map((a) => a.spellId).join(',');
  const equippedCount = Object.keys(h.equipped).length;
  const target = h.targetEnemy;
  const targetSig = target
    ? `${target.id}:${Math.round(target.hp)}:${target.isCasting ? 1 : 0}:${target.debuffs.length}:${target.dead ? 1 : 0}`
    : 'none';
  return [
    p.specId,
    p.level ?? 1,
    Math.round(p.hp),
    Math.round(p.maxHp),
    Math.floor(p.resource),
    Math.round(p.resourceMax),
    Math.round(p.absorbRemaining),
    p.charges,
    p.isCasting ? 1 : 0,
    p.isDead ? 1 : 0,
    p.autoTarget ? 1 : 0,
    p.godMode ? 1 : 0,
    p.gearTier,
    p.hpPotionCharges,
    p.hpPotionCd > 0.001 ? 1 : 0,
    p.resPotionCharges,
    p.resPotionCd > 0.001 ? 1 : 0,
    cdActive,
    p.ultCooldown > 0.001 ? 1 : 0,
    charges,
    abilities,
    buffs,
    toggles,
    h.bag.length,
    h.gold,
    equippedCount,
    h.toastNonce,
    h.toasts.map((t) => t.id).join(','),
    h.deathRecap ? h.deathRecap.killerName : '',
    targetSig,
    Math.round(h.dps.rollingDps),
    Math.round(h.dps.totalDamage),
    h.activeOverridesCount,
    h.liveVfxCount,
    h.entityCount,
  ].join('|');
}

const BattleHUDInner: React.FC = () => {
  const { showTooltip } = useTooltip();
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
  const [perf, setPerf] = useState({ fps: 60, frameMs: 16.7, hudRendersPerSec: 0 });

  const renderCountRef = useRef(0);
  renderCountRef.current += 1;

  // Imperative DOM refs updated directly on animation frames without React re-renders
  const castFillRef = useRef<HTMLDivElement | null>(null);
  const swingFillRef = useRef<HTMLDivElement | null>(null);
  const gcdFillRef = useRef<HTMLDivElement | null>(null);
  const hpPotPathRef = useRef<SVGPathElement | null>(null);
  const resPotPathRef = useRef<SVGPathElement | null>(null);

  const slotPathRefs = useRef<(SVGPathElement | null)[]>([]);
  const slotTextRefs = useRef<(HTMLDivElement | null)[]>([]);
  const slotBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const ultPathRef = useRef<SVGPathElement | null>(null);
  const ultTextRef = useRef<HTMLDivElement | null>(null);
  const ultBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevCdFracRef = useRef<number[]>([0, 0, 0, 0, 0, 0]);
  const prevUltFracRef = useRef<number>(0);

  const hotbarRefs: HotbarTelemetryRefs = {
    slotPathRefs,
    slotTextRefs,
    slotBtnRefs,
    ultPathRef,
    ultTextRef,
    ultBtnRef,
  };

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
        window.localStorage?.removeItem('dstlv_settings_v2');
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
    let hudSyncAccum = 0;
    let perfTimer = 0;
    let smoothedMs = 16.7;
    let lastRenderCounter = renderCountRef.current;

    const applyFastDom = (fast: FastHudTelemetry) => {
      if (castFillRef.current) {
        castFillRef.current.style.width = `${(fast.isCasting ? fast.castProgress : 0) * 100}%`;
      }
      if (swingFillRef.current) {
        swingFillRef.current.style.width = `${fast.swingFrac * 100}%`;
      }
      if (gcdFillRef.current) {
        gcdFillRef.current.style.width = `${fast.gcdFrac * 100}%`;
      }
      if (hpPotPathRef.current) {
        hpPotPathRef.current.setAttribute(
          'd',
          fast.hpPotionCdFrac > 0
            ? wedgePath(GLOBE_SIZE * 0.5, GLOBE_SIZE * 0.5, GLOBE_SIZE * 0.55, fast.hpPotionCdFrac)
            : '',
        );
      }
      if (resPotPathRef.current) {
        resPotPathRef.current.setAttribute(
          'd',
          fast.resPotionCdFrac > 0
            ? wedgePath(GLOBE_SIZE * 0.5, GLOBE_SIZE * 0.5, GLOBE_SIZE * 0.55, fast.resPotionCdFrac)
            : '',
        );
      }

      for (let i = 0; i < 6; i++) {
        const frac = fast.cooldownFracs[i] ?? 0;
        const pathEl = slotPathRefs.current[i];
        const textEl = slotTextRefs.current[i];
        const btnEl = slotBtnRefs.current[i];
        if (pathEl) {
          pathEl.setAttribute(
            'd',
            frac > 0 ? wedgePath(SLOT_SIZE * 0.5, SLOT_SIZE * 0.5, SLOT_SIZE * 0.85, frac) : '',
          );
        }
        if (textEl) {
          if (frac > 0) {
            const cdLeft = fast.cooldownsLeft[i] ?? 0;
            textEl.style.display = 'flex';
            textEl.textContent = cdLeft < 10 ? cdLeft.toFixed(1) : String(Math.ceil(cdLeft));
          } else {
            textEl.style.display = 'none';
          }
        }
        // Trigger ready flash animation cleanly when cooldown reaches 0
        if (prevCdFracRef.current[i] > 0 && frac <= 0 && btnEl) {
          btnEl.classList.remove('dstlv-ready-flash');
          void btnEl.offsetWidth;
          btnEl.classList.add('dstlv-ready-flash');
        }
        prevCdFracRef.current[i] = frac;
      }

      const uFrac = fast.ultCooldownFrac;
      if (ultPathRef.current) {
        ultPathRef.current.setAttribute(
          'd',
          uFrac > 0 ? wedgePath(ULT_SIZE * 0.5, ULT_SIZE * 0.5, ULT_SIZE * 0.8, uFrac) : '',
        );
      }
      if (ultTextRef.current) {
        if (uFrac > 0) {
          const uCd = fast.ultCooldownLeft;
          ultTextRef.current.style.display = 'flex';
          ultTextRef.current.textContent = uCd < 10 ? uCd.toFixed(1) : String(Math.ceil(uCd));
        } else {
          ultTextRef.current.style.display = 'none';
        }
      }
      if (prevUltFracRef.current > 0 && uFrac <= 0 && ultBtnRef.current) {
        ultBtnRef.current.classList.remove('dstlv-ready-flash');
        void ultBtnRef.current.offsetWidth;
        ultBtnRef.current.classList.add('dstlv-ready-flash');
      }
      prevUltFracRef.current = uFrac;
    };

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
          applyFastDom(safeSimRef.current.getFastHudTelemetry());
          hudSyncAccum += dt;
          if (hudSyncAccum >= 0.09) {
            hudSyncAccum = 0;
            refreshHud();
          }
        }

        smoothedMs = smoothedMs * 0.9 + dt * 1000 * 0.1;
        frameCount += 1;
        perfTimer += dt;
        if (perfTimer >= 0.5) {
          const renders = renderCountRef.current - lastRenderCounter;
          lastRenderCounter = renderCountRef.current;
          setPerf({
            fps: Math.round(frameCount / perfTimer),
            frameMs: smoothedMs,
            hudRendersPerSec: Math.round(renders / perfTimer),
          });
          frameCount = 0;
          perfTimer = 0;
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

  const layout = settings.hud_layout ?? defaultHudLayout();
  const groupStyle = (id: HudGroupId): React.CSSProperties => {
    const g = layout[id];
    return {
      transform: `translate(${g.x}px, ${g.y}px) scale(${g.scale})`,
      opacity: g.opacity,
      zIndex: g.z,
    };
  };

  const hpGlobeLp = useLongPressHandlers({
    onTap: () => {
      safeSimRef.current.useHpPotion();
      refreshHud();
    },
    onLongPress: (el) => {
      showTooltip(
        {
          kind: 'globe',
          globeKind: 'hp',
          title: 'Health Potion Globe',
          valueText: `${Math.ceil(p.hp)} / ${Math.round(p.maxHp)} HP · ${p.hpPotionCharges}/${p.hpPotionMax} Charges`,
          detail: 'Tap to drink a crimson draught restoring 35% of Maximum Health (15s cooldown). Absorbs appear as a frost rim.',
        },
        el,
      );
    },
  });

  const resGlobeLp = useLongPressHandlers({
    onTap: () => {
      safeSimRef.current.useResourcePotion();
      refreshHud();
    },
    onLongPress: (el) => {
      const rName = p.resourceKind === 'rage' ? 'Rage' : 'Mana';
      showTooltip(
        {
          kind: 'globe',
          globeKind: 'resource',
          title: `${rName} Potion Globe`,
          valueText: `${Math.floor(p.resource)} / ${Math.round(p.resourceMax)} ${rName} · ${p.resPotionCharges}/${p.resPotionMax} Charges`,
          detail: `Tap to restore 35% ${rName} immediately (15s cooldown). Spend ${rName} to cast empowered abilities.`,
        },
        el,
      );
    },
  });

  const navButtons = [
    {
      id: 'equip' as const,
      label: 'Character',
      icon: 'nav_character' as const,
      active: bagOpen && bagTab === 'equip',
    },
    {
      id: 'bag' as const,
      label: 'Inventory',
      icon: 'nav_inventory' as const,
      active: bagOpen && bagTab === 'bag',
    },
    {
      id: 'spells' as const,
      label: 'Powers',
      icon: 'nav_powers' as const,
      active: passivesOpen,
    },
    {
      id: 'skills' as const,
      label: 'Skill Tree',
      icon: 'nav_skilltree' as const,
      active: skillsOpen,
    },
  ];

  const isPadRight = settings.pad_side === 'right';

  return (
    <div className="dstlv-portrait-shell">
      {/* Top Responsive Arena Viewport */}
      <div
        style={{
          position: 'relative',
          flex: '1 1 0',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <ArenaCanvas
          simRef={safeSimRef}
          effectsQuality={settings.effects_quality}
          onTargetTap={refreshHud}
        />

        {/* Top Bar: Utility Triggers + Live DPS Card */}
        <div
          style={{
            position: 'absolute',
            left: 'max(8px, var(--sal))',
            right: 'max(8px, var(--sar))',
            top: 'max(8px, var(--sat))',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 6,
            zIndex: 28,
            pointerEvents: 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, pointerEvents: 'auto' }}>
            <button
              type="button"
              aria-label="Settings"
              onClick={() => openPanel('settings')}
              style={{
                minWidth: UITokens.TOUCH_MIN,
                minHeight: UITokens.TOUCH_MIN,
                padding: '0 8px',
                backgroundColor: settingsOpen ? 'rgba(217, 153, 71, 0.24)' : 'rgba(16, 17, 22, 0.78)',
                border: `1.5px solid ${settingsOpen ? UITokens.ACCENT : 'rgba(140, 99, 48, 0.65)'}`,
                borderRadius: 10,
                color: settingsOpen ? UITokens.ACCENT : UITokens.TEXT,
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}
            >
              <UiIcon name="nav_settings" size={18} />
            </button>

            <button
              type="button"
              onClick={() => {
                safeSimRef.current.toggleAutoTarget();
                refreshHud();
              }}
              style={{
                minHeight: UITokens.TOUCH_MIN,
                padding: '0 10px',
                backgroundColor: 'rgba(16, 17, 22, 0.78)',
                border: '1px solid rgba(110, 114, 130, 0.55)',
                borderRadius: 10,
                color: p.autoTarget ? UITokens.TEXT : UITokens.TEXT_MUTED,
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {p.autoTarget ? 'Auto' : 'Facing'}
            </button>

            {settings.tuning_panel && (
              <button
                type="button"
                aria-label="Dev Inspector"
                onClick={() => openPanel('dev')}
                style={{
                  minWidth: UITokens.TOUCH_MIN,
                  minHeight: UITokens.TOUCH_MIN,
                  padding: '0 10px',
                  backgroundColor: tuningOpen ? 'rgba(217, 153, 71, 0.24)' : 'rgba(16, 17, 22, 0.78)',
                  border: `1px solid ${tuningOpen ? UITokens.ACCENT : 'rgba(140, 99, 48, 0.65)'}`,
                  borderRadius: 10,
                  color: tuningOpen ? UITokens.ACCENT : UITokens.TEXT_MUTED,
                  fontSize: UITokens.FONT_SMALL,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Dev
              </button>
            )}
          </div>

          {settings.show_dps_meter && (
            <div
              style={{
                pointerEvents: 'auto',
                padding: '4px 6px 4px 10px',
                backgroundColor: 'rgba(14, 15, 20, 0.78)',
                backdropFilter: 'blur(4px)',
                border: `1px solid rgba(140, 99, 48, 0.52)`,
                borderRadius: 10,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <div>
                <div className="dstlv-mono" style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                  <span style={{ fontSize: UITokens.FONT_SMALL, fontWeight: 700, color: UITokens.TEXT_MUTED }}>
                    DPS
                  </span>
                  <span style={{ fontSize: UITokens.FONT_LG, fontWeight: 800, color: UITokens.ACCENT }}>
                    {Math.round(hud.dps.rollingDps).toLocaleString()}
                  </span>
                </div>
                <div className="dstlv-mono" style={{ fontSize: UITokens.FONT_SMALL, color: UITokens.TEXT_MUTED }}>
                  PK {Math.round(hud.dps.peakDps).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                aria-label="Reset DPS Meter"
                onClick={() => {
                  safeSimRef.current.resetDpsMeter();
                  refreshHud();
                }}
                style={{
                  minWidth: UITokens.TOUCH_MIN,
                  minHeight: UITokens.TOUCH_MIN,
                  padding: '0 8px',
                  backgroundColor: 'rgba(34, 36, 44, 0.85)',
                  border: `1px solid ${UITokens.BORDER}`,
                  borderRadius: 8,
                  color: UITokens.TEXT_MUTED,
                  fontSize: UITokens.FONT_SMALL,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Rst
              </button>
            </div>
          )}
        </div>

        {/* Target Frame */}
        {hud.targetEnemy && !anyPopupOpen && (
          <div
            style={{
              position: 'absolute',
              left: 8,
              right: 8,
              top: 'calc(max(8px, var(--sat)) + 52px)',
              zIndex: 27,
            }}
          >
            <TargetFrame
              target={hud.targetEnemy}
              onClearTarget={() => {
                safeSimRef.current.selectTargetEnemy(null);
                refreshHud();
              }}
            />
          </div>
        )}

        {/* Performance Overlay */}
        {settings.perf_overlay && (
          <PerfOverlay
            fps={perf.fps}
            frameMs={perf.frameMs}
            liveVfx={hud.liveVfxCount}
            entities={hud.entityCount}
            hudRendersPerSec={perf.hudRendersPerSec}
          />
        )}

        {/* Active Player Buffs & Debuffs Row + Loot/Level Toasts */}
        <div
          style={{
            position: 'absolute',
            left: 8,
            right: 8,
            bottom: 24,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            pointerEvents: 'none',
            zIndex: 30,
          }}
        >
          {hud.toasts.slice(-2).map((t) => (
            <div
              key={t.id}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                backgroundColor: 'rgba(16, 17, 23, 0.88)',
                border: `1px solid ${t.color}`,
                color: t.color,
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
                textAlign: 'center',
                boxShadow: '0 4px 12px rgba(0,0,0,0.6)',
              }}
            >
              <span>{t.title}</span>
              {t.subtitle ? <span style={{ color: UITokens.TEXT }}> · {t.subtitle}</span> : null}
            </div>
          ))}

          {(p.buffs.length > 0 || p.absorbRemaining > 0) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6, pointerEvents: 'auto' }}>
              {p.absorbRemaining > 0 && (
                <BuffChip
                  effectId="effect_frost_shield"
                  name="Barrier"
                  remainingText={`${Math.ceil(p.absorbRemaining)}`}
                  color={UITokens.ABSORB}
                  onInspect={(el) =>
                    showTooltip(
                      {
                        kind: 'buff',
                        effectId: 'effect_frost_shield',
                        name: 'Frost Barrier',
                        remaining: p.buffs.find((b) => b.id === 'effect_frost_shield')?.remaining ?? 6,
                        color: UITokens.ABSORB,
                        description: `Absorbs ${Math.ceil(p.absorbRemaining)} / ${Math.ceil(p.absorbMax)} incoming damage.`,
                      },
                      el,
                    )
                  }
                />
              )}
              {p.buffs.map((b) => (
                <BuffChip
                  key={b.id}
                  effectId={b.id}
                  name={b.name}
                  remainingText={b.remaining >= 900 ? 'ON' : `${b.remaining.toFixed(1)}s`}
                  color={b.color}
                  onInspect={(el) =>
                    showTooltip(
                      { kind: 'buff', effectId: b.id, name: b.name, remaining: b.remaining, color: b.color },
                      el,
                    )
                  }
                />
              ))}
            </div>
          )}
        </div>

        {/* Death Recap Overlay */}
        {(hud.deathRecap || p.isDead) && hud.deathRecap && (
          <DeathRecapOverlay
            recap={hud.deathRecap}
            onRespawn={() => {
              safeSimRef.current.triggerImmediateRespawn();
              refreshHud();
            }}
            onDismiss={() => {
              safeSimRef.current.dismissDeathRecap();
              refreshHud();
            }}
          />
        )}

        {/* Menu Overlays Inside Arena Viewport */}
        {passivesOpen && (
          <PassivesOverlay
            player={p}
            spellPool={safeSimRef.current.getClassSpellPool()}
            onAssignSlot={(slotIndex, spellId) => {
              safeSimRef.current.setActiveSlotSpell(slotIndex, spellId);
              refreshHud();
            }}
            onResetLoadout={() => {
              safeSimRef.current.resetSpecLoadout();
              refreshHud();
            }}
            onClose={() => setPassivesOpen(false)}
          />
        )}

        {skillsOpen && <SkillTreeOverlay player={p} onClose={() => setSkillsOpen(false)} />}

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
            onSalvage={(itemId) => {
              safeSimRef.current.salvageItem(itemId);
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
            specName={p.specName}
            onChange={updateSetting}
            onCycleSpec={() => {
              safeSimRef.current.cycleSpec();
              refreshHud();
            }}
            onOpenDevInspector={() => openPanel('dev')}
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

      {/* Bottom Dark-Iron Control Deck (True CSS Pixels) */}
      <div
        className="dstlv-dark-iron-deck"
        style={{
          position: 'relative',
          flex: '0 0 auto',
          borderTop: `2px solid ${UITokens.BRONZE}`,
          boxShadow: 'inset 0 1px 0 rgba(217, 153, 71, 0.22)',
          paddingTop: 6,
          paddingLeft: 'max(8px, var(--sal))',
          paddingRight: 'max(8px, var(--sar))',
          paddingBottom: 'max(8px, var(--sab))',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          zIndex: 15,
        }}
      >
        {/* Top HUD Strip: HP Globe + Stacked Center Bars + Resource Globe */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: Math.max(4, layout.hud_strip.spacing),
            marginTop: -22,
            ...groupStyle('hud_strip'),
          }}
        >
          {/* HP Potion Globe */}
          <button
            type="button"
            aria-label="Health Potion Globe"
            {...hpGlobeLp}
            style={{
              position: 'relative',
              width: GLOBE_SIZE,
              height: GLOBE_SIZE,
              borderRadius: '50%',
              backgroundColor: '#1b1113',
              border: `2px solid ${p.hpPotionCharges > 0 ? '#9c7036' : '#58442a'}`,
              padding: 0,
              flexShrink: 0,
              cursor: 'pointer',
              outline: 'none',
              touchAction: 'none',
            }}
          >
            <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden' }}>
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
              <svg width={GLOBE_SIZE} height={GLOBE_SIZE} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                <path ref={hpPotPathRef} d="" fill="rgba(8, 8, 12, 0.58)" />
              </svg>
              <div
                className="dstlv-mono"
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: UITokens.FONT_SMALL,
                  fontWeight: 800,
                  color: '#f7f8fb',
                  textShadow: '0 1px 3px rgba(0,0,0,0.95)',
                  pointerEvents: 'none',
                }}
              >
                {Math.ceil(p.hp)}
              </div>
            </div>
            <div
              className="dstlv-mono"
              style={{
                position: 'absolute',
                left: '50%',
                bottom: -6,
                transform: 'translateX(-50%)',
                minWidth: 20,
                height: 18,
                padding: '0 5px',
                borderRadius: 6,
                backgroundColor: '#191a20',
                border: `1px solid ${p.hpPotionCharges > 0 ? '#a8783a' : '#4a453f'}`,
                color: p.hpPotionCharges > 0 ? '#f0c67a' : UITokens.TEXT_DIM,
                fontSize: UITokens.FONT_SMALL,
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

          {/* Center Stacked 3 Rows: Omens / Cast Bar / Swing+GCD */}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5, paddingTop: 4 }}>
            {/* Row 1: Aspect Points / Omens */}
            <OmenStripButton
              charges={p.charges}
              maxCharges={Math.max(3, p.chargesMax)}
              label={p.aspectPointLabel}
              color={p.aspectPointColor || '#df732b'}
              onInspect={(el) =>
                showTooltip(
                  {
                    kind: 'globe',
                    globeKind: 'omen',
                    title: `${p.aspectPointLabel} · Omens`,
                    valueText: `${p.charges} / ${p.chargesMax}`,
                    detail: 'Aspect combo points generated by core skills and spent to empower finisher abilities.',
                  },
                  el,
                )
              }
            />

            {/* Row 2: Slim Clear Purple Cast Bar (updated directly via DOM ref) */}
            <div
              style={{
                height: 6,
                borderRadius: 3,
                backgroundColor: 'rgba(26, 22, 34, 0.72)',
                overflow: 'hidden',
              }}
            >
              <div
                ref={castFillRef}
                style={{
                  width: '0%',
                  height: '100%',
                  backgroundColor: UITokens.CAST_PURPLE,
                }}
              />
            </div>

            {/* Row 3: Auto-attack fill + GCD hairline (updated directly via DOM refs) */}
            <div
              style={{
                position: 'relative',
                height: 4,
                borderRadius: 2,
                backgroundColor: 'rgba(156, 138, 114, 0.35)',
                overflow: 'hidden',
              }}
            >
              <div
                ref={swingFillRef}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: '0%',
                  backgroundColor: 'rgba(182, 160, 130, 0.48)',
                }}
              />
              <div
                ref={gcdFillRef}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 1,
                  height: 2,
                  width: '0%',
                  backgroundColor: 'rgba(235, 228, 214, 0.85)',
                }}
              />
            </div>
          </div>

          {/* Resource Potion Globe */}
          <button
            type="button"
            aria-label="Resource Potion Globe"
            {...resGlobeLp}
            style={{
              position: 'relative',
              width: GLOBE_SIZE,
              height: GLOBE_SIZE,
              borderRadius: '50%',
              backgroundColor: '#101521',
              border: `2px solid ${p.resPotionCharges > 0 ? '#9c7036' : '#58442a'}`,
              padding: 0,
              flexShrink: 0,
              cursor: 'pointer',
              outline: 'none',
              touchAction: 'none',
            }}
          >
            <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden' }}>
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
              <svg width={GLOBE_SIZE} height={GLOBE_SIZE} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                <path ref={resPotPathRef} d="" fill="rgba(8, 8, 12, 0.58)" />
              </svg>
              <div
                className="dstlv-mono"
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: UITokens.FONT_SMALL,
                  fontWeight: 800,
                  color: '#f7f8fb',
                  textShadow: '0 1px 3px rgba(0,0,0,0.95)',
                  pointerEvents: 'none',
                }}
              >
                {Math.floor(p.resource)}
              </div>
            </div>
            <div
              className="dstlv-mono"
              style={{
                position: 'absolute',
                left: '50%',
                bottom: -6,
                transform: 'translateX(-50%)',
                minWidth: 20,
                height: 18,
                padding: '0 5px',
                borderRadius: 6,
                backgroundColor: '#191a20',
                border: `1px solid ${p.resPotionCharges > 0 ? '#a8783a' : '#4a453f'}`,
                color: p.resPotionCharges > 0 ? '#8bc2ff' : UITokens.TEXT_DIM,
                fontSize: UITokens.FONT_SMALL,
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
        </div>

        {/* Deck Main Control Row (Flips sides cleanly if pad_side === 'right') */}
        <div
          style={{
            display: 'flex',
            flexDirection: isPadRight ? 'row-reverse' : 'row',
            alignItems: 'stretch',
            justifyContent: 'space-between',
            gap: 8,
            minHeight: 196,
          }}
        >
          {/* Movement Side: Faint Stats behind Joystick/Pad + optional Jump button */}
          <div
            style={{
              position: 'relative',
              flex: '1 1 0',
              minWidth: 140,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {/* Unboxed Faint Stats Behind Joystick */}
            <div
              className="dstlv-mono"
              style={{
                position: 'absolute',
                left: 6,
                top: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: Math.max(2, layout.stats.spacing),
                color: 'rgba(218, 206, 184, 0.52)',
                fontSize: UITokens.FONT_SMALL,
                fontWeight: 700,
                pointerEvents: 'none',
                ...groupStyle('stats'),
              }}
            >
              <div>DPS {Math.round(hud.dps.rollingDps).toLocaleString()}</div>
              <div>Haste {Math.round(p.stats.haste * 100)}%</div>
              <div>Crit {Math.round(p.stats.crit_chance * 100)}%</div>
              <div>Move {Math.round(p.effectiveRunSpeed)}</div>
            </div>

            <div style={{ flex: 1, minHeight: 150, ...groupStyle('joystick_zone') }}>
              {settings.control_mode === 'joystick' ? (
                <FloatingJoystick
                  baseRadius={settings.joystick_radius}
                  fullSpeedAt={settings.full_speed_at}
                  deadzone={settings.joystick_deadzone}
                  padSizeScale={settings.pad_size}
                  opacity={settings.pad_opacity}
                  haptics={settings.haptics}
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
                  haptics={settings.haptics}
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
            </div>

            {settings.jump_button && (
              <button
                type="button"
                aria-label="Jump"
                onPointerDown={(e) => {
                  e.preventDefault();
                  safeSimRef.current.triggerJumpPress();
                  safeSimRef.current.input.keyboardJumpHeld = true;
                }}
                onPointerUp={() => {
                  safeSimRef.current.input.keyboardJumpHeld = false;
                }}
                onPointerCancel={() => {
                  safeSimRef.current.input.keyboardJumpHeld = false;
                }}
                style={{
                  alignSelf: isPadRight ? 'flex-end' : 'flex-start',
                  minWidth: 64,
                  minHeight: UITokens.TOUCH_MIN,
                  padding: '0 12px',
                  borderRadius: 10,
                  backgroundColor: 'rgba(28, 30, 38, 0.72)',
                  border: '1px solid rgba(140, 99, 48, 0.65)',
                  color: UITokens.TEXT_MUTED,
                  fontSize: UITokens.FONT_SMALL,
                  fontWeight: 700,
                  cursor: 'pointer',
                  zIndex: 25,
                  touchAction: 'none',
                }}
              >
                Jump
              </button>
            )}
          </div>

          {/* Action Side: Hotbar Grid + ULT + Divider + 4 Stencil Nav Buttons */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: isPadRight ? 'flex-start' : 'flex-end',
              justifyContent: 'space-between',
              gap: 6,
            }}
          >
            <StaircaseHotbar
              player={p}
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
              gridLayout={layout.ability_grid}
              ultLayout={layout.ultimate}
              telemetryRefs={hotbarRefs}
              onActivate={activateSlot}
              onActivateUlt={activateUlt}
            />

            <div
              style={{
                width: '100%',
                height: 1,
                backgroundColor: 'rgba(140, 99, 48, 0.44)',
              }}
            />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: Math.max(4, Math.round(layout.navigation.spacing)),
                ...groupStyle('navigation'),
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
                    minWidth: UITokens.TOUCH_MIN,
                    minHeight: UITokens.TOUCH_MIN,
                    width: UITokens.TOUCH_MIN,
                    height: UITokens.TOUCH_MIN,
                    padding: 0,
                    borderRadius: 10,
                    backgroundColor: btn.active ? 'rgba(217, 153, 71, 0.24)' : '#1c1d24',
                    border: `1.5px solid ${btn.active ? UITokens.BRONZE_BRIGHT : 'rgba(140, 99, 48, 0.65)'}`,
                    color: btn.active ? UITokens.BRONZE_BRIGHT : UITokens.TEXT,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <UiIcon
                    name={btn.icon}
                    size={22}
                    color={btn.active ? UITokens.BRONZE_BRIGHT : '#e6e8f0'}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Landscape Mobile Orientation Lock Hint */}
      <div className="dstlv-portrait-hint">
        <div className="dstlv-display" style={{ fontSize: 20, fontWeight: 800, color: UITokens.ACCENT }}>
          Portrait Mode Only
        </div>
        <div style={{ fontSize: UITokens.FONT_BODY, color: UITokens.TEXT_MUTED }}>
          Rotate your device upright to continue playing.
        </div>
      </div>
    </div>
  );
};

const BuffChip: React.FC<{
  effectId: string;
  name: string;
  remainingText: string;
  color: string;
  onInspect: (el: HTMLElement) => void;
}> = ({ effectId, name, remainingText, color, onInspect }) => {
  const lp = useLongPressHandlers({
    onTap: () => {},
    onLongPress: onInspect,
  });
  return (
    <button
      type="button"
      {...lp}
      onClick={(e) => onInspect(e.currentTarget)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        minHeight: UITokens.TOUCH_MIN,
        padding: '4px 10px',
        borderRadius: 8,
        backgroundColor: 'rgba(16, 17, 23, 0.86)',
        border: `1px solid ${color}99`,
        color,
        fontSize: UITokens.FONT_SMALL,
        fontWeight: 700,
        cursor: 'pointer',
      }}
    >
      <UiIcon
        name={effectId.includes('frost') || effectId.includes('chill') ? 'snowflake' : 'flame'}
        size={13}
        color={color}
      />
      <span>{name}</span>
      <span className="dstlv-mono">{remainingText}</span>
    </button>
  );
};

const OmenStripButton: React.FC<{
  charges: number;
  maxCharges: number;
  label: string;
  color: string;
  onInspect: (el: HTMLElement) => void;
}> = ({ charges, maxCharges, label, color, onInspect }) => {
  const lp = useLongPressHandlers({
    onTap: () => {},
    onLongPress: onInspect,
  });
  return (
    <button
      type="button"
      aria-label={`${label}: ${charges}/${maxCharges}`}
      {...lp}
      onClick={(e) => onInspect(e.currentTarget)}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        minHeight: UITokens.TOUCH_MIN,
        background: 'transparent',
        border: 'none',
        padding: '4px 10px',
        cursor: 'pointer',
      }}
    >
      {Array.from({ length: maxCharges }, (_, idx) => {
        const lit = idx < charges;
        return (
          <UiIcon
            key={idx}
            name="flame"
            size={18}
            color={lit ? color : 'rgba(116, 98, 76, 0.42)'}
          />
        );
      })}
    </button>
  );
};

export const BattleHUD: React.FC = () => (
  <TooltipProvider>
    <BattleHUDInner />
  </TooltipProvider>
);
