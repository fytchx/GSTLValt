// Deterministic Mulberry32 PRNG split into independent sub-streams so
// killing an extra enemy never scrambles chests, events, or draft cards.

export type PrngFn = () => number;

/** Fast, deterministic 32-bit Mulberry32 PRNG returning [0, 1). */
export function mulberry32(seed: number): PrngFn {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash any string seed into a deterministic 32-bit unsigned integer. */
export function hashSeed(input: string): number {
  let h = 0x811c9dc5;
  const s = input.trim().toUpperCase();
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Format a numeric seed as a readable 6-character code (e.g. LEY-94K). */
export function formatSeedCode(seed: number): string {
  let x = seed >>> 0;
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += ALPHABET[x % ALPHABET.length];
    x = Math.floor(x / ALPHABET.length) ^ ((x << 5) >>> 0);
  }
  return `${out.slice(0, 3)}-${out.slice(3, 6)}`;
}

/** Generate a fresh 6-character readable seed code (e.g. LEY-94K). */
export function randomSeedCode(): string {
  const n = Math.floor(Math.random() * 0xffffffff) >>> 0;
  return formatSeedCode(n);
}

/** Normalize user-entered or numeric seeds into a numeric hash + display code. */
export function resolveSeed(seed?: number | string): { numeric: number; code: string } {
  if (typeof seed === 'string') {
    const clean = seed.trim().toUpperCase();
    if (clean.length > 0) {
      return { numeric: hashSeed(clean), code: clean };
    }
  } else if (typeof seed === 'number' && Number.isFinite(seed)) {
    const num = seed >>> 0;
    return { numeric: num, code: formatSeedCode(num) };
  }
  const code = randomSeedCode();
  return { numeric: hashSeed(code), code };
}

export interface RunRngStreams {
  readonly seed: number;
  readonly code: string;
  /** Enemy spawns, formation timing, Soul-Echo placement. */
  readonly spawnRng: PrngFn;
  /** Floor Mutator roll, landmark coordinates, Iron Mimic triggers. */
  readonly eventRng: PrngFn;
  /** Chest rewards, gear rarity, Scrap/Gold variance, Ley-Prisms. */
  readonly lootRng: PrngFn;
  /** Level-up ability & stat draft cards. */
  readonly draftRng: PrngFn;
  /** In-combat crits, multicast, scatter, and general simulation rolls. */
  readonly combatRng: PrngFn;
  /** Ley Gem drop rolls (own stream so gems never shift combat or loot parity). */
  readonly gemRng: PrngFn;
  /** Discovery Director + crate placement (own stream so finds never shift combat parity). */
  readonly discoveryRng: PrngFn;
}

export function createRunRng(seed?: number | string): RunRngStreams {
  const { numeric, code } = resolveSeed(seed);
  return {
    seed: numeric,
    code,
    spawnRng: mulberry32(numeric ^ 0x9e3779b9),
    eventRng: mulberry32(numeric ^ 0x85ebca6b),
    lootRng: mulberry32(numeric ^ 0xc2b2ae35),
    draftRng: mulberry32(numeric ^ 0x27d4eb2f),
    combatRng: mulberry32(numeric ^ 0x165667b1),
    gemRng: mulberry32(numeric ^ 0x5bd1e995),
    discoveryRng: mulberry32(numeric ^ 0x6a09e667),
  };
}
