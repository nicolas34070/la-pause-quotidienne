import { describe, expect, it } from 'vitest';
import rawEvents from '../../src/games/timeliner/data/events.json';
import {
  EventsDatasetSchema,
  compareEventsChronologically,
  getExactDateKey,
  type HistoricalEvent,
} from '../../src/games/timeliner/types/event';
import {
  DEFAULT_PUZZLE_SIZE,
  dayIndexToDateString,
  generateDailyPuzzle,
  getActiveBuckets,
} from '../../src/games/timeliner/engine';

const events: HistoricalEvent[] = EventsDatasetSchema.parse(rawEvents);

describe('Simulation déterministe sur 1 000 jours consécutifs', () => {
  it('garantit zéro crash, zéro doublon de date/année et une rotation parfaitement équilibrée', () => {
    const DAYS = 1000;
    const activeBuckets = getActiveBuckets(events, DEFAULT_PUZZLE_SIZE);
    expect(activeBuckets.length).toBeGreaterThanOrEqual(10);

    const bucketCounts = new Map<string, number>();
    let previousBucketId: string | null = null;

    for (let dayIndex = 0; dayIndex < DAYS; dayIndex++) {
      const dateStr = dayIndexToDateString(dayIndex);
      const puzzle = generateDailyPuzzle(events, dateStr, DEFAULT_PUZZLE_SIZE);

      // 1. Taille exacte et unicité des IDs
      const fullSet = [puzzle.referenceEvent, ...puzzle.queue];
      expect(fullSet.length).toBe(DEFAULT_PUZZLE_SIZE);
      const ids = new Set(fullSet.map((e) => e.id));
      expect(ids.size).toBe(DEFAULT_PUZZLE_SIZE);

      // 2. Règle d'or : aucune année en doublon ni aucune date exacte en doublon
      const years = new Set(fullSet.map((e) => e.year));
      const exactDates = new Set(fullSet.map(getExactDateKey));
      expect(years.size).toBe(DEFAULT_PUZZLE_SIZE);
      expect(exactDates.size).toBe(DEFAULT_PUZZLE_SIZE);

      // 3. Tous les événements appartiennent bien au bucket du jour
      for (const ev of fullSet) {
        expect(puzzle.bucket.match(ev)).toBe(true);
      }

      // 4. allEvents est strictement trié chronologiquement
      for (let i = 1; i < puzzle.allEvents.length; i++) {
        expect(
          compareEventsChronologically(puzzle.allEvents[i - 1]!, puzzle.allEvents[i]!),
        ).toBeLessThan(0);
      }

      // 5. Jamais le même bucket deux jours consécutifs (même aux frontières de cycle)
      expect(puzzle.bucket.id).not.toBe(previousBucketId);
      previousBucketId = puzzle.bucket.id;

      bucketCounts.set(puzzle.bucket.id, (bucketCounts.get(puzzle.bucket.id) ?? 0) + 1);
    }

    // 6. Équilibre parfait de la rotation sur 1 000 jours
    const minExpected = Math.floor(DAYS / activeBuckets.length);
    const maxExpected = Math.ceil(DAYS / activeBuckets.length);

    expect(bucketCounts.size).toBe(activeBuckets.length);
    for (const bucket of activeBuckets) {
      const count = bucketCounts.get(bucket.definition.id) ?? 0;
      expect(count).toBeGreaterThanOrEqual(minExpected);
      expect(count).toBeLessThanOrEqual(maxExpected);
    }
  });
});
