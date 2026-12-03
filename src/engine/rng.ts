/**
 * Deterministic 32-bit PRNG (Mulberry32) so combat rolls, procs, loot,
 * and enemy encounters produce identical results from the same seed.
 */
export class SeededRng {
  private state: number;

  constructor(seed = 0x5f3759df) {
    this.state = seed >>> 0;
  }

  public getSeed(): number {
    return this.state >>> 0;
  }

  public setSeed(seed: number): void {
    this.state = seed >>> 0;
  }

  /** Returns a float in [0, 1). */
  public next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public range(min: number, max: number): number {
    if (max <= min) return min;
    return min + this.next() * (max - min);
  }

  public int(minInclusive: number, maxInclusive: number): number {
    if (maxInclusive <= minInclusive) return minInclusive;
    return minInclusive + Math.floor(this.next() * (maxInclusive - minInclusive + 1));
  }

  public pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }
}
