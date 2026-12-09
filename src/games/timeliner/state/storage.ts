import { dateStringToDayIndex } from '../engine/dateUtils';
import {
  computeScorePoints,
  type DailyPuzzle,
  type GameMode,
  type PlacedCard,
} from '../engine/dailyPuzzle';

export interface SavedDailyState {
  dateString: string;
  puzzleNumber: number;
  bucketId: string;
  mode: GameMode;
  placedIds: Array<{ id: string; status: PlacedCard['status'] }>;
  results: boolean[];
  currentIndex: number;
  completed: boolean;
  points: number;
}

export interface PlayerStats {
  gamesPlayed: number;
  perfectGames: number;
  totalCorrect: number;
  totalAttempts: number;
  totalPoints: number;
  bestPoints: number;
  currentStreak: number;
  maxStreak: number;
  lastCompletedDate: string | null;
  scoreDistribution: Record<number, number>;
}

const GAME_PREFIX = 'timeliner:game:v1:';
const STATS_KEY = 'timeliner:stats:v1';
const THEME_KEY = 'timeliner:theme:v1';

export type ThemeMode = 'light' | 'dark';

export function loadTheme(): ThemeMode {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function createEmptyStats(): PlayerStats {
  return {
    gamesPlayed: 0,
    perfectGames: 0,
    totalCorrect: 0,
    totalAttempts: 0,
    totalPoints: 0,
    bestPoints: 0,
    currentStreak: 0,
    maxStreak: 0,
    lastCompletedDate: null,
    scoreDistribution: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
  };
}

export function loadDailyState(dateString: string): SavedDailyState | null {
  try {
    const raw = localStorage.getItem(`${GAME_PREFIX}${dateString}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedDailyState>;
    if (parsed.dateString !== dateString || !Array.isArray(parsed.placedIds)) {
      return null;
    }
    const mode: GameMode = parsed.mode === 'expert' ? 'expert' : 'classic';
    const results = Array.isArray(parsed.results) ? parsed.results : [];
    const fallbackPoints = parsed.completed
      ? computeScorePoints(mode, results.filter(Boolean).length, results.length).totalPoints
      : 0;

    return {
      dateString: parsed.dateString,
      puzzleNumber: parsed.puzzleNumber ?? 1,
      bucketId: parsed.bucketId ?? '',
      mode,
      placedIds: parsed.placedIds,
      results,
      currentIndex: parsed.currentIndex ?? 0,
      completed: Boolean(parsed.completed),
      points: typeof parsed.points === 'number' ? parsed.points : fallbackPoints,
    };
  } catch {
    return null;
  }
}

export function saveDailyState(state: SavedDailyState): void {
  try {
    localStorage.setItem(`${GAME_PREFIX}${state.dateString}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private mode
  }
}

export function loadStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return createEmptyStats();
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      ...createEmptyStats(),
      ...parsed,
      scoreDistribution: {
        ...createEmptyStats().scoreDistribution,
        ...(parsed.scoreDistribution ?? {}),
      },
    };
  } catch {
    return createEmptyStats();
  }
}

export function recordCompletedGame(
  dateString: string,
  correctCount: number,
  totalCards: number,
  points: number,
): PlayerStats {
  const stats = loadStats();
  if (stats.lastCompletedDate === dateString) {
    return stats;
  }

  const isConsecutive =
    stats.lastCompletedDate !== null &&
    dateStringToDayIndex(dateString) - dateStringToDayIndex(stats.lastCompletedDate) === 1;

  const nextStreak = isConsecutive ? stats.currentStreak + 1 : 1;
  const updated: PlayerStats = {
    gamesPlayed: stats.gamesPlayed + 1,
    perfectGames: stats.perfectGames + (correctCount === totalCards ? 1 : 0),
    totalCorrect: stats.totalCorrect + correctCount,
    totalAttempts: stats.totalAttempts + totalCards,
    totalPoints: stats.totalPoints + points,
    bestPoints: Math.max(stats.bestPoints, points),
    currentStreak: nextStreak,
    maxStreak: Math.max(stats.maxStreak, nextStreak),
    lastCompletedDate: dateString,
    scoreDistribution: {
      ...stats.scoreDistribution,
      [correctCount]: (stats.scoreDistribution[correctCount] ?? 0) + 1,
    },
  };

  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export function hydrateTimeline(
  puzzle: DailyPuzzle,
  saved: SavedDailyState,
): PlacedCard[] | null {
  const byId = new Map(puzzle.allEvents.map((ev) => [ev.id, ev]));
  const timeline: PlacedCard[] = [];
  for (const item of saved.placedIds) {
    const ev = byId.get(item.id);
    if (!ev) return null;
    timeline.push({ event: ev, status: item.status });
  }
  return timeline;
}

export function formatPoints(points: number): string {
  return new Intl.NumberFormat('fr-FR').format(points);
}

export function buildShareText(
  puzzle: DailyPuzzle,
  results: readonly boolean[],
  mode: GameMode,
  points: number,
  shareUrl?: string,
): string {
  const emojis = results.map((ok) => (ok ? '🟩' : '🟥')).join('');
  const score = results.filter(Boolean).length;
  const total = results.length;
  const modeLabel = mode === 'expert' ? 'Expert ×2' : 'Classique';
  const lines = [
    `Timeliner #${puzzle.puzzleNumber} · ${puzzle.bucket.label} [${modeLabel}]`,
    `${emojis} (${score}/${total} · ${formatPoints(points)} pts)`,
  ];
  if (shareUrl && !shareUrl.includes('localhost') && !shareUrl.includes('127.0.0.1')) {
    lines.push(shareUrl);
  }
  return lines.join('\n');
}
