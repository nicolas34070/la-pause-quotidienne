import { describe, expect, it } from 'vitest';
import { addDaysToDateKey } from '../../src/games/calibre/engine/date';
import {
  areValuesClearlySeparated,
  buildDailyChallenge,
  DECK_SIZE,
  TOTAL_DAILY_CARDS,
} from '../../src/games/calibre/engine/daily';
import { DIMENSION_IDS } from '../../src/games/calibre/engine/dimensions';
import {
  createInitialGameState,
  findCorrectInsertionIndex,
  placeActiveCard,
} from '../../src/games/calibre/engine/game';
import type { DimensionId } from '../../src/games/calibre/engine/types';

describe('1000-day deterministic simulation', () => {
  it('generates 1,000 consecutive valid, unambiguous, non-repeating daily challenges', () => {
    const startDate = '2026-01-01';
    const days = 1000;

    let previousDimension: DimensionId | null = null;
    const dimensionCounts: Record<DimensionId, number> = {
      mass: 0,
      length: 0,
      speed: 0,
      duration: 0,
      distance: 0,
      area: 0,
      temperature: 0,
    };

    for (let offset = 0; offset < days; offset += 1) {
      const dateKey = addDaysToDateKey(startDate, offset);
      const challenge = buildDailyChallenge(dateKey);

      // 1. Never the same dimension two days in a row
      if (previousDimension !== null) {
        expect(challenge.dimension).not.toBe(previousDimension);
      }
      previousDimension = challenge.dimension;
      dimensionCounts[challenge.dimension] += 1;

      // 2. Exact structure: 1 anchor + 7 deck = 8 sorted items
      expect(challenge.deck).toHaveLength(DECK_SIZE);
      expect(challenge.allItemsSorted).toHaveLength(TOTAL_DAILY_CARDS);

      const ids = new Set<string>();
      for (const item of challenge.allItemsSorted) {
        expect(item.dimension).toBe(challenge.dimension);
        expect(ids.has(item.id)).toBe(false);
        ids.add(item.id);
      }

      // Anchor is in allItemsSorted and not in deck
      expect(ids.has(challenge.anchor.id)).toBe(true);
      expect(challenge.deck.some((c) => c.id === challenge.anchor.id)).toBe(false);

      // 3. Strictly ascending & pairwise clearly separated (>= 10% gap, etc.)
      for (let i = 0; i < challenge.allItemsSorted.length; i += 1) {
        for (let j = i + 1; j < challenge.allItemsSorted.length; j += 1) {
          const a = challenge.allItemsSorted[i]!;
          const b = challenge.allItemsSorted[j]!;
          expect(b.value).toBeGreaterThan(a.value);
          expect(areValuesClearlySeparated(a.value, b.value, challenge.dimension)).toBe(true);
        }
      }

      // 4. Periodically simulate full playthrough
      if (offset % 50 === 0) {
        let state = createInitialGameState(challenge);
        for (let t = 0; t < DECK_SIZE; t += 1) {
          const card = challenge.deck[t]!;
          const slot = findCorrectInsertionIndex(state.board, card.value);
          state = placeActiveCard(state, challenge, slot);
        }
        expect(state.status).toBe('won');
        expect(state.board).toHaveLength(TOTAL_DAILY_CARDS);
      }
    }

    // 5. Balanced distribution across all 7 dimensions over 1000 days (~142-143 each)
    for (const dim of DIMENSION_IDS) {
      expect(dimensionCounts[dim]).toBeGreaterThanOrEqual(140);
      expect(dimensionCounts[dim]).toBeLessThanOrEqual(146);
    }
  });
});
