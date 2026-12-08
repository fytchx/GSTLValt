// Run screen: canvas + lean HUD. The game loop never goes through React:
// the canvas and HUD bars are written directly each frame, and React only
// re-renders when the run state changes (level-up, pause, death, victory).

import React, { useEffect, useRef, useState } from 'react';
import { ABILITIES, MAX_ABILITY_LEVEL, RUN, SYNERGIES } from '../data/index';
import { STEP, SurvivorsSim, type Choice } from '../engine/sim';
import { SurvivorsRenderer } from '../canvas/renderer';
import { LevelUpModal } from './LevelUpModal';
import { RunEndModal } from './RunEndModal';
import type { RunSetup } from './CampfireHub';
import type { RunRewards } from '../engine/lootAndCraft';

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
  if (!simRef.current) simRef.current = new SurvivorsSim({ classId: setup.classId, starters: setup.starters, seed: (Date.now() & 0xffff) + 1, bonuses: setup.bonuses, enhancers: setup.enhancers, rerollTokens: setup.rerollTokens });
  const sim = simRef.current;

  const hpRef = useRef<HTMLDivElement>(null);
  const hpText = useRef<HTMLSpanElement>(null);
  const xpRef = useRef<HTMLDivElement>(null);
  const lvRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const killsRef = useRef<HTMLSpanElement>(null);
  const chargeFill = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);
  const stickBase = useRef<HTMLDivElement>(null);
  const stickKnob = useRef<HTMLDivElement>(null);

  const [runState, setRunState] = useState(sim.state);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [paused, setPaused] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [abilityCount, setAbilityCount] = useState(sim.abilities.length);
  const pausedRef = useRef(false);
  const [rewards, setRewards] = useState<RunRewards | null>(null);
  const finishedRef = useRef(false);
  const goldRef = useRef<HTMLSpanElement>(null);
  pausedRef.current = paused;

  const keys = useRef(new Set<string>());
  const stick = useRef<Stick | null>(null);

  // ---------------------------------------------------------------- loop
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d', { alpha: false })!;
    const renderer = new SurvivorsRenderer();
    let cssW = 0;
    let cssH = 0;
    // Cap the backing store: 1.5x is sharp on phones and far cheaper than 3x.
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const resize = () => {
      cssW = canvas.clientWidth;
      cssH = canvas.clientHeight;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      renderer.snap(sim, cssW, cssH);
    };
    resize();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);

    let raf = 0;
    let last = performance.now();
    let lastState = sim.state;
    let hudT = 0;
    let fpsFrames = 0;
    let fpsT = 0;
    const MAX_HP_W = 100;

    let lastHp = -1;
    let lastXp = -1;
    let lastCd = -1;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 0.1) dt = 0.1;

      // input -> sim
      let mx = 0;
      let my = 0;
      const k = keys.current;
      if (k.has('a') || k.has('arrowleft')) mx -= 1;
      if (k.has('d') || k.has('arrowright')) mx += 1;
      if (k.has('w') || k.has('arrowup')) my -= 1;
      if (k.has('s') || k.has('arrowdown')) my += 1;
      const st = stick.current;
      if (st) {
        const dx = st.x - st.ox;
        const dy = st.y - st.oy;
        const len = Math.hypot(dx, dy);
        const R = 52;
        if (len > 6) {
          const m = Math.min(1, len / R);
          mx = (dx / len) * m;
          my = (dy / len) * m;
        }
      }
      sim.input.mx = mx;
      sim.input.my = my;

      if (!pausedRef.current) {
        // Step the sim by exactly the real frame time, split into pieces no
        // longer than STEP. A fixed 60 Hz step on a 90/120 Hz screen moves
        // things 1,1,0,1,1,0 times per frame, which reads as micro-stutter.
        const n = Math.max(1, Math.ceil(dt / STEP - 1e-6));
        const sub = dt / n;
        for (let i = 0; i < n; i++) sim.step(sub);
      }

      renderer.draw(ctx, sim, cssW, cssH, dpr, dt);

      // HUD writes (cheap; no React)
      const hpPct = (sim.hp / sim.maxHp) * MAX_HP_W;
      // only touch the DOM when a bar visibly changes (no per-frame strings/layout)
      const hpQ = Math.round(hpPct * 4);
      if (hpQ !== lastHp && hpRef.current) hpRef.current.style.width = `${hpQ / 4}%`;
      lastHp = hpQ;
      const xpQ = Math.round((sim.xp / sim.xpNext) * 400);
      if (xpQ !== lastXp && xpRef.current) xpRef.current.style.width = `${xpQ / 4}%`;
      lastXp = xpQ;
      const cdQ = Math.round((sim.dashCd / (sim.move.cooldown * sim.base.dashCdMul)) * 100);
      if (cdQ !== lastCd && chargeFill.current) chargeFill.current.style.height = `${cdQ}%`;
      lastCd = cdQ;
      hudT += dt;
      if (hudT > 0.2) {
        hudT = 0;
        if (hpText.current) hpText.current.textContent = `${Math.ceil(sim.hp)} / ${sim.maxHp}`;
        if (lvRef.current) lvRef.current.textContent = `Lv ${sim.level}`;
        if (timeRef.current) {
          timeRef.current.textContent = sim.wardenSpawned ? 'THE WARDEN' : fmtTime(RUN.duration - sim.time);
        }
        if (killsRef.current) killsRef.current.textContent = `${sim.stats.kills}`;
        if (goldRef.current) goldRef.current.textContent = `${sim.goldFound}`;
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

      // React only on state changes
      if (sim.state !== lastState) {
        lastState = sim.state;
        setRunState(sim.state);
        setChoices(sim.state === 'levelup' ? sim.choices.slice() : []);
        if ((sim.state === 'dead' || sim.state === 'won') && !finishedRef.current) {
          finishedRef.current = true;
          setRewards(onFinish(sim));
        }
      }
      if (sim.newSynergies.length) {
        const id = sim.newSynergies.shift()!;
        const s = SYNERGIES.find((x) => x.id === id);
        if (s) {
          setBanner(`Synergy! ${s.name}`);
          window.setTimeout(() => setBanner(null), 2600);
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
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
  const showStick = (s: Stick | null) => {
    const b = stickBase.current;
    const kn = stickKnob.current;
    if (!b || !kn) return;
    if (!s) {
      b.style.display = 'none';
      return;
    }
    b.style.display = 'block';
    b.style.transform = `translate(${s.ox - 56}px, ${s.oy - 56}px)`;
    const dx = s.x - s.ox;
    const dy = s.y - s.oy;
    const len = Math.hypot(dx, dy);
    const m = len > 52 ? 52 / len : 1;
    kn.style.transform = `translate(${dx * m + 34}px, ${dy * m + 34}px)`;
  };
  const onDown = (e: React.PointerEvent) => {
    if (stick.current) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    stick.current = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
    showStick(stick.current);
  };
  const onMove = (e: React.PointerEvent) => {
    const s = stick.current;
    if (!s || s.id !== e.pointerId) return;
    s.x = e.clientX;
    s.y = e.clientY;
    showStick(s);
  };
  const onUp = (e: React.PointerEvent) => {
    const s = stick.current;
    if (!s || s.id !== e.pointerId) return;
    stick.current = null;
    showStick(null);
  };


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

      {/* top HUD */}
      <div className="sv-hud-top">
        <div className="sv-row">
          <span ref={lvRef} className="sv-lv">Lv 1</span>
          <span ref={timeRef} className="sv-time">10:00</span>
          <span className="sv-kills">☠ <span ref={killsRef}>0</span></span>
          <span className="sv-gold">● <span ref={goldRef}>0</span></span>
          <button className="sv-pause" aria-label="Pause" onClick={() => setPaused(true)}>II</button>
        </div>
        <div className="sv-xp"><div ref={xpRef} className="sv-xp-fill" /></div>
        <div className="sv-hp">
          <div ref={hpRef} className="sv-hp-fill" />
          <span ref={hpText} className="sv-hp-text">{sim.hp} / {sim.maxHp}</span>
        </div>
        {debug && <span ref={fpsRef} className="sv-fps" />}
      </div>

      {/* auto-cast chips (read-only) */}
      <div ref={chipsRef} className="sv-chips" data-n={abilityCount}>
        {sim.abilities.map((a) => (
          <div key={a.def.id} className="sv-chip" style={{ borderColor: a.def.color }}>
            <div className="sv-chip-cd" />
            <span style={{ color: a.def.color }}>{a.def.glyph}</span>
            <small>{a.level >= MAX_ABILITY_LEVEL ? 'MAX' : `Lv${a.level}`}</small>
          </div>
        ))}
      </div>

      {/* Charge: the one manual button */}
      <button
        className="sv-charge"
        onPointerDown={(e) => {
          e.stopPropagation();
          sim.input.dash = true;
        }}
        aria-label={sim.move.name}
        style={{ borderColor: sim.move.color, color: sim.move.color }}
      >
        <div ref={chargeFill} className="sv-charge-cd" />
        <span>{sim.move.name.toUpperCase()}</span>
      </button>

      {banner && <div className="sv-banner">{banner}</div>}

      {runState === 'levelup' && (
        <LevelUpModal
          level={sim.level - sim.pendingLevels + 1}
          choices={choices}
          rerolls={sim.rerolls}
          onPick={pick}
          onReroll={() => {
            sim.reroll();
            setChoices(sim.choices.slice());
          }}
        />
      )}

      {paused && runState === 'playing' && (
        <div className="sv-modal">
          <h2>Paused</h2>
          <div className="sv-build">
            {sim.abilities.map((a) => (
              <div key={a.def.id}>{ABILITIES[a.def.id].name} <b>Lv{a.level}</b></div>
            ))}
            {[...sim.synergies].map((id) => (
              <div key={id} className="sv-syn-own">{SYNERGIES.find((s) => s.id === id)?.name}</div>
            ))}
          </div>
          <button className="sv-btn sv-btn-primary" onClick={() => setPaused(false)}>Resume</button>
          <button className="sv-btn" onClick={onQuit}>Abandon Run</button>
        </div>
      )}

      {(runState === 'dead' || runState === 'won') && (
        <RunEndModal
          won={runState === 'won'}
          stats={sim.stats}
          rewards={rewards}
          synergies={[...sim.synergies].map((id) => SYNERGIES.find((x) => x.id === id)?.name ?? id)}
          onRestart={onRestart}
          onCampfire={onQuit}
        />
      )}
    </div>
  );
};

