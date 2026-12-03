import React, { useEffect, useRef, useState } from 'react';
import { ArenaCanvas } from '../canvas/ArenaCanvas';
import { cueBus } from '../engine/cueBus';
import { loadSaveState, persistSaveState } from '../engine/saveState';
import { loadSettings, saveSettings } from '../engine/settings';
import { GameSimulation } from '../engine/simulation';
import { loadCombatLayout, saveCombatLayout, resetCombatLayout, type CombatLayout } from '../engine/combatLayout';
import { UITokens } from '../theme/tokens';
import type { HudState, SettingsState } from '../types/game';
import { BagOverlay } from './BagOverlay';
import { PassivesOverlay } from './PassivesOverlay';
import { PerfOverlay } from './PerfOverlay';
import { SettingsOverlay } from './SettingsOverlay';
import { TuningPanel } from './TuningPanel';
import { PortraitCombatConsole } from './PortraitCombatConsole';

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
  const [combatLayout, setCombatLayout] = useState<CombatLayout>(() => loadCombatLayout());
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
    safeSimRef.current.tryActivate(idx);
    refreshHud();
  };

  // Preserve the existing keyboard ultimate shortcut; the on-screen ULT remains a visual placeholder.
  const activateUlt = () => {
    safeSimRef.current.tryActivateUlt();
    refreshHud();
  };

  const updateCombatLayout = (group: keyof CombatLayout['groups'], patch: Partial<CombatLayout['groups'][typeof group]>) => {
    setCombatLayout((current) => {
      const next = { ...current, groups: { ...current.groups, [group]: { ...current.groups[group], ...patch } } };
      saveCombatLayout(next);
      return next;
    });
  };
  const resetCombatInterface = () => setCombatLayout(resetCombatLayout());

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

        {/* Reserved future header zone (top 8% of the game view) */}
        <div style={{position:'absolute',left:0,top:0,width:720,height:102,pointerEvents:'none',zIndex:17}} />
        {/* Display-only enemy target placeholder below the reserved header */}
        <div style={{position:'absolute',left:230,top:112,width:260,height:54,zIndex:18,background:'rgba(15,16,21,.78)',border:'1px solid rgba(166,128,76,.7)',borderRadius:8,padding:'6px 10px',display:'flex',flexDirection:'column',gap:5,pointerEvents:'none'}}>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:12,fontWeight:700,color:'#e7dfd2'}}><span>ENEMY TARGET</span><span style={{color:'#c5a36f'}}>—</span></div>
          <div style={{height:7,background:'#45232a',borderRadius:5,overflow:'hidden'}}><div style={{width:'100%',height:'100%',background:'#a94449'}}/></div>
        </div>
        {/* Settings moved to the upper-right of the game view */}
        <button type="button" aria-label="Settings" onClick={() => openPanel('settings')} style={{position:'absolute',right:14,top:14,width:42,height:42,zIndex:22,borderRadius:9,border:'1px solid rgba(166,128,76,.65)',background:'rgba(17,18,23,.78)',color:'#d8bd8b',fontSize:21}}>⚙</button>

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

        <PortraitCombatConsole
          player={p}
          dps={hud.dps}
          layout={combatLayout}
          bagCount={hud.bag.length}
          passivesOpen={passivesOpen}
          bagOpen={bagOpen}
          bagTab={bagTab}
          settingsOpen={settingsOpen}
          onActivate={activateSlot}
          onOpenPanel={openPanel}
          onMove={(axis, active, jump) => {
            const sim = safeSimRef.current;
            sim.input.controlAxisX = axis;
            sim.input.controlActive = active;
            sim.input.controlDigital = Math.abs(axis) >= 0.999;
            sim.input.controlJumpHeld = jump;
          }}
          onJump={() => safeSimRef.current.triggerJumpPress()}
          onDrop={() => safeSimRef.current.triggerDropPress()}
        />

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
            combatLayout={combatLayout}
            onCombatLayoutChange={updateCombatLayout}
            onResetCombatLayout={resetCombatInterface}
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
