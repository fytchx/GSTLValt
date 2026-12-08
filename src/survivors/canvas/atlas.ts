// Sprite atlas: one PNG (canvas/art/atlas.png, built by scripts/art/pack.py)
// plus three variants made once at load: mirrored, white (hit flash) and
// white-mirrored. Drawing is a single drawImage from one of four images.

import { ATLAS, type Rect } from './art/atlasData';

type Src = HTMLImageElement | HTMLCanvasElement;

export class Atlas {
  ready = false;
  private srcs: Src[] = []; // [normal, flipped, white, whiteFlipped]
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

  get image(): Src | undefined {
    return this.srcs[0];
  }

  /**
   * Draw a frame with its feet at (x, footY), `h` world px tall (width keeps
   * the frame's aspect). Art faces right; flip mirrors it.
   */
  draw(ctx: CanvasRenderingContext2D, r: Rect, x: number, footY: number, h: number, flip: boolean, white: boolean): void {
    const src = this.srcs[(flip ? 1 : 0) + (white ? 2 : 0)];
    const sx = flip ? ATLAS.w - r[0] - r[2] : r[0];
    const w = (r[2] * h) / r[3];
    ctx.drawImage(src, sx, r[1], r[2], r[3], x - w / 2, footY - h, w, h);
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
