// Lighting + particles pass (2026-12-08).
//
//  * Darkness: one cached radial-gradient canvas drawn in screen space,
//    clear around the hero and falling off to near-black at the edges.
//  * Lights: additive ("lighter") glow sprites for braziers baked into the
//    floor (flickering), the hero's own torch-light, and every projectile.
//  * Particles: one pooled typed-array system for embers (rise off braziers),
//    dust motes (drift around the camera), hit sparks and death embers.
//
// Everything is drawn with drawImage from a few cached sprites, no per-frame
// gradients or allocations, so it stays cheap on phones.

export interface LightSpot {
  x: number;
  y: number;
}

const MAX_P = 420;
// particle kinds
const DUST = 0;
const EMBER = 1;
const SPARK = 2;

function glowSprite(color: string, size = 64): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, color);
  grd.addColorStop(0.35, color + '88');
  grd.addColorStop(1, color + '00');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

function darkSprite(strength: number): HTMLCanvasElement {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(3,2,8,0)');
  grd.addColorStop(0.16, 'rgba(3,2,8,0)');
  grd.addColorStop(0.32, `rgba(3,2,8,${(strength * 0.45).toFixed(3)})`);
  grd.addColorStop(0.5, `rgba(3,2,8,${strength.toFixed(3)})`);
  grd.addColorStop(1, `rgba(3,2,8,${strength.toFixed(3)})`);
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  return c;
}

export class Lighting {
  /** World positions of fire props inside one floor tile (repeat with the floor). */
  lights: LightSpot[] = [];
  /** World-space lights from active infinite-map chunks (overrides tiled `lights` when set). */
  worldLights: LightSpot[] | null = null;
  floorW = 1536;
  floorH = 1536;

  private dark = darkSprite(0.8);
  private darkLight = darkSprite(0.55);
  private glows = new Map<string, HTMLCanvasElement>();

  // particle pool
  private px = new Float32Array(MAX_P);
  private py = new Float32Array(MAX_P);
  private vx = new Float32Array(MAX_P);
  private vy = new Float32Array(MAX_P);
  private life = new Float32Array(MAX_P);
  private max = new Float32Array(MAX_P);
  private size = new Float32Array(MAX_P);
  private kind = new Uint8Array(MAX_P);
  private n = 0;
  private emberT = 0;

  private rings = new Map<string, HTMLCanvasElement>();
  /** Soft luminous ring (bright rim, faint fill, soft edges) for novas and shockwaves. */
  ring(color: string): HTMLCanvasElement {
    let c = this.rings.get(color);
    if (!c) {
      const S = 128;
      c = document.createElement('canvas');
      c.width = c.height = S;
      const g = c.getContext('2d')!;
      const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      grd.addColorStop(0, color + '00');
      grd.addColorStop(0.55, color + '14');
      grd.addColorStop(0.8, color + '70');
      grd.addColorStop(0.9, color + 'd0');
      grd.addColorStop(1, color + '00');
      g.fillStyle = grd;
      g.fillRect(0, 0, S, S);
      this.rings.set(color, c);
    }
    return c;
  }

  glow(color: string): HTMLCanvasElement {
    let g = this.glows.get(color);
    if (!g) {
      g = glowSprite(color);
      this.glows.set(color, g);
    }
    return g;
  }

  private add(k: number, x: number, y: number, vx: number, vy: number, life: number, size: number): void {
    if (this.n >= MAX_P) return;
    const i = this.n++;
    this.kind[i] = k;
    this.px[i] = x;
    this.py[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = this.max[i] = life;
    this.size[i] = size;
  }

  /** Short burst of sparks where something was hit. */
  sparks(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 90;
      this.add(SPARK, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 20, 0.18 + Math.random() * 0.15, 1.2 + Math.random());
    }
  }

  /** Embers rising from a kill. */
  deathEmbers(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.add(EMBER, x + (Math.random() - 0.5) * 12, y + (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 30, -20 - Math.random() * 40, 0.5 + Math.random() * 0.6, 1 + Math.random() * 1.2);
    }
  }

  /** Advance particles; spawn brazier embers and ambient dust inside the view. */
  update(dt: number, vx0: number, vy0: number, vw: number, vh: number, reduced: boolean): void {
    // brazier embers
    this.emberT += dt;
    if (!reduced && this.emberT > 0.09) {
      this.emberT = 0;
      this.forEachLight(vx0, vy0, vw, vh, (x, y) => {
        if (Math.random() < 0.55) {
          this.add(EMBER, x + (Math.random() - 0.5) * 8, y, (Math.random() - 0.5) * 14, -22 - Math.random() * 26,
            0.9 + Math.random() * 0.9, 0.8 + Math.random() * 0.9);
        }
      });
    }
    // dust: keep ~36 motes alive around the camera
    if (!reduced) {
      let dust = 0;
      for (let i = 0; i < this.n; i++) if (this.kind[i] === DUST) dust++;
      for (; dust < 36; dust++) {
        this.add(DUST, vx0 + Math.random() * vw, vy0 + Math.random() * vh, (Math.random() - 0.5) * 8,
          -2 - Math.random() * 5, 4 + Math.random() * 5, 0.6 + Math.random() * 0.8);
      }
    }
    // integrate + compact
    let w = 0;
    for (let i = 0; i < this.n; i++) {
      const l = this.life[i] - dt;
      if (l <= 0) continue;
      const k = this.kind[i];
      let vxi = this.vx[i];
      let vyi = this.vy[i];
      if (k === SPARK) {
        vxi *= 1 - 6 * dt;
        vyi = vyi * (1 - 6 * dt) + 120 * dt;
      } else if (k === EMBER) {
        vxi += Math.sin((this.py[i] + i) * 0.08) * 12 * dt;
      }
      this.px[w] = this.px[i] + vxi * dt;
      this.py[w] = this.py[i] + vyi * dt;
      this.vx[w] = vxi;
      this.vy[w] = vyi;
      this.life[w] = l;
      this.max[w] = this.max[i];
      this.size[w] = this.size[i];
      this.kind[w] = k;
      w++;
    }
    this.n = w;
  }

