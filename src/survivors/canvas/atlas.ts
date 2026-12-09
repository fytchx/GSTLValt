// Sprite atlas: one PNG (canvas/art/atlas.png, built by scripts/art/pack.py)
// plus three variants made once at load: mirrored, white (hit flash) and
// white-mirrored, plus cached solid-color silhouettes for character outlines.

import { ATLAS, FX_ATLAS, OUTLINE, type Rect } from './art/atlasData';

type Src = HTMLImageElement | HTMLCanvasElement;

export class Atlas {
  ready = false;
  private srcs: Src[] = []; // [normal, flipped, white, whiteFlipped]
  private tints = new Map<string, Src>();
  private listeners: (() => void)[] = [];

  load(url: string): void {
    if (typeof Image === 'undefined') return; // tests / SSR
    const img = new Image();
    img.onload = () => {
      const flip = document.createElement('canvas');
      flip.width = img.width;
      flip.height = img.height;
      const fg = flip.getContext('2d')!;
      fg.translate(img.width, 0);
      fg.scale(-1, 1);
      fg.drawImage(img, 0, 0);
      const white = (src: Src) => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d')!;
        g.drawImage(src, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, c.width, c.height);
        return c;
      };
      this.srcs = [img, flip, white(img), white(flip)];
      this.tints.clear();
      this.ready = true;
      for (const f of this.listeners) f();
      this.listeners.length = 0;
    };
    img.src = url;
  }

  onReady(f: () => void): void {
    if (this.ready) f();
    else this.listeners.push(f);
  }

  frames(sheet: string, anim: string): Rect[] | undefined {
    return ATLAS.sprites[sheet]?.[anim];
  }

  get floorTiles(): Rect[] {
    return ATLAS.floor;
  }

  /** Floor decorations (bones, grates, braziers...) scattered on the floor. */
  get props(): Rect[] {
    return ATLAS.props ?? [];
  }

  get image(): Src | undefined {
    return this.srcs[0];
  }

  private tint(color: string, flip: boolean): Src | undefined {
    const base = this.srcs[flip ? 1 : 0];
    if (!base) return undefined;
    const key = `${color}|${flip ? 1 : 0}`;
    let c = this.tints.get(key);
    if (!c) {
      const cv = document.createElement('canvas');
      cv.width = base.width;
      cv.height = base.height;
      const g = cv.getContext('2d')!;
      g.drawImage(base, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0, 0, cv.width, cv.height);
      this.tints.set(key, cv);
      c = cv;
    }
    return c;
  }

  /**
   * Draw a frame with its feet at (x, footY), `h` world px tall (width keeps
   * the frame's aspect). Art faces right; flip mirrors it.
   * With `sheet`, `h` is the height of that character's STANDING frame and
   * every frame uses the same px scale, so a crouch is shorter than a walk.
   */
  draw(ctx: CanvasRenderingContext2D, r: Rect, x: number, footY: number, h: number, flip: boolean, white: boolean, sheet?: string): void {
    const src = this.srcs[(flip ? 1 : 0) + (white ? 2 : 0)];
    if (!r || !src) return;
    const sx = flip ? ATLAS.w - r[0] - r[2] : r[0];
    // Frames carry OUTLINE px of baked outline on each side: scale so the
    // body itself is still `h` tall and the feet (not the outline) sit on footY.
    const ref = sheet ? ATLAS.ref?.[sheet] : undefined;
    const px = ref ? h / ref : h / (r[3] - 2 * OUTLINE);
    const dh = r[3] * px;
    const w = r[2] * px;
    ctx.drawImage(src, sx, r[1], r[2], r[3], x - w / 2, footY - dh + OUTLINE * px, w, dh);
  }

  /**
   * Draw a super-thin colored silhouette outline behind a character frame
   * (4 cardinal offsets at `thickness` world px).
   */
  drawOutline(ctx: CanvasRenderingContext2D, r: Rect, x: number, footY: number, h: number, flip: boolean, color: string, thickness = 0.8, alpha = 0.85, sheet?: string): void {
    const src = this.tint(color, flip);
    if (!r || !src) return;
    const sx = flip ? ATLAS.w - r[0] - r[2] : r[0];
    const ref = sheet ? ATLAS.ref?.[sheet] : undefined;
    const px = ref ? h / ref : h / (r[3] - 2 * OUTLINE);
    const dh = r[3] * px;
    const w = r[2] * px;
    const dx = x - w / 2;
    const dy = footY - dh + OUTLINE * px;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.drawImage(src, sx, r[1], r[2], r[3], dx - thickness, dy, w, dh);
    ctx.drawImage(src, sx, r[1], r[2], r[3], dx + thickness, dy, w, dh);
    ctx.drawImage(src, sx, r[1], r[2], r[3], dx, dy - thickness, w, dh);
    ctx.drawImage(src, sx, r[1], r[2], r[3], dx, dy + thickness, w, dh);
    ctx.globalAlpha = prev;
  }

  /**
   * Draw a held item (weapon overlay) rotated about its grip. `px` = world px
   * per art px, (gx, gy) = grip as a fraction of the frame, `rot` radians
   * (0 = head straight up). flip mirrors the whole thing around the hand.
   */
  drawHeld(ctx: CanvasRenderingContext2D, r: Rect, x: number, y: number, px: number, gx: number, gy: number, rot: number, flip: boolean, white = false): void {
    const src = this.srcs[white ? 2 : 0];
    if (!r || !src) return;
    const w = r[2] * px;
    const h = r[3] * px;
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.rotate(rot);
    ctx.drawImage(src, r[0], r[1], r[2], r[3], -w * gx, -h * gy, w, h);
    ctx.restore();
  }
}

