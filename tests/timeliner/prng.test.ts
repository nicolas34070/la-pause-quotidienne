import { describe, expect, it } from 'vitest';
import { createSeededPrng, fisherYatesShuffle, fnv1a32, mulberry32 } from '../../src/games/timeliner/engine/prng';

describe('PRNG déterministe (FNV-1a + Mulberry32 + Fisher-Yates)', () => {
  it('produit toujours le même hash FNV-1a pour une chaîne donnée', () => {
    expect(fnv1a32('2026-12-04')).toBe(fnv1a32('2026-12-04'));
    expect(fnv1a32('2026-12-04')).not.toBe(fnv1a32('2026-12-05'));
  });

  it('produit exactement la même séquence Mulberry32 pour la même graine', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const seqA = Array.from({ length: 20 }, () => a());
    const seqB = Array.from({ length: 20 }, () => b());
    expect(seqA).toEqual(seqB);
    for (const val of seqA) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });

  it('mélange de manière déterministe sans muter le tableau source', () => {
    const source = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const shuffledA = fisherYatesShuffle(source, createSeededPrng('seed-test'));
    const shuffledB = fisherYatesShuffle(source, createSeededPrng('seed-test'));
    expect(source).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(shuffledA).toEqual(shuffledB);
    expect([...shuffledA].sort((x, y) => x - y)).toEqual(source);
    expect(shuffledA).not.toEqual(source);
  });
});
