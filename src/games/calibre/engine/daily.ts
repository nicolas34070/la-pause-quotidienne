import rawItems from '../data/items.json';
import { DIMENSION_IDS, DIMENSION_MAP } from './dimensions';
import { dayIndexFromDateKey, getDayNumber } from './date';
import { fnv1a32, mulberry32, shuffleDeterministic } from './prng';
import type { CalibreItem, DailyChallenge, DimensionId } from './types';

export const TOTAL_DAILY_CARDS = 8; // 1 anchor + 7 draw cards
export const DECK_SIZE = 7;
export const MIN_RELATIVE_GAP = 0.1; // 10% minimum separation
export const MIN_TEMPERATURE_ABS_GAP = 3; // 3 °C minimum separation

export const ALL_ITEMS: readonly CalibreItem[] = rawItems as CalibreItem[];

/**
 * Checks whether two values in the same dimension are clearly distinguishable
 * without any ambiguity.
 */
export function areValuesClearlySeparated(
  a: number,
  b: number,
  dimension: DimensionId
): boolean {
  if (a === b) return false;

  if (dimension === 'temperature') {
    const absDiff = Math.abs(a - b);
    if (absDiff < MIN_TEMPERATURE_ABS_GAP) return false;
    const scale = Math.max(Math.abs(a), Math.abs(b), 15);
    return absDiff / scale >= MIN_RELATIVE_GAP;
  }

  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo <= 0) return false;
  return (hi - lo) / lo >= MIN_RELATIVE_GAP;
}

/**
 * Returns a balanced, deterministic permutation of all 7 dimensions for a given
 * 7-day cycle index, guaranteeing that the first dimension of cycle `c`
 * never equals the last dimension of cycle `c - 1`.
 */
function getCycleDimensions(cycleIndex: number): DimensionId[] {
  const count = DIMENSION_IDS.length;
  const baseOrder = shuffleDeterministic(
    DIMENSION_IDS,
    mulberry32(fnv1a32(`calibre:dim-cycle:v1:${cycleIndex}`))
  );

  if (cycleIndex === 0) {
    return baseOrder;
  }

  const prevRaw = shuffleDeterministic(
    DIMENSION_IDS,
    mulberry32(fnv1a32(`calibre:dim-cycle:v1:${cycleIndex - 1}`))
  );
  const prevLast = prevRaw[count - 1]!;

  // Swapping only indices 0 and 1 never modifies the last element of a cycle,
  // guaranteeing prevLast is strictly invariant.
  if (baseOrder[0] === prevLast) {
    const first = baseOrder[0]!;
    baseOrder[0] = baseOrder[1]!;
    baseOrder[1] = first;
  }

  return baseOrder;
}

/**
 * Deterministically selects the daily dimension for a YYYY-MM-DD dateKey.
 * Guarantees balanced rotation across all 7 dimensions and never repeats
 * the same dimension on two consecutive days.
 */
export function selectDimensionForDate(dateKey: string): DimensionId {
  const dayIndex = dayIndexFromDateKey(dateKey);
  const count = DIMENSION_IDS.length;
  const cycleIndex = Math.floor(dayIndex / count);
  const offset = ((dayIndex % count) + count) % count;
  const cycle = getCycleDimensions(cycleIndex);
  return cycle[offset]!;
}

function isTightPair(a: number, b: number, dimension: DimensionId): boolean {
  if (!areValuesClearlySeparated(a, b, dimension)) return false;

  if (dimension === 'temperature') {
    const diff = Math.abs(a - b);
    const scale = Math.max(Math.abs(a), Math.abs(b), 25);
    return diff <= 22 || diff / scale <= 0.45;
  }

  const ratio = Math.max(a, b) / Math.min(a, b);
  return ratio <= 1.85;
}

function isModeratePair(a: number, b: number, dimension: DimensionId): boolean {
  if (!areValuesClearlySeparated(a, b, dimension)) return false;

  if (dimension === 'temperature') {
    const diff = Math.abs(a - b);
    const scale = Math.max(Math.abs(a), Math.abs(b), 40);
    return diff <= 65 || diff / scale <= 1.1;
  }

  const ratio = Math.max(a, b) / Math.min(a, b);
  return ratio <= 3.6;
}

function fitsWithAll(
  candidate: CalibreItem,
  selected: readonly CalibreItem[],
  dimension: DimensionId
): boolean {
  for (const existing of selected) {
    if (existing.id === candidate.id) return false;
    if (!areValuesClearlySeparated(existing.value, candidate.value, dimension)) {
      return false;
    }
  }
  return true;
}

