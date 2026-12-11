import { GAMES, type GameId } from './games';
import {
  fetchTodayServerScores,
  loadCachedServerTodayScores,
  submitScore,
} from './leaderboard';
import { getLocalDateKey } from '../games/calibre/engine/date';
import { loadPlayerStats as loadCalibreStats, loadSavedGame as loadCalibreGame } from '../games/calibre/engine/storage';
import { loadDailyProgress as loadFourchetteGame, loadPlayerStats as loadFourchetteStats } from '../games/fourchette/engine/storage';
import { getMaxDailyScore, QUESTIONS_PER_DAY } from '../games/fourchette/engine/scoring';
import { loadDailyGameState as loadMeridienGame, loadPlayerStats as loadMeridienStats } from '../games/meridien/engine/storage';
import { CARDS_PER_DAY as MERIDIEN_CARDS, computeScore as computeMeridienScore } from '../games/meridien/engine/game';
import { loadDailyState as loadTimelinerGame, loadStats as loadTimelinerStats } from '../games/timeliner/state/storage';

export type DailyGameStatus = 'todo' | 'in_progress' | 'done';

export interface GameDailySummary {
  id: GameId;
  status: DailyGameStatus;
  scoreLabel: string | null;
  progressLabel: string | null;
  points: number;
  maxPoints: number;
  streak: number;
  perfect: boolean;
  isExpert: boolean;
}

