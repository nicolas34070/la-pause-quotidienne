import { diffDays, EPOCH_DATE } from './date';
import { hashStringToSeed, mulberry32, shuffleDeterministic } from './prng';
import { QUESTIONS_PER_DAY } from './scoring';
import { CATEGORIES, type Category, type Question } from './types';

const BOUNDARY_GUARD_DAYS = 14;

/**
 * Computes the cycle length (in days) supported by the question pool
 * so that every day gets 5 distinct categories and zero repeated questions.
 */
export function computeCycleDays(questions: readonly Question[]): number {
  const counts = new Map<Category, number>();
  for (const cat of CATEGORIES) counts.set(cat, 0);
  for (const q of questions) {
    counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
  }
  const nonEmptyCounts = [...counts.values()].filter((c) => c > 0);
  if (nonEmptyCounts.length < QUESTIONS_PER_DAY) {
    throw new Error(
      `Il faut au moins ${QUESTIONS_PER_DAY} catégories non vides (actuel : ${nonEmptyCounts.length}).`,
    );
  }
  // Safe cycle length: guarantees each category has enough questions for the full cycle
  const minCatCount = Math.min(...nonEmptyCounts);
  const byTotal = Math.floor(questions.length / QUESTIONS_PER_DAY);
  const byCategory = Math.floor((minCatCount * nonEmptyCounts.length) / QUESTIONS_PER_DAY);
  return Math.max(1, Math.min(byTotal, byCategory));
}

/**
 * Generates an entire cycle schedule of `cycleDays` days, where:
 * - Each day has `QUESTIONS_PER_DAY` (5) questions from 5 distinct categories.
 * - No question appears twice within the cycle.
 */
function buildRawCycle(
  questions: readonly Question[],
  cycleIndex: number,
  cycleDays: number,
): Question[][] {
  const rng = mulberry32(hashStringToSeed(`fourchette:cycle:v1:${cycleIndex}`));

  const queues = new Map<Category, Question[]>();
  for (const cat of CATEGORIES) {
    const catQuestions = questions.filter((q) => q.category === cat);
    if (catQuestions.length > 0) {
      queues.set(cat, shuffleDeterministic(catQuestions, rng));
    }
  }

  const schedule: Question[][] = [];

  for (let d = 0; d < cycleDays; d++) {
    // Rank available categories by remaining count (descending), breaking ties randomly
    const available = [...queues.entries()]
      .filter(([, list]) => list.length > 0)
      .map(([cat, list]) => ({ cat, remaining: list.length, tie: rng() }));

    if (available.length < QUESTIONS_PER_DAY) {
      throw new Error(
        `Cycle ${cycleIndex}, jour ${d} : pas assez de catégories disponibles (${available.length}).`,
      );
    }

    available.sort((a, b) => {
      if (b.remaining !== a.remaining) return b.remaining - a.remaining;
      return a.tie - b.tie;
    });

    const chosenCats = available.slice(0, QUESTIONS_PER_DAY).map((item) => item.cat);
    const dayQuestions = shuffleDeterministic(
      chosenCats.map((cat) => queues.get(cat)!.pop()!),
      rng,
    );
    schedule.push(dayQuestions);
  }

  return schedule;
}

/**
 * Adjusts the early days of a cycle so they do not repeat questions that appeared
 * in the last `BOUNDARY_GUARD_DAYS` of the immediately preceding cycle.
 */
function applyBoundaryGuard(
  currentCycle: Question[][],
  previousTailIds: ReadonlySet<string>,
): Question[][] {
  const guardDays = Math.min(BOUNDARY_GUARD_DAYS, Math.floor(currentCycle.length / 2));
  if (guardDays <= 0 || previousTailIds.size === 0) return currentCycle;

  const result = currentCycle.map((day) => day.slice());

  for (let d = 0; d < guardDays; d++) {
    const day = result[d]!;
    for (let slot = 0; slot < day.length; slot++) {
      const q = day[slot]!;
      if (!previousTailIds.has(q.id)) continue;

      // Find a same-category question later in the cycle that is not in previousTailIds
      let swapped = false;
      for (let laterDay = result.length - 1; laterDay >= guardDays; laterDay--) {
        const candidateDay = result[laterDay]!;
        const candidateIdx = candidateDay.findIndex(
          (cand) => cand.category === q.category && !previousTailIds.has(cand.id),
        );
        if (candidateIdx !== -1) {
          const temp = candidateDay[candidateIdx]!;
          candidateDay[candidateIdx] = q;
          day[slot] = temp;
          swapped = true;
          break;
        }
      }
      if (!swapped) {
        // Fallback: keep as-is (only happens if pool is tiny)
      }
    }
  }

  return result;
}

/**
 * Deterministically selects the 5 daily questions for a given `dateKey` (`YYYY-MM-DD`).
 * Runs in O(cycleDays) (~0.3 ms) with zero external state, forever.
 */
export function selectDailyQuestions(
  dateKey: string,
  questions: readonly Question[],
): Question[] {
  const cycleDays = computeCycleDays(questions);
  const dayIndex = diffDays(EPOCH_DATE, dateKey);
  const cycleIndex = Math.floor(dayIndex / cycleDays);
  const dayInCycle = ((dayIndex % cycleDays) + cycleDays) % cycleDays;

  const rawCurrent = buildRawCycle(questions, cycleIndex, cycleDays);

  const guardDays = Math.min(BOUNDARY_GUARD_DAYS, Math.floor(cycleDays / 2));
  if (dayInCycle < guardDays && cycleDays > guardDays * 2) {
    const rawPrev = buildRawCycle(questions, cycleIndex - 1, cycleDays);
    const prevTailIds = new Set<string>();
    for (let d = rawPrev.length - guardDays; d < rawPrev.length; d++) {
      for (const q of rawPrev[d]!) {
        prevTailIds.add(q.id);
      }
    }
    const guarded = applyBoundaryGuard(rawCurrent, prevTailIds);
    return guarded[dayInCycle]!;
  }

  return rawCurrent[dayInCycle]!;
}
