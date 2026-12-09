import { describe, expect, it } from 'vitest';
import rawPlaces from '../../src/games/meridien/data/places.json';
import { getDailyPuzzle } from '../../src/games/meridien/engine/daily';
import { dayIndexToDateKey } from '../../src/games/meridien/engine/date';
import type { Place } from '../../src/games/meridien/engine/schema';

const places = rawPlaces as Place[];

describe('Simulation déterministe sur 1 000 jours consécutifs', () => {
  it('génère 1 000 jours sans crash, sans doublon, avec écart >= 0,5° et sans répétition récente', () => {
    const DAYS = 1000;
    const MIN_LAT_GAP = 0.5;
    const MIN_COOLDOWN_DAYS = 30;

    const lastSeenDay = new Map<string, number>();

    for (let dayIdx = 0; dayIdx < DAYS; dayIdx += 1) {
      const dateKey = dayIndexToDateKey(dayIdx);
      const puzzle = getDailyPuzzle(dateKey, places, {
        cardsToPlace: 8,
        minLatGap: MIN_LAT_GAP,
        minContinents: 4,
      });

      // Exact count: 1 anchor + 8 queue = 9 unique places
      expect(puzzle.queue).toHaveLength(8);
      expect(puzzle.allPlaces).toHaveLength(9);

      const ids = new Set(puzzle.allPlaces.map((p) => p.id));
      expect(ids.size).toBe(9);

      // Deterministic repeatability check on sampled days
      if (dayIdx % 100 === 0) {
        const repeat = getDailyPuzzle(dateKey, places);
        expect(repeat.allPlaces.map((p) => p.id)).toEqual(puzzle.allPlaces.map((p) => p.id));
      }

      // Continent diversity (>= 4 continents)
      const continents = new Set(puzzle.allPlaces.map((p) => p.continent));
      expect(continents.size).toBeGreaterThanOrEqual(4);

      // Minimum latitude gap between every pair of places on the same day
      const sorted = [...puzzle.allPlaces].sort((a, b) => b.lat - a.lat);
      for (let i = 1; i < sorted.length; i += 1) {
        const gap = Math.abs(sorted[i - 1]!.lat - sorted[i]!.lat);
        expect(gap).toBeGreaterThanOrEqual(MIN_LAT_GAP);
      }

      // No recent repeats across consecutive days (at least 30 days cooldown)
      for (const place of puzzle.allPlaces) {
        const prev = lastSeenDay.get(place.id);
        if (prev !== undefined) {
          expect(dayIdx - prev).toBeGreaterThanOrEqual(MIN_COOLDOWN_DAYS);
        }
        lastSeenDay.set(place.id, dayIdx);
      }
    }
  });
});
