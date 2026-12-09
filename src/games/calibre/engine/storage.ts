import { addDaysToDateKey } from './date';
import { getScore } from './game';
import type { GameState, PlayerStats } from './types';

const STATS_KEY = 'calibre_stats_v1';
const GAME_PREFIX = 'calibre_game_v2_';
const THEME_KEY = 'calibre_theme_v1';

export type ThemeMode = 'light' | 'dark';

export function createEmptyStats(): PlayerStats {
  return {
    gamesPlayed: 0,
    gamesWon: 0,
    currentStreak: 0,
    maxStreak: 0,
    lastPlayedDate: null,
    lastCompletedDate: null,
    totalCorrect: 0,
    scoreDistribution: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage restrictions
  }
  return null;
}

export function loadSavedGame(dateKey: string): GameState | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(`${GAME_PREFIX}${dateKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (parsed && parsed.dateKey === dateKey && Array.isArray(parsed.board)) {
      return parsed;
    }
  } catch {
    // Ignore corrupted data
  }
  return null;
}

export function saveGameState(state: GameState): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(`${GAME_PREFIX}${state.dateKey}`, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function loadPlayerStats(): PlayerStats {
  const storage = getStorage();
  if (!storage) return createEmptyStats();
  try {
    const raw = storage.getItem(STATS_KEY);
    if (!raw) return createEmptyStats();
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    const empty = createEmptyStats();
    return {
      ...empty,
      ...parsed,
      scoreDistribution: {
        ...empty.scoreDistribution,
        ...(parsed.scoreDistribution ?? {}),
      },
    };
  } catch {
    return createEmptyStats();
  }
}

/**
 * Records a completed daily game into stats (idempotent per dateKey).
 */
export function recordCompletedGame(
  currentStats: PlayerStats,
  finishedState: GameState
): PlayerStats {
  if (finishedState.status === 'playing') {
    return currentStats;
  }
  if (currentStats.lastCompletedDate === finishedState.dateKey) {
    return currentStats;
  }

  const won = finishedState.status === 'won';
  const score = getScore(finishedState);

  let nextStreak = currentStats.currentStreak;
  if (won) {
    const yesterday = addDaysToDateKey(finishedState.dateKey, -1);
    if (currentStats.lastCompletedDate === yesterday && currentStats.currentStreak > 0) {
      nextStreak = currentStats.currentStreak + 1;
    } else {
      nextStreak = 1;
    }
  } else {
    nextStreak = 0;
  }

  const nextStats: PlayerStats = {
    gamesPlayed: currentStats.gamesPlayed + 1,
    gamesWon: currentStats.gamesWon + (won ? 1 : 0),
    currentStreak: nextStreak,
    maxStreak: Math.max(currentStats.maxStreak, nextStreak),
    lastPlayedDate: finishedState.dateKey,
    lastCompletedDate: finishedState.dateKey,
    totalCorrect: currentStats.totalCorrect + score,
    scoreDistribution: {
      ...currentStats.scoreDistribution,
      [score]: (currentStats.scoreDistribution[score] ?? 0) + 1,
    },
  };

  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STATS_KEY, JSON.stringify(nextStats));
    } catch {
      // Ignore quota errors
    }
  }

  return nextStats;
}

export function loadTheme(): ThemeMode {
  const storage = getStorage();
  if (!storage) return 'light';
  try {
    const val = storage.getItem(THEME_KEY);
    return val === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: ThemeMode): void {
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore
    }
  }
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}
