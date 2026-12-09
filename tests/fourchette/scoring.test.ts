import { describe, expect, it } from 'vitest';
import {
  buildShareText,
  calculatePotentialScore,
  evaluateGuess,
  formatValue,
  getInitialRange,
  getResultEmoji,
  MAX_POINTS_PER_QUESTION,
  MIN_HIT_POINTS,
  snapToStep,
} from '../../src/games/fourchette/engine/scoring';

describe('calculatePotentialScore', () => {
  it('returns 20 pts when width is 0 (exact pinpoint)', () => {
    expect(calculatePotentialScore(42, 42, 0, 100)).toBe(MAX_POINTS_PER_QUESTION);
  });

  it('returns 0 pts when covering the entire scale (100%)', () => {
    expect(calculatePotentialScore(0, 100, 0, 100)).toBe(0);
  });

  it('returns the guaranteed minimum of 2 pts when slightly narrowed below 100%', () => {
    expect(calculatePotentialScore(1, 100, 0, 100)).toBe(MIN_HIT_POINTS);
  });

  it('matches Math.round(20 * (1 - width / span)^1.5) for representative widths', () => {
    // 10% width -> 20 * 0.9^1.5 = 17.076 -> 17
    expect(calculatePotentialScore(45, 55, 0, 100)).toBe(17);
    // 25% width -> 20 * 0.75^1.5 = 12.99 -> 13
    expect(calculatePotentialScore(25, 50, 0, 100)).toBe(13);
    // 50% width -> 20 * 0.5^1.5 = 7.071 -> 7
    expect(calculatePotentialScore(25, 75, 0, 100)).toBe(7);
    // 80% width -> 20 * 0.2^1.5 = 1.788 -> clamped to 2
    expect(calculatePotentialScore(10, 90, 0, 100)).toBe(2);
  });

  it('is strictly non-increasing as bracket widens', () => {
    let prev = MAX_POINTS_PER_QUESTION;
    for (let width = 0; width <= 100; width += 5) {
      const score = calculatePotentialScore(0, width, 0, 100);
      expect(score).toBeLessThanOrEqual(prev);
      expect(score).toBeGreaterThanOrEqual(width === 100 ? 0 : MIN_HIT_POINTS);
      prev = score;
    }
  });

  it('handles negative bounds and reversed min/max gracefully', () => {
    expect(calculatePotentialScore(-50, 50, -100, 100)).toBe(7);
    expect(calculatePotentialScore(50, -50, -100, 100)).toBe(7);
  });
});

describe('evaluateGuess', () => {
  const sampleQ = { id: 'q-test', minBound: 0, maxBound: 100, answer: 50 };

  it('awards full potential score when answer is strictly inside bracket', () => {
    const res = evaluateGuess(45, 55, sampleQ);
    expect(res.hit).toBe(true);
    expect(res.score).toBe(17);
    expect(res.potentialScore).toBe(17);
    expect(res.widthRatio).toBeCloseTo(0.1, 6);
  });

  it('treats exact lower and upper boundaries as hits', () => {
    expect(evaluateGuess(50, 60, sampleQ).hit).toBe(true);
    expect(evaluateGuess(40, 50, sampleQ).hit).toBe(true);
    expect(evaluateGuess(50, 50, sampleQ)).toMatchObject({ hit: true, score: 20 });
  });

  it('awards 0 points when answer is outside by even 1 unit', () => {
    const missBelow = evaluateGuess(51, 70, sampleQ);
    expect(missBelow.hit).toBe(false);
    expect(missBelow.score).toBe(0);

    const missAbove = evaluateGuess(30, 49, sampleQ);
    expect(missAbove.hit).toBe(false);
    expect(missAbove.score).toBe(0);
  });

  it('handles decimal step answers accurately without floating-point drift', () => {
    const decQ = { id: 'q-dec', minBound: 0, maxBound: 10, answer: 3.3 };
    const hit = evaluateGuess(3.2, 3.3, decQ);
    expect(hit.hit).toBe(true);
    const miss = evaluateGuess(3.4, 4.0, decQ);
    expect(miss.hit).toBe(false);
    expect(miss.score).toBe(0);
  });
});

describe('slider helpers & formatting', () => {
  it('snaps values cleanly to integer and decimal steps within bounds', () => {
    expect(snapToStep(14.6, 0, 100, 5)).toBe(15);
    expect(snapToStep(-10, 0, 100, 5)).toBe(0);
    expect(snapToStep(120, 0, 100, 5)).toBe(100);
    expect(snapToStep(1.26, 0, 5, 0.1)).toBe(1.3);
    expect(snapToStep(-25.4, -50, 50, 0.5)).toBe(-25.5);
  });

  it('starts with the full [minBound, maxBound] scale selected', () => {
    const [min, max] = getInitialRange(0, 100, 1);
    expect(min).toBe(0);
    expect(max).toBe(100);
    expect(calculatePotentialScore(min, max, 0, 100)).toBe(0);

    const [negMin, negMax] = getInitialRange(-200, 200, 10);
    expect(negMin).toBe(-200);
    expect(negMax).toBe(200);
  });

  it('formats values with French unit spacing', () => {
    expect(formatValue(78, '%', 1)).toBe('78\u00A0%');
    expect(formatValue(3.5, 'm', 0.5)).toBe('3,5\u00A0m');
    expect(formatValue(42, '', 1)).toBe('42');
  });

  it('builds a clean share text with emojis', () => {
    const results = [
      evaluateGuess(48, 52, { id: '1', minBound: 0, maxBound: 100, answer: 50 }), // 19 -> 🎯
      evaluateGuess(35, 65, { id: '2', minBound: 0, maxBound: 100, answer: 50 }), // 12 -> 🟩
      evaluateGuess(10, 80, { id: '3', minBound: 0, maxBound: 100, answer: 50 }), // 3 -> 🟨
      evaluateGuess(60, 80, { id: '4', minBound: 0, maxBound: 100, answer: 50 }), // 0 -> 🟥
      evaluateGuess(40, 60, { id: '5', minBound: 0, maxBound: 100, answer: 50 }), // 14 -> 🟩
    ];
    expect(results.map(getResultEmoji).join('')).toBe('🎯🟩🟨🟥🟩');
    const text = buildShareText(42, results, 48, 29);
    expect(text).toContain('Fourchette #42 · 48/100 · 🎯🟩🟨🟥🟩');
    expect(text).toContain('Largeur moyenne : 29 %');
  });
});
