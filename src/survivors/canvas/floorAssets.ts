// Loader for the natural arena floor assets (public/assets/arena/floor/).
// Falls back cleanly if any image or manifest fails to load.

export interface FloorRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FloorAtlasData {
  w: number;
  h: number;
  frames: Record<string, FloorRect>;
}

export const PALE_PROPS = new Set([
  'prop_bones_1',
  'prop_bones_2',
  'prop_skull_1',
  'prop_candle_stub_1',
  'prop_scroll_scrap_1',
]);

export const DECAL_NAMES = [
  'decal_moss_1',
  'decal_moss_2',
  'decal_moss_3',
  'decal_damp_1',
  'decal_damp_2',
  'decal_crack_1',
  'decal_crack_2',
  'decal_scorch_1',
  'decal_blood_1',
  'decal_ley_1',
  'decal_puddle_1',
  'decal_rubble_1',
] as const;

export const ISLAND_NAMES = [
  'island_flagstones_1',
  'island_flagstones_2',
  'island_flagstones_3',
  'island_ritual_circle',
  'island_road_1',
  'island_grate',
] as const;

export const PROP_NAMES = [
  'prop_pebbles_1',
  'prop_pebbles_2',
  'prop_pebbles_3',
  'prop_bones_1',
  'prop_bones_2',
  'prop_skull_1',
  'prop_roots_1',
  'prop_roots_2',
  'prop_grass_tuft_1',
  'prop_grass_tuft_2',
  'prop_fungus_1',
  'prop_fungus_2',
  'prop_chain_1',
  'prop_candle_stub_1',
  'prop_pottery_shard_1',
  'prop_pottery_shard_2',
  'prop_rusted_shackle_1',
  'prop_scroll_scrap_1',
] as const;

export class FloorArt {
  ready = false;
  atmoReady = false;
  failed = false;

  baseEarth: HTMLImageElement | null = null;
  baseStone: HTMLImageElement | null = null;
  baseAsh: HTMLImageElement | null = null;

  atlasImage: HTMLImageElement | null = null;
  /** Pre-darkened/desaturated copy of atlasImage for pale props (~30% darker). */
  atlasMuted: HTMLCanvasElement | null = null;
  atlasData: FloorAtlasData | null = null;

  fogBlobs: HTMLImageElement[] = [];
  shadowBlob: HTMLImageElement | null = null;
  leyGlow: HTMLImageElement | null = null;

  constructor() {
    if (typeof Image === 'undefined' || typeof fetch === 'undefined') return;
    this.loadAll();
  }

  private url(file: string): string {
    const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
    return `${base}assets/arena/floor/${file}`;
  }

