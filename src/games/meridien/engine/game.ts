import { formatShortFrenchDate, getPuzzleNumber } from './date';
import type { Place } from './schema';

export const MAX_LIVES = 3;
export const CARDS_PER_DAY = 8;

export interface PlacementRecord {
  placeId: string;
  isCorrect: boolean;
  chosenIndex: number;
  correctIndex: number;
}

export interface PlacementEvaluation {
  isCorrect: boolean;
  chosenIndex: number;
  correctIndex: number;
  nextPlaced: Place[];
}

export type GameMode = 'classic' | 'expert';

export interface DailyGameState {
  dateKey: string;
  mode?: GameMode;
  placedIds: string[];
  records: PlacementRecord[];
  livesRemaining: number;
  status: 'playing' | 'won' | 'lost';
}

export interface SurprisingFact {
  title: string;
  text: string;
}

export function formatLatitude(lat: number): string {
  const abs = Math.abs(lat).toFixed(2).replace('.', ',');
  if (lat > 0.004) return `${abs}° N`;
  if (lat < -0.004) return `${abs}° S`;
  return `0,00°`;
}

export function formatLongitude(lng: number): string {
  const abs = Math.abs(lng).toFixed(2).replace('.', ',');
  if (lng > 0.004) return `${abs}° E`;
  if (lng < -0.004) return `${abs}° O`;
  return `0,00°`;
}

export function latitudeGapKm(latA: number, latB: number): number {
  return Math.round(Math.abs(latA - latB) * 111.12);
}

/**
 * Finds the exact insertion index in a North-to-South (descending lat) array.
 */
export function findCorrectInsertIndex(placed: readonly Place[], candidate: Place): number {
  for (let i = 0; i < placed.length; i += 1) {
    if (candidate.lat >= placed[i]!.lat) {
      return i;
    }
  }
  return placed.length;
}

/**
 * Evaluates a player's placement of `candidate` at `insertIndex` in `placed` (sorted North -> South).
 */
export function evaluatePlacement(
  placed: readonly Place[],
  candidate: Place,
  insertIndex: number
): PlacementEvaluation {
  const clampedIndex = Math.max(0, Math.min(insertIndex, placed.length));
  const above = clampedIndex > 0 ? placed[clampedIndex - 1]! : null;
  const below = clampedIndex < placed.length ? placed[clampedIndex]! : null;

  const isCorrect =
    (above === null || above.lat >= candidate.lat) &&
    (below === null || candidate.lat >= below.lat);

  const correctIndex = findCorrectInsertIndex(placed, candidate);
  const nextPlaced = [...placed];
  nextPlaced.splice(correctIndex, 0, candidate);

  return {
    isCorrect,
    chosenIndex: clampedIndex,
    correctIndex,
    nextPlaced,
  };
}

export function computeScore(
  records: readonly PlacementRecord[],
  mode: GameMode = 'classic'
): {
  correctCount: number;
  totalAttempts: number;
  isPerfect: boolean;
  points: number;
} {
  const correctCount = records.filter((r) => r.isCorrect).length;
  const isPerfect = records.length === CARDS_PER_DAY && correctCount === CARDS_PER_DAY;
  const basePoints = correctCount * 11 + (isPerfect ? 12 : 0);
  const points = mode === 'expert' ? basePoints * 2 : basePoints;
  return {
    correctCount,
    totalAttempts: records.length,
    isPerfect,
    points,
  };
}