/**
 * Generates the deterministic daily Calibre challenge for a given YYYY-MM-DD dateKey.
 * Focuses on a coherent order-of-magnitude band with tight comparison clusters
 * so every placement genuinely tests physical intuition.
 */
export function buildDailyChallenge(
  dateKey: string,
  catalog: readonly CalibreItem[] = ALL_ITEMS
): DailyChallenge {
  const dimension = selectDimensionForDate(dateKey);
  const dimensionMeta = DIMENSION_MAP[dimension];
  const dayNumber = getDayNumber(dateKey);

  const pool = catalog
    .filter((item) => item.dimension === dimension)
    .sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));

  if (pool.length < TOTAL_DAILY_CARDS) {
    throw new Error(
      `Catalogue insuffisant pour la dimension "${dimension}" (${pool.length} éléments)`
    );
  }

  const rng = mulberry32(fnv1a32(`calibre:daily:v2:${dateKey}:${dimension}`));

  // Focus on a cohesive window of 24% to 38% of the sorted catalog so cards live
  // in comparable orders of magnitude instead of trivially spanning dust-to-Sun.
  const windowFraction = 0.24 + rng() * 0.14;
  const windowSize = Math.max(18, Math.min(pool.length, Math.round(pool.length * windowFraction)));
  const maxStart = Math.max(0, pool.length - windowSize);
  const windowStart = Math.floor(rng() * (maxStart + 1));
  const windowPool = pool.slice(windowStart, windowStart + windowSize);

  const selected: CalibreItem[] = [];

  // Start with a seed item near the middle of the focused window
  const seedLow = Math.floor(windowPool.length * 0.25);
  const seedHigh = Math.max(seedLow + 1, Math.floor(windowPool.length * 0.75));
  const seedIdx = seedLow + Math.floor(rng() * (seedHigh - seedLow));
  selected.push(windowPool[seedIdx]!);

  // Grow to 8 cards favoring tight clusters within the focused window
  while (selected.length < TOTAL_DAILY_CARDS) {
    const validInWindow = windowPool.filter((c) => fitsWithAll(c, selected, dimension));
    if (validInWindow.length === 0) break;

    const tightCandidates = validInWindow.filter((c) =>
      selected.some((s) => isTightPair(s.value, c.value, dimension))
    );
    const moderateCandidates = validInWindow.filter((c) =>
      selected.some((s) => isModeratePair(s.value, c.value, dimension))
    );

    let bucket: CalibreItem[];
    const roll = rng();
    if (tightCandidates.length > 0 && roll < 0.72) {
      bucket = tightCandidates;
    } else if (moderateCandidates.length > 0 && roll < 0.94) {
      bucket = moderateCandidates;
    } else {
      bucket = validInWindow;
    }

    const pick = bucket[Math.floor(rng() * bucket.length)]!;
    selected.push(pick);
  }

  // Fallback: expand outward from the window center if needed
  if (selected.length < TOTAL_DAILY_CARDS) {
    const windowCenter = windowStart + windowSize / 2;
    const byProximity = pool
      .slice()
      .sort((a, b) => {
        const ia = pool.indexOf(a);
        const ib = pool.indexOf(b);
        return Math.abs(ia - windowCenter) - Math.abs(ib - windowCenter);
      });
    for (const candidate of byProximity) {
      if (selected.length >= TOTAL_DAILY_CARDS) break;
      if (fitsWithAll(candidate, selected, dimension)) {
        selected.push(candidate);
      }
    }
  }

  if (selected.length !== TOTAL_DAILY_CARDS) {
    throw new Error(
      `Impossible de sélectionner ${TOTAL_DAILY_CARDS} éléments distincts pour ${dateKey} (${dimension})`
    );
  }

  const allItemsSorted = selected.slice().sort((a, b) => a.value - b.value);

  // Pick anchor from the central 4 cards (indices 2..5)
  const anchorIndex = 2 + Math.floor(rng() * 4);
  const anchor = allItemsSorted[anchorIndex]!;

  const deck = shuffleDeterministic(
    allItemsSorted.filter((item) => item.id !== anchor.id),
    rng
  );

  return {
    dateKey,
    dayNumber,
    dimension,
    dimensionMeta,
    anchor,
    deck,
    allItemsSorted,
  };
}
