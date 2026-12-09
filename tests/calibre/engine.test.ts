import { describe, expect, it } from 'vitest';
import {
  addDaysToDateKey,
  dayIndexFromDateKey,
  formatFrenchDate,
  getDayNumber,
} from '../../src/games/calibre/engine/date';
import {
  areValuesClearlySeparated,
  buildDailyChallenge,
  DECK_SIZE,
} from '../../src/games/calibre/engine/daily';
import {
  computeProportionalScale,
  createInitialGameState,
  findCorrectInsertionIndex,
  formatShareText,
  getScore,
  MAX_LIVES,
  placeActiveCard,
} from '../../src/games/calibre/engine/game';
import { createEmptyStats, recordCompletedGame } from '../../src/games/calibre/engine/storage';

describe('Date utilities', () => {
  it('computes stable day indices and date arithmetic across leap years', () => {
    expect(addDaysToDateKey('2026-01-01', 1)).toBe('2026-01-02');
    expect(addDaysToDateKey('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDaysToDateKey('2028-02-29', 1)).toBe('2028-03-01');
    expect(dayIndexFromDateKey('2026-01-02') - dayIndexFromDateKey('2026-01-01')).toBe(1);
    expect(getDayNumber('2026-01-01')).toBe(1);
    expect(formatFrenchDate('2026-01-01')).toBe('1er janvier 2026');
    expect(formatFrenchDate('2026-12-06')).toBe('6 décembre 2026');
  });
});

describe('Value separation rules', () => {
  it('enforces at least 10% separation for positive dimensions', () => {
    expect(areValuesClearlySeparated(100, 100, 'mass')).toBe(false);
    expect(areValuesClearlySeparated(100, 109, 'mass')).toBe(false);
    expect(areValuesClearlySeparated(100, 110, 'mass')).toBe(true);
    expect(areValuesClearlySeparated(0.001, 0.00115, 'length')).toBe(true);
  });

  it('enforces clear separation for temperatures including negative values', () => {
    expect(areValuesClearlySeparated(0, 2, 'temperature')).toBe(false);
    expect(areValuesClearlySeparated(0, 4, 'temperature')).toBe(true);
    expect(areValuesClearlySeparated(-20, -18, 'temperature')).toBe(false);
    expect(areValuesClearlySeparated(-20, -12, 'temperature')).toBe(true);
    expect(areValuesClearlySeparated(1000, 1050, 'temperature')).toBe(false);
    expect(areValuesClearlySeparated(1000, 1150, 'temperature')).toBe(true);
  });
});

describe('Game engine state transitions', () => {
  it('is strictly deterministic for a given date', () => {
    const a = buildDailyChallenge('2026-12-06');
    const b = buildDailyChallenge('2026-12-06');
    expect(a).toEqual(b);
  });

  it('wins when all 7 cards are placed accurately', () => {
    const challenge = buildDailyChallenge('2026-06-15');
    let state = createInitialGameState(challenge);

    for (let i = 0; i < DECK_SIZE; i += 1) {
      const card = challenge.deck[i]!;
      const slot = findCorrectInsertionIndex(state.board, card.value);
      state = placeActiveCard(state, challenge, slot);
    }

    expect(state.status).toBe('won');
    expect(state.livesRemaining).toBe(MAX_LIVES);
    expect(getScore(state)).toBe(DECK_SIZE);
    expect(state.board.map((c) => c.item.id)).toEqual(challenge.allItemsSorted.map((i) => i.id));
  });

  it('slides wrongly placed cards to their true sorted position and ends on 3rd error', () => {
    const challenge = buildDailyChallenge('2026-07-20');
    let state = createInitialGameState(challenge);

    for (let mistakes = 0; mistakes < MAX_LIVES; mistakes += 1) {
      const card = challenge.deck[state.deckIndex]!;
      const rightSlot = findCorrectInsertionIndex(state.board, card.value);
      const wrongSlot = rightSlot === 0 ? state.board.length : 0;
      state = placeActiveCard(state, challenge, wrongSlot);

      // Board must remain strictly sorted even after a mistake
      for (let k = 1; k < state.board.length; k += 1) {
        expect(state.board[k]!.item.value).toBeGreaterThan(state.board[k - 1]!.item.value);
      }
    }

    expect(state.status).toBe('lost');
    expect(state.livesRemaining).toBe(0);
    expect(getScore(state)).toBe(0);
  });

  it('formats spoiler-free share text', () => {
    const challenge = buildDailyChallenge('2026-08-10');
    let state = createInitialGameState(challenge);
    const firstCard = challenge.deck[0]!;
    state = placeActiveCard(state, challenge, findCorrectInsertionIndex(state.board, firstCard.value));

    const text = formatShareText(state, challenge, 'https://calibre.example.com/');
    expect(text).toContain(`Calibre #${challenge.dayNumber} — ${challenge.dimensionMeta.label}`);
    expect(text).toContain('🟩⬜⬜⬜⬜⬜⬜ 1/7');
    expect(text).toContain('https://calibre.example.com');
    expect(text).not.toContain(firstCard.label);
  });

  it('computes proportional scale markers between 0 and 100', () => {
    const challenge = buildDailyChallenge('2026-09-01');
    const viz = computeProportionalScale(challenge.allItemsSorted, challenge.dimension);
    expect(viz.markers).toHaveLength(8);
    expect(viz.markers[0]!.percent).toBe(0);
    expect(viz.markers[viz.markers.length - 1]!.percent).toBe(100);
    for (let i = 1; i < viz.markers.length; i += 1) {
      expect(viz.markers[i]!.percent).toBeGreaterThanOrEqual(viz.markers[i - 1]!.percent);
    }
  });
});

describe('Player stats and streaks', () => {
  it('increments streak on consecutive wins, stays idempotent, and resets on loss', () => {
    const day1 = buildDailyChallenge('2026-05-01');
    let s1 = createInitialGameState(day1);
    for (let i = 0; i < DECK_SIZE; i += 1) {
      s1 = placeActiveCard(s1, day1, findCorrectInsertionIndex(s1.board, day1.deck[i]!.value));
    }

    let stats = createEmptyStats();
    stats = recordCompletedGame(stats, s1);
    expect(stats.gamesPlayed).toBe(1);
    expect(stats.gamesWon).toBe(1);
    expect(stats.currentStreak).toBe(1);

    // Idempotent if called twice for same date
    stats = recordCompletedGame(stats, s1);
    expect(stats.gamesPlayed).toBe(1);

    // Consecutive day win
    const day2 = buildDailyChallenge('2026-05-02');
    let s2 = createInitialGameState(day2);
    for (let i = 0; i < DECK_SIZE; i += 1) {
      s2 = placeActiveCard(s2, day2, findCorrectInsertionIndex(s2.board, day2.deck[i]!.value));
    }
    stats = recordCompletedGame(stats, s2);
    expect(stats.currentStreak).toBe(2);
    expect(stats.maxStreak).toBe(2);

    // Next day loss resets currentStreak but preserves maxStreak
    const day3 = buildDailyChallenge('2026-05-03');
    let s3 = createInitialGameState(day3);
    for (let i = 0; i < MAX_LIVES; i += 1) {
      const right = findCorrectInsertionIndex(s3.board, day3.deck[i]!.value);
      s3 = placeActiveCard(s3, day3, right === 0 ? s3.board.length : 0);
    }
    stats = recordCompletedGame(stats, s3);
    expect(stats.currentStreak).toBe(0);
    expect(stats.maxStreak).toBe(2);
    expect(stats.gamesPlayed).toBe(3);
    expect(stats.gamesWon).toBe(2);
  });
});
