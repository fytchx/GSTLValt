// Survivors slice UI: title screen, run screen (canvas + lean HUD), level-up
// picks, and the end-of-run screen. The game loop never goes through React:
// the canvas and the HUD bars are written directly each frame, and React only
// re-renders when the run state changes (level-up, death, victory, pause).

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ABILITIES, CHARGE, LEGENDS, MAX_ABILITY_LEVEL, RUN, SYNERGIES } from './data';
import { STEP, SurvivorsSim, type Choice, type RunStats } from './sim';
import { SurvivorsRenderer } from './render';
import './survivors.css';

type Screen = 'title' | 'run';

export const SurvivorsGame: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('title');
  const [runKey, setRunKey] = useState(0);
  const start = useCallback(() => {
    setRunKey((k) => k + 1);
    setScreen('run');
  }, []);
  return screen === 'title' ? (
    <TitleScreen onStart={start} />
  ) : (
    <RunScreen key={runKey} onRestart={start} onQuit={() => setScreen('title')} />
  );
};

// ------------------------------------------------------------------ title

const TitleScreen: React.FC<{ onStart: () => void }> = ({ onStart }) => {
  const w = LEGENDS.warrior;
  return (
    <div className="sv-title">
      <div className="sv-fire" aria-hidden />
      <h1>Dreadspire</h1>
      <p className="sv-sub">The Prison of the Ley-Vaults</p>
      <div className="sv-legend">
        <div className="sv-legend-name">{w.name}</div>
        <div className="sv-legend-title">{w.title}</div>
        <ul>
          <li><b>Charge</b> — you trigger it: a stunning dash</li>
          <li><b>Heroic Strike</b> and <b>Cleave</b> fire on their own</li>
          <li>Collect Essence, level up, pick 1 of 3</li>
          <li>Two abilities at Lv5 fuse into a Synergy</li>
          <li>Survive 10:00. Then the Warden comes.</li>
        </ul>
      </div>
      <div className="sv-locked">Mage — coming soon</div>
      <button className="sv-btn sv-btn-primary" onClick={onStart}>Begin Run</button>
      <p className="sv-hint">Move: drag anywhere / WASD · Charge: button / Space</p>
    </div>
  );
};

// ------------------------------------------------------------------ run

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

const RunScreen: React.FC<{ onRestart: () => void; onQuit: () => void }> = ({ onRestart, onQuit }) => {
  const debug = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SurvivorsSim | null>(null);
  if (!simRef.current) simRef.current = new SurvivorsSim('warrior', (Date.now() & 0xffff) + 1);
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

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let lastState = sim.state;
    let hudT = 0;
    let fpsFrames = 0;
    let fpsT = 0;
    const MAX_HP_W = 100;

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
        acc += dt;
        let steps = 0;
        while (acc >= STEP && steps < 6) {
          sim.step(STEP);
          acc -= STEP;
          steps++;
        }
        if (steps === 6) acc = 0;
      }

      renderer.draw(ctx, sim, cssW, cssH, dpr);

      // HUD writes (cheap; no React)
      const hpPct = (sim.hp / sim.maxHp) * MAX_HP_W;
      if (hpRef.current) hpRef.current.style.width = `${hpPct}%`;
      if (xpRef.current) xpRef.current.style.width = `${(sim.xp / sim.xpNext) * 100}%`;
      if (chargeFill.current) chargeFill.current.style.height = `${(sim.chargeCd / CHARGE.cooldown) * 100}%`;
      hudT += dt;
      if (hudT > 0.2) {
        hudT = 0;
        if (hpText.current) hpText.current.textContent = `${Math.ceil(sim.hp)} / ${sim.maxHp}`;
        if (lvRef.current) lvRef.current.textContent = `Lv ${sim.level}`;
        if (timeRef.current) {
          timeRef.current.textContent = sim.wardenSpawned ? 'THE WARDEN' : fmtTime(RUN.duration - sim.time);
        }
        if (killsRef.current) killsRef.current.textContent = `${sim.stats.kills}`;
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
    };
  }, [sim]);

  // ---------------------------------------------------------------- keys
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'shift' || k === 'e') {
        sim.input.charge = true;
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

  const stats: RunStats = sim.stats;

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
          sim.input.charge = true;
        }}
        aria-label="Charge"
      >
        <div ref={chargeFill} className="sv-charge-cd" />
        <span>CHARGE</span>
      </button>

      {banner && <div className="sv-banner">{banner}</div>}

      {runState === 'levelup' && (
        <div className="sv-modal">
          <h2>Level {sim.level - sim.pendingLevels + 1}</h2>
          <p className="sv-modal-sub">Choose one</p>
          {choices.map((c, i) => (
            <button key={c.type + c.id} className="sv-card" onClick={() => pick(i)} style={{ borderColor: c.color }}>
              <span className="sv-card-glyph" style={{ color: c.color, borderColor: c.color }}>{c.glyph}</span>
              <span className="sv-card-body">
                <span className="sv-card-name">
                  {c.name}
                  <em>{c.type === 'unlock' ? 'NEW' : c.type === 'heal' ? '' : `Lv ${c.level}`}</em>
                </span>
                <span className="sv-card-text">{c.text}</span>
                {c.synergyHint && <span className="sv-card-syn">{c.synergyHint}</span>}
              </span>
            </button>
          ))}
        </div>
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
        <div className="sv-modal">
          <h2 className={runState === 'won' ? 'sv-win' : 'sv-lose'}>
            {runState === 'won' ? 'The Warden Falls' : 'You Have Fallen'}
          </h2>
          <div className="sv-summary">
            <div><span>Survived</span><b>{fmtTime(stats.time)}</b></div>
            <div><span>Level</span><b>{stats.level}</b></div>
            <div><span>Kills</span><b>{stats.kills}</b></div>
            <div><span>Damage</span><b>{Math.round(stats.damageDealt).toLocaleString()}</b></div>
          </div>
          <button className="sv-btn sv-btn-primary" onClick={onRestart}>Run Again</button>
          <button className="sv-btn" onClick={onQuit}>Campfire</button>
        </div>
      )}
    </div>
  );
};

export default SurvivorsGame;
