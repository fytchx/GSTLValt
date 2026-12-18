import { playSfx, unlockAudio } from '../audio/sfx';
// Run screen: canvas + ornate lean HUD. The game loop never goes through React:
// the canvas and HUD bars are written directly each frame, and React only
// re-renders when the run state changes (level-up, pause, death, victory).

import './hudGothic.css';
import React, { useEffect, useRef, useState } from 'react';
import { ABILITIES, ELITE_RULES, MAX_ABILITY_LEVEL, SYNERGIES } from '../data/index';
import { STEP, SurvivorsSim, type Choice, type SimBanner, type TraderOffer } from '../engine/sim';
import { randomSeedCode } from '../engine/rng';
import { SurvivorsRenderer } from '../canvas/renderer';
import { LevelUpModal } from './LevelUpModal';
import { TraderModal } from './TraderModal';
import { ReliquaryModal } from './ReliquaryModal';
import { RunEndModal } from './RunEndModal';
import type { RunSetup } from './CampfireHub';
import type { RunRewards } from '../engine/lootAndCraft';
import {buzz, getSettings, onSettings, stickVector } from '../settings';
import { SettingsModal } from './SettingsModal';
import { DEV_MENU, RunDevMenu } from './DevMenu';
import { useSettings } from './useSettings';
import { iconFor, isMedallionIcon } from './icons';
import { V2Button, V2Frame } from './V2';

