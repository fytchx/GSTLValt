// Survivors renderer. Everything that can be drawn once is drawn once into an
// offscreen canvas (floor, enemy bodies, player, gems) and blitted after.
// No shadowBlur, no per-frame gradients, no per-frame allocations beyond a
// few numbers.

import { ENEMIES, LANDMARKS, RUN, type ClassId, type EnemyKind } from '../data/index';
import { COMPANIONS } from '../data/companions';
import { iconFor } from '../ui/icons';
import { POWER_UPS } from '../data/crates';
import { Lighting } from './lighting';
import { VfxPlayer } from './vfx';
import { ABILITY_VFX } from '../data/vfx';
import { ABILITIES } from '../data/abilities';
import type { SurvivorsSim } from '../engine/sim';
import { getAtlas, getFxAtlas, type Atlas, type FxAtlas } from './atlas';
import { getDiscoveryArt, getFloorArt, getSecretsArt, PALE_PROPS, type DiscoveryArt, type FloorArt, type FloorRect } from './floorAssets';
import { setPiecesInRect } from '../engine/worldLayout';
import type { ActId } from '../data/acts';
import { DISCOVERY } from '../data/discovery';
import { SECRET_TUNING } from '../data/secrets';
import type { Rect } from './art/atlasData';

type Sprite = HTMLCanvasElement;

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

/** Seeded noise so the floor looks the same every run. */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const DRAW_ROOM_WALLS = false;

/** Fire props (braziers) placed on the floor tile, for the lighting pass. */
export const FLOOR_LIGHTS: { x: number; y: number }[] = [];

const CHUNK_SZ = 512;
const CHUNK_CACHE_MAX = 32;

