import { describe, expect, it } from 'vitest';
import rawEvents from '../../src/games/timeliner/data/events.json';
import {
  EventsDatasetSchema,
  compareEventsChronologically,
  type HistoricalEvent,
} from '../../src/games/timeliner/types/event';
import {
  DEFAULT_PUZZLE_SIZE,
  computeScorePoints,
  dateStringToDayIndex,
  dayIndexToDateString,
  evaluateExpertTimeline,
  evaluatePlacement,
  generateDailyPuzzle,
  getCountdownToNextDay,
  type PlacedCard,
} from '../../src/games/timeliner/engine';

const events: HistoricalEvent[] = EventsDatasetSchema.parse(rawEvents);

describe('Utilitaires de date et génération du puzzle quotidien', () => {
  it('convertit de manière réversible YYYY-MM-DD <-> dayIndex', () => {
    expect(dateStringToDayIndex('2026-01-01')).toBe(0);
    expect(dateStringToDayIndex('2026-01-02')).toBe(1);
    expect(dayIndexToDateString(0)).toBe('2026-01-01');
    expect(dayIndexToDateString(365)).toBe('2027-01-01');
    expect(dayIndexToDateString(-1)).toBe('2025-12-31');
  });

  it('génère exactement le même puzzle pour une même date', () => {
    const p1 = generateDailyPuzzle(events, '2026-12-04');
    const p2 = generateDailyPuzzle(events, '2026-12-04');
    expect(p1).toEqual(p2);
    expect(p1.queue.length).toBe(DEFAULT_PUZZLE_SIZE - 1);
    expect(p1.allEvents.length).toBe(DEFAULT_PUZZLE_SIZE);
  });

  it('évalue correctement les placements justes et faux en gardant la frise triée', () => {
    const puzzle = generateDailyPuzzle(events, '2026-06-15');
    let timeline: PlacedCard[] = [{ event: puzzle.referenceEvent, status: 'reference' }];

    for (const candidate of puzzle.queue) {
      // Force insertion at index 0 to test both right and wrong cases
      const result = evaluatePlacement(timeline, candidate, 0);
      timeline = result.updatedTimeline;

      // Timeline must always remain strictly chronologically sorted
      for (let i = 1; i < timeline.length; i++) {
        expect(
          compareEventsChronologically(timeline[i - 1]!.event, timeline[i]!.event),
        ).toBeLessThan(0);
      }
    }

    expect(timeline.length).toBe(DEFAULT_PUZZLE_SIZE);
  });

  it('évalue le mode Expert en ordre relatif (LIS ancré sur le repère)', () => {
    const puzzle = generateDailyPuzzle(events, '2026-07-20');

    // 1. Ordre parfaitement chronologique -> 6/6
    const perfectDraft: PlacedCard[] = puzzle.allEvents.map((ev) => ({
      event: ev,
      status: ev.id === puzzle.referenceEvent.id ? 'reference' : 'pending',
    }));
    const perfectEval = evaluateExpertTimeline(perfectDraft, puzzle.queue);
    expect(perfectEval.correctCount).toBe(puzzle.queue.length);
    expect(perfectEval.results.every(Boolean)).toBe(true);

    // 2. Une seule carte déplacée du mauvais côté du repère -> 5/6 (les autres restent justes)
    const refIdx = perfectDraft.findIndex((c) => c.status === 'reference');
    const swapped = [...perfectDraft];
    const movedIdx = refIdx > 0 ? 0 : swapped.length - 1;
    const [movedCard] = swapped.splice(movedIdx, 1);
    if (refIdx > 0) {
      swapped.push(movedCard!);
    } else {
      swapped.unshift(movedCard!);
    }
    const oneWrongEval = evaluateExpertTimeline(swapped, puzzle.queue);
    expect(oneWrongEval.correctCount).toBe(puzzle.queue.length - 1);
    // La frise finale est toujours triée chronologiquement
    for (let i = 1; i < oneWrongEval.sortedTimeline.length; i++) {
      expect(
        compareEventsChronologically(
          oneWrongEval.sortedTimeline[i - 1]!.event,
          oneWrongEval.sortedTimeline[i]!.event,
        ),
      ).toBeLessThan(0);
    }
  });

  it('calcule correctement les points Classique et Expert (avec bonus sans-faute)', () => {
    expect(computeScorePoints('classic', 4, 6).totalPoints).toBe(400);
    expect(computeScorePoints('classic', 6, 6)).toMatchObject({
      basePoints: 600,
      perfectBonus: 100,
      totalPoints: 700,
    });
    expect(computeScorePoints('expert', 4, 6).totalPoints).toBe(800);
    expect(computeScorePoints('expert', 6, 6)).toMatchObject({
      basePoints: 1200,
      perfectBonus: 300,
      totalPoints: 1500,
    });
  });

  it('calcule correctement le compte à rebours avant la prochaine partie', () => {
    const sameDay = new Date(2026, 11, 4, 22, 30, 15);
    expect(getCountdownToNextDay('2026-12-04', sameDay)).toEqual({
      countdown: '01:29:45',
      nextDayReady: false,
    });

    const nextDay = new Date(2026, 11, 5, 0, 0, 1);
    expect(getCountdownToNextDay('2026-12-04', nextDay)).toEqual({
      countdown: '00:00:00',
      nextDayReady: true,
    });
  });
});
