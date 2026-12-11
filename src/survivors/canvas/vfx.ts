// Sprite VFX player: plays PVFX Foundry clips (art/vfx.png + vfxData.ts) for
// the cues the sim queues (sim.vfxEvents) and draws looped flight clips on
// projectiles. Which clip goes with which ability lives in data/vfx.ts.

import { ABILITY_VFX, type VfxUse } from '../data/index';
import type { Shot, SurvivorsSim } from '../engine/sim';
import { VFX_CLIPS, type VfxClip } from './art/vfxData';
import { VFX_CLIPS2 } from './art/vfxData2';

/** Batch-2 art (Gemini, art/vfx2) overrides the CC0 clip of the same name. */
function clipFor(name: string): VfxClip | undefined {
  return VFX_CLIPS2[name] ?? VFX_CLIPS[name];
}
const CLIP2 = new Set<VfxClip>(Object.values(VFX_CLIPS2));

interface Inst {
  clip: VfxClip;
  use: VfxUse;
  x: number;
  y: number;
  angle: number;
  scale: number;
  t: number; // ms
  total: number; // ms
}

const MAX = 48;

export class VfxPlayer {
  private img: HTMLImageElement = typeof Image !== 'undefined' ? new Image() : ({} as HTMLImageElement);
  private img2: HTMLImageElement = typeof Image !== 'undefined' ? new Image() : ({} as HTMLImageElement);
  private ready2 = false;
  ready = false;
  private live: Inst[] = [];
  private pool: Inst[] = [];

  constructor() {
    if (typeof Image === 'undefined') return;
    this.img.onload = () => (this.ready = true);
    this.img.src = new URL('./art/vfx.png', import.meta.url).href;
    this.img2.onload = () => (this.ready2 = true);
    this.img2.src = new URL('./art/vfx2.png', import.meta.url).href;
  }

  /** The atlas a clip lives in, or null while that atlas is still loading. */
  private imgFor(clip: VfxClip): HTMLImageElement | null {
    if (CLIP2.has(clip)) return this.ready2 ? this.img2 : null;
    return this.ready ? this.img : null;
  }

  private scaleFor(use: VfxUse, clip: VfxClip, radius: number): number {
    if (use.fit && radius > 0) return Math.max(0.3, Math.min(3, (radius * use.fit) / clip.size));
    return use.scale ?? 1;
  }

  /** Turn the sim's queued cues into playing clips. */
  consume(sim: SurvivorsSim, reduced: boolean): void {
    const q = sim.vfxEvents;
    for (let i = 0; i < q.length; i++) {
      const ev = q[i];
      const set = ABILITY_VFX[ev.src];
      const use = set?.[ev.phase];
      if (!use || (reduced && ev.phase === 'hit')) continue;
      const clip = clipFor(use.clip);
      if (!clip || this.live.length >= MAX) continue;
      const it = this.pool.pop() ?? ({} as Inst);
      it.clip = clip;
      it.use = use;
      it.x = ev.x;
      it.y = ev.y;
      it.angle = use.rot ? ev.angle : 0;
      it.scale = this.scaleFor(use, clip, ev.radius);
      it.t = 0;
      let total = 0;
      for (const d of clip.dur) total += d;
      it.total = total;
      this.live.push(it);
    }
    q.length = 0;
  }

