// Background music: two looping tracks streamed with <audio> (no decode cost,
// nothing held in memory). 'menu' plays on the title / campfire, 'run' in a run.
// Crossfades on change; follows the Music settings.

import { getSettings, onSettings } from '../settings';
import distant from './music/distant.mp3';
import glow from './music/glow.mp3';

export type MusicTrack = 'menu' | 'run';
const SRC: Record<MusicTrack, string> = { menu: distant, run: glow };

let current: MusicTrack | null = null;
const els: Partial<Record<MusicTrack, HTMLAudioElement>> = {};
let fadeTimer = 0;

function el(t: MusicTrack): HTMLAudioElement {
  let a = els[t];
  if (!a) {
    a = new Audio(SRC[t]);
    a.loop = true;
    a.preload = 'none';
    a.volume = 0;
    els[t] = a;
  }
  return a;
}

function target(): number {
  const s = getSettings();
  return s.music ? Math.min(1, Math.max(0, s.musicVolume)) * 0.6 : 0;
}

/** Switch to a track (crossfade). Safe to call repeatedly. Needs a user gesture first on mobile. */
export function playMusic(t: MusicTrack): void {
  current = t;
  if (typeof window === 'undefined') return;
  const a = el(t);
  if (target() > 0 && a.paused) a.play().catch(() => {});
  if (!fadeTimer) fadeTimer = window.setInterval(tick, 80);
}

/** Re-read settings (call after the Music toggle / slider changes). */
export function refreshMusic(): void {
  if (current) playMusic(current);
}

function tick(): void {
  const tv = target();
  let busy = false;
  for (const k of Object.keys(els) as MusicTrack[]) {
    const a = els[k]!;
    const want = k === current ? tv : 0;
    const v = a.volume + Math.sign(want - a.volume) * Math.min(Math.abs(want - a.volume), 0.04);
    a.volume = Math.max(0, Math.min(1, v));
    if (a.volume <= 0.001 && want === 0) {
      if (!a.paused) a.pause();
    } else busy = true;
    if (Math.abs(a.volume - want) > 0.002) busy = true;
  }
  if (!busy) {
    window.clearInterval(fadeTimer);
    fadeTimer = 0;
  }
}

onSettings(() => refreshMusic());
