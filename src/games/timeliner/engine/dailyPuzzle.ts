import {
  compareEventsChronologically,
  getExactDateKey,
  type HistoricalEvent,
} from '../types/event';
import { getActiveBuckets, type ActiveBucket, type BucketDefinition } from './buckets';
import { dateStringToDayIndex, positiveMod } from './dateUtils';
import { createSeededPrng, fisherYatesShuffle } from './prng';

export const DEFAULT_PUZZLE_SIZE = 7; // 1 reference card + 6 cards to place

export interface DailyPuzzle {
  dateString: string;
  dayIndex: number;
  puzzleNumber: number;
  bucket: BucketDefinition;
  referenceEvent: HistoricalEvent;
  queue: HistoricalEvent[];
  allEvents: HistoricalEvent[];
}

export type GameMode = 'classic' | 'expert';

export interface PlacedCard {
  event: HistoricalEvent;
  status: 'reference' | 'correct' | 'wrong' | 'pending';
}

export interface PlacementResult {
  correct: boolean;
  correctIndex: number;
  updatedTimeline: PlacedCard[];
}

export interface ScoreBreakdown {
  basePoints: number;
  perfectBonus: number;
  totalPoints: number;
  pointsPerCard: number;
}

export interface ExpertEvaluationResult {
  results: boolean[]; // aligned with puzzle.queue order (or chronological player order)
  correctCount: number;
  sortedTimeline: PlacedCard[];
}

/**
 * Deterministically compute the bucket order for a given cycle,
 * ensuring the first bucket of cycle N never duplicates the last bucket of cycle N-1.
 */
function getCycleBucketOrder(
  activeBuckets: readonly ActiveBucket[],
  cycleIndex: number,
  avoidFirstId?: string,
): ActiveBucket[] {
  const rng = createSeededPrng(`timeliner:cycle:v1:${cycleIndex}`);
  const shuffled = fisherYatesShuffle(activeBuckets, rng);

  if (avoidFirstId && shuffled.length > 1 && shuffled[0]!.definition.id === avoidFirstId) {
    const tmp = shuffled[0]!;
    shuffled[0] = shuffled[1]!;
    shuffled[1] = tmp;
  }

  return shuffled;
}

/**
 * Select the bucket for a given dayIndex using non-repeating cycle-based Fisher-Yates rotation.
 */
export function selectBucketForDay(
  activeBuckets: readonly ActiveBucket[],
  dayIndex: number,
): ActiveBucket {
  if (activeBuckets.length === 0) {
    throw new Error('Aucun bucket actif disponible pour générer le puzzle du jour.');
  }
  const cycleLength = activeBuckets.length;
  const cycleIndex = Math.floor(dayIndex / cycleLength);
  const posInCycle = positiveMod(dayIndex, cycleLength);

  // Determine the last bucket of the previous cycle to prevent boundary back-to-back repeats
  const prevCycleOrder = getCycleBucketOrder(activeBuckets, cycleIndex - 1);
  const prevLastId = prevCycleOrder[cycleLength - 1]!.definition.id;

  const currentOrder = getCycleBucketOrder(activeBuckets, cycleIndex, prevLastId);
  return currentOrder[posInCycle]!;
}

/**
 * Draw `count` events from a pool with guaranteed unique years and unique exact dates.
 */
function drawUniqueYearEvents(
  pool: readonly HistoricalEvent[],
  count: number,
  seedText: string,
): HistoricalEvent[] {
  const rng = createSeededPrng(seedText);
  const shuffled = fisherYatesShuffle(pool, rng);

  const selected: HistoricalEvent[] = [];
  const usedYears = new Set<number>();
  const usedExactDates = new Set<string>();

  for (const ev of shuffled) {
    const exactKey = getExactDateKey(ev);
    if (usedYears.has(ev.year) || usedExactDates.has(exactKey)) {
      continue;
    }
    usedYears.add(ev.year);
    usedExactDates.add(exactKey);
    selected.push(ev);
    if (selected.length === count) {
      break;
    }
  }

  if (selected.length < count) {
    throw new Error(
      `Impossible de tirer ${count} événements à années distinctes (seulement ${selected.length} trouvés).`,
    );
  }

  return selected;
}

/**
 * Generate the deterministic daily puzzle for a given local calendar date (YYYY-MM-DD).
 */
export function generateDailyPuzzle(
  allEvents: readonly HistoricalEvent[],
  dateString: string,
  puzzleSize: number = DEFAULT_PUZZLE_SIZE,
): DailyPuzzle {
  if (puzzleSize < 2) {
    throw new Error('La taille du puzzle doit être d’au moins 2 événements.');
  }

  const activeBuckets = getActiveBuckets(allEvents, puzzleSize);
  const dayIndex = dateStringToDayIndex(dateString);
  const activeBucket = selectBucketForDay(activeBuckets, dayIndex);

  const drawn = drawUniqueYearEvents(
    activeBucket.events,
    puzzleSize,
    `timeliner:draw:v1:${dateString}:${activeBucket.definition.id}`,
  );

  // Sort chronologically to pick a balanced reference event near the middle
  const sorted = [...drawn].sort(compareEventsChronologically);
  const midStart = Math.max(0, Math.floor(sorted.length / 3));
  const midEnd = Math.min(sorted.length - 1, Math.ceil((sorted.length * 2) / 3));
  const refRng = createSeededPrng(`timeliner:ref:v1:${dateString}`);
  const refIndex = midStart + Math.floor(refRng() * (midEnd - midStart + 1));
  const referenceEvent = sorted[refIndex]!;

  const remaining = drawn.filter((ev) => ev.id !== referenceEvent.id);
  const queueRng = createSeededPrng(`timeliner:queue:v1:${dateString}`);
  const queue = fisherYatesShuffle(remaining, queueRng);

  return {
    dateString,
    dayIndex,
    puzzleNumber: dayIndex + 1,
    bucket: activeBucket.definition,
    referenceEvent,
    queue,
    allEvents: sorted,
  };
}

