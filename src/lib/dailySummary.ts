import type { GameId } from './games';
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

export function getDailySummaries(dateKey: string = getLocalDateKey()): Record<GameId, GameDailySummary> {
  // 1. Calibre
  const calibreSaved = loadCalibreGame(dateKey);
  const calibreStats = loadCalibreStats();
  let calibreStatus: DailyGameStatus = 'todo';
  let calibreScore: string | null = null;
  let calibreProgress: string | null = null;
  let calibrePerfect = false;

  if (calibreSaved) {
    if (calibreSaved.status !== 'playing') {
      calibreStatus = 'done';
      const s = calibreSaved.results.filter((r) => r === 'correct').length;
      calibreScore = `${s}/7`;
      calibrePerfect = s === 7;
    } else if (calibreSaved.results.length > 0) {
      calibreStatus = 'in_progress';
      calibreProgress = `${calibreSaved.results.length}/7 cartes`;
    }
  }

  // 2. Fourchette
  const fourchetteSaved = loadFourchetteGame(dateKey);
  const fourchetteStats = loadFourchetteStats();
  let fourchetteStatus: DailyGameStatus = 'todo';
  let fourchetteScore: string | null = null;
  let fourchetteProgress: string | null = null;
  let fourchettePerfect = false;

  if (fourchetteSaved) {
    const fMode = fourchetteSaved.mode === 'expert' ? 'expert' : 'classic';
    const fMax = getMaxDailyScore(fMode);
    if (fourchetteSaved.completed) {
      fourchetteStatus = 'done';
      fourchetteScore = `${fourchetteSaved.totalScore}/${fMax}`;
      fourchettePerfect = fourchetteSaved.totalScore >= fMax * 0.9;
    } else if (fourchetteSaved.results.length > 0) {
      fourchetteStatus = 'in_progress';
      fourchetteProgress = `${fourchetteSaved.results.length}/${QUESTIONS_PER_DAY} questions`;
    }
  }

  // 3. Méridien
  const meridienSaved = loadMeridienGame(dateKey);
  const meridienStats = loadMeridienStats();
  let meridienStatus: DailyGameStatus = 'todo';
  let meridienScore: string | null = null;
  let meridienProgress: string | null = null;
  let meridienPerfect = false;

  if (meridienSaved) {
    if (meridienSaved.status !== 'playing') {
      meridienStatus = 'done';
      const info = computeMeridienScore(meridienSaved.records);
      meridienScore = `${info.correctCount}/${MERIDIEN_CARDS}`;
      meridienPerfect = info.isPerfect;
    } else if (meridienSaved.records.length > 0) {
      meridienStatus = 'in_progress';
      meridienProgress = `${meridienSaved.records.length}/${MERIDIEN_CARDS} lieux`;
    }
  }

  // 4. Timeliner
  const timelinerSaved = loadTimelinerGame(dateKey);
  const timelinerStats = loadTimelinerStats();
  let timelinerStatus: DailyGameStatus = 'todo';
  let timelinerScore: string | null = null;
  let timelinerProgress: string | null = null;
  let timelinerPerfect = false;

  if (timelinerSaved) {
    if (timelinerSaved.completed) {
      timelinerStatus = 'done';
      const correct = timelinerSaved.results.filter(Boolean).length;
      const total = timelinerSaved.results.length || 6;
      timelinerScore = `${correct}/${total}`;
      timelinerPerfect = correct === total;
    } else if (timelinerSaved.currentIndex > 0) {
      timelinerStatus = 'in_progress';
      timelinerProgress = `${timelinerSaved.currentIndex}/6 cartes`;
    }
  }

  return {
    calibre: {
      id: 'calibre',
      status: calibreStatus,
      scoreLabel: calibreScore,
      progressLabel: calibreProgress,
      streak: calibreStats.currentStreak,
      perfect: calibrePerfect,
      isExpert: calibreSaved?.mode === 'expert',
    },
    fourchette: {
      id: 'fourchette',
      status: fourchetteStatus,
      scoreLabel: fourchetteScore,
      progressLabel: fourchetteProgress,
      streak: fourchetteStats.currentStreak,
      perfect: fourchettePerfect,
      isExpert: fourchetteSaved?.mode === 'expert',
    },
    meridien: {
      id: 'meridien',
      status: meridienStatus,
      scoreLabel: meridienScore,
      progressLabel: meridienProgress,
      streak: meridienStats.currentStreak,
      perfect: meridienPerfect,
      isExpert: meridienSaved?.mode === 'expert',
    },
    timeliner: {
      id: 'timeliner',
      status: timelinerStatus,
      scoreLabel: timelinerScore,
      progressLabel: timelinerProgress,
      streak: timelinerStats.currentStreak,
      perfect: timelinerPerfect,
      isExpert: timelinerSaved?.mode === 'expert',
    },
  };
}