let shared: Atlas | null = null;

/** One atlas for the whole app, loaded on first use. */
export function getAtlas(): Atlas {
  if (!shared) {
    shared = new Atlas();
    shared.load(new URL('./art/atlas.png', import.meta.url).href);
  }
  return shared;
}

/**
 * White effect shapes (canvas/art/fx.png). Each colour gets its own tinted
 * copy, made once on first use, so drawing an effect is one drawImage.
 */
export class FxAtlas {
  ready = false;
  private img: HTMLImageElement | null = null;
  private tints = new Map<string, HTMLCanvasElement>();

  load(url: string): void {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.onload = () => {
      this.img = img;
      // tint the common colours now so the first cast doesn't hitch
      for (const c of ['#e0a050', '#f27a2e', '#ffd147', '#b37dff', '#bfefff', '#c99bff']) this.tinted(c);
      this.ready = true;
    };
    img.src = url;
  }

  frames(name: string): Rect[] | undefined {
    return FX_ATLAS[name];
  }

  tinted(color: string): HTMLCanvasElement | null {
    if (!this.img) return null;
    let c = this.tints.get(color);
    if (!c) {
      c = document.createElement('canvas');
      c.width = this.img.width;
      c.height = this.img.height;
      const g = c.getContext('2d')!;
      g.drawImage(this.img, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      this.tints.set(color, c);
    }
    return c;
  }

  /** Draw frame `r` tinted `color`, centred on x,y, w by h, rotated `rot`. */
  draw(ctx: CanvasRenderingContext2D, r: Rect, color: string, x: number, y: number, w: number, h: number, rot: number): void {
    const src = this.tinted(color);
    if (!src) return;
    if (rot === 0) {
      ctx.drawImage(src, r[0], r[1], r[2], r[3], x - w / 2, y - h / 2, w, h);
      return;
    }
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    ctx.save();
    ctx.transform(c, s, -s, c, x, y);
    ctx.drawImage(src, r[0], r[1], r[2], r[3], -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

let sharedFx: FxAtlas | null = null;

export function getFxAtlas(): FxAtlas {
  if (!sharedFx) {
    sharedFx = new FxAtlas();
    sharedFx.load(new URL('./art/fx.png', import.meta.url).href);
  }
  return sharedFx;
}
