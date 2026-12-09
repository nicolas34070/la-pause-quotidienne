/**
 * Pure deterministic PRNG primitives: FNV-1a 32-bit hash + Mulberry32 + Fisher-Yates.
 * Zero usage of Math.random().
 */

export type Prng = () => number;

/**
 * FNV-1a 32-bit string hash returning an unsigned 32-bit integer.
 */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Mulberry32 PRNG producing floats in [0, 1).
 */
export function mulberry32(seed: number): Prng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Create a deterministic PRNG directly from a string seed.
 */
export function createSeededPrng(seedText: string): Prng {
  return mulberry32(fnv1a32(seedText));
}

/**
 * Return a new array shuffled deterministically using Fisher-Yates.
 */
export function fisherYatesShuffle<T>(items: readonly T[], rng: Prng): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}
