// Set pieces (Acts plan step 1, 2026-12-11; docs/ACTS_CONCEPT.md section 2).
// Hand-built spots made from the floor art. The seed places them in rings
// around the run start (engine/worldLayout.ts); the floor between them stays
// procedural, so the map feels endless but has places worth walking to.
// Endless mode later draws set pieces from every Act's pool.
//
// Touches: floor renderer (parts are baked into floor chunks), the Discovery
// Director (landmarkSlot = where a found landmark may appear), secrets (step 2
// uses secretSlot), and lights (a part with light:true adds a warm pool).

import type { ActId } from './acts';

export type Ring = 'inner' | 'middle' | 'outer';

export interface SetPiecePart {
  /** Floor layer: island (ground slab), decal (stain), ley (additive glow), prop (small object). */
  layer: 'island' | 'decal' | 'ley' | 'prop';
  /** Floor atlas frame name. Parts whose frame is missing are skipped, so new art can be named before it lands. */
  name: string;
  /** Offset from the set piece centre, world units. */
  dx: number;
  dy: number;
  /** Drawn width in world units (the hero is ~30 units tall). */
  w: number;
  /** Rotation in radians; omitted = seeded random. */
  rot?: number;
  alpha?: number;
  /** Adds a warm light pool at this part. */
  light?: boolean;
  /**
   * Blocks movement (hero and enemies; projectiles pass). Collider radius as a
   * fraction of w, at the prop's base. Only big upright props inside set pieces
   * are solid, and only once their art exists, so the open floor stays open.
   */
  solid?: number;
}

export interface SetPieceDef {
  id: string;
  name: string;
  acts: ActId[];
  ring: Ring;
  /** Footprint radius in world units: random floor islands stay out of it. */
  radius: number;
  /** Relative pick weight inside its ring. */
  weight: number;
  parts: SetPiecePart[];
  /** Where the Discovery Director may put a landmark (offset from centre). */
  landmarkSlot?: { dx: number; dy: number };
  /** Can host an Act secret (step 2). */
  secretSlot?: boolean;
  /** Systems this entry touches (intertwined pillar). */
  touches: string[];
}

const ring4 = (name: string, r: number, w: number, layer: SetPiecePart['layer'] = 'prop'): SetPiecePart[] =>
  [0, 1, 2, 3].map((i) => ({ layer, name, dx: Math.round(Math.cos(Math.PI / 4 + (i * Math.PI) / 2) * r), dy: Math.round(Math.sin(Math.PI / 4 + (i * Math.PI) / 2) * r), w }));