  private loadImage(file: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load ${file}`));
      img.src = this.url(file);
    });
  }

  private async loadAll(): Promise<void> {
    try {
      const [earth, stone, ash, atlasImg, metaRes] = await Promise.all([
        this.loadImage('floor_base_earth.webp'),
        this.loadImage('floor_base_stone.webp'),
        this.loadImage('floor_base_ash.webp'),
        this.loadImage('floor_atlas.png'),
        fetch(this.url('floor_atlas.json')),
      ]);
      if (!metaRes.ok) throw new Error('Failed to load floor_atlas.json');
      const meta = (await metaRes.json()) as FloorAtlasData;
      if (!meta?.frames) throw new Error('Invalid floor_atlas.json');

      this.baseEarth = earth;
      this.baseStone = stone;
      this.baseAsh = ash;
      this.atlasImage = atlasImg;
      this.atlasData = meta;
      this.atlasMuted = this.buildMutedAtlas(atlasImg, meta);
      this.ready = true;
    } catch {
      this.failed = true;
      this.ready = false;
    }

    try {
      const [f1, f2, f3, sh, lg] = await Promise.all([
        this.loadImage('fog_blob_1.png'),
        this.loadImage('fog_blob_2.png'),
        this.loadImage('fog_blob_3.png'),
        this.loadImage('shadow_blob_1.png'),
        this.loadImage('ley_glow_1.png'),
      ]);
      this.fogBlobs = [f1, f2, f3];
      this.shadowBlob = sh;
      this.leyGlow = lg;
      this.atmoReady = true;
    } catch {
      this.atmoReady = false;
    }
  }

  /**
   * Build a darkened (~30%) and slightly desaturated copy of pale props once at load
   * so chunk baking stays instant with zero per-pixel work at runtime.
   */
  private buildMutedAtlas(img: HTMLImageElement, meta: FloorAtlasData): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    if (!g) return null;
    g.drawImage(img, 0, 0);
    for (const name of PALE_PROPS) {
      const r = meta.frames[name];
      if (!r) continue;
      const data = g.getImageData(r.x, r.y, r.w, r.h);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] === 0) continue;
        const rr = px[i];
        const gg = px[i + 1];
        const bb = px[i + 2];
        const lum = 0.299 * rr + 0.587 * gg + 0.114 * bb;
        // Desaturate 25% toward luminance, then darken 30% (x 0.70)
        px[i] = Math.round((rr * 0.75 + lum * 0.25) * 0.70);
        px[i + 1] = Math.round((gg * 0.75 + lum * 0.25) * 0.70);
        px[i + 2] = Math.round((bb * 0.75 + lum * 0.25) * 0.70);
      }
      g.putImageData(data, r.x, r.y);
    }
    return c;
  }
}

let cachedFloorArt: FloorArt | null = null;
export function getFloorArt(): FloorArt {
  if (!cachedFloorArt) cachedFloorArt = new FloorArt();
  return cachedFloorArt;
}

// ---- Discovery art (Acts plan step 1): landmarks, set-piece props, breakables, tells ----
export class DiscoveryArt {
  ready = false;
  image: HTMLImageElement | null = null;
  frames: Record<string, FloorRect> = {};
  tellStreak: HTMLImageElement | null = null;
  tellRing: HTMLImageElement | null = null;
  tellAura: HTMLImageElement | null = null;
  private tinted = new Map<string, HTMLCanvasElement>();

  constructor(
    private dir = 'discovery',
    private atlasName = 'discovery_atlas',
    private withTells = true,
  ) {
    if (typeof Image === 'undefined' || typeof fetch === 'undefined') return;
    void this.load();
  }

  private url(file: string): string {
    const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
    return `${base}assets/arena/${this.dir}/${file}`;
  }

  private img(file: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error(file));
      im.src = this.url(file);
    });
  }

  private async load(): Promise<void> {
    try {
      const [atlas, res] = await Promise.all([this.img(`${this.atlasName}.webp`), fetch(this.url(`${this.atlasName}.json`))]);
      const meta = (await res.json()) as FloorAtlasData;
      this.image = atlas;
      this.frames = meta.frames ?? {};
      this.ready = true;
    } catch {
      this.ready = false;
    }
    if (!this.withTells) return;
    try {
      [this.tellStreak, this.tellRing, this.tellAura] = await Promise.all([this.img('tell_streak.png'), this.img('tell_ring.png'), this.img('tell_aura.png')]);
    } catch {
      /* tells fall back to drawn gradients */
    }
  }

  /** A black-backed glow recoloured to `color` (cached), for additive drawing. */
  tint(which: 'streak' | 'ring' | 'aura', color: string): HTMLCanvasElement | null {
    const src = which === 'streak' ? this.tellStreak : which === 'ring' ? this.tellRing : this.tellAura;
    if (!src || typeof document === 'undefined') return null;
    const key = `${which}|${color}`;
    let c = this.tinted.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = src.naturalWidth;
      c.height = src.naturalHeight;
      const g = c.getContext('2d')!;
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      this.tinted.set(key, c);
    }
    return c;
  }
}

let cachedDiscoveryArt: DiscoveryArt | null = null;
export function getDiscoveryArt(): DiscoveryArt {
  if (!cachedDiscoveryArt) cachedDiscoveryArt = new DiscoveryArt();
  return cachedDiscoveryArt;
}

let cachedSecretsArt: DiscoveryArt | null = null;
/** Step 2-3 art: blood trail, secret sites, satchel, Warden fx (art/discovery2, cut by Gemini). */
export function getSecretsArt(): DiscoveryArt {
  if (!cachedSecretsArt) cachedSecretsArt = new DiscoveryArt('discovery2', 'discovery2_atlas', false);
  return cachedSecretsArt;
}
