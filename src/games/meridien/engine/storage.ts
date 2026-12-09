import { isConsecutiveDate } from './date';
import { computeScore, type DailyGameState } from './game';

export interface HistoryEntry {
  dateKey: string;
  correctCount: number;
  won: boolean;
  perfect: boolean;
}

export interface PlayerStats {
  gamesPlayed: number;
  gamesWon: number;
  perfectGames: number;
  currentStreak: number;
  maxStreak: number;
  lastCompletedDate: string | null;
  history: HistoryEntry[];
}

export type ThemeMode = 'light' | 'dark';

const GAME_STORAGE_KEY = 'meridien:game:v1';
const STATS_STORAGE_KEY = 'meridien:stats:v1';
const THEME_STORAGE_KEY = 'meridien:theme:v1';

export function createEmptyStats(): PlayerStats {
  return {
    gamesPlayed: 0,
    gamesWon: 0,
    perfectGames: 0,
    currentStreak: 0,
    maxStreak: 0,
    lastCompletedDate: null,
    history: [],
  };
}

export function loadDailyGameState(dateKey: string): DailyGameState | null {
  try {
    const raw = localStorage.getItem(GAME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailyGameState;
    if (parsed && parsed.dateKey === dateKey && Array.isArray(parsed.placedIds)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDailyGameState(state: DailyGameState): void {
  try {
    localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function loadPlayerStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return createEmptyStats();
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      gamesPlayed: typeof parsed.gamesPlayed === 'number' ? parsed.gamesPlayed : 0,
      gamesWon: typeof parsed.gamesWon === 'number' ? parsed.gamesWon : 0,
      perfectGames: typeof parsed.perfectGames === 'number' ? parsed.perfectGames : 0,
      currentStreak: typeof parsed.currentStreak === 'number' ? parsed.currentStreak : 0,
      maxStreak: typeof parsed.maxStreak === 'number' ? parsed.maxStreak : 0,
      lastCompletedDate: typeof parsed.lastCompletedDate === 'string' ? parsed.lastCompletedDate : null,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return createEmptyStats();
  }
}

export function recordCompletedGame(stats: PlayerStats, state: DailyGameState): PlayerStats {
  if (state.status === 'playing') return stats;
  if (stats.history.some((entry) => entry.dateKey === state.dateKey)) {
    return stats;
  }

  const won = state.status === 'won';
  const { correctCount, isPerfect } = computeScore(state.records);

  const nextStreak = won
    ? isConsecutiveDate(stats.lastCompletedDate, state.dateKey)
      ? stats.currentStreak + 1
      : 1
    : 0;

  const updated: PlayerStats = {
    gamesPlayed: stats.gamesPlayed + 1,
    gamesWon: stats.gamesWon + (won ? 1 : 0),
    perfectGames: stats.perfectGames + (isPerfect ? 1 : 0),
    currentStreak: nextStreak,
    maxStreak: Math.max(stats.maxStreak, nextStreak),
    lastCompletedDate: state.dateKey,
    history: [
      {
        dateKey: state.dateKey,
        correctCount,
        won,
        perfect: isPerfect,
      },
      ...stats.history,
    ].slice(0, 60),
  };

  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }

  return updated;
}

export function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
}
