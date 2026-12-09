import { describe, expect, it } from 'vitest';
import questionsData from '../../src/games/fourchette/data/questions.json';
import { computeCycleDays, selectDailyQuestions } from '../../src/games/fourchette/engine/daily';
import { addDaysToDateKey } from '../../src/games/fourchette/engine/date';
import { QUESTIONS_PER_DAY } from '../../src/games/fourchette/engine/scoring';
import { CATEGORIES, type Category, type Question } from '../../src/games/fourchette/engine/types';

const questions = questionsData as Question[];

describe('Deterministic 1,000-day daily selection simulation', () => {
  it('has at least 1,000 questions covering all 8 categories', () => {
    expect(questions.length).toBeGreaterThanOrEqual(1000);
    const counts = new Map<Category, number>();
    for (const q of questions) {
      counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
    }
    for (const cat of CATEGORIES) {
      expect(counts.get(cat) ?? 0).toBeGreaterThanOrEqual(120);
    }
  });

  it('runs 1,000 consecutive days deterministically with 5 distinct categories and long non-repetition window', () => {
    const DAYS = 1000;
    const START_DATE = '2026-01-01';
    const cycleDays = computeCycleDays(questions);
    expect(cycleDays).toBeGreaterThanOrEqual(180);

    const lastSeenDay = new Map<string, number>();
    const categoryTotals = new Map<Category, number>();
    const seenIds = new Set<string>();
    const firstPassSchedules: string[][] = [];

    let minRepeatGap = Infinity;

    for (let day = 0; day < DAYS; day++) {
      const dateKey = addDaysToDateKey(START_DATE, day);
      const daily = selectDailyQuestions(dateKey, questions);

      expect(daily).toHaveLength(QUESTIONS_PER_DAY);

      const dayCategories = new Set<Category>();
      const dayIds: string[] = [];

      for (const q of daily) {
        dayCategories.add(q.category);
        dayIds.push(q.id);
        seenIds.add(q.id);
        categoryTotals.set(q.category, (categoryTotals.get(q.category) ?? 0) + 1);

        const prevDay = lastSeenDay.get(q.id);
        if (prevDay !== undefined) {
          const gap = day - prevDay;
          if (gap < minRepeatGap) minRepeatGap = gap;
          // Must never repeat within the 14-day boundary guard window
          expect(gap).toBeGreaterThanOrEqual(14);
        }
        lastSeenDay.set(q.id, day);
      }

      // Every single day must feature 5 distinct categories
      expect(dayCategories.size).toBe(QUESTIONS_PER_DAY);
      // Every single day must have 5 distinct questions
      expect(new Set(dayIds).size).toBe(QUESTIONS_PER_DAY);

      firstPassSchedules.push(dayIds);
    }

    // Determinism check: a second pass over all 1,000 days must match identically
    for (let day = 0; day < DAYS; day++) {
      const dateKey = addDaysToDateKey(START_DATE, day);
      const daily = selectDailyQuestions(dateKey, questions);
      expect(daily.map((q) => q.id)).toEqual(firstPassSchedules[day]);
    }

    // Over 1,000 days (5,000 slots), every question in the pool should be seen at least once
    expect(seenIds.size).toBe(questions.length);

    // Every category should be well-represented (at least 400 appearances out of 5,000 slots)
    for (const cat of CATEGORIES) {
      expect(categoryTotals.get(cat) ?? 0).toBeGreaterThanOrEqual(400);
    }

    // Minimum repeat gap across all 1,000 days should be comfortably >= 14 days
    expect(minRepeatGap).toBeGreaterThanOrEqual(14);
  });
});