export function formatTodayLabel(dateKey: string = getLocalDateKey()): string {
  const parts = dateKey.split('-').map(Number);
  const year = parts[0] ?? 2026;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const date = new Date(year, month, day);
  const raw = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function getDailySummaries(
  dateKey: string = getLocalDateKey(),
): Record<GameId, GameDailySummary> {
  // 1. Calibre (7 cards -> 100 pts classic / 200 pts expert)
  const calibreSaved = loadCalibreGame(dateKey);
  const calibreStats = loadCalibreStats();
  const calibreExpert = calibreSaved?.mode === 'expert';
  let calibreStatus: DailyGameStatus = 'todo';
  let calibreScore: string | null = null;
  let calibreProgress: string | null = null;
  let calibrePoints = 0;
  let calibrePerfect = false;

  if (calibreSaved) {
    if (calibreSaved.status !== 'playing') {
      calibreStatus = 'done';
      const correct = calibreSaved.results.filter((r) => r === 'correct').length;
      calibreScore = `${correct}/7`;
      calibrePerfect = calibreSaved.status === 'won' && correct === 7;
      const base = Math.round((correct / 7) * 90) + (calibrePerfect ? 10 : 0);
      calibrePoints = calibreExpert ? base * 2 : base;
    } else if (calibreSaved.results.length > 0) {
      calibreStatus = 'in_progress';
      calibreProgress = `${calibreSaved.results.length}/7 cartes`;
    }
  }

  // 2. Fourchette (5 questions -> 100 pts classic / 200 pts expert)
  const fourchetteSaved = loadFourchetteGame(dateKey);
  const fourchetteStats = loadFourchetteStats();
  const fourchetteExpert = fourchetteSaved?.mode === 'expert';
  const fourchetteMax = getMaxDailyScore(fourchetteExpert ? 'expert' : 'classic');
  let fourchetteStatus: DailyGameStatus = 'todo';
  let fourchetteScore: string | null = null;
  let fourchetteProgress: string | null = null;
  let fourchettePoints = 0;
  let fourchettePerfect = false;

  if (fourchetteSaved) {
    if (fourchetteSaved.completed) {
      fourchetteStatus = 'done';
      fourchetteScore = `${fourchetteSaved.totalScore}/${fourchetteMax}`;
      fourchettePoints = fourchetteSaved.totalScore;
      fourchettePerfect = fourchetteSaved.totalScore >= fourchetteMax * 0.9;
    } else if (fourchetteSaved.results.length > 0) {
      fourchetteStatus = 'in_progress';
      fourchetteProgress = `${fourchetteSaved.results.length}/${QUESTIONS_PER_DAY} questions`;
    }
  }

  // 3. Méridien (8 places -> 100 pts classic / 200 pts expert)
  const meridienSaved = loadMeridienGame(dateKey);
  const meridienStats = loadMeridienStats();
  const meridienExpert = meridienSaved?.mode === 'expert';
  let meridienStatus: DailyGameStatus = 'todo';
  let meridienScore: string | null = null;
  let meridienProgress: string | null = null;
  let meridienPoints = 0;
  let meridienPerfect = false;

  if (meridienSaved) {
    if (meridienSaved.status !== 'playing') {
      meridienStatus = 'done';
      const info = computeMeridienScore(
        meridienSaved.records,
        meridienExpert ? 'expert' : 'classic',
      );
      meridienScore = `${info.correctCount}/${MERIDIEN_CARDS}`;
      meridienPoints = info.points;
      meridienPerfect = info.isPerfect;
    } else if (meridienSaved.records.length > 0) {
      meridienStatus = 'in_progress';
      meridienProgress = `${meridienSaved.records.length}/${MERIDIEN_CARDS} lieux`;
    }
  }

  // 4. Timeliner (6 cards -> 100 pts classic / 200 pts expert)
  const timelinerSaved = loadTimelinerGame(dateKey);
  const timelinerStats = loadTimelinerStats();
  const timelinerExpert = timelinerSaved?.mode === 'expert';
  let timelinerStatus: DailyGameStatus = 'todo';
  let timelinerScore: string | null = null;
  let timelinerProgress: string | null = null;
  let timelinerPoints = 0;
  let timelinerPerfect = false;

  if (timelinerSaved) {
    if (timelinerSaved.completed) {
      timelinerStatus = 'done';
      const correct = timelinerSaved.results.filter(Boolean).length;
      const total = timelinerSaved.results.length || 6;
      timelinerScore = `${correct}/${total}`;
      timelinerPerfect = correct === total;
      const base = correct * 15 + (timelinerPerfect ? 10 : 0);
      timelinerPoints = timelinerExpert ? base * 2 : base;
    } else if (timelinerSaved.currentIndex > 0) {
      timelinerStatus = 'in_progress';
      timelinerProgress = `${timelinerSaved.currentIndex}/6 cartes`;
    }
  }

  const serverToday = loadCachedServerTodayScores(dateKey);

  const rawSummaries: Record<GameId, GameDailySummary> = {
    calibre: {
      id: 'calibre',
      status: calibreStatus,
      scoreLabel: calibreScore,
      progressLabel: calibreProgress,
      points: calibrePoints,
      maxPoints: calibreExpert ? 200 : 100,
      streak: calibreStats.currentStreak,
      perfect: calibrePerfect,
      isExpert: calibreExpert,
    },
    fourchette: {
      id: 'fourchette',
      status: fourchetteStatus,
      scoreLabel: fourchetteScore,
      progressLabel: fourchetteProgress,
      points: fourchettePoints,
      maxPoints: fourchetteMax,
      streak: fourchetteStats.currentStreak,
      perfect: fourchettePerfect,
      isExpert: fourchetteExpert,
    },
    meridien: {
      id: 'meridien',
      status: meridienStatus,
      scoreLabel: meridienScore,
      progressLabel: meridienProgress,
      points: meridienPoints,
      maxPoints: meridienExpert ? 200 : 100,
      streak: meridienStats.currentStreak,
      perfect: meridienPerfect,
      isExpert: meridienExpert,
    },
    timeliner: {
      id: 'timeliner',
      status: timelinerStatus,
      scoreLabel: timelinerScore,
      progressLabel: timelinerProgress,
      points: timelinerPoints,
      maxPoints: timelinerExpert ? 200 : 100,
      streak: timelinerStats.currentStreak,
      perfect: timelinerPerfect,
      isExpert: timelinerExpert,
    },
  };

  // Merge server-synced scores for today (useful when recovering a profile on another device)
  for (const g of GAMES) {
    const local = rawSummaries[g.id];
    const remote = serverToday[g.id];
    if (local.status !== 'done' && remote) {
      rawSummaries[g.id] = {
        ...local,
        status: 'done',
        scoreLabel: remote.rawScore || `${remote.points} pts`,
        progressLabel: null,
        points: remote.points,
        maxPoints: remote.mode === 'expert' ? 200 : 100,
        perfect: remote.perfect,
        isExpert: remote.mode === 'expert',
      };
    }
  }

  return rawSummaries;
}

export function getGlobalDailyTotals(dateKey: string = getLocalDateKey()): {
  totalPoints: number;
  maxPoints: number;
  completedCount: number;
  hasAnyExpert: boolean;
} {
  const summaries = getDailySummaries(dateKey);
  let totalPoints = 0;
  let maxPoints = 0;
  let completedCount = 0;
  let hasAnyExpert = false;

  for (const g of GAMES) {
    const s = summaries[g.id];
    if (s.status === 'done') {
      totalPoints += s.points;
      completedCount += 1;
    }
    if (s.isExpert) hasAnyExpert = true;
    maxPoints += s.maxPoints;
  }

  return { totalPoints, maxPoints, completedCount, hasAnyExpert };
}

export function buildGlobalShareText(
  dateKey: string = getLocalDateKey(),
  siteUrl?: string,
): string {
  const summaries = getDailySummaries(dateKey);
  const totals = getGlobalDailyTotals(dateKey);
  const parts = dateKey.split('-').map(Number);
  const dateObj = new Date(parts[0] ?? 2026, (parts[1] ?? 1) - 1, parts[2] ?? 1);
  const shortDate = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
  }).format(dateObj);

  const lines: string[] = [
    `☕ La pause quotidienne · ${shortDate} — ${totals.totalPoints} pts (${totals.completedCount}/4)`,
  ];

  for (const g of GAMES) {
    const s = summaries[g.id];
    if (s.status === 'done') {
      const tag = s.isExpert ? ' ⚡' : '';
      lines.push(`• ${g.name}${tag} : ${s.points} pts (${s.scoreLabel})`);
    } else {
      lines.push(`• ${g.name} : —`);
    }
  }

  const cleanUrl = siteUrl?.trim().replace(/\/+$/, '');
  if (cleanUrl) lines.push(cleanUrl);
  return lines.join('\n');
}

