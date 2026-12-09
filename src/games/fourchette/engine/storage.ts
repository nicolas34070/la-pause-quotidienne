import { diffDays } from './date';
import type { DailyProgress, PlayerStats, ThemeMode } from './types';

const STATS_KEY = 'fourchette:stats:v1';
const DAILY_PREFIX = 'fourchette:daily:v1:';
const THEME_KEY = 'fourchette:theme:v1';
const HELP_SEEN_KEY = 'fourchette:help-seen:v1';

export function createEmptyStats(): PlayerStats {
  return {
    gamesPlayed: 0,
    currentStreak: 0,
    maxStreak: 0,
    lastCompletedDate: null,
    bestScore: 0,
    totalScoreSum: 0,
    totalHits: 0,
    totalQuestions: 0,
    scoreDistribution: [0, 0, 0, 0, 0],
  };
}

function safeGetItem(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota or private-mode errors
  }
}

export function loadDailyProgress(dateKey: string): DailyProgress | null {
  const raw = safeGetItem(`${DAILY_PREFIX}${dateKey}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as DailyProgress;
    if (parsed && parsed.dateKey === dateKey && Array.isArray(parsed.results)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDailyProgress(progress: DailyProgress): void {
  safeSetItem(`${DAILY_PREFIX}${progress.dateKey}`, JSON.stringify(progress));
}

export function loadPlayerStats(): PlayerStats {
  const raw = safeGetItem(STATS_KEY);
  if (!raw) return createEmptyStats();
  try {
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    const empty = createEmptyStats();
    return {
      ...empty,
      ...parsed,
      scoreDistribution:
        Array.isArray(parsed.scoreDistribution) && parsed.scoreDistribution.length === 5
          ? (parsed.scoreDistribution as [number, number, number, number, number])
          : empty.scoreDistribution,
    };
  } catch {
    return createEmptyStats();
  }
}

export function savePlayerStats(stats: PlayerStats): void {
  safeSetItem(STATS_KEY, JSON.stringify(stats));
}

export function recordCompletedGame(
  currentStats: PlayerStats,
  progress: DailyProgress,
): PlayerStats {
  if (currentStats.lastCompletedDate === progress.dateKey) {
    return currentStats;
  }

  let nextStreak = 1;
  if (currentStats.lastCompletedDate) {
    const gap = diffDays(currentStats.lastCompletedDate, progress.dateKey);
    if (gap === 1) {
      nextStreak = currentStats.currentStreak + 1;
    } else if (gap <= 0) {
      nextStreak = currentStats.currentStreak;
    }
  }

  const hits = progress.results.filter((r) => r.hit).length;
  const dist: [number, number, number, number, number] = [
    ...currentStats.scoreDistribution,
  ] as [number, number, number, number, number];
  const bucketIdx = Math.min(4, Math.max(0, Math.floor((progress.totalScore - 1) / 20)));
  if (progress.totalScore === 0) {
    dist[0] += 1;
  } else {
    dist[bucketIdx]! += 1;
  }

  const updated: PlayerStats = {
    gamesPlayed: currentStats.gamesPlayed + 1,
    currentStreak: nextStreak,
    maxStreak: Math.max(currentStats.maxStreak, nextStreak),
    lastCompletedDate: progress.dateKey,
    bestScore: Math.max(currentStats.bestScore, progress.totalScore),
    totalScoreSum: currentStats.totalScoreSum + progress.totalScore,
    totalHits: currentStats.totalHits + hits,
    totalQuestions: currentStats.totalQuestions + progress.results.length,
    scoreDistribution: dist,
  };

  savePlayerStats(updated);
  return updated;
}

export function loadTheme(): ThemeMode {
  const saved = safeGetItem(THEME_KEY);
  return saved === 'dark' ? 'dark' : 'light';
}

export function saveTheme(theme: ThemeMode): void {
  safeSetItem(THEME_KEY, theme);
}

export function hasSeenHelp(): boolean {
  return safeGetItem(HELP_SEEN_KEY) === '1';
}

export function markHelpSeen(): void {
  safeSetItem(HELP_SEEN_KEY, '1');
}