/**
 * Find the exact chronological insertion index of `candidate` in an already-sorted timeline.
 */
export function findCorrectInsertIndex(
  timeline: readonly PlacedCard[],
  candidate: HistoricalEvent,
): number {
  let idx = 0;
  while (
    idx < timeline.length &&
    compareEventsChronologically(timeline[idx]!.event, candidate) < 0
  ) {
    idx++;
  }
  return idx;
}

/**
 * Evaluate a player's placement at `chosenIndex` and return the updated chronologically-sorted timeline.
 */
export function evaluatePlacement(
  timeline: readonly PlacedCard[],
  candidate: HistoricalEvent,
  chosenIndex: number,
): PlacementResult {
  const clampedIndex = Math.max(0, Math.min(chosenIndex, timeline.length));
  const before = clampedIndex > 0 ? timeline[clampedIndex - 1]!.event : undefined;
  const after = clampedIndex < timeline.length ? timeline[clampedIndex]!.event : undefined;

  const afterPrev = !before || compareEventsChronologically(before, candidate) <= 0;
  const beforeNext = !after || compareEventsChronologically(candidate, after) <= 0;
  const correct = afterPrev && beforeNext;

  const correctIndex = correct ? clampedIndex : findCorrectInsertIndex(timeline, candidate);
  const updatedTimeline = [...timeline];
  updatedTimeline.splice(correctIndex, 0, {
    event: candidate,
    status: correct ? 'correct' : 'wrong',
  });

  return {
    correct,
    correctIndex,
    updatedTimeline,
  };
}

/**
 * Compute score points for a completed game based on mode and accuracy.
 */
export function computeScorePoints(
  mode: GameMode,
  correctCount: number,
  totalCards: number,
): ScoreBreakdown {
  const pointsPerCard = mode === 'expert' ? 200 : 100;
  const basePoints = correctCount * pointsPerCard;
  const isPerfect = totalCards > 0 && correctCount === totalCards;
  const perfectBonus = isPerfect ? (mode === 'expert' ? 300 : 100) : 0;
  return {
    basePoints,
    perfectBonus,
    totalPoints: basePoints + perfectBonus,
    pointsPerCard,
  };
}

/**
 * Return the IDs forming a Longest Strictly Increasing Subsequence (chronologically)
 * from a list of events.
 */
function longestChronologicalSubsequenceIds(events: readonly HistoricalEvent[]): Set<string> {
  const n = events.length;
  if (n === 0) return new Set();

  const dp = new Array<number>(n).fill(1);
  const prev = new Array<number>(n).fill(-1);

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) {
      if (
        compareEventsChronologically(events[j]!, events[i]!) < 0 &&
        dp[j]! + 1 > dp[i]!
      ) {
        dp[i] = dp[j]! + 1;
        prev[i] = j;
      }
    }
  }

  let bestIdx = 0;
  for (let i = 1; i < n; i++) {
    if (dp[i]! > dp[bestIdx]!) {
      bestIdx = i;
    }
  }

  const keep = new Set<string>();
  let curr = bestIdx;
  while (curr !== -1) {
    keep.add(events[curr]!.id);
    curr = prev[curr]!;
  }
  return keep;
}

/**
 * Evaluate a completed Expert-mode timeline using relative chronological order
 * anchored on the reference card (longest strictly increasing subsequence passing
 * through the reference card). Returns per-card results in `queue` order and the
 * final chronologically sorted timeline.
 */
export function evaluateExpertTimeline(
  draftTimeline: readonly PlacedCard[],
  queue: readonly HistoricalEvent[],
): ExpertEvaluationResult {
  const refIndex = draftTimeline.findIndex((c) => c.status === 'reference');
  if (refIndex === -1) {
    throw new Error('Carte repère introuvable dans la frise.');
  }

  const refEvent = draftTimeline[refIndex]!.event;

  const beforeCandidates = draftTimeline
    .slice(0, refIndex)
    .map((c) => c.event)
    .filter((ev) => compareEventsChronologically(ev, refEvent) < 0);

  const afterCandidates = draftTimeline
    .slice(refIndex + 1)
    .map((c) => c.event)
    .filter((ev) => compareEventsChronologically(ev, refEvent) > 0);

  const correctIds = new Set<string>([
    ...longestChronologicalSubsequenceIds(beforeCandidates),
    ...longestChronologicalSubsequenceIds(afterCandidates),
  ]);

  const results = queue.map((ev) => correctIds.has(ev.id));
  const correctCount = results.filter(Boolean).length;

  const sortedTimeline: PlacedCard[] = [...draftTimeline]
    .sort((a, b) => compareEventsChronologically(a.event, b.event))
    .map((card) => {
      if (card.status === 'reference') return card;
      return {
        event: card.event,
        status: correctIds.has(card.event.id) ? 'correct' : 'wrong',
      };
    });

  return {
    results,
    correctCount,
    sortedTimeline,
  };
}

