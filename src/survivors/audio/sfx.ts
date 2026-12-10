// Dreadspire SFX. Recorded samples (audio/samples/*.mp3, cut from the free
// "Horror SFX" pack, pitched down for a heavy old-school feel) play through
// Web Audio with a little random pitch so repeats don't sound identical.
// The procedural synth below is the fallback until a sample has loaded.
// Mobile-safe lazy unlock + per-sound rate limiting.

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
  | 'chest'
  | 'ui'
  | 'swing'
  | 'fire'
  | 'boom'
  | 'nova'
  | 'arcane'
  | 'crate'
  | 'power'
  | 'clang';

const MIN_INTERVAL_MS: Record<SfxKind, number> = {
  hit: 115,
  crit: 120,
  kill: 130,
  hurt: 200,
  xp: 90,
  gold: 100,
  dash: 150,
  levelUp: 300,
  synergy: 350,
  telegraph: 240,
  boss: 500,
  chest: 250,
  ui: 70,
  swing: 160,
  fire: 190,
  boom: 220,
  nova: 260,
  arcane: 220,
  crate: 160,
  power: 350,
  clang: 140,
};

let ctx: AudioContext | null = null;
let masterBus: AudioNode | null = null;
function getBus(ac: AudioContext): AudioNode {
  if (masterBus) return masterBus;
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 3400;
  lp.Q.value = 0.65;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 5;
  const gain = ac.createGain();
  gain.gain.value = 0.55;
  lp.connect(comp);
  comp.connect(gain);
  gain.connect(ac.destination);
  masterBus = lp;
  return lp;
}
let noiseBuf: AudioBuffer | null = null;
const lastPlayed = new Map<SfxKind, number>();
let lastXpTime = 0;
let xpRamp = 0;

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
  const ac = getCtx();
  if (ac) loadSamples(ac);
}

// ---------- Samples ----------
const SAMPLE_URLS = import.meta.glob('./samples/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<
  string,
  string
>;
/** Which sample files each sound picks from (random), its loudness, and its pitch jitter. */
const SAMPLE_MAP: Record<SfxKind, { files: string[]; gain: number; jitter: number }> = {
  hit: { files: ['hit1', 'hit2'], gain: 0.12, jitter: 0.1 },
  crit: { files: ['crit'], gain: 0.2, jitter: 0.08 },
  kill: { files: ['kill1', 'kill2', 'kill3'], gain: 0.14, jitter: 0.1 },
  hurt: { files: ['hurt'], gain: 0.36, jitter: 0.05 },
  xp: { files: ['xp'], gain: 0.07, jitter: 0.12 },
  gold: { files: ['gold'], gain: 0.16, jitter: 0.08 },
  dash: { files: ['dash1', 'dash2'], gain: 0.32, jitter: 0.05 },
  levelUp: { files: ['levelUp'], gain: 0.36, jitter: 0 },
  synergy: { files: ['synergy'], gain: 0.4, jitter: 0 },
  telegraph: { files: ['telegraph'], gain: 0.24, jitter: 0.04 },
  boss: { files: ['boss'], gain: 0.46, jitter: 0.03 },
  chest: { files: ['chest'], gain: 0.3, jitter: 0.04 },
  ui: { files: ['ui'], gain: 0.18, jitter: 0.04 },
  swing: { files: ['swing1', 'swing2'], gain: 0.14, jitter: 0.08 },
  fire: { files: ['fire'], gain: 0.2, jitter: 0.07 },
  boom: { files: ['boom'], gain: 0.22, jitter: 0.08 },
  nova: { files: ['nova'], gain: 0.22, jitter: 0.05 },
  arcane: { files: ['arcane'], gain: 0.16, jitter: 0.08 },
  crate: { files: ['crate'], gain: 0.28, jitter: 0.08 },
  power: { files: ['power'], gain: 0.32, jitter: 0 },
  clang: { files: ['crit'], gain: 0.18, jitter: 0.07 },
};
const buffers = new Map<string, AudioBuffer>();

const pending = new Set<string>();

/** Loads every sample once; a file that failed is retried on the next call. */
function loadSamples(ac: AudioContext): void {
  for (const [path, url] of Object.entries(SAMPLE_URLS)) {
    const name = path.slice(path.lastIndexOf('/') + 1, -4);
    if (buffers.has(name) || pending.has(name)) continue;
    pending.add(name);
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => ac.decodeAudioData(data))
      .then((buf) => buffers.set(name, buf))
      .catch((err) => console.warn('[sfx] sample failed', name, err))
      .finally(() => pending.delete(name));
  }
}

/** Plays a sample for this sound; false if none is loaded yet (caller falls back to synth). */
function playSample(ac: AudioContext, kind: SfxKind, vol: number, pitchOffset = 0): boolean {
  const def = SAMPLE_MAP[kind];
  if (def.files.length === 0) return false;
  const pick = def.files[(Math.random() * def.files.length) | 0];
  const buf = buffers.get(pick);
  if (!buf) return false;
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = Math.max(0.5, 1 + pitchOffset + (Math.random() * 2 - 1) * def.jitter);
  const g = ac.createGain();
  g.gain.value = vol * def.gain;
  src.connect(g);
  g.connect(getBus(ac));
  src.start();
  return true;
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

  let xpOffset = 0;
  if (kind === 'xp') {
    xpRamp = now - lastXpTime <= 1000 ? Math.min(0.4, xpRamp + 0.02) : 0;
    lastXpTime = now;
    xpOffset = xpRamp;
  }

  loadSamples(ac);
  if (playSample(ac, kind, Math.min(1, Math.max(0, s.sfxVolume)), xpOffset)) return;
  // No synth fallback for sampled sounds (the old procedural beeps read as arcade):
  // stay silent until the sample has decoded.
  if (SAMPLE_MAP[kind].files.length > 0) return;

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
      const f = 660 * (1 + xpRamp);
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
    case 'clang':
      // Metallic shield-clang + crisp steel resonance
      tone(ac, 'triangle', 920, 640, 0.14, v * 0.95, 0);
      tone(ac, 'sine', 1480, 1080, 0.18, v * 0.65, 0.005);
      noiseBurst(ac, 'bandpass', 2400, 1200, 0.06, v * 0.55);
      break;
    case 'ui':
    case 'swing':
    case 'crate':
      noiseBurst(ac, 'lowpass', 900, 300, 0.04, v * 0.5);
      break;
    default:
      break;
  }
}
