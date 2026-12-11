// Seeded world layout (Acts plan step 1). Pure + deterministic: the sim and
// the renderer both call it and get the same set pieces for a run.
//
// The world is cut into LAYOUT.cell-sized cells centred on the run start.
// Each cell may hold one set piece; which one depends on the ring (distance
// from the start) and the run seed. The start cell always holds the Act's
// start piece.

import type { ActId } from '../data/acts';
import { SET_PIECES, SET_PIECE_BY_ID, START_SET_PIECE, type Ring, type SetPieceDef } from '../data/setPieces';

export const LAYOUT = {
  cell: 750,
  /** Ring edges, world units from the run start. */
  innerMax: 900,
  middleMax: 1900,
  fillChance: { inner: 0.55, middle: 0.62, outer: 0.72 } as Record<Ring, number>,
  /** Gap kept between a piece's footprint and its cell edge. */
  margin: 30,
};

export interface PlacedSetPiece {
  key: string;
  def: SetPieceDef;
  x: number;
  y: number;
  ring: Ring;
  /** Seed for per-part random rotation. */
  salt: number;
}

function mix(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
const unit = (h: number): number => (h & 0xffffff) / 0x1000000;

export function ringAt(dist: number): Ring {
  if (dist < LAYOUT.innerMax) return 'inner';
  if (dist < LAYOUT.middleMax) return 'middle';
  return 'outer';
}

const cache = new Map<string, PlacedSetPiece | null>();

/** The set piece in cell (i, j) for this run, or null. */
export function setPieceInCell(i: number, j: number, seed: number, actId: ActId, ox: number, oy: number): PlacedSetPiece | null {
  const key = `${seed}|${actId}|${ox}|${oy}|${i},${j}`;
  if (cache.has(key)) return cache.get(key)!;
  let out: PlacedSetPiece | null = null;
  const c = LAYOUT.cell;
  if (i === 0 && j === 0) {
    const def = SET_PIECE_BY_ID[START_SET_PIECE[actId]];
    if (def) out = { key: `${i},${j}`, def, x: ox, y: oy, ring: 'inner', salt: mix(seed, 0, 7) };
  } else {
    const cx = ox + i * c;
    const cy = oy + j * c;
    const ring = ringAt(Math.hypot(cx - ox, cy - oy));
    const h1 = mix(seed, i, j);
    if (unit(h1) < LAYOUT.fillChance[ring]) {
      const pool = SET_PIECES.filter((p) => p.ring === ring && p.weight > 0 && p.acts.includes(actId));
      const total = pool.reduce((s, p) => s + p.weight, 0);
      if (total > 0) {
        let roll = unit(mix(h1, 11, 3)) * total;
        let def = pool[0];
        for (const p of pool) {
          roll -= p.weight;
          if (roll < 0) {
            def = p;
            break;
          }
        }
        const jit = Math.max(0, c / 2 - def.radius - LAYOUT.margin);
        const x = cx + (unit(mix(h1, 5, 1)) * 2 - 1) * jit;
        const y = cy + (unit(mix(h1, 9, 2)) * 2 - 1) * jit;
        out = { key: `${i},${j}`, def, x: Math.round(x), y: Math.round(y), ring, salt: mix(h1, 13, 17) };
      }
    }
  }
  if (cache.size > 4096) cache.clear();
  cache.set(key, out);
  return out;
}

/** Every set piece whose footprint touches the rectangle. */
export function setPiecesInRect(x0: number, y0: number, x1: number, y1: number, seed: number, actId: ActId, ox: number, oy: number): PlacedSetPiece[] {
  const c = LAYOUT.cell;
  const i0 = Math.floor((x0 - ox) / c + 0.5) - 1;
  const i1 = Math.floor((x1 - ox) / c + 0.5) + 1;
  const j0 = Math.floor((y0 - oy) / c + 0.5) - 1;
  const j1 = Math.floor((y1 - oy) / c + 0.5) + 1;
  const out: PlacedSetPiece[] = [];
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const p = setPieceInCell(i, j, seed, actId, ox, oy);
      if (!p) continue;
      const r = p.def.radius;
      if (p.x + r < x0 || p.x - r > x1 || p.y + r < y0 || p.y - r > y1) continue;
      out.push(p);
    }
  }
  return out;
}

export interface Solid {
  x: number;
  y: number;
  r: number;
}

/** Colliders of the solid set-piece props in a world rect (see SetPiecePart.solid). */
export function solidsInRect(x0: number, y0: number, x1: number, y1: number, seed: number, actId: ActId, ox: number, oy: number): Solid[] {
  const out: Solid[] = [];
  for (const p of setPiecesInRect(x0, y0, x1, y1, seed, actId, ox, oy))
    for (const part of p.def.parts)
      if (part.solid) out.push({ x: p.x + part.dx, y: p.y + part.dy + part.w * 0.15, r: part.w * part.solid });
  return out;
}