function hash2d(cx: number, cy: number, seed: number): number {
  let h = (Math.imul(cx | 0, 374761393) + Math.imul(cy | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

interface FloorChunk {
  canvas: HTMLCanvasElement;
  lights: { x: number; y: number }[];
}

function valueNoise2D(wx: number, wy: number, seed: number): number {
  const ix = Math.floor(wx);
  const iy = Math.floor(wy);
  const fx = wx - ix;
  const fy = wy - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const n00 = (hash2d(ix, iy, seed) & 0xffff) / 65535;
  const n10 = (hash2d(ix + 1, iy, seed) & 0xffff) / 65535;
  const n01 = (hash2d(ix, iy + 1, seed) & 0xffff) / 65535;
  const n11 = (hash2d(ix + 1, iy + 1, seed) & 0xffff) / 65535;
  const a = n00 + (n10 - n00) * u;
  const b = n01 + (n11 - n01) * u;
  return a + (b - a) * v;
}

function fbm2D(wx: number, wy: number, seed: number): number {
  return (
    valueNoise2D(wx / 460, wy / 460, seed) * 0.68 +
    valueNoise2D(wx / 190, wy / 190, seed + 97) * 0.32
  );
}

const NOISE_GRID = 33;
let _maskCanvas: HTMLCanvasElement | null = null;
let _maskCtx: CanvasRenderingContext2D | null = null;
let _maskData: ImageData | null = null;
let _splatCanvas: HTMLCanvasElement | null = null;
let _splatCtx: CanvasRenderingContext2D | null = null;
let _decalCanvas: HTMLCanvasElement | null = null;
let _decalCtx: CanvasRenderingContext2D | null = null;

function ensureScratch(): void {
  if (!_maskCanvas) {
    _maskCanvas = makeCanvas(NOISE_GRID, NOISE_GRID);
    _maskCtx = _maskCanvas.getContext('2d')!;
    _maskData = _maskCtx.createImageData(NOISE_GRID, NOISE_GRID);
  }
  if (!_splatCanvas) {
    _splatCanvas = makeCanvas(CHUNK_SZ, CHUNK_SZ);
    _splatCtx = _splatCanvas.getContext('2d')!;
  }
  if (!_decalCanvas) {
    _decalCanvas = makeCanvas(320, 320);
    _decalCtx = _decalCanvas.getContext('2d')!;
  }
}

function splatBaseLayer(
  dest: CanvasRenderingContext2D,
  baseImg: HTMLImageElement,
  ox: number,
  oy: number,
  seed: number,
  lowThresh: number,
  highThresh: number,
  maxAlpha: number,
  srcX: number,
  srcY: number,
): void {
  ensureScratch();
  const px = _maskData!.data;
  const step = CHUNK_SZ / (NOISE_GRID - 1);
  const span = Math.max(0.05, highThresh - lowThresh);
  let k = 0;
  for (let gy = 0; gy < NOISE_GRID; gy++) {
    const wy = oy + gy * step;
    for (let gx = 0; gx < NOISE_GRID; gx++) {
      const wx = ox + gx * step;
      const n = fbm2D(wx, wy, seed);
      const t = Math.max(0, Math.min(1, (n - lowThresh) / span));
      const smooth = t * t * (3 - 2 * t);
      px[k] = 255;
      px[k + 1] = 255;
      px[k + 2] = 255;
      px[k + 3] = Math.round(smooth * maxAlpha * 255);
      k += 4;
    }
  }
  _maskCtx!.putImageData(_maskData!, 0, 0);

  const sc = _splatCtx!;
  sc.globalCompositeOperation = 'source-over';
  sc.clearRect(0, 0, CHUNK_SZ, CHUNK_SZ);
  sc.imageSmoothingEnabled = true;
  // Sample grid points at texel centres so chunk edges land exactly on the
  // shared edge values: neighbouring chunks now blend seamlessly.
  sc.drawImage(_maskCanvas!, 0.5, 0.5, NOISE_GRID - 1, NOISE_GRID - 1, 0, 0, CHUNK_SZ, CHUNK_SZ);
  sc.globalCompositeOperation = 'source-in';
  sc.drawImage(baseImg, srcX, srcY, baseImg.width, baseImg.height, 0, 0, CHUNK_SZ, CHUNK_SZ);
  sc.globalCompositeOperation = 'source-over';

  dest.drawImage(_splatCanvas!, 0, 0);
}

// ---- Natural floor layout (12-11 tuning pass) ----------------------------
// Everything is placed in WORLD space and each chunk also draws its
// neighbours' objects, so nothing is ever clipped at a chunk edge (that was
// the straight-line seams). Sizes are tuned to the ~430-unit-wide view where a
// hero is ~30 units tall. Placement follows the ground blend: islands only
// where the stone layer shows, decals and props themed per region, props in
// small clusters instead of an even sprinkle.

/** World size multipliers for atlas art (source px -> world units). */
const WORLD_TO_PX = 0.625; // 270 virtual px = 432 world units (01_ART_BIBLE §2.1)
const FLOOR_SCALE = { island: [0.5, 0.5], decal: [0.5, 0.5], prop: [0.5, 0.5] } as const;
const FLOOR_GLOOM = 0.36;

type Region = 'earth' | 'stone' | 'ash';
interface FloorObj {
  layer: 0 | 1 | 2 | 3; // 0 island, 1 decal, 2 ley (additive), 3 prop
  name: string;
  x: number; // world
  y: number;
  rot: number;
  scale: number;
  alpha: number;
  tint: number;
  rad: number; // world bounding radius
  /** Drawn from the discovery atlas (upright set-piece prop) instead of the floor atlas. */
  disc?: boolean;
  light?: boolean;
}

/** Run layout the floor chunks bake set pieces from (set by the renderer each frame). */
interface LayoutCtx {
  seed: number;
  act: ActId;
  ox: number;
  oy: number;
}
let _layout: LayoutCtx | null = null;
let _disc: DiscoveryArt | null = null;

const TINTS = ['rgba(12,10,8,0.14)', 'rgba(8,10,16,0.14)', 'rgba(18,14,10,0.10)', 'rgba(10,14,12,0.12)'];

const DECALS_BY_REGION: Record<Region, readonly string[]> = {
  earth: ['decal_moss_1', 'decal_moss_3', 'decal_damp_1', 'decal_damp_2', 'decal_puddle_1', 'decal_crack_2'],
  stone: ['decal_crack_1', 'decal_crack_2', 'decal_rubble_1', 'decal_moss_2', 'decal_damp_2'],
  ash: ['decal_scorch_1', 'decal_crack_1', 'decal_rubble_1', 'decal_crack_2'],
};
const PROPS_BY_REGION: Record<Region, readonly string[]> = {
  earth: ['prop_pebbles_1', 'prop_pebbles_2', 'prop_roots_1', 'prop_roots_2', 'prop_grass_tuft_1', 'prop_grass_tuft_2', 'prop_fungus_1', 'prop_fungus_2'],
  stone: ['prop_pebbles_1', 'prop_pebbles_2', 'prop_pebbles_3', 'prop_pottery_shard_1', 'prop_pottery_shard_2', 'prop_chain_1', 'prop_rusted_shackle_1', 'prop_bones_1'],
  ash: ['prop_pebbles_3', 'prop_bones_1', 'prop_bones_2', 'prop_candle_stub_1', 'prop_scroll_scrap_1', 'prop_pebbles_2'],
};
const ISLANDS_COMMON = ['island_flagstones_1', 'island_flagstones_2', 'island_flagstones_3'];
const ISLANDS_RARE = ['island_ritual_circle', 'island_road_1', 'island_grate'];

function smooth01(n: number, lo: number, hi: number): number {
  const t = Math.max(0, Math.min(1, (n - lo) / Math.max(0.05, hi - lo)));
  return t * t * (3 - 2 * t);
}

function regionAt(wx: number, wy: number, seed: number): Region {
  if (smooth01(fbm2D(wx, wy, seed + 577), 0.44, 0.78) * 0.85 > 0.45) return 'ash';
  if (smooth01(fbm2D(wx, wy, seed + 131), 0.34, 0.72) * 0.92 > 0.5) return 'stone';
  return 'earth';
}

function stoneWeight(wx: number, wy: number, seed: number): number {
  return smooth01(fbm2D(wx, wy, seed + 131), 0.34, 0.72) * 0.92;
}

const _objCache = new Map<string, FloorObj[]>();

function chunkObjects(cx: number, cy: number, seed: number, frames: Record<string, FloorRect>): FloorObj[] {
  const key = `${cx},${cy},${seed},${_layout ? `${_layout.seed}|${_layout.act}|${_layout.ox}|${_layout.oy}` : '-'},${_disc?.ready ? 1 : 0}`;
  const hit = _objCache.get(key);
  if (hit) return hit;
  const r = lcg(hash2d(cx, cy, seed + 4099) || 1);
  const ox = cx * CHUNK_SZ;
  const oy = cy * CHUNK_SZ;
  const out: FloorObj[] = [];
  const lerp = (a: readonly [number, number] | readonly number[]): number => a[0] + r() * (a[1] - a[0]);
  const add = (layer: FloorObj['layer'], name: string, x: number, y: number, scale: number, alpha: number): FloorObj | null => {
    const rect = frames[name];
    if (!rect) return null;
    const o: FloorObj = { layer, name, x, y, rot: r() * Math.PI * 2, scale, alpha, tint: Math.floor(r() * TINTS.length), rad: Math.hypot(rect.w, rect.h) * 0.5 * scale };
    out.push(o);
    return o;
  };

  // Set pieces near this chunk: random islands/clusters keep out of their footprint,
  // and the pieces centred in this chunk add their parts (neighbours draw them too).
  const pieces = _layout ? setPiecesInRect(ox - 300, oy - 300, ox + CHUNK_SZ + 300, oy + CHUNK_SZ + 300, _layout.seed, _layout.act, _layout.ox, _layout.oy) : [];
  const inPiece = (x: number, y: number, pad: number): boolean => pieces.some((p) => Math.hypot(p.x - x, p.y - y) < p.def.radius + pad);
  for (const p of pieces) {
    if (p.x < ox || p.x >= ox + CHUNK_SZ || p.y < oy || p.y >= oy + CHUNK_SZ) continue;
    const pr = lcg(p.salt || 1);
    const order: Record<string, FloorObj['layer']> = { island: 0, decal: 1, ley: 2, prop: 3 };
    for (const part of p.def.parts) {
      const fr = frames[part.name];
      const dr = !fr && _disc?.ready ? _disc.frames[part.name] : undefined;
      const rect = fr ?? dr;
      const rr = pr();
      if (!rect) continue;
      const scale = part.w / rect.w;
      const upright = !!dr;
      out.push({
        layer: order[part.layer],
        name: part.name,
        x: p.x + part.dx,
        y: p.y + part.dy,
        rot: upright ? 0 : part.rot ?? rr * Math.PI * 2,
        scale,
        alpha: part.alpha ?? (part.layer === 'island' ? 0.95 : part.layer === 'prop' ? 0.95 : 0.75),
        tint: 0,
        rad: Math.hypot(rect.w, rect.h) * 0.5 * scale,
        disc: upright,
        light: part.light || part.name === 'prop_brazier_lit',
      });
    }
  }

  // Islands: up to 2, only where the stone layer is showing, never overlapping.
  const islands: FloorObj[] = [];
  for (let t = 0; t < 6 && islands.length < 2; t++) {
    const x = ox + 60 + r() * (CHUNK_SZ - 120);
    const y = oy + 60 + r() * (CHUNK_SZ - 120);
    if (stoneWeight(x, y, seed) < 0.42 || r() < 0.35) continue;
    const rare = r() < 0.14;
    const pool = rare ? ISLANDS_RARE : ISLANDS_COMMON;
    const name = pool[Math.floor(r() * pool.length)];
    const rect = frames[name];
    if (!rect) continue;
    const scale = lerp(FLOOR_SCALE.island);
    const rad = Math.hypot(rect.w, rect.h) * 0.5 * scale;
    if (islands.some((o) => Math.hypot(o.x - x, o.y - y) < o.rad + rad)) continue;
    if (inPiece(x, y, rad * 0.6)) continue;
    const o = add(0, name, x, y, scale, 0.9 + r() * 0.08);
    if (o) islands.push(o);
  }

  // Decals: 3-6, themed by the ground under them; blood and ley stay rare.
  const decals = 3 + Math.floor(r() * 4);
  for (let i = 0; i < decals; i++) {
    const x = ox + r() * CHUNK_SZ;
    const y = oy + r() * CHUNK_SZ;
    const roll = r();
    if (roll < 0.05) add(1, 'decal_blood_1', x, y, lerp(FLOOR_SCALE.decal) * 0.8, 0.5 + r() * 0.2);
    else if (roll < 0.12) add(2, 'decal_ley_1', x, y, lerp(FLOOR_SCALE.decal) * 1.2, 0.22 + r() * 0.14);
    else {
      const pool = DECALS_BY_REGION[regionAt(x, y, seed)];
      add(1, pool[Math.floor(r() * pool.length)], x, y, lerp(FLOOR_SCALE.decal), 0.55 + r() * 0.3);
    }
  }

  // Props: 2-4 small clusters (hugging island rims when there are islands) + a few loose pebbles.
  let skulls = 0;
  const clusters = 2 + Math.floor(r() * 3);
  for (let c = 0; c < clusters; c++) {
    let cxw: number;
    let cyw: number;
    if (islands.length && r() < 0.6) {
      const isl = islands[Math.floor(r() * islands.length)];
      const a = r() * Math.PI * 2;
      const d = isl.rad * (0.75 + r() * 0.25);
      cxw = isl.x + Math.cos(a) * d;
      cyw = isl.y + Math.sin(a) * d;
    } else {
      cxw = ox + r() * CHUNK_SZ;
      cyw = oy + r() * CHUNK_SZ;
    }
    if (inPiece(cxw, cyw, 20)) continue;
    const pool = PROPS_BY_REGION[regionAt(cxw, cyw, seed)];
    const n = 3 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      let name = pool[Math.floor(r() * pool.length)];
      if (name === 'prop_candle_stub_1' && r() < 0.6) name = 'prop_pebbles_1';
      if (k === 0 && skulls === 0 && r() < 0.08) {
        name = 'prop_skull_1';
        skulls++;
      }
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (22 + r() * 26);
      add(3, name, cxw + Math.cos(a) * d, cyw + Math.sin(a) * d, lerp(FLOOR_SCALE.prop), 0.75 + r() * 0.2);
    }
  }
  const loose = 3 + Math.floor(r() * 5);
  for (let i = 0; i < loose; i++) {
    add(3, `prop_pebbles_${1 + Math.floor(r() * 3)}`, ox + r() * CHUNK_SZ, oy + r() * CHUNK_SZ, lerp(FLOOR_SCALE.prop) * 0.85, 0.7 + r() * 0.2);
  }

  if (_objCache.size > 96) _objCache.clear();
  _objCache.set(key, out);
  return out;
}

function drawFloorDecal(g: CanvasRenderingContext2D, img: CanvasImageSource, rect: FloorRect, tint: number): void {
  // Tint + soft radial feather into the scratch canvas, then draw it.
  ensureScratch();
  const dc = _decalCtx!;
  const sw = Math.min(320, rect.w);
  const sh = Math.min(320, rect.h);
  dc.globalCompositeOperation = 'source-over';
  dc.clearRect(0, 0, 320, 320);
  dc.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, sw, sh);
  dc.globalCompositeOperation = 'source-atop';
  dc.fillStyle = TINTS[tint];
  dc.fillRect(0, 0, sw, sh);
  const mr = Math.max(sw, sh) * 0.5;
  const feather = dc.createRadialGradient(sw / 2, sh / 2, mr * 0.55, sw / 2, sh / 2, mr);
  feather.addColorStop(0, 'rgba(255,255,255,1)');
  feather.addColorStop(1, 'rgba(255,255,255,0)');
  dc.globalCompositeOperation = 'destination-in';
  dc.fillStyle = feather;
  dc.fillRect(0, 0, sw, sh);
  dc.globalCompositeOperation = 'source-over';
  g.drawImage(_decalCanvas!, 0, 0, sw, sh, -rect.w / 2, -rect.h / 2, rect.w, rect.h);
}

function buildNaturalFloorChunk(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  seed: number,
  r: () => number,
  floorArt: FloorArt,
  atlas?: Atlas,
  lights: { x: number; y: number }[] = [],
): void {
  const ox = cx * CHUNK_SZ;
  const oy = cy * CHUNK_SZ;

  // 1. Blended base textures (earth -> stone -> ash). Each 1024 texture fills one
  // 512 chunk, so the grain is finer and it still tiles seamlessly.
  g.imageSmoothingEnabled = true;
  const be = floorArt.baseEarth!;
  g.drawImage(be, 0, 0, be.width, be.height, 0, 0, CHUNK_SZ, CHUNK_SZ);
  splatBaseLayer(g, floorArt.baseStone!, ox, oy, seed + 131, 0.34, 0.72, 0.92, 0, 0);
  splatBaseLayer(g, floorArt.baseAsh!, ox, oy, seed + 577, 0.44, 0.78, 0.85, 0, 0);

  const frames = floorArt.atlasData!.frames;
  const atlasImg = floorArt.atlasImage!;
  const mutedImg = floorArt.atlasMuted ?? atlasImg;

  // 2. Gather this chunk's objects plus its 8 neighbours' that reach into it.
  const objs: FloorObj[] = [];
  for (let ny = cy - 1; ny <= cy + 1; ny++) {
    for (let nx = cx - 1; nx <= cx + 1; nx++) {
      for (const o of chunkObjects(nx, ny, seed, frames)) {
        if (o.x + o.rad < ox || o.x - o.rad > ox + CHUNK_SZ || o.y + o.rad < oy || o.y - o.rad > oy + CHUNK_SZ) continue;
        objs.push(o);
        const own = nx === cx && ny === cy;
        if (own && (o.light || o.name === 'island_ritual_circle' || o.name === 'prop_candle_stub_1')) lights.push({ x: o.x, y: o.y });
      }
    }
  }
  objs.sort((a, b) => a.layer - b.layer);

  for (const o of objs) {
    if (o.disc) {
      const dr = _disc?.frames[o.name];
      if (!dr || !_disc?.image) continue;
      const w = dr.w * o.scale;
      const h = dr.h * o.scale;
      // soft contact shadow, then the upright prop standing on its base
      g.save();
      g.globalAlpha = 0.38;
      g.fillStyle = '#000';
      g.beginPath();
      g.ellipse(o.x - ox, o.y - oy + h * 0.38, w * 0.42, Math.max(4, w * 0.14), 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = o.alpha;
      g.drawImage(_disc.image, dr.x, dr.y, dr.w, dr.h, o.x - ox - w / 2, o.y - oy - h / 2, w, h);
      g.restore();
      continue;
    }
    const rect = frames[o.name];
    g.save();
    g.translate(o.x - ox, o.y - oy);
    g.rotate(o.rot);
    g.scale(o.scale, o.scale);
    g.globalAlpha = o.alpha;
    if (o.layer === 1) {
      drawFloorDecal(g, atlasImg, rect, o.tint);
    } else {
      if (o.layer === 2) g.globalCompositeOperation = 'lighter';
      const img = o.layer === 3 && PALE_PROPS.has(o.name) ? mutedImg : atlasImg;
      g.drawImage(img, rect.x, rect.y, rect.w, rect.h, -rect.w / 2, -rect.h / 2, rect.w, rect.h);
    }
    g.restore();
  }

  // Rare braziers from the main pack keep FLOOR_LIGHTS / warm pools working.
  if (atlas?.ready && atlas.image && atlas.props.length > BRAZIER_PROP && r() < 0.18) {
    const bp = atlas.props[BRAZIER_PROP];
    const bx = 48 + r() * (CHUNK_SZ - 96 - bp[2]);
    const by = 48 + r() * (CHUNK_SZ - 96 - bp[3]);
    g.save();
    g.globalAlpha = 0.86;
    g.drawImage(atlas.image, bp[0], bp[1], bp[2], bp[3], Math.round(bx), Math.round(by), bp[2], bp[3]);
    g.restore();
    lights.push({ x: ox + Math.round(bx) + bp[2] / 2, y: oy + Math.round(by) + bp[3] * 0.25 });
  }

  // One constant gloom for every chunk (a random value per chunk showed as squares).
  g.fillStyle = `rgba(5,7,12,${FLOOR_GLOOM})`;
  g.fillRect(0, 0, CHUNK_SZ, CHUNK_SZ);
}

function buildFloorChunk(cx: number, cy: number, seed: number, atlas?: Atlas, floorArt?: FloorArt): FloorChunk {
  const c = makeCanvas(CHUNK_SZ, CHUNK_SZ);
  const g = c.getContext('2d', { alpha: false })!;
  const r = lcg(hash2d(cx, cy, seed) || 1);
  g.fillStyle = '#0d0e13';
  g.fillRect(0, 0, CHUNK_SZ, CHUNK_SZ);

  const lights: { x: number; y: number }[] = [];

  if (floorArt?.ready && floorArt.baseEarth && floorArt.baseStone && floorArt.baseAsh && floorArt.atlasImage && floorArt.atlasData) {
    buildNaturalFloorChunk(g, cx, cy, seed, r, floorArt, atlas, lights);
    return { canvas: c, lights };
  }

  // Fallback to legacy atlas tiles or procedural flagstones if floorArt failed or is still loading
  const T = 64;
  const tiles = atlas?.ready ? atlas.floorTiles : null;
  if (tiles && atlas?.image) {
    const img = atlas.image;
    const n = tiles.length;
    const pick = (): number => {
      if (n === 4) return r() < 0.965 ? Math.floor(r() * 3) : 3;
      if (n < 12) return Math.floor(r() * n);
      const v = r();
      if (v < 0.84) return Math.floor(r() * 4);
      if (v < 0.94) return 4 + Math.floor(r() * 4);
      return 8 + Math.floor(r() * 4);
    };
    for (let y = 0; y < CHUNK_SZ; y += T) {
      for (let x = 0; x < CHUNK_SZ; x += T) {
        const t = tiles[pick()];
        const rot = Math.floor(r() * 4);
        const flipX = r() < 0.5 ? -1 : 1;
        g.save();
        g.translate(x + T / 2, y + T / 2);
        g.rotate((rot * Math.PI) / 2);
        g.scale(flipX, 1);
        g.drawImage(img, t[0], t[1], t[2], t[3], -T / 2, -T / 2, T, T);
        g.restore();
      }
    }

    const patches = 2 + Math.floor(r() * 3);
    for (let i = 0; i < patches; i++) {
      const px = r() * CHUNK_SZ;
      const py = r() * CHUNK_SZ;
      const rad = 70 + r() * 110;
      const grd = g.createRadialGradient(px, py, 0, px, py, rad);
      grd.addColorStop(0, 'rgba(3,4,8,0.34)');
      grd.addColorStop(1, 'rgba(3,4,8,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, CHUNK_SZ, CHUNK_SZ);
    }

    const props = atlas.props;
    if (props.length) {
      const roll = r();
      const propCount = roll < 0.28 ? 1 : roll < 0.36 ? 2 : 0;
      for (let i = 0; i < propCount; i++) {
        const candidates: number[] = [];
        for (let idx = 0; idx < props.length; idx++) {
          if (idx === CRATE_PROP) continue;
          candidates.push(idx);
        }
        let pi = candidates[Math.floor(r() * candidates.length)];
        if (pi === 0 && r() < 0.7 && candidates.length > 1) {
          pi = candidates[1 + Math.floor(r() * (candidates.length - 1))];
        }
        const p = props[pi];
        const px = 36 + r() * Math.max(8, CHUNK_SZ - 72 - p[2]);
        const py = 36 + r() * Math.max(8, CHUNK_SZ - 72 - p[3]);
        g.save();
        g.globalAlpha = 0.84;
        g.drawImage(img, p[0], p[1], p[2], p[3], Math.round(px), Math.round(py), p[2], p[3]);
        g.restore();
        if (pi === BRAZIER_PROP) {
          lights.push({ x: cx * CHUNK_SZ + Math.round(px) + p[2] / 2, y: cy * CHUNK_SZ + Math.round(py) + p[3] * 0.25 });
        }
      }
    }

    const gloom = 0.56 + r() * 0.08;
    g.fillStyle = `rgba(5,7,12,${gloom.toFixed(3)})`;
    g.fillRect(0, 0, CHUNK_SZ, CHUNK_SZ);
  } else {
    for (let y = 0; y < CHUNK_SZ; y += T) {
      for (let x = 0; x < CHUNK_SZ; x += T) {
        const shade = 14 + Math.floor(r() * 8);
        g.fillStyle = `rgb(${shade},${shade + 1},${shade + 5})`;
        g.fillRect(x, y, T, T);
        g.strokeStyle = 'rgba(0,0,0,0.45)';
        g.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
      }
    }
  }
  return { canvas: c, lights };
}

/** Index of the brazier in the props list (art/pack prison props: bones, brazier, cell bars, chains, crate). */
const BRAZIER_PROP = 1;
/** The crate prop: used for breakable crates, never baked into the floor. */
const CRATE_PROP = 4;

export function buildFloor(atlas?: Atlas, floorArt?: FloorArt): HTMLCanvasElement {
  if (floorArt?.ready && floorArt.baseEarth) {
    const W = RUN.arenaW;
    const H = RUN.arenaH;
    const c = makeCanvas(W, H);
    const g = c.getContext('2d', { alpha: false })!;
    FLOOR_LIGHTS.length = 0;
    for (let cy = 0; cy * CHUNK_SZ < H; cy++) {
      for (let cx = 0; cx * CHUNK_SZ < W; cx++) {
        const ch = buildFloorChunk(cx, cy, 7, atlas, floorArt);
        g.drawImage(ch.canvas, cx * CHUNK_SZ, cy * CHUNK_SZ);
        for (const l of ch.lights) FLOOR_LIGHTS.push(l);
      }
    }
    return c;
  }
  const W = RUN.arenaW;
  const H = RUN.arenaH;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d', { alpha: false })!;
  const r = lcg(7);
  g.fillStyle = '#15161b';
  g.fillRect(0, 0, W, H);
  const T = 64;
  const tiles = atlas?.ready ? atlas.floorTiles : null;
  if (tiles && atlas?.image) {
    // art v2 floor: 12 tiles. 0-3 plain (most), 4-7 detailed (cracked, moss,
    // grate, blood), 8-11 rough (rubble, puddle, scorch, straw). Weighted
    // seeded pick per cell so the 1536 px repeat never reads as a pattern.
    const img = atlas.image;
    const n = tiles.length;
    const pick = (): number => {
      // master pack: 3 plain slabs + a drain grate kept rare
      if (n === 4) return r() < 0.9 ? Math.floor(r() * 3) : 3;
      if (n < 12) return Math.floor(r() * n);
      const v = r();
      if (v < 0.74) return Math.floor(r() * 4);
      if (v < 0.9) return 4 + Math.floor(r() * 4);
      return 8 + Math.floor(r() * 4);
    };
    for (let y = 0; y < H; y += T) {
      for (let x = 0; x < W; x += T) {
        const t = tiles[pick()];
        const flipX = r() < 0.5;
        if (flipX) {
          g.save();
          g.translate(x + T, y);
          g.scale(-1, 1);
          g.drawImage(img, t[0], t[1], t[2], t[3], 0, 0, T, T);
          g.restore();
        } else {
          g.drawImage(img, t[0], t[1], t[2], t[3], x, y, T, T);
        }
      }
    }
    // scattered props (bones, skulls, grates, rubble, braziers, cages).
    // Kept clear of the tile's wrap edge so the repeat has no cut props.
    const props = atlas.props;
    FLOOR_LIGHTS.length = 0;
    if (props.length) {
      const count = Math.round((W * H) / 52000);
      for (let i = 0; i < count; i++) {
        let pi = Math.floor(r() * props.length);
        if (pi === CRATE_PROP) pi = (pi + 1) % props.length;
        const p = props[pi];
        const px = 40 + r() * (W - 80 - p[2]);
        const py = 40 + r() * (H - 80 - p[3]);
        if (pi === BRAZIER_PROP) FLOOR_LIGHTS.push({ x: Math.round(px) + p[2] / 2, y: Math.round(py) + p[3] * 0.25 });
        g.drawImage(img, p[0], p[1], p[2], p[3], Math.round(px), Math.round(py), p[2], p[3]);
      }
    }
    // dungeon gloom: darken the stone so characters and spells pop
    g.fillStyle = 'rgba(6,8,14,0.38)';
    g.fillRect(0, 0, W, H);
  }
  // flagstones (fallback until the atlas loads)
  for (let y = 0; tiles === null && y < H; y += T) {
    for (let x = 0; x < W; x += T) {
      const shade = 26 + Math.floor(r() * 12);
      g.fillStyle = `rgb(${shade},${shade + 1},${shade + 5})`;
      g.fillRect(x + 1, y + 1, T - 2, T - 2);
      if (r() < 0.25) {
        g.strokeStyle = 'rgba(0,0,0,0.45)';
        g.lineWidth = 1.2;
        g.beginPath();
        const sx = x + r() * T;
        const sy = y + r() * T;
        g.moveTo(sx, sy);
        g.lineTo(sx + (r() - 0.5) * 40, sy + (r() - 0.5) * 40);
        g.lineTo(sx + (r() - 0.5) * 50, sy + (r() - 0.5) * 50);
        g.stroke();
      }
      if (r() < 0.08) {
        g.fillStyle = 'rgba(40,60,45,0.25)';
        g.beginPath();
        g.ellipse(x + r() * T, y + r() * T, 10 + r() * 18, 6 + r() * 12, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // drain grates
  for (let i = 0; tiles === null && i < 10; i++) {
    const gx = RUN.wall + 80 + r() * (W - 2 * RUN.wall - 160);
    const gy = RUN.wall + 80 + r() * (H - 2 * RUN.wall - 160);
    g.fillStyle = '#0c0c10';
    g.fillRect(gx, gy, 40, 28);
    g.strokeStyle = '#3a3d47';
    g.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.moveTo(gx + 4 + k * 8, gy + 2);
      g.lineTo(gx + 4 + k * 8, gy + 26);
      g.stroke();
    }
  }
  // chains bolted to the floor (prison mood)
  g.strokeStyle = 'rgba(120,110,95,0.35)';
  g.lineWidth = 2;
  for (let i = 0; tiles === null && i < 14; i++) {
    const cx = RUN.wall + 60 + r() * (W - 2 * RUN.wall - 120);
    const cy = RUN.wall + 60 + r() * (H - 2 * RUN.wall - 120);
    const ang = r() * Math.PI * 2;
    for (let k = 0; k < 6; k++) {
      g.beginPath();
      g.ellipse(cx + Math.cos(ang) * k * 9, cy + Math.sin(ang) * k * 9, 5, 3, ang + (k % 2) * 1.57, 0, Math.PI * 2);
      g.stroke();
    }
  }
  // infinite map: the floor tile repeats forever, so no wall ring or corner
  // braziers (they would repeat every 1536 px)
  if (!DRAW_ROOM_WALLS) return c;
  // wall ring
  const w = RUN.wall;
  g.fillStyle = '#26221f';
  g.fillRect(0, 0, W, w);
  g.fillRect(0, H - w, W, w);
  g.fillRect(0, 0, w, H);
  g.fillRect(W - w, 0, w, H);
  g.strokeStyle = '#3d362f';
  g.lineWidth = 2;
  for (let y = 0; y < H; y += 16) {
    const off = (y / 16) % 2 ? 16 : 0;
    for (let x = off; x < W; x += 32) {
      if (x > w && x < W - w && y > w && y < H - w) continue;
      g.strokeRect(x, y, 32, 16);
    }
  }
  g.strokeStyle = '#8c6330';
  g.lineWidth = 3;
  g.strokeRect(w, w, W - 2 * w, H - 2 * w);
  // braziers in the corners (static glow baked in)
  const corners: Array<[number, number]> = [[w + 30, w + 30], [W - w - 30, w + 30], [w + 30, H - w - 30], [W - w - 30, H - w - 30]];
  for (const [bx, by] of corners) {
    const grd = g.createRadialGradient(bx, by, 2, bx, by, 110);
    grd.addColorStop(0, 'rgba(242,122,46,0.35)');
    grd.addColorStop(1, 'rgba(242,122,46,0)');
    g.fillStyle = grd;
    g.fillRect(bx - 110, by - 110, 220, 220);
    g.fillStyle = '#3a3330';
    g.fillRect(bx - 10, by - 10, 20, 20);
    g.fillStyle = '#f27a2e';
    g.beginPath();
    g.arc(bx, by, 6, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function enemySprite(kind: EnemyKind): Sprite {
  const d = ENEMIES[kind];
  const R = d.radius;
  const S = R * 2 + 8;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d')!;
  const m = S / 2;
  // ground shadow
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.ellipse(m, m + R * 0.55, R, R * 0.45, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = d.color;
  g.strokeStyle = '#0b0c10';
  g.lineWidth = 2;
  if (kind === 'thrall') {
    g.beginPath();
    g.arc(m, m, R, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = '#5a5a52';
    g.beginPath();
    g.moveTo(m - R, m + 2);
    g.lineTo(m + R, m + 2);
    g.stroke();
  } else if (kind === 'stalker') {
    g.beginPath();
    g.moveTo(m, m - R - 2);
    g.lineTo(m + R, m + R * 0.7);
    g.lineTo(m - R, m + R * 0.7);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (kind === 'hexer') {
    g.beginPath();
    g.moveTo(m, m - R - 3);
    g.lineTo(m + R, m);
    g.lineTo(m, m + R + 1);
    g.lineTo(m - R, m);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#f0db85';
    g.beginPath();
    g.arc(m, m - 2, 3, 0, Math.PI * 2);
    g.fill();
  } else {
    g.beginPath();
    g.arc(m, m, R, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#2a1414';
    g.fillRect(m - R * 0.6, m - R * 0.25, R * 1.2, R * 0.3);
    g.fillStyle = '#ffd147';
    g.fillRect(m - R * 0.45, m - R * 0.2, 6, 5);
    g.fillRect(m + R * 0.45 - 6, m - R * 0.2, 6, 5);
  }
  // eyes for small enemies
  if (kind !== 'warden') {
    g.fillStyle = '#ffcf70';
    g.fillRect(m - 4, m - 3, 2, 2);
    g.fillRect(m + 2, m - 3, 2, 2);
  }
  return c;
}

function whiteSprite(src: Sprite): Sprite {
  const c = makeCanvas(src.width, src.height);
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function playerSprite(classId: ClassId): Sprite {
  const S = 44;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d')!;
  const m = S / 2;
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.ellipse(m, m + 10, 15, 6, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#0b0c10';
  g.lineWidth = 2;
  if (classId === 'mage') {
    // robe
    g.fillStyle = '#2c3f8f';
    g.beginPath();
    g.arc(m, m, 12, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#7f9cff';
    g.beginPath();
    g.arc(m, m, 7, 0, Math.PI * 2);
    g.fill();
    // hood + glowing eyes
    g.fillStyle = '#1b2350';
    g.beginPath();
    g.arc(m, m - 4, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#9fdcff';
    g.fillRect(m - 3, m - 5, 2, 2);
    g.fillRect(m + 1, m - 5, 2, 2);
    return c;
  }
  g.fillStyle = '#7a5a38';
  g.beginPath();
  g.arc(m, m, 13, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#9aa0ad';
  g.beginPath();
  g.arc(m - 11, m - 2, 6, 0, Math.PI * 2);
  g.arc(m + 11, m - 2, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#c8a46a';
  g.beginPath();
  g.arc(m, m - 3, 7, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  return c;
}

function gemSprite(color: string, size: number): Sprite {
  const S = size * 2 + 4;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d')!;
  const m = S / 2;
  g.fillStyle = color;
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(m, m - size);
  g.lineTo(m + size * 0.7, m);
  g.lineTo(m, m + size);
  g.lineTo(m - size * 0.7, m);
  g.closePath();
  g.fill();
  g.stroke();
  return c;
}

/** Glow colour per projectile kind (additive). */
const SHOT_GLOW: Record<string, string> = {
  axe: '#ffb060', fireball: '#ff7a2a', orb: '#a070ff', judgment: '#ffd873', lance: '#9fdcff', bone: '#d8cfb8', hex: '#c040ff',
};

export class SurvivorsRenderer {
  private floor: HTMLCanvasElement;
  private enemySprites: Record<string, Sprite> = {};
  private enemyFlash: Record<string, Sprite> = {};
  private players: Partial<Record<ClassId, Sprite>> = {};
  private gemSmall: Sprite;
  private gemBig: Sprite;
  private atlas: Atlas;
  private floorArt: FloorArt;
  private floorIsArt = false;
  private floorIsNatural = false;
  quality: 'low' | 'medium' | 'high' = 'medium';
  private chunks = new Map<string, FloorChunk>();
  private chunkSeed = 7;
  private disc: DiscoveryArt = getDiscoveryArt();
  private sec: DiscoveryArt = getSecretsArt();
  private discReady = false;
  private layoutKey = '';
  private shadow: Sprite;
  private fxa: FxAtlas;
  /** Player settings the renderer honours (set by the HUD). */
  showDamage = true;
  reducedFx = false;
  shake = true;
  private digits: Sprite;
  private light = new Lighting();
  private vfx = new VfxPlayer();
  /** Darkness + light pass (settings: quality). */
  lighting = true;
  cameraZoom = 500;
  smoothing: 'crisp' | 'smooth' = 'smooth';
  fog: 'off' | 'low' | 'high' = 'low';
  camX = 0;
  camY = 0;
  /** World units visible across the narrow screen axis. */
  zoom = 1;
  /** Reusable y-sort buffer (avoids per-frame object allocations). */
  private drawPool: { fy: number; kind: 0 | 1 | 2; idx: number }[] = [];
  private burstCache = new Map<string, { seal: HTMLImageElement; pillar: HTMLImageElement; orb: HTMLImageElement }>();
  private burstT = -1;
  private burstDur = 1.15;
  private burstCooldown = 0;
  private lastCaps = -1;

  constructor() {
    this.floor = buildFloor();
    for (const k of Object.keys(ENEMIES) as EnemyKind[]) {
      this.enemySprites[k] = enemySprite(k);
      this.enemyFlash[k] = whiteSprite(this.enemySprites[k]);
    }
    this.gemSmall = gemSprite('#7fd6ff', 5);
    this.gemBig = gemSprite('#c79bff', 7);
    this.atlas = getAtlas();
    this.floorArt = getFloorArt();
    this.shadow = shadowSprite();
    this.fxa = getFxAtlas();
    this.digits = digitSprite();
    // Class burst VFX textures load lazily from sim.cls.burstVfx (data-driven).
  }

  draw(ctx: CanvasRenderingContext2D, sim: SurvivorsSim, cssW: number, cssH: number, dpr: number, frameDt = 1 / 60): void {
    if (cssW < 1 || cssH < 1) return;
    // Consistent portrait framing (~430 world units across narrow axis) on web & native Android/iOS
    const short = Math.min(cssW, cssH);
    this.zoom = short / this.cameraZoom;
    const viewW = cssW / this.zoom;
    const viewH = cssH / this.zoom;
    // camera follows the player
    const tx = sim.px - viewW / 2;
    const ty = sim.py - viewH / 2;
    // frame-rate independent follow (same feel at 60, 90 or 120 Hz)
    const k = 1 - Math.exp(-Math.min(0.1, frameDt) * 18);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    let cx = this.camX;
    let cy = this.camY;
    // Snappy capped hurt shake
    if (this.shake && sim.hurtFlash > 0) {
      const mag = Math.min(5, sim.hurtFlash * 14);
      cx += (Math.sin(sim.time * 97) >= 0 ? 1 : -1) * mag;
      cy += (Math.cos(sim.time * 83) >= 0 ? 1 : -1) * mag;
    }
    const s = this.zoom * dpr;
    const gctx = ctx;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0c10';
    ctx.fillRect(0, 0, Math.round(cssW * dpr), Math.round(cssH * dpr));
    ctx.setTransform(s, 0, 0, s, -cx * s, -cy * s);
    ctx.imageSmoothingEnabled = this.smoothing === 'smooth';
    if (this.smoothing === 'smooth') ctx.imageSmoothingQuality = 'low';
    const art = this.atlas.ready;
    if (art && !this.floorIsArt) {
      this.chunks.clear();
      this.floorIsArt = true;
    }
    if (this.floorArt.ready && !this.floorIsNatural) {
      this.chunks.clear();
      this.floorIsNatural = true;
    }
    // seeded set pieces are baked into floor chunks: rebuild when the run or the art changes
    {
      const lk = `${sim.rng.seed}|${sim.act.id}|${sim.originX}|${sim.originY}`;
      if (lk !== this.layoutKey || (this.disc.ready && !this.discReady)) {
        this.layoutKey = lk;
        this.discReady = this.disc.ready;
        _layout = { seed: sim.rng.seed, act: sim.act.id, ox: sim.originX, oy: sim.originY };
        _disc = this.disc;
        this.chunks.clear();
      }
    }

    // chunk-hashed infinite floor: each 512x512 chunk has deterministic tile
    // rotations, gloom variation, and sparse props so nothing visibly repeats
    {
      const vx0 = Math.floor(cx) - 1;
      const vy0 = Math.floor(cy) - 1;
      const vx1 = vx0 + Math.ceil(viewW) + 3;
      const vy1 = vy0 + Math.ceil(viewH) + 3;
      const cx0 = Math.floor(vx0 / CHUNK_SZ);
      const cy0 = Math.floor(vy0 / CHUNK_SZ);
      const cx1 = Math.floor(vx1 / CHUNK_SZ);
      const cy1 = Math.floor(vy1 / CHUNK_SZ);
      const activeLights: { x: number; y: number }[] = [];
      for (let ty = cy0; ty <= cy1; ty++) {
        for (let tx = cx0; tx <= cx1; tx++) {
          const key = `${tx},${ty}`;
          let chunk = this.chunks.get(key);
          if (!chunk) {
            chunk = buildFloorChunk(tx, ty, this.chunkSeed, this.atlas, this.floorArt);
            this.chunks.set(key, chunk);
            if (this.chunks.size > CHUNK_CACHE_MAX) {
              const oldest = this.chunks.keys().next().value;
              if (oldest !== undefined) this.chunks.delete(oldest);
            }
          }
          const ox = tx * CHUNK_SZ;
          const oy = ty * CHUNK_SZ;
          const ax = Math.max(vx0, ox);
          const ay = Math.max(vy0, oy);
          const bw = Math.min(vx1, ox + CHUNK_SZ) - ax;
          const bh = Math.min(vy1, oy + CHUNK_SZ) - ay;
          if (bw > 0 && bh > 0) {
            // Draw floor chunks with smoothing OFF + 1px overlap to kill seam lines & boost Mali GPU FPS
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(chunk.canvas, ax - ox, ay - oy, bw, bh, Math.floor(ax), Math.floor(ay), Math.ceil(bw) + 1, Math.ceil(bh) + 1);
          }
          for (const l of chunk.lights) activeLights.push(l);
        }
      }
      this.light.worldLights = activeLights;
      if (this.smoothing === 'smooth') {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'low';
      }
    }

    const left = cx - 60;
    const right = cx + viewW + 60;
    const top = cy - 60;
    const bottom = cy + viewH + 60;

    // Slow-drifting additive fog and ley glow over the floor, under entities (scaled by quality)
    if (this.fog !== 'off' && this.floorArt.atmoReady) {
      const spanW = viewW + 520;
      const spanH = viewH + 520;
      const fogCount = this.fog === 'high' ? 4 : 2;
      const leyCount = this.fog === 'high' ? 2 : 1;
      gctx.save();
      gctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < fogCount; i++) {
        const blob = this.floorArt.fogBlobs[i % this.floorArt.fogBlobs.length];
        if (!blob) continue;
        const vx = (i % 2 === 0 ? 1 : -1) * (5 + i * 2.2);
        const vy = (i % 3 === 0 ? 3.5 : -2.5);
        const ox = (i * 347) % spanW;
        const oy = (i * 491) % spanH;
        const fx = cx - 260 + (((ox + sim.time * vx - cx) % spanW + spanW) % spanW);
        const fy = cy - 260 + (((oy + sim.time * vy - cy) % spanH + spanH) % spanH);
        const sz = 280 + (i % 3) * 70;
        gctx.globalAlpha = this.quality === 'high' ? 0.11 : 0.08;
        gctx.drawImage(blob, fx - sz / 2, fy - sz / 2, sz, sz);
      }

      if (this.floorArt.leyGlow) {
        const lg = this.floorArt.leyGlow;
        for (let i = 0; i < leyCount; i++) {
          const vx = (i % 2 === 0 ? -3.5 : 4.2);
          const vy = 2.8 + i * 1.1;
          const ox = (210 + i * 430) % spanW;
          const oy = (150 + i * 370) % spanH;
          const lx = cx - 260 + (((ox + sim.time * vx - cx) % spanW + spanW) % spanW);
          const ly = cy - 260 + (((oy + sim.time * vy - cy) % spanH + spanH) % spanH);
          const sz = 260 + i * 50;
          gctx.globalAlpha = 0.10 + 0.03 * Math.sin(sim.time * 1.4 + i * 2.1);
          gctx.drawImage(lg, lx - sz / 2, ly - sz / 2, sz, sz);
        }
      }
      gctx.restore();
    }

    // telegraphs (under everything) — PVFX Foundry lit telegraphs with crisp fallback
    for (const f of sim.fx) {
      if (f.kind !== 'slam' && f.kind !== 'ringSlam' && f.kind !== 'line') continue;
      const p = 1 - f.life / f.maxLife;
      const col = f.color || '#ff3b3b';
      if (f.kind === 'line') {
        const dx = f.x2 - f.x;
        const dy = f.y2 - f.y;
        const len = Math.hypot(dx, dy) || 1;
        const ang = Math.atan2(dy, dx);
        const seg = Math.max(44, f.radius * 2.4);
        const steps = Math.max(1, Math.ceil(len / seg));
        let drew = false;
        if (this.vfx.ready) {
          for (let s = 0; s < steps; s++) {
            const dist = ((s + 0.5) / steps) * len;
            const lx = f.x + Math.cos(ang) * dist;
            const ly = f.y + Math.sin(ang) * dist;
            drew = this.vfx.drawClipAt(ctx, 'telegraphs/aoe-line-warn', p, lx, ly, seg * 1.05, {
              angle: ang,
              loop: false,
              add: true,
              alpha: 0.72 + 0.28 * p,
            }) || drew;
          }
        }
        if (!drew) {
          const w = f.radius * 2;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(ang);
          ctx.globalAlpha = 0.24 + 0.26 * p;
          ctx.fillStyle = col;
          ctx.fillRect(0, -f.radius, len, w);
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = col;
          ctx.strokeRect(0, -f.radius, len, w);
          ctx.restore();
          ctx.globalAlpha = 1;
        }
        continue;
      }
      if (f.kind === 'ringSlam') {
        if (this.vfx.drawClipAt(ctx, 'telegraphs/aoe-ring-donut', p, f.x, f.y, f.radius * 2.15, { loop: false, add: true, alpha: 0.8 + 0.2 * p })) {
          continue;
        }
        const inner = f.arc;
        const outer = f.radius;
        ctx.globalAlpha = 0.25 + 0.25 * p;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(f.x, f.y, outer, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(f.x, f.y, inner + (outer - inner) * p, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        continue;
      }
      // slam: PVFX aoe-circle-warn
      if (this.vfx.drawClipAt(ctx, 'telegraphs/aoe-circle-warn', p, f.x, f.y, f.radius * 2.15, { loop: false, add: true, alpha: 0.78 + 0.22 * p })) {
        continue;
      }
      ctx.globalAlpha = 0.22 + 0.28 * p;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // ground zones (Pyre Trail, Hallowed Ground, Ley-Snare, Fissures) — PVFX lit rings
    for (const z of sim.zones) {
      if (z.x < left || z.x > right || z.y < top || z.y > bottom) continue;
      const lifeRatio = Math.max(0, z.life / z.maxLife);
      const clip = z.kind === 'fissure' ? 'telegraphs/ground-crack-warn'
        : z.kind === 'snare' ? 'arcane/magic-circle'
        : z.kind === 'hallowed' ? 'holy/sanctuary'
        : 'fire/flame-ring';
      if (this.vfx.drawClipAt(ctx, clip, sim.time * 1.15, z.x, z.y, z.radius * 2.15, {
        loop: true,
        add: z.kind !== 'fissure',
        alpha: Math.min(1, 0.45 + 0.45 * lifeRatio),
      })) {
        continue;
      }
      const col = z.kind === 'fissure' ? '#e0622e'
        : z.kind === 'snare' ? '#9c7bff'
        : z.kind === 'hallowed' ? '#ffd873'
        : '#ff8a3d';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28 + 0.25 * lifeRatio;
      const gl = this.light.glow(col);
      ctx.drawImage(gl, z.x - z.radius * 1.15, z.y - z.radius * 1.15, z.radius * 2.3, z.radius * 2.3);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // traps (Snare Trap, Minefield, Trap Roll)
    for (const tr of sim.traps) {
      if (tr.x < left || tr.x > right || tr.y < top || tr.y > bottom) continue;
      ctx.save();
      ctx.strokeStyle = tr.armed ? tr.color : 'rgba(230, 184, 76, 0.45)';
      ctx.fillStyle = tr.armed ? 'rgba(230, 184, 76, 0.16)' : 'rgba(230, 184, 76, 0.06)';
      ctx.lineWidth = tr.armed ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = tr.armed ? tr.color : '#8b8d9a';
      ctx.fill();
      ctx.restore();
    }

    // gems (revamped high-contrast gothic shards)
    for (const g of sim.gems) {
      if (g.x < left || g.x > right || g.y < top || g.y > bottom) continue;
      const gImg = this.puIcon(g.value >= 3 ? 'xp_large' : 'xp_small');
      if (gImg) {
        const gh = g.value >= 3 ? 19 : 13;
        const gw = (gImg.naturalWidth / Math.max(1, gImg.naturalHeight)) * gh;
        ctx.drawImage(gImg, g.x - gw / 2, g.y - gh / 2, gw, gh);
        continue;
      }
      if (art) {
        const fr = this.atlas.frames('pickups', 'gem');
        if (fr) {
          const h = g.value >= 3 ? 15 : 11;
          this.atlas.draw(ctx, fr[0], g.x, g.y + h / 2, h, false, false);
          continue;
        }
      }
      const spr = g.value >= 3 ? this.gemBig : this.gemSmall;
      ctx.drawImage(spr, g.x - spr.width / 2, g.y - spr.height / 2);
    }

    this.drawSecrets(ctx, sim, left, right, top, bottom);

    // Interactive Arena Landmarks (Chunk 3)
    for (const lm of sim.landmarks) {
      if (lm.used) continue;
      if (lm.x < left || lm.x > right || lm.y < top || lm.y > bottom) continue;
      const def = LANDMARKS[lm.kind];
      const pulse = 1 + 0.08 * Math.sin(sim.time * 4.5 + lm.x);
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.ellipse(lm.x, lm.y + 8, 24 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      const alt = art ? this.atlas.frames('altar', 'idle') : undefined;
      const lmr = this.disc.ready ? this.disc.frames[`lm_${lm.kind}`] : undefined;
      ctx.globalAlpha = 1;
      if (lmr && this.disc.image) {
        const aura = this.disc.tint('aura', def.color);
        if (aura) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.32 + 0.12 * Math.sin(sim.time * 3 + lm.y);
          ctx.drawImage(aura, lm.x - 46 * pulse, lm.y - 30 * pulse, 92 * pulse, 60 * pulse);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
        }
        const h = 58;
        const w = (lmr.w / lmr.h) * h;
        ctx.drawImage(this.disc.image, lmr.x, lmr.y, lmr.w, lmr.h, Math.round(lm.x - w / 2), Math.round(lm.y + 14 - h), Math.round(w), Math.round(h));
      } else if (alt) {
        this.atlas.draw(ctx, alt[((sim.time * 6) | 0) % alt.length], lm.x, lm.y + 12, ART_HEIGHT.altar, false, false, 'altar');
      } else {
        ctx.fillStyle = '#181a24';
        ctx.fillRect(lm.x - 9, lm.y - 14, 18, 22);
        ctx.strokeRect(lm.x - 9, lm.y - 14, 18, 22);
        ctx.fillStyle = def.color;
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(def.glyph, lm.x, lm.y + 1);
      }
      ctx.fillStyle = def.color;
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(def.name, lm.x, lmr ? lm.y + 14 - 62 : alt ? lm.y + 12 - ART_HEIGHT.altar - 4 : lm.y - 20);
      ctx.restore();
    }

    // Gear Chests (atlas pickup sprite, gentle bob + glow)
    if (sim.chests.length) {
      const fr = art ? this.atlas.frames('pickups', 'chest') : null;
      for (const c of sim.chests) {
        if (c.x < left || c.x > right || c.y < top || c.y > bottom) continue;
        const bob = 0;
        ctx.globalAlpha = 0.35 + 0.15 * Math.sin(sim.time * 6);
        ctx.fillStyle = c.mimic ? '#d48cff' : '#e0a040';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 8, 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        const chImg = this.puIcon('chest');
        if (chImg) {
          const ch = 28;
          const cw = (chImg.naturalWidth / Math.max(1, chImg.naturalHeight)) * ch;
          ctx.drawImage(chImg, c.x - cw / 2, c.y + 8 + bob - ch, cw, ch);
        } else if (fr) this.atlas.draw(ctx, fr[0], c.x, c.y + 8 + bob, 22, false, false);
        else {
          ctx.fillStyle = '#8a5a24';
          ctx.fillRect(c.x - 10, c.y - 6 + bob, 20, 14);
          ctx.strokeStyle = '#e0a040';
          ctx.strokeRect(c.x - 10, c.y - 6 + bob, 20, 14);
        }
      }
    }

    // breakable crates (the cage/crate prop) + power-ups on the floor
    {
      const cr = art ? this.atlas.props[CRATE_PROP] : undefined;
      for (const c of sim.crates) {
        if (c.x < left || c.x > right || c.y < top || c.y > bottom) continue;
        ctx.drawImage(this.shadow, c.x - 13, c.y + 7, 26, 8);
        const vh = ((Math.floor(c.x) * 73856093) ^ (Math.floor(c.y) * 19349663)) >>> 0;
        const dn = vh % 3 === 0 ? 'barrel_0' : vh % 3 === 1 ? 'crate_0' : 'crate_alt';
        const dcr = this.disc.ready ? this.disc.frames[dn] : undefined;
        if (dcr && this.disc.image) {
          const h = 28;
          const w = (dcr.w / dcr.h) * h;
          ctx.drawImage(this.disc.image, dcr.x, dcr.y, dcr.w, dcr.h, Math.round(c.x - w / 2), Math.round(c.y + 11 - h), Math.round(w), Math.round(h));
        } else if (cr && this.atlas.image) {
          // the prop is stored at floor scale (2x); a crate reads best at half that
          const cw = cr[2] / 2;
          const ch = cr[3] / 2;
          ctx.drawImage(this.atlas.image, cr[0], cr[1], cr[2], cr[3], Math.round(c.x - cw / 2), Math.round(c.y + 11 - ch), cw, ch);
        } else {
          ctx.fillStyle = '#5a3e26';
          ctx.fillRect(c.x - 10, c.y - 10, 20, 20);
        }
      }
      for (const pu of sim.powerUps) {
        if (pu.x < left || pu.x > right || pu.y < top || pu.y > bottom) continue;
        if (pu.life < 3 && ((sim.time * 8) | 0) % 2 === 0) continue;
        const def = POWER_UPS[pu.id];
        const bob = 0;
        ctx.drawImage(this.shadow, pu.x - 8, pu.y + 6, 16, 5);
        const img = this.puIcon(def.icon);
        if (img) {
          // pack proc icons are tiny pixel art: draw at 2x, crisp
          const px = img.naturalHeight <= 32;
          const ih = px ? img.naturalHeight * 1.25 : 22;
          const iw = px ? img.naturalWidth * 1.25 : (img.naturalWidth / Math.max(1, img.naturalHeight)) * 22;
          ctx.drawImage(img, Math.round(pu.x - iw / 2), Math.round(pu.y + 6 - ih), Math.round(iw), Math.round(ih));
        } else {
          ctx.fillStyle = def.color;
          ctx.fillRect(pu.x - 5, pu.y - 8 + bob, 10, 10);
        }
      }
    }

    // Dark Trader NPC (hooded merchant with arcane aura + nameplate)
    if (sim.trader && sim.trader.alive) {
      const tr = sim.trader;
      if (tr.x >= left && tr.x <= right && tr.y >= top && tr.y <= bottom) {
        const pulse = 1 + 0.08 * Math.sin(sim.time * 4);
        const bob = 0;
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#9c7bff';
        ctx.beginPath();
        ctx.ellipse(tr.x, tr.y + 10, 22 * pulse, 9 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#9c7bff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.globalAlpha = 1;

        const tf = art ? this.atlas.frames('trader', 'idle') : undefined;
        if (tf) {
          ctx.drawImage(this.shadow, tr.x - 14, tr.y + 6, 28, 8);
          this.atlas.draw(ctx, tf[((sim.time * 5) | 0) % tf.length], tr.x, tr.y + 11, ART_HEIGHT.trader, sim.px < tr.x, false, 'trader');
        } else {
        // cloak & hood
        ctx.fillStyle = '#1b1628';
        ctx.beginPath();
        ctx.moveTo(tr.x, tr.y - 16 + bob);
        ctx.lineTo(tr.x + 12, tr.y + 10 + bob);
        ctx.lineTo(tr.x - 12, tr.y + 10 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#9c7bff';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // glowing eyes + gold lantern
        ctx.fillStyle = '#d4b8ff';
        ctx.fillRect(tr.x - 4, tr.y - 8 + bob, 2.5, 2.5);
        ctx.fillRect(tr.x + 1.5, tr.y - 8 + bob, 2.5, 2.5);
        ctx.fillStyle = '#ffd147';
        ctx.beginPath();
        ctx.arc(tr.x + 10, tr.y + 2 + bob, 3.2, 0, Math.PI * 2);
        ctx.fill();
        }

        ctx.font = '700 9px Cinzel, serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#000';
        const ny = tf ? tr.y + 11 - ART_HEIGHT.trader - 6 : tr.y - 22;
        ctx.strokeText('DARK TRADER', tr.x, ny);
        ctx.fillStyle = '#d8c4ff';
        ctx.fillText('DARK TRADER', tr.x, ny);
      }
    }

    // elite auras (under the elite's body)
    for (const e of sim.elitesAlive) {
      if (!e.alive || e.x < left || e.x > right || e.y < top || e.y > bottom) continue;
      const col = sim.eliteDef(e)?.color ?? '#e0a040';
      const fy = e.y + e.radius * 0.9;
      const pulse = 1 + 0.08 * Math.sin(sim.time * 5);
      const rw = e.radius * 3.4 * pulse;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.75;
      ctx.drawImage(this.light.ring(col), e.x - rw / 2, fy - rw * 0.2, rw, rw * 0.4);
      ctx.globalAlpha = 0.25;
      ctx.drawImage(this.light.glow(col), e.x - rw / 2, fy - rw * 0.2, rw, rw * 0.4);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    // corpses: death frames on the floor, fading out
    this.drawCorpses(ctx, sim, frameDt, art, left, right, top, bottom);

    // player aura goes on the dedicated soft glow layer
    const blink = sim.hurtFlash > 0 && ((sim.hurtFlash * 30) | 0) % 2 === 0;
    const pid = sim.cls.id;
    const auraCol = sim.cls.auraColor;
    const auraPulse = 1 + 0.08 * Math.sin(sim.time * 5);
    gctx.save();
    gctx.globalCompositeOperation = 'lighter';
    gctx.globalAlpha = 0.38;
    gctx.drawImage(this.light.glow(auraCol), sim.px - 26 * auraPulse, sim.py + 13 - 10 * auraPulse, 52 * auraPulse, 20 * auraPulse);
    gctx.restore();

    // status rings, batched underneath actors
    const list = sim.enemies;
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      let any = false;
      for (const e of list) {
        if (!e.alive || e.x < left || e.x > right || e.y < top || e.y > bottom) continue;
        const st = e.freeze > 0 ? 0 : e.armorBreak > 0 ? 1 : e.burn > 0 ? 2 : e.bleed > 0 ? 3 : e.chill > 0 ? 4 : -1;
        if (st !== k) continue;
        const rx = e.radius + 2;
        const fy = e.y + e.radius * 0.9;
        ctx.moveTo(e.x + rx, fy);
        ctx.ellipse(e.x, fy, rx, rx * 0.42, 0, 0, Math.PI * 2);
        any = true;
      }
      if (!any) continue;
      ctx.strokeStyle = RING_COLORS[k];
      ctx.lineWidth = k === 0 ? 2 : 1.2;
      ctx.globalAlpha = 0.6;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Unified y-sorted draw list for enemies, pets, and hero using a reused pool (zero per-frame allocs)
    let pArt = false;
    const pool = this.drawPool;
    let n = 0;
    const pushItem = (fy: number, kind: 0 | 1 | 2, idx: number) => {
      let slot = pool[n];
      if (!slot) {
        slot = { fy, kind, idx };
        pool[n] = slot;
      } else {
        slot.fy = fy;
        slot.kind = kind;
        slot.idx = idx;
      }
      n++;
    };
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.x < left || e.x > right || e.y < top || e.y > bottom) continue;
      pushItem(e.y + e.radius * 0.9, 0, i);
    }
    for (let i = 0; i < sim.pets.length; i++) {
      const pt = sim.pets[i];
      if (!pt.alive || pt.x < left || pt.x > right || pt.y < top || pt.y > bottom) continue;
      pushItem(pt.y + pt.radius * 0.6, 1, i);
    }
    pushItem(sim.py + 14, 2, 0);
    // Insertion sort is faster than Array.sort on nearly-sorted small arrays and allocates nothing
    for (let i = 1; i < n; i++) {
      const cur = pool[i];
      let j = i - 1;
      while (j >= 0 && pool[j].fy > cur.fy) {
        pool[j + 1] = pool[j];
        j--;
      }
      pool[j + 1] = cur;
    }

    for (let di = 0; di < n; di++) {
      const item = pool[di];
      if (item.kind === 0) {
        const e = list[item.idx];
        if (art && this.drawEnemyArt(ctx, sim, e)) {
          // drawn from the atlas
        } else {
          const spr = e.flash > 0 ? this.enemyFlash[e.kind] : this.enemySprites[e.kind];
          ctx.drawImage(spr, Math.round(e.x - spr.width / 2), Math.round(e.y - spr.height / 2));
        }
      } else if (item.kind === 1) {
        const pt = sim.pets[item.idx];
        const petKey = pt.spriteKey ?? 'wolf';
        const petAnim = pt.attackAnim && pt.attackAnim > 0 ? 'attack' : 'walk';
        const petFrames = art ? (this.atlas.frames(petKey, petAnim) ?? this.atlas.frames(petKey, 'idle')) : null;
        if (petFrames && petFrames.length) {
          const fps = petAnim === 'attack' ? 12 : 8;
          const fr = petFrames[((sim.time * fps) | 0) % petFrames.length];
          const ph = (COMPANIONS as Record<string, { height?: number }>)[petKey]?.height ?? 44;
          ctx.save();
          if (pt.tempLife > 0) ctx.globalAlpha = 0.72;
          this.atlas.draw(ctx, fr, pt.x, pt.y + pt.radius * 0.6, ph, pt.facing < 0, false, petKey);
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(Math.round(pt.x), Math.round(pt.y));
          ctx.scale(pt.facing, 1);
          ctx.fillStyle = pt.tempLife > 0 ? 'rgba(126, 230, 149, 0.65)' : '#7ee695';
          ctx.beginPath();
          ctx.ellipse(0, 0, pt.radius, pt.radius * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#18241d';
          ctx.beginPath();
          ctx.arc(pt.radius * 0.45, -2, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (pt.hp < pt.maxHp) {
          const bw = 24;
          ctx.fillStyle = 'rgba(0,0,0,0.6)';
          ctx.fillRect(Math.round(pt.x - bw / 2), Math.round(pt.y - pt.radius - 8), bw, 3);
          ctx.fillStyle = '#5cd675';
          ctx.fillRect(Math.round(pt.x - bw / 2), Math.round(pt.y - pt.radius - 8), Math.round(bw * Math.max(0, pt.hp / pt.maxHp)), 3);
        }
      } else {
        if (art && sim.dashTime > 0) {
          const a = this.atlas;
          const dfr = a.frames(pid, 'charge')?.[0] ?? a.frames(pid, 'attack')?.[0] ?? a.frames(pid, 'walk')?.[0];
          if (dfr) {
            for (let g = 1; g <= 2; g++) {
              ctx.globalAlpha = 0.34 - g * 0.11;
              a.draw(ctx, dfr, Math.round(sim.px - sim.dashDx * g * 18), Math.round(sim.py + 14 - sim.dashDy * g * 18), ART_HEIGHT[pid] ?? 44, sim.faceX < 0, true, pid);
            }
            ctx.globalAlpha = 1;
          }
        }
        if (sim.invuln > 0) ctx.globalAlpha = 0.55;
        pArt = !!(art && this.drawPlayerArt(ctx, sim, blink));
        if (!pArt) {
          const pSpr = this.players[pid] ?? (this.players[pid] = playerSprite(pid));
          if (!blink) ctx.drawImage(pSpr, Math.round(sim.px - pSpr.width / 2), Math.round(sim.py - pSpr.height / 2));
        }
        ctx.globalAlpha = 1;
      }
    }
    if (sim.shoutBuff > 0) {
      this.vfx.drawClipAt(ctx, 'holy/shield-bubble', sim.time, sim.px, sim.py, 44, { loop: true, add: true, alpha: 0.5 });
    }
    // facing tick (weapon) — only for the placeholder sprites
    if (!pArt) {
    ctx.strokeStyle = '#d9dbe6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sim.px + sim.faceX * 10, sim.py + sim.faceY * 10);
    ctx.lineTo(sim.px + sim.faceX * 22, sim.py + sim.faceY * 22);
    ctx.stroke();
    }

    // shots
    const fxOk = this.fxa.ready;
    for (const sh of sim.shots) {
      if (sh.x < left || sh.x > right || sh.y < top || sh.y > bottom) continue;
      if (sh.windup <= 0 && this.vfx.drawShot(ctx, sh, sim.time)) continue;
      if (fxOk) {
        const glowy = sh.kind !== 'axe' && sh.kind !== 'bone';
        if (glowy) ctx.globalCompositeOperation = 'lighter';
        const done = this.drawShotFx(ctx, sim, sh);
        if (glowy) ctx.globalCompositeOperation = 'source-over';
        if (done) continue;
      }
      if (sh.kind === 'axe') {
        ctx.fillStyle = '#d99947';
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sim.time * 18);
        ctx.fillRect(-6, -2, 12, 4);
        ctx.fillRect(-2, -6, 4, 12);
        ctx.restore();
      } else if (sh.kind === 'fireball') {
        ctx.fillStyle = '#f27a2e';
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd147';
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (sh.kind === 'orb') {
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#b37dff';
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (sh.kind === 'lance') {
        ctx.strokeStyle = '#bfefff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(sh.x - sh.vx * 0.03, sh.y - sh.vy * 0.03);
        ctx.stroke();
      } else if (sh.windup > 0) {
        // telegraph: a growing ring where the bolt forms
        ctx.strokeStyle = '#a676e0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 4 + (0.55 - sh.windup) * 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(sh.x + sh.vx * 0.6, sh.y + sh.vy * 0.6);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#c99bff';
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ability effects: additive light, so they glow instead of looking painted on
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of sim.fx) {
      if (f.kind === 'slam' || f.kind === 'ringSlam' || f.kind === 'line') continue;
      if (f.src && ABILITY_VFX[f.src]?.cast && this.vfx.ready && f.kind !== 'bolt' && f.kind !== 'dash' && f.kind !== 'blink') continue; // sprite clip replaces the shape
      if (this.reducedFx && DECOR_FX.has(f.kind)) continue;
      const p = f.life / f.maxLife;
      ctx.globalAlpha = Math.max(0, p);
      if (fxOk && this.drawEffectFx(ctx, f, p)) continue;
      ctx.strokeStyle = f.color;
      ctx.fillStyle = f.color;
      if (f.kind === 'arc') {
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * (0.75 + 0.25 * (1 - p)), f.angle - f.arc, f.angle + f.arc);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, p) * 0.18;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.arc(f.x, f.y, f.radius, f.angle - f.arc, f.angle + f.arc);
        ctx.closePath();
        ctx.fill();
      } else if (f.kind === 'nova' || f.kind === 'synergy') {
        ctx.lineWidth = f.kind === 'synergy' ? 6 : 4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * (1 - p * 0.6), 0, Math.PI * 2);
        ctx.stroke();
      } else if (f.kind === 'shout') {
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * (1 - p * 0.8), 0, Math.PI * 2);
        ctx.stroke();
      } else if (f.kind === 'crescent') {
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * (0.7 + 0.3 * (1 - p)), f.angle - f.arc, f.angle + f.arc);
        ctx.stroke();
      } else if (f.kind === 'bolt') {
        const dx = f.x2 - f.x;
        const dy = f.y2 - f.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const seed = ((f.x * 13 + f.y * 7 + f.x2 * 3) | 0);
        const j1 = ((seed & 7) - 3.5) * 3.2;
        const j2 = (((seed >> 3) & 7) - 3.5) * 3.2;
        const p1x = f.x + dx * 0.33 + nx * j1;
        const p1y = f.y + dy * 0.33 + ny * j1;
        const p2x = f.x + dx * 0.67 + nx * j2;
        const p2y = f.y + dy * 0.67 + ny * j2;
        ctx.lineCap = 'round';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(p1x, p1y);
        ctx.lineTo(p2x, p2y);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.lineCap = 'butt';
      } else if (f.kind === 'blink') {
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * (1.2 - p * 0.5), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, p) * 0.4;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
      } else if (f.kind === 'dash') {
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(sim.px, sim.py);
        ctx.stroke();
        ctx.lineCap = 'butt';
      }
    }
    // sprite VFX (cast / hit / blink clips queued by the sim)
    this.vfx.consume(sim, this.reducedFx);
    this.vfx.draw(ctx, Math.min(100, frameDt * 1000));
    this.drawClassBurst(ctx, sim, frameDt);
    ctx.restore();
    ctx.globalAlpha = 1;

    // ---- lighting: darkness around the hero, then additive lights + particles ----
    if (this.lighting) {
      const L = this.light;
      L.update(Math.min(0.1, frameDt), cx, cy, viewW, viewH, this.reducedFx);
      if (!this.reducedFx) {
        for (const e of sim.enemies) {
          if (e.alive && e.flash > 0.088 && e.x > left && e.x < right && e.y > top && e.y < bottom) L.sparks(e.x, e.y - 6, 2);
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      L.drawDarkness(ctx, (sim.px - cx) * this.zoom, (sim.py - cy) * this.zoom, cssW, cssH, dpr, this.reducedFx);
      ctx.setTransform(s, 0, 0, s, -cx * s, -cy * s);
      L.drawLights(ctx, sim.time, sim.px, sim.py, cx, cy, viewW, viewH, sim.shots, SHOT_GLOW);
    }

    // elite nameplates + health bars (at most a few on screen)
    for (const e of sim.elitesAlive) {
      if (!e.alive || e.x < left || e.x > right || e.y < top || e.y > bottom) continue;
      const def = sim.eliteDef(e);
      const h = def?.sprite && ART_HEIGHT[def.sprite] ? ART_HEIGHT[def.sprite] : (ART_HEIGHT[e.kind] ?? e.radius * 2.6) * (def?.radiusMul ?? 1);
      const by = e.y + e.radius * 0.9 - h - 8;
      ctx.fillStyle = '#000';
      ctx.fillRect(e.x - 30, by, 60, 6);
      ctx.fillStyle = def?.color ?? '#e0a040';
      ctx.fillRect(e.x - 29, by + 1, 58 * Math.max(0, e.hp / e.maxHp), 4);
      ctx.font = '700 9px Cinzel, serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#000';
      const label = def ? def.name : 'Elite';
      ctx.strokeText(label, e.x, by - 3);
      ctx.fillStyle = '#f4e4c1';
      ctx.fillText(label, e.x, by - 3);
    }

    // Warden health bar over head
    if (sim.warden && sim.warden.alive) {
      const w = sim.warden;
      ctx.fillStyle = '#000';
      ctx.fillRect(w.x - 40, w.y - w.radius - 16, 80, 7);
      ctx.fillStyle = w.hp < w.maxHp * 0.35 ? '#ff3b3b' : '#eb5757';
      ctx.fillRect(w.x - 39, w.y - w.radius - 15, 78 * Math.max(0, w.hp / w.maxHp), 5);
    }

    // damage numbers
    // pre-drawn outlined digits: fillText per number was the costliest thing
    // in a big hit (text shaping on Android), now it's a few drawImage calls
    const dg = this.digits;
    for (const t of this.showDamage ? sim.texts : NO_TEXTS) {
      if (t.x < left || t.x > right || t.y < top || t.y > bottom) continue;
      ctx.globalAlpha = Math.min(1, t.life * 3);
      const label = t.label;
      const n = label.length;
      const row = t.crit ? DIGIT_H : 0;
      const sc = t.crit ? 0.62 : 0.5;
      const w = DIGIT_W * sc;
      let x = t.x - (n * w) / 2;
      for (let i = 0; i < n; i++) {
        const d = label.charCodeAt(i) - 48;
        if (d >= 0 && d <= 9) ctx.drawImage(dg, d * DIGIT_W, row, DIGIT_W, DIGIT_H, x, t.y - DIGIT_H * sc, w, DIGIT_H * sc);
        x += w * 0.86;
      }
    }
    // off-screen directional edge chevrons (Mini-Bosses=Crimson, Chests=Gold, Landmarks=Violet, Soul-Echoes=Cyan)
    const pad = 22;
    const chevPulse = 0.85 + 0.15 * Math.sin(sim.time * 6);
    const drawPointer = (tx: number, ty: number, col: string) => {
      if (tx >= left + 8 && tx <= right - 8 && ty >= top + 8 && ty <= bottom - 8) return;
      const cx = this.camX + viewW / 2;
      const cy = this.camY + viewH / 2;
      const dx = tx - cx;
      const dy = ty - cy;
      const ang = Math.atan2(dy, dx);
      const halfW = viewW / 2 - pad;
      const halfH = viewH / 2 - pad;
      const s = Math.min(
        Math.abs(dx) > 1e-3 ? halfW / Math.abs(dx) : 1e9,
        Math.abs(dy) > 1e-3 ? halfH / Math.abs(dy) : 1e9,
      );
      const px = cx + dx * s;
      const py = cy + dy * s;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.globalAlpha = chevPulse;
      ctx.fillStyle = col;
      ctx.strokeStyle = '#090a0f';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-4, -7);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-4, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    // Discovered landmarks get the pointer; undiscovered ones only a faint edge glow (the tell).
    for (const lm of sim.landmarks) {
      if (lm.used) continue;
      if (lm.seen) {
        drawPointer(lm.x, lm.y, '#b37dff');
        continue;
      }
      const ddx = lm.x - sim.px;
      const ddy = lm.y - sim.py;
      const dist = Math.hypot(ddx, ddy);
      if (dist > DISCOVERY.tellRange) continue;
      const near = 1 - dist / DISCOVERY.tellRange;
      const col = LANDMARKS[lm.kind].color;
      const glow = this.disc.tint('streak', col);
      const ccx = this.camX + viewW / 2;
      const ccy = this.camY + viewH / 2;
      const halfW = viewW / 2;
      const halfH = viewH / 2;
      const sc2 = Math.min(Math.abs(ddx) > 1e-3 ? halfW / Math.abs(ddx) : 1e9, Math.abs(ddy) > 1e-3 ? halfH / Math.abs(ddy) : 1e9);
      const ex = ccx + ddx * sc2;
      const ey = ccy + ddy * sc2;
      const onSide = Math.abs(ddx) * halfH > Math.abs(ddy) * halfW;
      const alpha = (0.12 + near * 0.5) * (0.7 + 0.3 * Math.sin(sim.time * 2.2 + lm.x * 0.01));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.translate(ex, ey);
      if (!onSide) ctx.rotate(Math.PI / 2);
      const len = 90 + near * 80;
      if (glow) ctx.drawImage(glow, -14, -len / 2, 28, len);
      else {
        const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, len / 2);
        gr.addColorStop(0, col);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr;
        ctx.fillRect(-14, -len / 2, 28, len);
      }
      ctx.restore();
    }
    for (const c of sim.chests) drawPointer(c.x, c.y, '#f2c14e');
    if (sim.trader && sim.trader.alive) drawPointer(sim.trader.x, sim.trader.y, '#b37dff');
    for (const e of sim.elitesAlive) if (e.alive) drawPointer(e.x, e.y, '#eb5757');
    for (const e of sim.enemies) if (e.alive && e.isEcho) drawPointer(e.x, e.y, '#5ee6ff');
    if (sim.warden && sim.warden.alive) drawPointer(sim.warden.x, sim.warden.y, '#eb5757');

    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }


  /** Generic data-driven 3-layer class burst VFX (reads sim.cls.burstVfx from classes.ts). */
  private drawClassBurst(ctx: CanvasRenderingContext2D, sim: SurvivorsSim, frameDt: number): void {
    const cfg = sim.cls.burstVfx;
    if (!cfg || typeof Image === 'undefined') return;
    let pv = this.burstCache.get(sim.cls.id);
    if (!pv) {
      const base = import.meta.env?.BASE_URL ?? '/';
      const loadImg = (name: string) => {
        const im = new Image();
        im.src = `${base}assets/vfx/${name}`;
        return im;
      };
      pv = { seal: loadImg(cfg.seal), pillar: loadImg(cfg.pillar), orb: loadImg(cfg.orb) };
      this.burstCache.set(sim.cls.id, pv);
    }
    if (this.burstCooldown > 0) this.burstCooldown = Math.max(0, this.burstCooldown - frameDt);
    if (this.lastCaps === -1) this.lastCaps = sim.resourceCaps;
    const isFullBurst = sim.resourceCaps > this.lastCaps;
    this.lastCaps = sim.resourceCaps;
    if (isFullBurst) {
      this.burstT = 0;
      this.burstDur = 1.25;
      this.burstCooldown = 0.6;
    } else if (this.burstT < 0 && this.burstCooldown <= 0 && sim.castFlash > 0.14) {
      this.burstT = 0;
      this.burstDur = 0.72;
      this.burstCooldown = 2.6;
    }
    if (this.burstT < 0) return;
    const t = this.burstT;
    const dur = this.burstDur;
    this.burstT += frameDt;
    if (this.burstT >= dur) {
      this.burstT = -1;
      return;
    }
    const p = t / dur;
    const fade = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.15) / 0.85);
    const fxAlpha = this.reducedFx ? 0.55 : 0.92;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (pv.seal.complete && pv.seal.naturalWidth > 0) {
      const sz = 112 + p * 68;
      ctx.save();
      ctx.translate(sim.px, sim.py + 12);
      ctx.scale(1, 0.58);
      ctx.rotate(t * 1.4);
      ctx.globalAlpha = fade * 0.72 * fxAlpha;
      ctx.drawImage(pv.seal, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
    if (pv.pillar.complete && pv.pillar.naturalWidth > 0 && t < 0.58) {
      const fi = Math.min(3, Math.floor((t / 0.58) * 4));
      const pw = 160;
      const ph = 180;
      ctx.globalAlpha = Math.min(1, (1 - t / 0.58) * 1.4) * fxAlpha;
      ctx.drawImage(pv.pillar, fi * 256, 0, 256, 256, sim.px - pw / 2, sim.py + 18 - ph, pw, ph);
    }
    if (pv.orb.complete && pv.orb.naturalWidth > 0 && t >= 0.06) {
      const orbitR = 34 + Math.sin(Math.min(1, p * 1.6) * Math.PI * 0.5) * 42;
      const count = dur > 1 ? 3 : 2;
      const ms = dur > 1 ? 52 : 42;
      ctx.globalAlpha = fade * fxAlpha;
      for (let i = 0; i < count; i++) {
        const ang = t * 7.2 + (i * Math.PI * 2) / count;
        const mx = sim.px + Math.cos(ang) * orbitR;
        const my = sim.py + 4 + Math.sin(ang) * orbitR * 0.58;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang + Math.PI / 2);
        ctx.drawImage(pv.orb, -ms / 2, -ms / 2, ms, ms);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /** Acts step 2: blood trail, Sacrifice Ring, grate glow + lockdown fence, lit braziers, kindled flame. */
  private drawSecrets(ctx: CanvasRenderingContext2D, sim: SurvivorsSim, left: number, right: number, top: number, bottom: number): void {
    const A = this.sec;
    if (!A.ready || !A.image) return;
    const img = A.image;
    const put = (name: string, x: number, y: number, w: number, rot = 0, alpha = 1): void => {
      const f = A.frames[name];
      if (!f) return;
      const h = (f.h / f.w) * w;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      ctx.drawImage(img, f.x, f.y, f.w, f.h, -w / 2, -h / 2, w, h);
      ctx.restore();
    };
    const pad = 200;
    const tr = sim.trail;
    if (tr) {
      const p = tr.pts;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i];
        const y = p[i + 1];
        if (x < left - 40 || x > right + 40 || y < top - 40 || y > bottom + 40) continue;
        const k = i / 3;
        const name = k % 7 === 3 ? `trail_drag_${1 + (k % 2)}` : k % 11 === 5 ? 'trail_drip' : `trail_foot_${1 + (k % 4)}`;
        put(name, x, y, name.startsWith('trail_drag') ? 34 : 24, p[i + 2] + Math.PI / 2, 0.8);
      }
      if (tr.rx > left - pad && tr.rx < right + pad && tr.ry > top - pad && tr.ry < bottom + pad) {
        const R = SECRET_TUNING.trail.ringRadius;
        const active = tr.state === 'active';
        if (tr.state !== 'done') put('trail_pool', tr.rx, tr.ry + R + 20, 50, 0, 0.85);
        put(active ? 'site_sacrifice_ring_lit' : 'site_sacrifice_ring', tr.rx, tr.ry, R * 2, 0, tr.state === 'done' ? 0.55 : 1);
        if (active) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.25 + 0.15 * Math.sin(sim.time * 6);
          ctx.strokeStyle = '#ff3b3b';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(tr.rx, tr.ry, R, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = '#ffd0d0';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`${tr.kills}/${SECRET_TUNING.trail.kills}  ${Math.ceil(tr.t)}s`, tr.rx, tr.ry - R - 8);
        }
      }
    }
    if (!sim.secretsDone.includes('whisperingGrate'))
      for (const g of sim.grates) {
        if (g.x < left - pad || g.x > right + pad || g.y < top - pad || g.y > bottom + pad) continue;
        put('site_grate_glow', g.x, g.y, 110, 0, 0.55 + 0.25 * Math.sin(sim.time * 2.5 + g.x));
      }
    const L = sim.grateLock;
    if (L) {
      const R = SECRET_TUNING.grate.fenceRadius;
      const n = 14;
      const segW = ((2 * Math.PI * R) / n) * 1.1;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        put('wfx_fence', L.x + Math.cos(a) * R, L.y + Math.sin(a) * R, segW, a + Math.PI / 2);
      }
    }
    for (const b of sim.braziers) {
      if (!b.lit || b.x < left - 60 || b.x > right + 60 || b.y < top - 80 || b.y > bottom + 80) continue;
      put('site_brazier_lit', b.x, b.y, 32);
      const aura = this.disc.tint('aura', '#ff9a3c');
      if (aura) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35 + 0.1 * Math.sin(sim.time * 9 + b.x);
        ctx.drawImage(aura, b.x - 40, b.y - 50, 80, 60);
        ctx.restore();
      }
    }
    if (sim.kindled > 0) {
      const aura = this.disc.tint('aura', '#ff9a3c');
      if (aura) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, sim.kindled / 3) * (0.45 + 0.15 * Math.sin(sim.time * 10));
        ctx.drawImage(aura, sim.px - 30, sim.py - 44, 60, 50);
        ctx.restore();
      }
    }
    ctx.imageSmoothingEnabled = false;
  }

  /** Projectile from the FX sheet. Returns false to use the old shapes. */
  private drawShotFx(ctx: CanvasRenderingContext2D, sim: SurvivorsSim, sh: SurvivorsSim['shots'][number]): boolean {
    const fx = this.fxa;
    const ang = Math.atan2(sh.vy, sh.vx);
    if (sh.kind === 'axe') {
      const fr = fx.frames('axe')!;
      const r = fr[((sim.time * 14) | 0) % fr.length];
      fx.draw(ctx, r, '#e0a050', sh.x, sh.y, 20, (20 * r[3]) / r[2], 0);
    } else if (sh.kind === 'fireball') {
      const r = fx.frames('fireball')![0];
      fx.draw(ctx, r, '#f26522', sh.x - Math.cos(ang) * 8, sh.y - Math.sin(ang) * 8, 34, 13, ang);
      fx.draw(ctx, fx.frames('ball')![0], '#ffd147', sh.x, sh.y, 9, 9, 0);
      fx.draw(ctx, fx.frames('ball')![0], '#fff7df', sh.x, sh.y, 4.5, 4.5, 0);
    } else if (sh.kind === 'orb') {
      const r = fx.frames('ring')![0];
      fx.draw(ctx, r, '#9c6bff', sh.x, sh.y, 32, 32, sim.time * 4);
      fx.draw(ctx, fx.frames('ball')![0], '#d4b8ff', sh.x, sh.y, 12, 12, 0);
      fx.draw(ctx, fx.frames('ball')![0], '#ffffff', sh.x, sh.y, 5, 5, 0);
    } else if (sh.kind === 'lance') {
      const r = fx.frames('streak')![0];
      fx.draw(ctx, r, '#7fd6ff', sh.x - Math.cos(ang) * 14, sh.y - Math.sin(ang) * 14, 42, 10, ang);
      fx.draw(ctx, fx.frames('streak')![0], '#ffffff', sh.x - Math.cos(ang) * 10, sh.y - Math.sin(ang) * 10, 26, 4.5, ang);
    } else if (sh.kind === 'bone') {
      const r = fx.frames('arrow')![0];
      fx.draw(ctx, r, '#d8cfb8', sh.x, sh.y, 18, 7, ang);
    } else if (sh.windup > 0) {
      return false; // keep the telegraph ring
    } else {
      fx.draw(ctx, fx.frames('ball')![0], '#c99bff', sh.x, sh.y, 10, 10, 0);
    }
    return true;
  }

  /** Ability effect from the FX sheet. Returns false to use the old shapes. */
  private drawEffectFx(ctx: CanvasRenderingContext2D, f: SurvivorsSim['fx'][number], p: number): boolean {
    const fx = this.fxa;
    const t = 1 - p; // 0 -> 1 over the effect's life
    if (f.kind === 'arc') {
      const fr = fx.frames('slash')!;
      const r = fr[Math.min(fr.length - 1, (t * fr.length) | 0)];
      const w = f.radius * 1.5;
      const cx = f.x + Math.cos(f.angle) * f.radius * 0.5;
      const cy = f.y + Math.sin(f.angle) * f.radius * 0.5;
      ctx.globalAlpha = 0.85 * p;
      fx.draw(ctx, r, f.color, cx, cy, w, (w * r[3]) / r[2], f.angle);
      ctx.globalAlpha = 0.35 * p;
      const gl = this.light.glow(f.color);
      ctx.drawImage(gl, cx - f.radius * 0.7, cy - f.radius * 0.7, f.radius * 1.4, f.radius * 1.4);
      return true;
    }
    if (f.kind === 'crescent') {
      const r = fx.frames('slash')![1];
      const w = f.radius * (1.7 + 0.3 * t);
      fx.draw(ctx, r, f.color, f.x + Math.cos(f.angle) * f.radius * 0.4, f.y + Math.sin(f.angle) * f.radius * 0.4, w, (w * r[3]) / r[2], f.angle);
      return true;
    }
    if (f.kind === 'nova' || f.kind === 'synergy' || f.kind === 'shout') {
      const clip = f.kind === 'synergy' ? 'holy/holy-nova' : 'impacts/shockwave-ring';
      if (this.vfx.drawClipAt(ctx, clip, t, f.x, f.y, f.radius * 2.1, { loop: false, add: true, alpha: Math.min(1, p * 1.25) })) {
        return true;
      }
      const ease = 1 - (1 - t) * (1 - t);
      const d = f.radius * 2 * (0.35 + 0.65 * ease);
      const fr = fx.frames('nova')!;
      const r = fr[Math.min(fr.length - 1, (t * fr.length) | 0)];
      ctx.globalAlpha = 0.45 * p;
      fx.draw(ctx, r, f.color, f.x, f.y, d * 0.9, d * 0.65, 0);
      return true;
    }
    return false;
  }

  /** Atlas enemy: walk cycle, windup during telegraphs, attack strip on strike, hit pose on flash. */
  private drawEnemyArt(ctx: CanvasRenderingContext2D, sim: SurvivorsSim, e: SurvivorsSim['enemies'][number]): boolean {
    const a = this.atlas;
    const edef = e.eliteId ? sim.eliteDef(e) : undefined;
    const own = edef?.sprite && a.frames(edef.sprite, 'walk') ? edef.sprite : undefined;
    const sheet = own ?? e.kind;
    const walk = a.frames(sheet, 'walk');
    if (!walk) return false;
    const h = own ? (ART_HEIGHT[own] ?? 48) : (ART_HEIGHT[sheet] ?? e.radius * 2.6) * (edef?.radiusMul ?? 1);
    const foot = e.y + e.radius * 0.9;
    ctx.drawImage(this.shadow, e.x - e.radius * 1.1, foot - e.radius * 0.38, e.radius * 2.2, e.radius * 0.76);
    let fr = walk[0];
    const still = e.freeze > 0 || e.stun > 0;
    const wind = a.frames(sheet, 'windup');
    const atk = a.frames(sheet, 'attack');
    const hit = a.frames(sheet, 'hit');
    const base = e.kind;
    const atkPhase = ((sim.time * 10 + e.id * 0.37) | 0);
    if (atk && (e.kitMode === 1 || e.aiTime > 0 || (base === 'warden' && e.kitTele > 0.28) || (base === 'hexer' && e.shotCd > 2.45))) {
      // play the strike through once, then hold its last frame
      fr = atk[Math.min(atk.length - 1, atkPhase % (atk.length + 2))];
    } else if (e.telegraph > 0 || e.kitTele > 0 || e.aiTele > 0 || (base === 'hexer' && e.shotCd < 0.45)) {
      // windup: its own strip when there is one, else the strike's first frame
      fr = wind ? wind[Math.min(wind.length - 1, atkPhase % (wind.length + 2))] : (atk ? atk[0] : walk[0]);
    } else if (hit && e.flash > 0.04) {
      fr = hit[e.flash > 0.08 ? 0 : hit.length - 1];
    } else if (!still) {
      fr = walk[((sim.time * (base === 'stalker' ? 12 : 9) + e.id * 0.37) | 0) % walk.length];
    }
    if (e.isEcho) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#5ee6ff';
      ctx.beginPath();
      ctx.ellipse(e.x, foot - 4, e.radius * 1.4, e.radius * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.78;
      a.draw(ctx, fr, e.x, foot, h, sim.px < e.x, false, sheet);
      ctx.restore();
    } else {
      a.draw(ctx, fr, e.x, foot, h, sim.px < e.x, false, sheet);
    }
    if (e.flash > 0) {
      ctx.globalAlpha = 0.5;
      a.draw(ctx, fr, e.x, foot, h, sim.px < e.x, true, sheet);
      ctx.globalAlpha = 1;
    }
    return true;
  }

  private static readonly GOTHIC_PICKUPS: Record<string, string> = {
    xp_small: '/assets/pickups/xp_small.webp',
    xp_large: '/assets/pickups/xp_large.webp',
    gold: '/assets/pickups/gold.webp',
    scrap: '/assets/pickups/scrap.webp',
    ley_gem: '/assets/pickups/ley_gem.webp',
    leyGem: '/assets/pickups/ley_gem.webp',
    potion: '/assets/pickups/potion.webp',
    heal: '/assets/pickups/potion.webp',
    vitality: '/assets/pickups/potion.webp',
    magnet: '/assets/pickups/magnet.webp',
    pull: '/assets/pickups/magnet.webp',
    fury: '/assets/pickups/fury.webp',
    power: '/assets/pickups/fury.webp',
    haste: '/assets/pickups/haste.webp',
    swiftness: '/assets/pickups/haste.webp',
    chest: '/assets/pickups/chest.webp',
  };
  private puIcons = new Map<string, HTMLImageElement | null>();
  private puIcon(id: string): HTMLImageElement | null {
    if (this.puIcons.has(id)) {
      const im = this.puIcons.get(id)!;
      return im && im.complete && im.naturalWidth ? im : null;
    }
    const url = SurvivorsRenderer.GOTHIC_PICKUPS[id] ?? iconFor(id);
    if (!url || typeof Image === 'undefined') {
      this.puIcons.set(id, null);
      return null;
    }
    const im = new Image();
    im.src = url;
    this.puIcons.set(id, im);
    return null;
  }

  /** Seconds since the hero fell (drives the death strip). */
  private deathT = 0;
  /** Cast pose playback (renderer-only clock). */
  private poseFrames: Rect[] | undefined;
  private poseLeft = 0;
  private poseClock = 0;
  private lastFlash = 0;

  // corpse pool (death frames left on the floor for a moment)
  private cX = new Float32Array(80);
  private cY = new Float32Array(80);
  private cT = new Float32Array(80);
  private cFlip = new Uint8Array(80);
  private cKind: string[] = new Array(80).fill('');
  private cN = 0;

  private drawCorpses(ctx: CanvasRenderingContext2D, sim: SurvivorsSim, frameDt: number, art: boolean,
    left: number, right: number, top: number, bottom: number): void {
    const kp = sim.killPos;
    const kk = sim.killKind;
    for (let i = 0, j = 0; i + 2 < kp.length + 0.5 && j < kk.length; i += 3, j++) {
      if (this.lighting && !this.reducedFx) this.light.deathEmbers(kp[i], kp[i + 1] - 10, 5);
      if (!art || !this.atlas.frames(kk[j], 'death')) continue;
      let n = this.cN;
      if (n >= 80) {
        // recycle the oldest
        let o = 0;
        for (let q = 1; q < 80; q++) if (this.cT[q] > this.cT[o]) o = q;
        n = o;
      } else this.cN++;
      this.cX[n] = kp[i];
      this.cY[n] = kp[i + 1];
      this.cFlip[n] = kp[i + 2];
      this.cKind[n] = kk[j];
      this.cT[n] = 0;
    }
    kp.length = 0;
    kk.length = 0;
    const dt = Math.min(0.1, frameDt);
    let w = 0;
    for (let i = 0; i < this.cN; i++) {
      const t = this.cT[i] + dt;
      if (t > 1.8) continue;
      this.cX[w] = this.cX[i];
      this.cY[w] = this.cY[i];
      this.cT[w] = t;
      this.cFlip[w] = this.cFlip[i];
      this.cKind[w] = this.cKind[i];
      w++;
    }
    this.cN = w;
    for (let i = 0; i < this.cN; i++) {
      const x = this.cX[i];
      const y = this.cY[i];
      if (x < left || x > right || y < top || y > bottom) continue;
      const kind = this.cKind[i];
      const fr = this.atlas.frames(kind, 'death')!;
      const t = this.cT[i];
      // play the death strip (~11 fps), then the body lies on its last frame
      const f = fr[Math.min(fr.length - 1, (t / 0.09) | 0)];
      ctx.globalAlpha = t > 1.2 ? Math.max(0, 1 - (t - 1.2) / 0.6) : 1;
      // death frames are drawn at the walk scale (atlas ref), so a fallen body is short and wide
      this.atlas.draw(ctx, f, x, y, ART_HEIGHT[kind] ?? 36, this.cFlip[i] === 1, false, kind);
    }
    ctx.globalAlpha = 1;
  }

  /** Atlas player: 2-frame walk, brief windup -> attack on cast, faces aim. */
  private drawPlayerArt(ctx: CanvasRenderingContext2D, sim: SurvivorsSim, blink: boolean): boolean {
    const a = this.atlas;
    const sheet = sim.cls.id;
    const walk = a.frames(sheet, 'walk');
    if (!walk) return false;
    const foot = sim.py + 14;
    ctx.drawImage(this.shadow, sim.px - 15, foot - 5, 30, 10);
    // In-world class resource aura ring (replaces HUD resource bar)
    const resDef = sim.cls.resource;
    if (resDef && resDef.max > 0) {
      const rPct = Math.max(0, Math.min(1, sim.resource / resDef.max));
      const bursting = sim.burstTime > 0;
      const rCol = sim.cls.resourceColor || '#70b8ff';
      ctx.save();
      ctx.translate(sim.px, foot - 1);
      ctx.scale(1, 0.42);
      ctx.lineWidth = bursting ? 4.5 : 3;
      ctx.strokeStyle = 'rgba(10, 14, 22, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      if (rPct > 0.01 || bursting) {
        ctx.strokeStyle = bursting ? '#fff6c2' : rCol;
        ctx.globalAlpha = bursting ? 0.85 + 0.15 * Math.sin(sim.time * 18) : 0.72;
        ctx.beginPath();
        ctx.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (bursting ? 1 : rPct));
        ctx.stroke();
      }
      ctx.restore();
    }
    const wind = a.frames(sheet, 'windup');
    const atk = a.frames(sheet, 'attack');
    const idle = a.frames(sheet, 'idle');
    const hit = a.frames(sheet, 'hit');
    // a new cast (flash restarted) starts that ability's pose strip
    const dtp = Math.min(0.1, Math.max(0, sim.time - this.poseClock));
    this.poseClock = sim.time;
    this.poseLeft -= dtp;
    if (sim.castFlash > this.lastFlash + 0.01 && sim.castFlash > 0.17) {
      const pf = a.frames(sheet, poseFor(sheet, sim.castPose)) ?? atk;
      if (pf && pf.length > 2) {
        this.poseFrames = pf;
        this.poseLeft = pf.length / POSE_FPS;
      }
    }
    this.lastFlash = sim.castFlash;
    const moving = sim.input.mx * sim.input.mx + sim.input.my * sim.input.my > 0.01;
    const charge = a.frames(sheet, 'charge');
    let fr = idle ? idle[((sim.time * 5) | 0) % idle.length] : walk[0];
    const death = a.frames(sheet, 'death');
    if (sim.state === 'dead') this.deathT += 1 / 60;
    else this.deathT = 0;
    if (death && sim.state === 'dead') fr = death[Math.min(death.length - 1, (this.deathT / 0.12) | 0)];
    else if (charge && sim.dashTime > 0) fr = charge[((sim.time * 14) | 0) % charge.length];
    else if (hit && sim.hurtFlash > 0) fr = hit[sim.hurtFlash > 0.08 ? 0 : hit.length - 1];
    else if (this.poseLeft > 0 && this.poseFrames) {
      // the cast's own strip, played once at POSE_FPS
      const pf = this.poseFrames;
      fr = pf[Math.min(pf.length - 1, ((pf.length / POSE_FPS - this.poseLeft) * POSE_FPS) | 0)];
    } else if (atk && atk.length <= 2 && sim.castFlash > 0) fr = wind && sim.castFlash > 0.11 ? wind[0] : atk[0];
    else if (moving) fr = walk[((sim.time * 9) | 0) % walk.length];
    const flip = sim.faceX < 0;
    const hold = WEAPON_HOLDERS[sheet];
    const dead = sim.state === 'dead';
    const weapon = hold && !dead ? a.frames('weapon', this.weapon) ?? a.frames('weapon', 'w2') : undefined;
    // weapon pose: idle sway, raised on windup, swung through on the strike, levelled on Charge
    let rot = 0.3 + (moving ? Math.sin(sim.time * 7 * Math.PI) * 0.08 : Math.sin(sim.time * 2) * 0.04);
    let hx = hold?.hand[0] ?? 0;
    let hy = hold?.hand[1] ?? 0;
    if (sim.dashTime > 0) {
      rot = 1.35;
      hx += 2;
    } else if (sim.castFlash > 0) {
      const t = 1 - sim.castFlash / 0.18; // 0 -> 1 over the cast
      const e = t < 0.35 ? t / 0.35 : 1;
      const back = -0.95;
      const through = 2.0;
      rot = t < 0.35 ? 0.3 + (back - 0.3) * e : back + (through - back) * (1 - Math.pow(1 - (t - 0.35) / 0.65, 3));
      hy -= t < 0.35 ? 6 * e : 6 * (1 - (t - 0.35) / 0.65);
    }
    void weapon; void hold; void hx; void hy; void rot;
    if (!dead) a.drawOutline(ctx, fr, sim.px, foot, ART_HEIGHT[sheet] ?? 44, flip, sim.cls.color, 1 / WORLD_TO_PX, 0.75, sheet);
    a.draw(ctx, fr, sim.px, foot, ART_HEIGHT[sheet] ?? 44, flip, false, sheet);
    if (blink) {
      ctx.globalAlpha = 0.4;
      a.draw(ctx, fr, sim.px, foot, ART_HEIGHT[sheet] ?? 44, flip, true, sheet);
      ctx.globalAlpha = 1;
    }
    if (!dead) {
      if (sim.rootTime > 0) {
        ctx.fillStyle = 'rgba(140, 220, 255, 0.28)';
        ctx.strokeStyle = '#bfefff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(sim.px, sim.py - 2, 18, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (sim.barrier > 0) {
        ctx.strokeStyle = '#fff2c2';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.65 + 0.2 * Math.sin(sim.time * 7);
        ctx.beginPath();
        ctx.ellipse(sim.px, sim.py - 1, 19, 23, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (sim.enrageTime > 0 || sim.pyroRush) {
        ctx.strokeStyle = sim.enrageTime > 0 ? '#ff4d4d' : '#ff7a2e';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.55 + 0.25 * Math.sin(sim.time * 12);
        ctx.beginPath();
        ctx.ellipse(sim.px, foot - 4, 18, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (sim.shieldWallTime > 0 || sim.sprintTime > 0) {
        ctx.strokeStyle = sim.shieldWallTime > 0 ? '#a8b5c8' : '#ffd27a';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.ellipse(sim.px, foot - 4, 18, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    return true;
  }

  /** Weapon overlay frame id ('w0'..'w7'), picked from the equipped weapon at run start. */
  weapon = 'w2';
  setWeapon(name: string | undefined, classId?: ClassId): void {
    if (!name) {
      void classId; this.weapon = 'w2';
      return;
    }
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
    this.weapon = 'w' + (Math.abs(h) % 8);
  }

  /** Snap the camera to the player (run start). */
  snap(sim: SurvivorsSim, cssW: number, cssH: number): void {
    if (cssW < 1 || cssH < 1) return;
    const short = Math.min(cssW, cssH);
    this.zoom = short / this.cameraZoom;
    const viewW = cssW / this.zoom;
    const viewH = cssH / this.zoom;
    this.camX = sim.px - viewW / 2;
    this.camY = sim.py - viewH / 2;
  }
}

/**
 * Characters whose art is empty-handed and get a weapon drawn in their hand.
 * hand = grip point in art px from the frame's centre-bottom (x right, y up),
 * grip = where along the weapon (0 top .. 1 bottom) the hand holds it.
 * Tune live with ?debug.
 */
// Retired for the three heroes: the master pack bakes their weapons into every frame.
// A future empty-handed sheet can opt back in here.
const WEAPON_HOLDERS: Record<string, { hand: [number, number]; grip: number }> = {};
// ATLAS_REF retired: atlas.ts reads ATLAS.ref / ATLAS.cells directly (01_ART_BIBLE §0 D3).

/** On-screen height (world px) of each sheet's frames. */
const ART_HEIGHT: Record<string, number> = {
  // All hero classes share ONE universal visual height (41 world px, matching Mage reference).
  warrior: 48, mage: 48, paladin: 48, hunter: 48, rogue: 48, thrall: 36, stalker: 30, hexer: 36, warden: 84,
  // elites with their own bodies (about their old scaled-base size), the Mimic and the Dark Trader
  krag: 54, vex: 46, vane: 54, mimic: 38, trader: 44, altar: 44,
};

/** Hero pose strips play at this rate (a 6-frame swing lasts ~0.4 s). */
const POSE_FPS = 15;
/**
 * Which pose strip a cast plays, per hero sheet: by ability id first, then by
 * ability kind, else the sheet's 'attack' strip. New abilities fall back cleanly.
 */
// Unified 4-state contract: all classes share idle / walk / attack / cast via ability metadata.
const POSE_BY_ID: Record<string, Record<string, string>> = {};
const POSE_BY_KIND: Record<string, Record<string, string>> = {};
function poseFor(sheet: string, abilityId: string): string {
  const id = POSE_BY_ID[sheet]?.[abilityId];
  if (id) return id;
  const kind = ABILITIES[abilityId]?.kind;
  return (kind && POSE_BY_KIND[sheet]?.[kind]) || 'attack';
}

const DECOR_FX = new Set(['arc', 'crescent', 'nova', 'synergy', 'shout']);
const NO_TEXTS: never[] = [];

const RING_COLORS = ['#e8fbff', '#ffe08a', '#ff8a3d', '#c0392b', '#73ccff'];

const DIGIT_W = 18;
const DIGIT_H = 26;

/** 0-9 drawn once with a dark outline: row 0 white, row 1 gold (crits). */
function digitSprite(): Sprite {
  const c = makeCanvas(DIGIT_W * 10, DIGIT_H * 2);
  const g = c.getContext('2d')!;
  g.font = 'bold 22px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.lineWidth = 4;
  g.strokeStyle = '#120c08';
  for (let row = 0; row < 2; row++) {
    g.fillStyle = row ? '#ffd147' : '#f2f2f2';
    for (let d = 0; d < 10; d++) {
      const x = d * DIGIT_W + DIGIT_W / 2;
      const y = row * DIGIT_H + DIGIT_H - 4;
      g.strokeText(String(d), x, y);
      g.fillText(String(d), x, y);
    }
  }
  return c;
}

function shadowSprite(): Sprite {
  const c = makeCanvas(32, 12);
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(0,0,0,0.42)';
  g.beginPath();
  g.ellipse(16, 6, 15, 5.5, 0, 0, Math.PI * 2);
  g.fill();
  return c;
}

function byY(a: { y: number }, b: { y: number }): number {
  return a.y - b.y;
}

export function clampAxis(cam: number, view: number, world: number): number {
  if (view >= world) return (world - view) / 2;
  return Math.max(0, Math.min(world - view, cam));
}