export function computeSurprisingFacts(places: readonly Place[]): SurprisingFact[] {
  if (places.length < 2) return [];
  const facts: SurprisingFact[] = [];

  // 1. Closest cross-continent latitude pair (geographic trap)
  let bestPair: [Place, Place, number] | null = null;
  for (let i = 0; i < places.length; i += 1) {
    for (let j = i + 1; j < places.length; j += 1) {
      const a = places[i]!;
      const b = places[j]!;
      if (a.continent === b.continent) continue;
      const gap = Math.abs(a.lat - b.lat);
      if (!bestPair || gap < bestPair[2]) {
        bestPair = a.lat >= b.lat ? [a, b, gap] : [b, a, gap];
      }
    }
  }

  if (bestPair) {
    const [north, south, gap] = bestPair;
    const km = latitudeGapKm(north.lat, south.lat);
    const gapStr = gap.toFixed(2).replace('.', ',');
    facts.push({
      title: 'Parallèle trompeur',
      text: `${north.name} (${formatLatitude(north.lat)}) est plus au nord que ${south.name} (${formatLatitude(south.lat)}), avec seulement ${gapStr}° d’écart en latitude (~${km.toLocaleString('fr-FR')} km).`,
    });
  }

  // 2. North-South span of today's puzzle
  const sorted = [...places].sort((a, b) => b.lat - a.lat);
  const northernmost = sorted[0]!;
  const southernmost = sorted[sorted.length - 1]!;
  const totalSpanDeg = (northernmost.lat - southernmost.lat).toFixed(1).replace('.', ',');
  const totalSpanKm = latitudeGapKm(northernmost.lat, southernmost.lat);

  facts.push({
    title: 'Amplitude Nord–Sud',
    text: `De ${northernmost.name} (${formatLatitude(northernmost.lat)}) à ${southernmost.name} (${formatLatitude(southernmost.lat)}), le défi du jour couvre ${totalSpanDeg}° de latitude, soit environ ${totalSpanKm.toLocaleString('fr-FR')} km du nord au sud.`,
  });

  // 3. Closest to the Equator
  let closestEq = places[0]!;
  for (const p of places) {
    if (Math.abs(p.lat) < Math.abs(closestEq.lat)) {
      closestEq = p;
    }
  }
  const eqKm = latitudeGapKm(closestEq.lat, 0);
  facts.push({
    title: 'Au plus près de l’équateur',
    text: `${closestEq.name} (${closestEq.country}) est le lieu le plus proche de l’équateur aujourd’hui, à ${formatLatitude(closestEq.lat)} (~${eqKm.toLocaleString('fr-FR')} km de la ligne 0°).`,
  });

  return facts;
}

export function buildShareText(
  state: DailyGameState,
  siteUrl?: string
): string {
  const puzzleNum = getPuzzleNumber(state.dateKey);
  const shortDate = formatShortFrenchDate(state.dateKey);
  const mode: GameMode = state.mode === 'expert' ? 'expert' : 'classic';
  const { correctCount, isPerfect, points } = computeScore(state.records, mode);

  const squares: string[] = [];
  for (let i = 0; i < CARDS_PER_DAY; i += 1) {
    const rec = state.records[i];
    if (!rec) {
      squares.push('⬜');
    } else {
      squares.push(rec.isCorrect ? '🟩' : '🟥');
    }
  }

  const livesDisplay = '❤️'.repeat(state.livesRemaining) + '🖤'.repeat(MAX_LIVES - state.livesRemaining);
  const header =
    mode === 'expert'
      ? `🧭 Méridien #${puzzleNum} ⚡ Expert (${shortDate})`
      : `🧭 Méridien #${puzzleNum} (${shortDate})`;
  const scoreLine =
    mode === 'expert'
      ? isPerfect
        ? `Score : ${correctCount}/${CARDS_PER_DAY} · ${points} pts · Sans-faute ✨`
        : `Score : ${correctCount}/${CARDS_PER_DAY} · ${points} pts · ${livesDisplay}`
      : isPerfect
        ? `Score : ${correctCount}/${CARDS_PER_DAY} · Sans-faute ✨`
        : `Score : ${correctCount}/${CARDS_PER_DAY} · ${livesDisplay}`;

  const lines = [header, scoreLine, squares.join('')];
  if (siteUrl && siteUrl.trim().length > 0) {
    lines.push(siteUrl.trim());
  }
  return lines.join('\n');
}