  private frame(ctx: CanvasRenderingContext2D, clip: VfxClip, k: number, x: number, y: number, angle: number, scale: number): void {
    const f = clip.f[k];
    const img = this.imgFor(clip);
    if (!f || !img) return;
    if (angle) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.drawImage(img, f[0], f[1], f[2], f[3], f[4] * scale, f[5] * scale, f[2] * scale, f[3] * scale);
      ctx.restore();
    } else {
      ctx.drawImage(img, f[0], f[1], f[2], f[3], x + f[4] * scale, y + f[5] * scale, f[2] * scale, f[3] * scale);
    }
  }

  private indexAt(clip: VfxClip, ms: number, loop: boolean): number {
    let total = 0;
    for (const d of clip.dur) total += d;
    let t = loop ? ms % total : Math.min(ms, total - 1);
    for (let i = 0; i < clip.dur.length; i++) {
      t -= clip.dur[i];
      if (t < 0) return i;
    }
    return clip.dur.length - 1;
  }

  /** Draw a named clip at (x, y) by normalized progress [0..1] or looping time. Returns false if unavailable. */
  drawClipAt(
    ctx: CanvasRenderingContext2D,
    clipName: string,
    progressOrSec: number,
    x: number,
    y: number,
    diameter: number,
    opts?: { angle?: number; loop?: boolean; add?: boolean; alpha?: number; squashY?: number },
  ): boolean {
    if (!this.ready) return false;
    const clip = clipFor(clipName);
    if (!clip || clip.f.length === 0) return false;
    const loop = opts?.loop ?? false;
    const k = loop
      ? this.indexAt(clip, progressOrSec * 1000, true)
      : Math.min(clip.f.length - 1, Math.max(0, Math.floor(progressOrSec * clip.f.length)));
    const f = clip.f[k];
    const img = this.imgFor(clip);
    if (!f || !img) return false;
    const scale = diameter / clip.size;
    const squashY = opts?.squashY ?? 1;
    const smooth = ctx.imageSmoothingEnabled;
    const prevComp = ctx.globalCompositeOperation;
    const prevAlpha = ctx.globalAlpha;
    ctx.imageSmoothingEnabled = false;
    if (opts?.add !== false) ctx.globalCompositeOperation = 'lighter';
    if (opts?.alpha !== undefined) ctx.globalAlpha = prevAlpha * opts.alpha;
    ctx.save();
    ctx.translate(x, y);
    if (opts?.angle) ctx.rotate(opts.angle);
    if (squashY !== 1) ctx.scale(1, squashY);
    ctx.drawImage(img, f[0], f[1], f[2], f[3], f[4] * scale, f[5] * scale, f[2] * scale, f[3] * scale);
    ctx.restore();
    ctx.globalCompositeOperation = prevComp;
    ctx.globalAlpha = prevAlpha;
    ctx.imageSmoothingEnabled = smooth;
    return true;
  }

  /** Draw (and advance) every playing clip. World transform must be set. */
  draw(ctx: CanvasRenderingContext2D, dtMs: number): void {
    if (!this.ready) return;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    let add = false;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const it = this.live[i];
      it.t += dtMs * (it.use.speed ?? 1);
      if (it.t >= it.total) {
        this.pool.push(it);
        this.live[i] = this.live[this.live.length - 1];
        this.live.pop();
        continue;
      }
      const want = it.use.add !== false;
      if (want !== add) {
        ctx.globalCompositeOperation = want ? 'lighter' : 'source-over';
        add = want;
      }
      this.frame(ctx, it.clip, this.indexAt(it.clip, it.t, false), it.x, it.y, it.angle, it.scale);
    }
    if (add) ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = smooth;
  }

  /** Looped flight clip on a projectile. Returns false when it has none. */
  drawShot(ctx: CanvasRenderingContext2D, sh: Shot, time: number): boolean {
    if (!this.ready || !sh.src) return false;
    const use = ABILITY_VFX[sh.src]?.flight;
    const clip = use && clipFor(use.clip);
    if (!use || !clip) return false;
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const add = use.add !== false;
    if (add) ctx.globalCompositeOperation = 'lighter';
    const k = this.indexAt(clip, time * 1000 * (use.speed ?? 1), true);
    const moving = sh.vx * sh.vx + sh.vy * sh.vy > 1;
    this.frame(ctx, clip, k, sh.x, sh.y, moving ? Math.atan2(sh.vy, sh.vx) : 0, use.scale ?? 1);
    if (add) ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = smooth;
    return true;
  }
}
