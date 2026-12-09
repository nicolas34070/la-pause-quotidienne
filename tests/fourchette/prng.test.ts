import { describe, expect, it } from 'vitest';
import { addDaysToDateKey, diffDays, getPuzzleNumber } from '../../src/games/fourchette/engine/date';
import { hashStringToSeed, mulberry32, shuffleDeterministic } from '../../src/games/fourchette/engine/prng';

describe('PRNG & hashing', () => {
  it('hashes strings deterministically and distinguishes close inputs', () => {
    const a1 = hashStringToSeed('2026-01-01');
    const a2 = hashStringToSeed('2026-01-01');
    const b = hashStringToSeed('2026-01-02');
    expect(a1).toBe(a2);
    expect(a1).not.toBe(b);
  });

  it('mulberry32 produces identical sequences for the same seed and stays in [0, 1)', () => {
    const rng1 = mulberry32(123456);
    const rng2 = mulberry32(123456);
    let sum = 0;
    const draws = 10_000;
    for (let i = 0; i < draws; i++) {
      const v1 = rng1();
      const v2 = rng2();
      expect(v1).toBe(v2);
      expect(v1).toBeGreaterThanOrEqual(0);
      expect(v1).toBeLessThan(1);
      sum += v1;
    }
    const mean = sum / draws;
    expect(mean).toBeGreaterThan(0.48);
    expect(mean).toBeLessThan(0.52);
  });

  it('shuffleDeterministic preserves elements without mutating input', () => {
    const source = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const s1 = shuffleDeterministic(source, mulberry32(42));
    const s2 = shuffleDeterministic(source, mulberry32(42));
    expect(s1).toEqual(s2);
    expect(source).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect([...s1].sort((a, b) => a - b)).toEqual(source);
    expect(s1).not.toEqual(source);
  });
});

describe('date utilities', () => {
  it('computes exact day differences including leap years', () => {
    expect(diffDays('2026-01-01', '2026-01-01')).toBe(0);
    expect(diffDays('2026-01-01', '2026-01-02')).toBe(1);
    expect(diffDays('2028-02-28', '2028-03-01')).toBe(2); // 2028 is a leap year
    expect(diffDays('2027-02-28', '2027-03-01')).toBe(1);
  });

  it('adds days accurately across month and year boundaries', () => {
    expect(addDaysToDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateKey('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDaysToDateKey('2028-02-29', 1)).toBe('2028-03-01');
  });

  it('computes puzzle numbers starting at #1 on EPOCH_DATE', () => {
    expect(getPuzzleNumber('2026-01-01')).toBe(1);
    expect(getPuzzleNumber('2026-01-10')).toBe(10);
  });
});