function fmtTime(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface Stick {
  id: number;
  ox: number;
  oy: number;
  x: number;
  y: number;
}

export const SurvivorsHUD: React.FC<{
  setup: RunSetup;
  onRestart: () => void;
  onQuit: () => void;
  /** Called exactly once when the run ends; pays out and returns the rewards. */
  onFinish: (sim: SurvivorsSim) => RunRewards;
}> = ({ setup, onRestart, onQuit, onFinish }) => {
  const debug = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SurvivorsSim | null>(null);
  if (!simRef.current)
    simRef.current = new SurvivorsSim({
      classId: setup.classId,
      starters: setup.starters,
      specId: setup.specId,
      specIds: setup.specIds,
      dashId: setup.dashId,
      seed: setup.seed?.trim() || randomSeedCode(),
      lastEcho: setup.lastEcho,
      bonuses: setup.bonuses,
      enhancers: setup.enhancers,
      rerollTokens: setup.rerollTokens,
      endless: setup.endless,
    });
  const sim = simRef.current;

  const hpRef = useRef<HTMLDivElement>(null);
  const hpText = useRef<HTMLSpanElement>(null);
  const xpRef = useRef<HTMLDivElement>(null);
  const xpTextRef = useRef<HTMLSpanElement>(null);
  const resRef = useRef<HTMLDivElement>(null);
  const resWrap = useRef<HTMLDivElement>(null);
  const lvRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const teRef = useRef<HTMLSpanElement>(null);
  const chestRef = useRef<HTMLSpanElement>(null);
  const satRef = useRef<HTMLSpanElement>(null);
  const satIcRef = useRef<HTMLSpanElement>(null);
  const waveRef = useRef<HTMLSpanElement>(null);
  const killsRef = useRef<HTMLSpanElement>(null);
  const chargeFill = useRef<HTMLDivElement>(null);
  const chargeBtn = useRef<HTMLButtonElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);
  const stickBase = useRef<HTMLDivElement>(null);
  const stickKnob = useRef<HTMLDivElement>(null);

  const settings = useSettings();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [runState, setRunState] = useState(sim.state);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [traderOffers, setTraderOffers] = useState<TraderOffer[]>([]);
  const [paused, setPaused] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [eliteBanner, setEliteBanner] = useState<SimBanner | null>(null);
  const [abilityCount, setAbilityCount] = useState(sim.abilities.length);
  const pausedRef = useRef(false);
  const [rewards, setRewards] = useState<RunRewards | null>(null);
  const finishedRef = useRef(false);
  const goldRef = useRef<HTMLSpanElement>(null);
  pausedRef.current = paused || settingsOpen || devOpen;

  const keys = useRef(new Set<string>());
  const stick = useRef<Stick | null>(null);

  // ---------------------------------------------------------------- loop
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d', { alpha: false })!;
    const renderer = new SurvivorsRenderer();
    renderer.setWeapon(setup.weaponName, sim.cls.id);
    let cssW = 0;
    let cssH = 0;
    let dpr = 1;
    const applySettings = () => {
      const st = getSettings();
      renderer.showDamage = st.damageNumbers;
      renderer.reducedFx = st.effects === 'reduced';
      renderer.lighting = st.glow;
      renderer.quality = st.quality;
      renderer.cameraZoom = st.cameraZoom;
      renderer.smoothing = st.smoothing;
      renderer.fog = st.fog;
      renderer.shake = st.screenShake;
    };
    const resize = () => {
      const nextW = canvas.clientWidth;
      const nextH = canvas.clientHeight;
      // Ignore transient 0x0 sizes when backgrounded on Android/iOS (prevents black screen on resume)
      if (nextW < 1 || nextH < 1) return;
      dpr = Math.min(getSettings().dprScale, window.devicePixelRatio || 1);
      cssW = nextW;
      cssH = nextH;
      const bw = Math.round(cssW * dpr);
      const bh = Math.round(cssH * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      renderer.snap(sim, cssW, cssH);
    };
    resize();
    applySettings();
    const offSettings = onSettings(() => {
      applySettings();
      resize();
    });
    const onVisible = () => {
      if (!document.hidden) {
        last = performance.now();
        resize();
        if (cssW >= 1 && cssH >= 1) renderer.draw(ctx, sim, cssW, cssH, dpr, 0);
      }
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    window.addEventListener('pageshow', onVisible);
    document.addEventListener('visibilitychange', onVisible);

    let raf = 0;
    let bannerTimer = 0;
    let last = performance.now();
    let lastState = sim.state;
    let hudT = 0;
    let fpsFrames = 0;
    let fpsT = 0;
    const MAX_HP_W = 100;

    let lastHurt = 0;
    let lastBuzz = 0;
    let lastHp = -1;
    let lastXp = -1;
    let lastRes = -1;
    let lastBurst = false;
    let lastCd = -1;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      let dt = Math.max(0, (now - last) / 1000);
      last = now;
      if (dt > 0.1) dt = 0.1;

      let mx = 0;
      let my = 0;
      const k = keys.current;
      if (k.has('a') || k.has('arrowleft')) mx -= 1;
      if (k.has('d') || k.has('arrowright')) mx += 1;
      if (k.has('w') || k.has('arrowup')) my -= 1;
      if (k.has('s') || k.has('arrowdown')) my += 1;
      const st = stick.current;
      if (st) {
        const v = stickVector(st.x - st.ox, st.y - st.oy, settingsRef.current);
        if (v[0] !== 0 || v[1] !== 0) {
          mx = v[0];
          my = v[1];
        }
      }
      sim.input.mx = mx;
      sim.input.my = my;

      if (!pausedRef.current) {
        const n = Math.max(1, Math.ceil(dt / STEP - 1e-6));
        const sub = dt / n;
        if (sim.hitStop > 0) {
          sim.hitStop = Math.max(0, sim.hitStop - dt);
        } else {
          for (let i = 0; i < n; i++) sim.step(sub);
        }
      }
      if (sim.sfxQueue.length > 0) {
        for (const sfx of sim.sfxQueue) playSfx(sfx);
        sim.sfxQueue.length = 0;
      }

      if (!document.hidden && cssW >= 1 && cssH >= 1) renderer.draw(ctx, sim, cssW, cssH, dpr, dt);

      // HUD writes (cheap; no React)
      const hpPct = (sim.hp / sim.maxHp) * MAX_HP_W;
      const hpQ = Math.round(hpPct * 4);
      if (hpQ !== lastHp && hpRef.current) hpRef.current.style.height = `${Math.max(0, Math.min(100, hpQ / 4))}%`;
      lastHp = hpQ;
      const xpQ = Math.round((sim.xp / sim.xpNext) * 400);
      if (xpQ !== lastXp && xpRef.current) xpRef.current.style.width = `${xpQ / 4}%`;
      lastXp = xpQ;
      const res = sim.cls.resource;
      if (res && resRef.current) {
        const rq = Math.round((sim.resource / res.max) * 100);
        if (rq !== lastRes) resRef.current.style.width = `${rq}%`;
        lastRes = rq;
        const on = sim.burstTime > 0;
        if (on !== lastBurst && resWrap.current) resWrap.current.classList.toggle('sv-res-burst', on);
        lastBurst = on;
      }
      const cdQ = Math.round((sim.dashCd / (sim.move.cooldown * sim.base.dashCdMul)) * 100);
      if (cdQ !== lastCd) {
        if (chargeFill.current) chargeFill.current.style.height = `${cdQ}%`;
        chargeBtn.current?.classList.toggle('sv-charge-ready', cdQ <= 0);
        chargeBtn.current?.parentElement?.classList.toggle('ready', cdQ <= 0);
      }
      lastCd = cdQ;
      hudT += dt;
      if (hudT > 0.2) {
        hudT = 0;
        if (hpText.current) hpText.current.textContent = `${Math.ceil(sim.hp)} / ${Math.round(sim.maxHp)}`;
        if (lvRef.current) lvRef.current.textContent = `Lv ${sim.level}`;
        if (xpTextRef.current) {
          const pct = Math.min(100, Math.round((sim.xp / Math.max(1, sim.xpNext)) * 100));
          xpTextRef.current.textContent = `LV ${sim.level} · ${pct}%`;
        }
        if (timeRef.current) {
          timeRef.current.textContent = sim.wardenSpawned ? 'THE WARDEN' : fmtTime(sim.act.duration - sim.time);
        }
        if (killsRef.current) killsRef.current.textContent = `${sim.stats.kills}`;
        if (goldRef.current) goldRef.current.textContent = `${sim.goldFound}`;
        if (teRef.current) teRef.current.textContent = `${sim.leyGemsFound}`;
        if (chestRef.current) chestRef.current.textContent = `${sim.chestsFound}`;
        if (satRef.current) {
          const n = sim.satchel.secrets.length;
          satRef.current.parentElement!.style.display = n ? '' : 'none';
          satRef.current.textContent = `${sim.satchel.ap} AP`;
          if (satIcRef.current) paintSatchel(satIcRef.current, Math.min(2, n));
        }
        if (waveRef.current) waveRef.current.textContent = sim.wardenSpawned ? sim.act.name : sim.wave.name;
        const chips = chipsRef.current?.children;
        if (chips) {
          for (let i = 0; i < chips.length && i < sim.abilities.length; i++) {
            const a = sim.abilities[i];
            const fill = chips[i].firstElementChild as HTMLElement | null;
            if (fill) fill.style.height = `${Math.max(0, Math.min(1, a.cd / a.cooldown)) * 100}%`;
          }
        }
      }
      fpsFrames++;
      fpsT += dt;
      if (fpsT >= 1) {
        if (fpsRef.current) fpsRef.current.textContent = `${fpsFrames} fps · ${sim.enemies.length} foes`;
        fpsFrames = 0;
        fpsT = 0;
      }

      if (sim.hurtFlash > lastHurt + 0.05 && now - lastBuzz > 300) {
        buzz(22);
        lastBuzz = now;
      }
      lastHurt = sim.hurtFlash;

      if (sim.state !== lastState) {
        lastState = sim.state;
        if (sim.state === 'levelup') buzz(35);
        setRunState(sim.state);
        setChoices(sim.state === 'levelup' ? sim.choices.slice() : []);
        setTraderOffers(sim.state === 'trader' ? sim.traderOffers.map((o) => ({ ...o })) : []);
        setAbilityCount(sim.abilities.length);
        if ((sim.state === 'dead' || sim.state === 'won') && !finishedRef.current) {
          finishedRef.current = true;
          setRewards(onFinish(sim));
        }
      }
      if (sim.banners.length) {
        const b = sim.banners.shift()!;
        setEliteBanner(b);
        window.clearTimeout(bannerTimer);
        bannerTimer = window.setTimeout(() => setEliteBanner(null), ELITE_RULES.bannerSeconds * 1000);
        if (b.text === 'ELITE INCOMING') buzz(60);
      }
      if (sim.newSynergies.length) {
        const id = sim.newSynergies.shift()!;
        const s = SYNERGIES.find((x) => x.id === id);
        if (s) {
          setBanner(`Fusion! ${s.name}`);
          window.setTimeout(() => setBanner(null), 2600);
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(bannerTimer);
      offSettings();
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      window.removeEventListener('pageshow', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [sim]);

  // ---------------------------------------------------------------- keys
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'shift' || k === 'e') {
        sim.input.dash = true;
        e.preventDefault();
        return;
      }
      if (k === 'escape' || k === 'p') {
        setConfirmAbandon(false);
        setPaused((p) => !p);
        return;
      }
      if (debug && k === 'l') sim.grantLevel();
      if (sim.state === 'levelup' && (k === '1' || k === '2' || k === '3')) {
        pick(Number(k) - 1);
        return;
      }
      keys.current.add(k);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim, debug]);

  const pick = (i: number) => {
    sim.choose(i);
    setAbilityCount(sim.abilities.length);
    setRunState(sim.state);
    setChoices(sim.state === 'levelup' ? sim.choices.slice() : []);
  };

  // ---------------------------------------------------------------- stick
  const fixedCenter = (): [number, number] => {
    const st = settingsRef.current;
    const vv = window.visualViewport;
    const w = vv?.width ?? window.innerWidth;
    const h = vv?.height ?? window.innerHeight;
    const off = st.stickSize + 34;
    return [st.leftHanded ? w - off : off, h - off - 70];
  };
  const showStick = (s: Stick | null) => {
    const b = stickBase.current;
    const kn = stickKnob.current;
    if (!b || !kn) return;
    const st = settingsRef.current;
    const R = st.stickSize;
    const half = R + 4;
    b.style.width = b.style.height = `${half * 2}px`;
    b.style.opacity = String(st.stickOpacity);
    if (!s) {
      if (st.stickMode === 'fixed') {
        const [fx, fy] = fixedCenter();
        b.style.display = 'block';
        b.style.transform = `translate(${fx - half}px, ${fy - half}px)`;
        kn.style.transform = `translate(${half - 22}px, ${half - 22}px)`;
      } else b.style.display = 'none';
      return;
    }
    b.style.display = 'block';
    b.style.transform = `translate(${s.ox - half}px, ${s.oy - half}px)`;
    const dx = s.x - s.ox;
    const dy = s.y - s.oy;
    const len = Math.hypot(dx, dy);
    const m = len > R ? R / len : 1;
    kn.style.transform = `translate(${dx * m + half - 22}px, ${dy * m + half - 22}px)`;
  };
  useEffect(() => {
    if (!stick.current) showStick(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.stickMode, settings.stickSize, settings.stickOpacity, settings.leftHanded]);

  const onDown = (e: React.PointerEvent) => {
    unlockAudio();
    if (stick.current) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    let ox = e.clientX;
    let oy = e.clientY;
    if (settingsRef.current.stickMode === 'fixed') [ox, oy] = fixedCenter();
    stick.current = { id: e.pointerId, ox, oy, x: e.clientX, y: e.clientY };
    showStick(stick.current);
  };
  const onMove = (e: React.PointerEvent) => {
    const s = stick.current;
    if (!s || s.id !== e.pointerId) return;
    s.x = e.clientX;
    s.y = e.clientY;
    if (settingsRef.current.stickMode === 'dynamic') {
      const R = settingsRef.current.stickSize;
      const dx = s.x - s.ox;
      const dy = s.y - s.oy;
      const len = Math.hypot(dx, dy);
      if (len > R) {
        s.ox = s.x - (dx / len) * R;
        s.oy = s.y - (dy / len) * R;
      }
    }
    showStick(s);
  };
  const onUp = (e: React.PointerEvent) => {
    const s = stick.current;
    if (!s || s.id !== e.pointerId) return;
    stick.current = null;
    showStick(null);
  };

  useEffect(() => {
    const vis = () => {
      if (document.hidden && settingsRef.current.autoPause && sim.state === 'playing') setPaused(true);
      keys.current.clear();
      stick.current = null;
      showStick(null);
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim]);

  const moveIcon = iconFor(sim.move.id);

  return (
    <div className="sv-run">
      <canvas ref={canvasRef} className="sv-canvas" />
      <div
        className="sv-touch"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      <div ref={stickBase} className="sv-stick" style={{ display: 'none' }}>
        <div ref={stickKnob} className="sv-stick-knob" />
      </div>

      {/* Top Bar: slim timer + pause (plus Gold/Gems/Kills when Currency at Top is enabled) */}
      <div className={`hg-top${settings.hudPreset !== 'minimal' && settings.hudCurrencyTop ? ' has-top-bar' : ''}`}>
        <div className="hg-top-left">
          {settings.hudPreset !== 'minimal' && settings.hudCurrencyTop && (
            <>
              <span className="hg-stat hg-stat-gold" title="Gold">
                <img src="/assets/hud-gothic/ic_gold.webp" alt="" />
                <span ref={goldRef}>0</span>
              </span>
              <span className="hg-stat hg-stat-gem" title="Ley Gems">
                <img src="/assets/hud-gothic/ic_leygem.webp" alt="" />
                <span ref={teRef}>0</span>
              </span>
              <span className="hg-stat hg-stat-kills" title="Kills">
                <img src={`${HUD_BASE}assets/hud/ic_kills.png`} alt="" />
                <span ref={killsRef}>0</span>
              </span>
            </>
          )}
        </div>

        <span ref={timeRef} className="hg-top-timer">10:00</span>

        <div className="hg-top-right">
          {DEV_MENU && (
            <button
              className="sv-dev-chip sv-dev-chip-hud"
              onClick={() => setDevOpen(true)}
              aria-label="Developer Menu"
            >
              DEV
            </button>
          )}
          <button
            type="button"
            className="hg-pause-btn"
            aria-label="Pause"
            onClick={() => {
              setConfirmAbandon(false);
              setPaused(true);
            }}
          />
        </div>
      </div>

      {(debug || settings.showFps) && <span ref={fpsRef} className="sv-fps-hg" />}

      {/* Modular Bottom Taskbar: Health Globe | XP -> Currency -> 1-5 Hotbar -> Resource | Manual Medallion */}
      <div
        className={`hg-cockpit${settings.leftHanded ? ' hg-left-handed' : ''}`}
        style={{ '--hg-scale': String(settings.hudControlScale ?? 1) } as React.CSSProperties}
      >
        {/* Health Globe + crisp readout below */}
        <div className="hg-globe-wrap" aria-label="Health">
          <div className="hg-globe">
            <div ref={hpRef} className="hg-globe-liquid" />
            <div className="hg-globe-shine" />
          </div>
          <span ref={hpText} className="hg-globe-hp">{Math.ceil(sim.hp)} / {Math.round(sim.maxHp)}</span>
        </div>

        {/* Center Taskbar Stack */}
        <div className="hg-center">
          <div className="hg-xp-bar">
            <div ref={xpRef} className="hg-xp-fill" />
            <span ref={xpTextRef} className="hg-xp-text">LV {sim.level} · 0%</span>
          </div>

          {settings.hudPreset !== 'minimal' && !settings.hudCurrencyTop && (
            <div className="hg-bottom-cur">
              <span className="hg-stat hg-stat-gold" title="Gold">
                <img src="/assets/hud-gothic/ic_gold.webp" alt="" />
                <span ref={goldRef}>0</span>
              </span>
              <span className="hg-stat hg-stat-gem" title="Ley Gems">
                <img src="/assets/hud-gothic/ic_leygem.webp" alt="" />
                <span ref={teRef}>0</span>
              </span>
              <span className="hg-stat hg-stat-kills" title="Kills">
                <img src={`${HUD_BASE}assets/hud/ic_kills.png`} alt="" />
                <span ref={killsRef}>0</span>
              </span>
            </div>
          )}

          <div ref={chipsRef} className="hg-hotbar" data-n={abilityCount}>
            {sim.abilities.map((a) => (
              <div key={a.def.id} className="hg-slot">
                <div className="hg-slot-cd" />
                {iconFor(a.def.id) ? (
                  <img src={iconFor(a.def.id)!} alt="" />
                ) : (
                  <span style={{ color: a.def.color, fontSize: 14, fontWeight: 700 }}>{a.def.glyph}</span>
                )}
                <small>{a.level >= MAX_ABILITY_LEVEL ? 'MAX' : a.level}</small>
              </div>
            ))}
          </div>

          {settings.hudPreset !== 'minimal' && sim.cls.resource && (
            <div ref={resWrap} className="hg-res-bar" title={`${sim.cls.resource.name}: ${sim.cls.resource.burst.description}`}>
              <div ref={resRef} className="hg-res-fill" style={{ background: sim.cls.resourceColor }} />
            </div>
          )}
        </div>

        {/* Manual Ability Medallion */}
        <div className="hg-manual-wrap ready">
          <button
            ref={chargeBtn}
            type="button"
            className={`hg-manual sv-charge-ready${sim.pyroRush || sim.barrier > 0 || sim.enrageTime > 0 || sim.shieldWallTime > 0 || sim.rootTime > 0 || sim.sprintTime > 0 ? ' sv-charge-on' : ''}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              sim.input.dash = true;
              buzz(15);
            }}
            aria-label={sim.move.name}
          >
            <div ref={chargeFill} className="hg-manual-cd" />
            {moveIcon && <img src={moveIcon} alt="" className="hg-manual-icon" aria-hidden="true" />}
          </button>
          <div className="hg-manual-glow" aria-hidden="true" />
        </div>
      </div>

      {banner && <div className="sv-banner">{banner}</div>}
      {eliteBanner && (
        <div className="sv-elite-banner" style={{ color: eliteBanner.color }}>
          <div className="sv-elite-banner-title">{eliteBanner.text}</div>
          <div className="sv-elite-banner-sub">{eliteBanner.sub}</div>
        </div>
      )}

      {runState === 'reliquary' && (
        <ReliquaryModal
          choices={sim.reliquaryChoices}
          onPick={(i) => {
            if (sim.chooseReliquary(i)) {
              setRunState(sim.state);
              setChoices(sim.state === 'levelup' ? sim.choices.slice() : []);
            }
          }}
        />
      )}

      {runState === 'trader' && (
        <TraderModal
          gold={sim.goldFound}
          offers={traderOffers}
          onBuy={(i) => {
            if (sim.buyTraderOffer(i)) {
              setTraderOffers(sim.traderOffers.map((o) => ({ ...o })));
            }
          }}
          onClose={() => {
            sim.closeTrader();
            setTraderOffers([]);
            setRunState(sim.state);
            setChoices(sim.state === 'levelup' ? sim.choices.slice() : []);
          }}
        />
      )}

      {runState === 'levelup' && (
        <LevelUpModal
          level={sim.level - sim.pendingLevels + 1}
          choices={choices}
          rerolls={sim.rerolls}
          banishesLeft={sim.banishesLeft}
          pinnedId={sim.pinnedChoice?.id ?? null}
          stats={{
            crit: sim.critChance,
            haste: sim.haste,
            attackSpeed: sim.attackSpeed,
            armorDr: sim.base.armorDr,
            movePct: sim.speedMul - 1,
            multicast: sim.multicast,
          }}
          onPick={pick}
          onReroll={() => {
            sim.reroll();
            setChoices(sim.choices.slice());
          }}
          onBanish={(i) => {
            if (sim.banish(i)) setChoices(sim.choices.slice());
          }}
          onPin={(i) => {
            if (sim.togglePin(i)) setChoices(sim.choices.slice());
          }}
        />
      )}

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {devOpen && (
        <RunDevMenu
          sim={sim}
          onClose={() => {
            setAbilityCount(sim.abilities.length);
            setDevOpen(false);
          }}
        />
      )}

      {paused && !settingsOpen && !devOpen && runState === 'playing' && (
        <div className="sv-modal v2-modal-backdrop">
          <V2Frame frame="frame_window_thin" className="v2-modal-win v2-pause-win sv-enter-anim">
            <div className="v2-modal-head">
              <h2>Paused</h2>
              <span className="v2-muted">
                Seed: <b>{sim.seedCode}</b>{sim.mutator ? ` · ${sim.mutator.name}` : ''}
              </span>
            </div>

            <div className="v2-pause-stats">
              <div><span>HP</span><b>{Math.ceil(sim.hp)}/{Math.round(sim.maxHp)}</b></div>
              <div><span>Armor</span><b>{sim.base.armor} ({Math.round(sim.base.armorDr * 100)}%)</b></div>
              <div><span>Atk Spd</span><b>+{Math.round(sim.attackSpeed * 100)}%</b></div>
              <div><span>Haste</span><b>+{Math.round(sim.haste * 100)}%</b></div>
              <div><span>Multi-Cast</span><b>{Math.round(sim.multicast * 100)}%</b></div>
              <div><span>Crit</span><b>{Math.round(sim.critChance * 100)}%</b></div>
              <div><span>Damage</span><b>{Math.round(sim.damageMul * sim.base.damageMul * 100)}%</b></div>
              <div><span>Speed</span><b>{Math.round(sim.base.speed * sim.speedMul)}</b></div>
            </div>

            <div className="v2-pause-build">
              {sim.abilities.map((a) => (
                <div key={a.def.id} className="v2-pause-ab">
                  <span className="v2-pause-ab-ic" style={{ borderColor: a.def.color }}>
                    {iconFor(a.def.id) ? <img src={iconFor(a.def.id)!} alt="" /> : a.def.glyph}
                  </span>
                  <span className="v2-pause-ab-nm">{ABILITIES[a.def.id].name}</span>
                  <b>Lv {a.level}</b>
                </div>
              ))}
              {[...sim.synergies].map((id) => (
                <div key={id} className="v2-runend-syn">
                  Fusion: {SYNERGIES.find((x) => x.id === id)?.name}
                </div>
              ))}
            </div>

            <div className="v2-pause-actions">
              <V2Button size="wide" tone="gold" onClick={() => setPaused(false)}>
                Resume
              </V2Button>
              <div className="v2-pause-row">
                <V2Button tone="dark" onClick={() => setSettingsOpen(true)}>
                  Settings
                </V2Button>
                {DEV_MENU && (
                  <V2Button tone="dark" onClick={() => setDevOpen(true)}>
                    Dev Menu
                  </V2Button>
                )}
              </div>
              {!confirmAbandon ? (
                <V2Button size="wide" tone="red" onClick={() => setConfirmAbandon(true)}>
                  Abandon Run
                </V2Button>
              ) : (
                <div className="v2-pause-confirm">
                  <p className="v2-muted">End this run now and lose unbanked wave progress?</p>
                  <div className="v2-pause-row">
                    <V2Button tone="red" onClick={onQuit}>Confirm</V2Button>
                    <V2Button tone="dark" onClick={() => setConfirmAbandon(false)}>Keep Fighting</V2Button>
                  </div>
                </div>
              )}
            </div>
          </V2Frame>
        </div>
      )}

      {(runState === 'dead' || runState === 'won') && (
        <RunEndModal
          won={runState === 'won'}
          stats={sim.stats}
          rewards={rewards}
          synergies={[...sim.synergies].map((id) => SYNERGIES.find((x) => x.id === id)?.name ?? id)}
          seedCode={sim.seedCode}
          satchel={sim.satchel}
          onRestart={onRestart}
          onCampfire={onQuit}
        />
      )}
    </div>
  );
};

/** Carried-satchel icon from the discovery2 atlas (satchel_0..2 by how full it is). */
let satchelFrames: Record<string, { x: number; y: number; w: number; h: number }> | null = null;
let satchelAtlas = { w: 1024, h: 1024 };
const HUD_BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
function paintSatchel(el: HTMLSpanElement, fill: number): void {
  const fr = satchelFrames?.[`satchel_${fill}`];
  if (!fr || el.dataset.fill === `${fill}`) return;
  el.dataset.fill = `${fill}`;
  const k = 18 / Math.max(fr.w, fr.h);
  el.style.width = `${fr.w * k}px`;
  el.style.height = `${fr.h * k}px`;
  el.style.backgroundImage = `url(${HUD_BASE}assets/arena/discovery2/discovery2_atlas.webp)`;
  el.style.backgroundSize = `${satchelAtlas.w * k}px ${satchelAtlas.h * k}px`;
  el.style.backgroundPosition = `-${fr.x * k}px -${fr.y * k}px`;
}
function SatchelIcon({ spanRef }: { spanRef: React.RefObject<HTMLSpanElement | null> }) {
  useEffect(() => {
    if (satchelFrames) return;
    fetch(`${HUD_BASE}assets/arena/discovery2/discovery2_atlas.json`)
      .then((r) => r.json())
      .then((j: { w: number; h: number; frames: NonNullable<typeof satchelFrames> }) => {
        satchelFrames = j.frames;
        satchelAtlas = { w: j.w, h: j.h };
      })
      .catch(() => undefined);
  }, []);
  return <span ref={spanRef} className="sv-satchel-ic" />;
}