export const SET_PIECES: SetPieceDef[] = [
  // ---- Act 1: The Prison ------------------------------------------------
  {
    id: 'guardhouseEntry', name: 'Guardhouse Entry', acts: ['prison'], ring: 'inner', radius: 190, weight: 0,
    parts: [
      { layer: 'island', name: 'island_flagstones_1', dx: 0, dy: 0, w: 230, rot: 0 },
      { layer: 'island', name: 'island_flagstones_2', dx: 120, dy: 70, w: 140 },
      { layer: 'decal', name: 'decal_scorch_1', dx: -30, dy: 20, w: 70 },
      { layer: 'prop', name: 'prop_candle_stub_1', dx: -40, dy: 10, w: 14, light: true },
      { layer: 'prop', name: 'prop_pottery_shard_1', dx: 60, dy: -50, w: 20 },
      { layer: 'prop', name: 'prop_scroll_scrap_1', dx: -70, dy: -40, w: 18 },
      { layer: 'prop', name: 'prop_bench_broken', dx: 40, dy: -70, w: 60 },
    ],
    touches: ['floor'],
  },
  {
    id: 'cellblockRow', name: 'Cellblock Row', acts: ['prison'], ring: 'inner', radius: 240, weight: 3,
    parts: [
      { layer: 'island', name: 'island_grate', dx: -150, dy: 0, w: 120, rot: 0 },
      { layer: 'island', name: 'island_grate', dx: 0, dy: 0, w: 120, rot: 0 },
      { layer: 'island', name: 'island_grate', dx: 150, dy: 0, w: 120, rot: 0 },
      { layer: 'island', name: 'island_road_1', dx: 0, dy: 110, w: 200, rot: 0 },
      { layer: 'prop', name: 'prop_bones_1', dx: -150, dy: 10, w: 26 },
      { layer: 'prop', name: 'prop_rusted_shackle_1', dx: 10, dy: -15, w: 20 },
      { layer: 'prop', name: 'prop_chain_1', dx: 140, dy: 20, w: 26 },
      { layer: 'prop', name: 'prop_cage_open', dx: 210, dy: -70, w: 56 },
    ],
    touches: ['floor', 'crates'],
  },
  {
    id: 'whippingPost', name: 'Whipping Post', acts: ['prison'], ring: 'inner', radius: 140, weight: 2,
    parts: [
      { layer: 'decal', name: 'decal_blood_1', dx: 0, dy: 10, w: 110, alpha: 0.6 },
      { layer: 'prop', name: 'prop_whipping_post', dx: 0, dy: 0, w: 40 },
      { layer: 'prop', name: 'prop_chain_1', dx: 20, dy: 18, w: 28 },
      { layer: 'prop', name: 'prop_chain_1', dx: -22, dy: 12, w: 24 },
      { layer: 'prop', name: 'prop_bones_2', dx: 40, dy: -30, w: 24 },
    ],
    touches: ['floor', 'crates'],
  },
  {
    id: 'gallowsYard', name: 'The Gallows Yard', acts: ['prison'], ring: 'middle', radius: 260, weight: 3,
    parts: [
      { layer: 'island', name: 'island_flagstones_3', dx: 0, dy: 0, w: 260, rot: 0 },
      { layer: 'island', name: 'island_flagstones_1', dx: -150, dy: 110, w: 130 },
      { layer: 'decal', name: 'decal_blood_1', dx: 20, dy: 30, w: 80, alpha: 0.55 },
      { layer: 'prop', name: 'prop_gallows', dx: 0, dy: -30, w: 110, solid: 0.3 },
      ...ring4('prop_chain_post', 120, 26),
      // Brazier of the Penitent: carry the candle's flame to all four braziers
      { layer: 'prop', name: 'prop_brazier_unlit', dx: 165, dy: 0, w: 30, solid: 0.3 },
      { layer: 'prop', name: 'prop_brazier_unlit', dx: -165, dy: 0, w: 30, solid: 0.3 },
      { layer: 'prop', name: 'prop_brazier_unlit', dx: 0, dy: -180, w: 30, solid: 0.3 },
      { layer: 'prop', name: 'prop_brazier_unlit', dx: 0, dy: 160, w: 30, solid: 0.3 },
      { layer: 'prop', name: 'prop_candle_stub_1', dx: -45, dy: 45, w: 14, light: true },
      { layer: 'prop', name: 'prop_pebbles_3', dx: 90, dy: 90, w: 30 },
    ],
    landmarkSlot: { dx: 0, dy: 70 },
    secretSlot: true,
    touches: ['floor', 'discovery', 'secrets'],
  },
  {
    id: 'ashPit', name: 'Ash Pit', acts: ['prison'], ring: 'middle', radius: 200, weight: 2,
    parts: [
      { layer: 'decal', name: 'decal_scorch_1', dx: 0, dy: 0, w: 260, alpha: 0.85 },
      { layer: 'decal', name: 'decal_scorch_1', dx: 60, dy: 40, w: 150, alpha: 0.7 },
      { layer: 'decal', name: 'decal_rubble_1', dx: -80, dy: -30, w: 110 },
      { layer: 'prop', name: 'prop_bones_1', dx: -20, dy: 10, w: 28 },
      { layer: 'prop', name: 'prop_bones_2', dx: 40, dy: -20, w: 26 },
      { layer: 'prop', name: 'prop_skull_1', dx: 10, dy: 40, w: 18 },
      { layer: 'prop', name: 'prop_candle_stub_1', dx: -50, dy: 50, w: 14, light: true },
    ],
    landmarkSlot: { dx: 0, dy: 0 },
    secretSlot: true,
    touches: ['floor', 'discovery', 'secrets', 'mutators'],
  },
  {
    id: 'armoryAlcove', name: 'Rusted Armory Alcove', acts: ['prison'], ring: 'middle', radius: 170, weight: 2,
    parts: [
      { layer: 'island', name: 'island_grate', dx: 0, dy: 0, w: 140 },
      { layer: 'decal', name: 'decal_rubble_1', dx: -70, dy: -50, w: 120 },
      { layer: 'decal', name: 'decal_rubble_1', dx: 80, dy: -40, w: 100 },
      { layer: 'prop', name: 'prop_weapon_rack', dx: 0, dy: -70, w: 60 },
      { layer: 'prop', name: 'prop_rusted_shackle_1', dx: 30, dy: 20, w: 20 },
      { layer: 'prop', name: 'prop_pebbles_2', dx: -40, dy: 40, w: 28 },
    ],
    landmarkSlot: { dx: 0, dy: 10 },
    touches: ['floor', 'discovery'],
  },
  {
    id: 'executionersCircle', name: "Executioner's Circle", acts: ['prison'], ring: 'outer', radius: 260, weight: 3,
    parts: [
      { layer: 'island', name: 'island_flagstones_2', dx: 0, dy: 0, w: 300 },
      { layer: 'island', name: 'island_ritual_circle', dx: 0, dy: 0, w: 190, rot: 0 },
      { layer: 'decal', name: 'decal_blood_1', dx: -40, dy: 30, w: 70, alpha: 0.5 },
      { layer: 'decal', name: 'decal_blood_1', dx: 50, dy: -30, w: 60, alpha: 0.45 },
      ...ring4('prop_chain_1', 130, 30),
      { layer: 'prop', name: 'prop_candle_stub_1', dx: 0, dy: -95, w: 14, light: true },
      { layer: 'prop', name: 'prop_candle_stub_1', dx: 0, dy: 95, w: 14, light: true },
    ],
    landmarkSlot: { dx: 0, dy: 0 },
    secretSlot: true,
    touches: ['floor', 'discovery', 'secrets', 'elites'],
  },
  {
    id: 'collapsedShaft', name: 'Collapsed Mine-Shaft', acts: ['prison'], ring: 'outer', radius: 210, weight: 2,
    parts: [
      { layer: 'decal', name: 'decal_rubble_1', dx: 0, dy: 0, w: 220 },
      { layer: 'decal', name: 'decal_rubble_1', dx: -90, dy: 50, w: 150 },
      { layer: 'decal', name: 'decal_crack_1', dx: 70, dy: -40, w: 140 },
      { layer: 'ley', name: 'decal_ley_1', dx: 10, dy: 0, w: 200, alpha: 0.45 },
      { layer: 'prop', name: 'prop_pebbles_1', dx: -40, dy: -30, w: 30 },
      { layer: 'prop', name: 'prop_pebbles_3', dx: 60, dy: 40, w: 30 },
      { layer: 'prop', name: 'prop_roots_1', dx: -90, dy: -60, w: 40 },
    ],
    landmarkSlot: { dx: 0, dy: 0 },
    secretSlot: true,
    touches: ['floor', 'discovery', 'secrets', 'leyGems'],
  },
  {
    id: 'oublietteGrate', name: 'The Oubliette Grate', acts: ['prison'], ring: 'outer', radius: 150, weight: 2,
    parts: [
      { layer: 'island', name: 'island_road_1', dx: 0, dy: 0, w: 200 },
      { layer: 'island', name: 'island_grate', dx: 0, dy: 0, w: 110, rot: 0 },
      { layer: 'decal', name: 'decal_blood_1', dx: 50, dy: 40, w: 70, alpha: 0.55 },
      { layer: 'decal', name: 'decal_blood_1', dx: -55, dy: -30, w: 60, alpha: 0.5 },
      { layer: 'ley', name: 'decal_ley_1', dx: 0, dy: 0, w: 90, alpha: 0.3 },
      { layer: 'prop', name: 'prop_bones_1', dx: 60, dy: -50, w: 26 },
      { layer: 'prop', name: 'prop_skull_1', dx: -60, dy: 55, w: 18 },
    ],
    secretSlot: true,
    touches: ['floor', 'secrets'],
  },
];

/** The set piece at the run start (always the centre cell). */
export const START_SET_PIECE: Record<ActId, string> = { prison: 'guardhouseEntry' };

export const SET_PIECE_BY_ID: Record<string, SetPieceDef> = Object.fromEntries(SET_PIECES.map((p) => [p.id, p]));