  /** Calls fn for each fire light (world coords, repeated across floor copies) near the view. */
  forEachLight(vx0: number, vy0: number, vw: number, vh: number, fn: (x: number, y: number) => void): void {
    const pad = 90;
    if (this.worldLights !== null) {
      for (const l of this.worldLights) {
        if (l.x > vx0 - pad && l.x < vx0 + vw + pad && l.y > vy0 - pad && l.y < vy0 + vh + pad) fn(l.x, l.y);
      }
      return;
    }
    if (!this.lights.length) return;
    const FW = this.floorW;
    const FH = this.floorH;
    for (let oy = Math.floor((vy0 - pad) / FH) * FH; oy < vy0 + vh + pad; oy += FH) {
      for (let ox = Math.floor((vx0 - pad) / FW) * FW; ox < vx0 + vw + pad; ox += FW) {
        for (const l of this.lights) {
          const x = ox + l.x;
          const y = oy + l.y;
          if (x > vx0 - pad && x < vx0 + vw + pad && y > vy0 - pad && y < vy0 + vh + pad) fn(x, y);
        }
      }
    }
  }

  /** Screen-space darkness with a clear pool around the hero. Call with an identity transform. */
  drawDarkness(ctx: CanvasRenderingContext2D, heroSx: number, heroSy: number, cssW: number, cssH: number, dpr: number, reduced: boolean): void {
    const size = Math.max(cssW, cssH) * 2.4 * dpr;
    const img = reduced ? this.darkLight : this.dark;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, heroSx * dpr - size / 2, heroSy * dpr - size / 2, size, size);
    ctx.imageSmoothingEnabled = false;
  }

  /** Additive world-space lights and particles. Call with the world transform. */
  drawLights(ctx: CanvasRenderingContext2D, time: number, heroX: number, heroY: number,
    vx0: number, vy0: number, vw: number, vh: number,
    shots: ReadonlyArray<{ x: number; y: number; kind: string; src?: string; alive: boolean }>, shotColor: Record<string, string>): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    // hero's own faint warm light
    ctx.globalAlpha = 0.16;
    const hg = this.glow('#ffb46b');
    ctx.drawImage(hg, heroX - 110, heroY - 110, 220, 220);
    // braziers
    const fire = this.glow('#ff8a2a');
    const core = this.glow('#ffd27a');
    let li = 0;
    this.forEachLight(vx0, vy0, vw, vh, (x, y) => {
      const fl = 0.85 + Math.sin(time * 9 + li * 1.7) * 0.08 + Math.sin(time * 23 + li) * 0.05;
      li++;
      const r = 120 * fl;
      ctx.globalAlpha = 0.42 * fl;
      ctx.drawImage(fire, x - r, y - r, r * 2, r * 2);
      ctx.globalAlpha = 0.55;
      ctx.drawImage(core, x - 16, y - 16, 32, 32);
    });
    // projectiles glow
    for (const s of shots) {
      const col = (s.src && shotColor[s.src]) || shotColor[s.kind];
      if (!s.alive || !col) continue;
      if (s.x < vx0 - 40 || s.x > vx0 + vw + 40 || s.y < vy0 - 40 || s.y > vy0 + vh + 40) continue;
      ctx.globalAlpha = 0.5;
      const g = this.glow(col);
      ctx.drawImage(g, s.x - 22, s.y - 22, 44, 44);
    }
    // particles
    const ember = this.glow('#ff9a3a');
    const dust = this.glow('#c8c0b0');
    const spark = this.glow('#fff0c0');
    for (let i = 0; i < this.n; i++) {
      const k = this.kind[i];
      const t = this.life[i] / this.max[i];
      const sz = this.size[i] * (k === DUST ? 3 : 4);
      if (k === DUST) {
        ctx.globalAlpha = 0.12 * Math.min(1, t * 3) * Math.min(1, (1 - t) * 4);
        ctx.drawImage(dust, this.px[i] - sz, this.py[i] - sz, sz * 2, sz * 2);
      } else if (k === EMBER) {
        ctx.globalAlpha = 0.9 * t;
        ctx.drawImage(ember, this.px[i] - sz, this.py[i] - sz, sz * 2, sz * 2);
      } else {
        ctx.globalAlpha = t;
        ctx.drawImage(spark, this.px[i] - sz, this.py[i] - sz, sz * 2, sz * 2);
      }
    }
    ctx.restore();
  }
}
