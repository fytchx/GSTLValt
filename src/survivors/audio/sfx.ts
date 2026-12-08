// Procedural Web Audio API synthesizer for Dreadspire SFX.
// Zero external audio assets; mobile-safe lazy unlock + per-sound rate limiting.

import { getSettings } from '../settings';

export type SfxKind =
  | 'hit'
  | 'crit'
  | 'kill'
  | 'hurt'
  | 'xp'
  | 'gold'
  | 'dash'
  | 'levelUp'
  | 'synergy'
  | 'telegraph'
  | 'boss'
  | 'chest';

const MIN_INTERVAL_MS: Record<SfxKind, number> = {
  hit: 55,
  crit: 65,
  kill: 65,
  hurt: 140,
  xp: 45,
  gold: 60,
  dash: 120,
  levelUp: 250,
  synergy: 300,
  telegraph: 180,
  boss: 400,
  chest: 200,
};

let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
const lastPlayed = new Map<SfxKind, number>();
let xpPitchStep = 0;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function unlockAudio(): void {
  getCtx();
}

function getNoiseBuffer(ac: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
  const len = Math.floor(ac.sampleRate * 0.25);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuf = buf;
  return buf;
}

function tone(
  ac: AudioContext,
  type: OscillatorType,
  f0: number,
  f1: number,
  dur: number,
  vol: number,
  delay = 0,
): void {
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, f0), t0);
  if (f1 !== f0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(
  ac: AudioContext,
  filterType: BiquadFilterType,
  freq0: number,
  freq1: number,
  dur: number,
  vol: number,
): void {
  const t0 = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = getNoiseBuffer(ac);
  const filter = ac.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq0, t0);
  if (freq1 !== freq0) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freq1), t0 + dur);
  }
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

export function playSfx(kind: SfxKind): void {
  const s = getSettings();
  if (!s.sfx || s.sfxVolume <= 0.01) return;
  const ac = getCtx();
  if (!ac || ac.state !== 'running') return;

  const now = performance.now();
  const prev = lastPlayed.get(kind) ?? 0;
  if (now - prev < MIN_INTERVAL_MS[kind]) return;
  lastPlayed.set(kind, now);

  const v = Math.min(1, Math.max(0, s.sfxVolume)) * 0.28;

  switch (kind) {
    case 'hit':
      tone(ac, 'triangle', 125, 48, 0.055, v * 0.75);
      noiseBurst(ac, 'bandpass', 900, 350, 0.04, v * 0.35);
      break;
    case 'crit':
      tone(ac, 'triangle', 560, 420, 0.09, v * 0.85);
      tone(ac, 'sine', 1120, 880, 0.11, v * 0.55, 0.01);
      break;
    case 'kill':
      tone(ac, 'sawtooth', 95, 36, 0.07, v * 0.65);
      noiseBurst(ac, 'lowpass', 650, 180, 0.06, v * 0.4);
      break;
    case 'hurt':
      tone(ac, 'sawtooth', 140, 52, 0.14, v * 1.1);
      noiseBurst(ac, 'lowpass', 480, 120, 0.12, v * 0.7);
      break;
    case 'xp': {
      const f = 660 + (xpPitchStep % 6) * 45;
      xpPitchStep++;
      tone(ac, 'sine', f, f * 1.18, 0.045, v * 0.38);
      break;
    }
    case 'gold':
      tone(ac, 'sine', 1180, 1520, 0.065, v * 0.55);
      tone(ac, 'triangle', 1760, 1980, 0.06, v * 0.35, 0.03);
      break;
    case 'dash':
      noiseBurst(ac, 'bandpass', 320, 1200, 0.13, v * 0.8);
      tone(ac, 'sine', 240, 110, 0.11, v * 0.5);
      break;
    case 'levelUp':
      // Gothic D-minor arpeggio
      tone(ac, 'triangle', 293.66, 293.66, 0.14, v * 0.85, 0);
      tone(ac, 'triangle', 349.23, 349.23, 0.14, v * 0.85, 0.07);
      tone(ac, 'triangle', 440.0, 440.0, 0.16, v * 0.9, 0.14);
      tone(ac, 'sine', 587.33, 587.33, 0.28, v * 1.0, 0.21);
      break;
    case 'synergy':
      tone(ac, 'triangle', 293.66, 293.66, 0.35, v * 0.95, 0);
      tone(ac, 'sine', 440.0, 440.0, 0.35, v * 0.85, 0.05);
      tone(ac, 'sine', 587.33, 587.33, 0.42, v * 1.0, 0.1);
      break;
    case 'telegraph':
      tone(ac, 'sawtooth', 155, 108, 0.2, v * 0.65);
      break;
    case 'boss':
      tone(ac, 'sawtooth', 98, 72, 0.45, v * 1.05, 0);
      tone(ac, 'triangle', 146.83, 110, 0.45, v * 0.85, 0.04);
      break;
    case 'chest':
      tone(ac, 'triangle', 523.25, 523.25, 0.12, v * 0.8, 0);
      tone(ac, 'triangle', 659.25, 659.25, 0.12, v * 0.85, 0.07);
      tone(ac, 'sine', 783.99, 783.99, 0.22, v * 0.95, 0.14);
      break;
  }
}