export interface GlobalStats {
  currentFullStreak: number;
  bestFullStreak: number;
  totalFullDays: number;
  bestDailyPoints: number;
  lastFullDateKey: string | null;
}

const GLOBAL_STATS_KEY = 'lpq:global-stats:v1';

function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) - 1));
  return dt.toISOString().slice(0, 10);
}

export function loadGlobalStats(): GlobalStats {
  const fallback: GlobalStats = {
    currentFullStreak: 0,
    bestFullStreak: 0,
    totalFullDays: 0,
    bestDailyPoints: 0,
    lastFullDateKey: null,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(GLOBAL_STATS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GlobalStats>;
    return {
      currentFullStreak: Number(parsed.currentFullStreak ?? 0),
      bestFullStreak: Number(parsed.bestFullStreak ?? 0),
      totalFullDays: Number(parsed.totalFullDays ?? 0),
      bestDailyPoints: Number(parsed.bestDailyPoints ?? 0),
      lastFullDateKey: typeof parsed.lastFullDateKey === 'string' ? parsed.lastFullDateKey : null,
    };
  } catch {
    return fallback;
  }
}

export function syncGlobalStats(dateKey: string = getLocalDateKey()): GlobalStats {
  const current = loadGlobalStats();
  const totals = getGlobalDailyTotals(dateKey);
  const next: GlobalStats = { ...current };
  let changed = false;

  if (totals.totalPoints > next.bestDailyPoints) {
    next.bestDailyPoints = totals.totalPoints;
    changed = true;
  }

  const yesterday = getPreviousDateKey(dateKey);
  if (
    next.lastFullDateKey &&
    next.lastFullDateKey !== dateKey &&
    next.lastFullDateKey !== yesterday &&
    next.currentFullStreak > 0
  ) {
    next.currentFullStreak = 0;
    changed = true;
  }

  if (totals.completedCount === GAMES.length && next.lastFullDateKey !== dateKey) {
    const isConsecutive = next.lastFullDateKey === yesterday;
    next.currentFullStreak = isConsecutive ? next.currentFullStreak + 1 : 1;
    next.bestFullStreak = Math.max(next.bestFullStreak, next.currentFullStreak);
    next.totalFullDays += 1;
    next.lastFullDateKey = dateKey;
    changed = true;
  }

  if (changed && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GLOBAL_STATS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  return next;
}

export async function syncTodayScoresToServer(
  dateKey: string = getLocalDateKey(),
): Promise<void> {
  syncGlobalStats(dateKey);
  const summaries = getDailySummaries(dateKey);
  for (const g of GAMES) {
    const s = summaries[g.id];
    if (s.status === 'done') {
      await submitScore({
        dateKey,
        gameId: g.id,
        mode: s.isExpert ? 'expert' : 'classic',
        points: s.points,
        rawScore: s.scoreLabel ?? '',
        perfect: s.perfect,
      });
    }
  }
}

export async function pullTodayScoresFromServer(
  dateKey: string = getLocalDateKey(),
): Promise<void> {
  await fetchTodayServerScores(dateKey);
  syncGlobalStats(dateKey);
}
