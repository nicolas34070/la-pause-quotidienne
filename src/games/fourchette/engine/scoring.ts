import type { GameMode, Question, QuestionResult } from './types';

export const QUESTIONS_PER_DAY = 5;
export const MAX_POINTS_PER_QUESTION = 20;
export const MIN_HIT_POINTS = 2;
export const SCORE_EXPONENT = 1.5;
export const MAX_DAILY_SCORE = QUESTIONS_PER_DAY * MAX_POINTS_PER_QUESTION;
export const EXPERT_MAX_WIDTH_RATIO = 0.3;
export const EXPERT_SCORE_MULTIPLIER = 2;

export function getMaxDailyScore(mode: GameMode = 'classic'): number {
  return mode === 'expert' ? MAX_DAILY_SCORE * EXPERT_SCORE_MULTIPLIER : MAX_DAILY_SCORE;
}

export function getMaxPointsPerQuestion(mode: GameMode = 'classic'): number {
  return mode === 'expert'
    ? MAX_POINTS_PER_QUESTION * EXPERT_SCORE_MULTIPLIER
    : MAX_POINTS_PER_QUESTION;
}

export function getMaxBracketWidth(
  minBound: number,
  maxBound: number,
  step: number,
  mode: GameMode = 'classic',
): number {
  const span = maxBound - minBound;
  if (mode !== 'expert') return span;
  const rawMax = span * EXPERT_MAX_WIDTH_RATIO;
  if (step <= 0) return rawMax;
  const precision = getStepPrecision(step);
  const steps = Math.max(1, Math.floor((rawMax + 1e-9) / step));
  return roundToPrecision(steps * step, precision);
}

/**
 * Returns the number of decimal places implied by a step value (e.g. 0.5 -> 1, 1 -> 0).
 */
export function getStepPrecision(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  const str = step.toString();
  if (str.includes('e-')) {
    const exp = Number(str.split('e-')[1]);
    return Number.isFinite(exp) ? exp : 0;
  }
  const dot = str.indexOf('.');
  return dot === -1 ? 0 : str.length - dot - 1;
}

/**
 * Rounds a number cleanly to the precision of `step`.
 */
export function roundToPrecision(value: number, precision: number): number {
  if (precision <= 0) return Math.round(value);
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Snaps an arbitrary value to the nearest valid step within [minBound, maxBound].
 */
export function snapToStep(
  value: number,
  minBound: number,
  maxBound: number,
  step: number,
): number {
  const clamped = Math.min(maxBound, Math.max(minBound, value));
  if (step <= 0) return clamped;
  const precision = getStepPrecision(step);
  const stepsFromMin = Math.round((clamped - minBound) / step);
  const snapped = minBound + stepsFromMin * step;
  return Math.min(maxBound, Math.max(minBound, roundToPrecision(snapped, precision)));
}

/**
 * Computes the initial [min, max] bracket covering the full scale [minBound, maxBound],
 * forcing the player to actively narrow their bracket to increase the potential score.
 */
export function getInitialRange(
  minBound: number,
  maxBound: number,
  step?: number,
  mode: GameMode = 'classic',
): [number, number] {
  if (mode !== 'expert') {
    return [minBound, maxBound];
  }
  const effectiveStep = step ?? 1;
  const maxWidth = getMaxBracketWidth(minBound, maxBound, effectiveStep, 'expert');
  const mid = (minBound + maxBound) / 2;
  const low = snapToStep(mid - maxWidth / 2, minBound, maxBound, effectiveStep);
  const high = snapToStep(low + maxWidth, minBound, maxBound, effectiveStep);
  return [low, high];
}

/**
 * Computes the potential score if the true answer falls inside [min, max].
 * Classic: Math.max(2, Math.round(20 * (1 - width / span) ^ 1.5)) -> 2..20 pts
 * Expert (width <= 30%): 2x multiplier -> up to 40 pts per question (max 200 pts/day)
 */
export function calculatePotentialScore(
  min: number,
  max: number,
  minBound: number,
  maxBound: number,
  mode: GameMode = 'classic',
): number {
  const mult = mode === 'expert' ? EXPERT_SCORE_MULTIPLIER : 1;
  const span = maxBound - minBound;
  if (span <= 0) return MAX_POINTS_PER_QUESTION * mult;
  const orderedMin = Math.min(min, max);
  const orderedMax = Math.max(min, max);
  const clampedMin = Math.max(minBound, Math.min(maxBound, orderedMin));
  const clampedMax = Math.max(minBound, Math.min(maxBound, orderedMax));
  const width = Math.max(0, clampedMax - clampedMin);
  const ratio = Math.min(1, Math.max(0, width / span));
  if (ratio >= 1 - 1e-9) return 0;
  const raw = Math.round(MAX_POINTS_PER_QUESTION * Math.pow(1 - ratio, SCORE_EXPONENT));
  const base = Math.max(MIN_HIT_POINTS, Math.min(MAX_POINTS_PER_QUESTION, raw));
  return base * mult;
}

/**
 * Evaluates a player's [min, max] bracket against a question.
 */
export function evaluateGuess(
  min: number,
  max: number,
  question: Pick<Question, 'id' | 'minBound' | 'maxBound' | 'answer'>,
  mode: GameMode = 'classic',
): QuestionResult {
  const orderedMin = Math.min(min, max);
  const orderedMax = Math.max(min, max);
  const span = question.maxBound - question.minBound;
  const eps = 1e-9;
  const hit = question.answer >= orderedMin - eps && question.answer <= orderedMax + eps;
  const potentialScore = calculatePotentialScore(
    orderedMin,
    orderedMax,
    question.minBound,
    question.maxBound,
    mode,
  );
  const score = hit ? potentialScore : 0;
  const widthRatio = span > 0 ? Math.max(0, Math.min(1, (orderedMax - orderedMin) / span)) : 0;

  return {
    questionId: question.id,
    min: orderedMin,
    max: orderedMax,
    answer: question.answer,
    hit,
    score,
    potentialScore,
    widthRatio,
  };
}

/**
 * Formats a numeric value in French typography with its unit.
 */
export function formatValue(value: number, unit: string, step?: number): string {
  const precision = step !== undefined ? getStepPrecision(step) : 0;
  const isInteger = Number.isInteger(value);
  const formattedNumber = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: isInteger ? 0 : Math.min(precision, 2),
    maximumFractionDigits: Math.max(precision, isInteger ? 0 : 2),
  }).format(value);

  if (!unit) return formattedNumber;
  if (unit === '°C' || unit === '°') {
    return `${formattedNumber}\u00A0${unit}`;
  }
  return `${formattedNumber}\u00A0${unit}`;
}

/**
 * Returns an emoji representing a single question result for sharing.
 */
export function getResultEmoji(result: QuestionResult): string {
  if (!result.hit) return '🟥';
  if (result.score >= 16) return '🎯';
  if (result.score >= 10) return '🟩';
  return '🟨';
}

/**
 * Builds the 1-click share text for a completed daily game.
 */
export function buildShareText(
  puzzleNumber: number,
  results: readonly QuestionResult[],
  totalScore: number,
  averageWidthPct: number,
  mode: GameMode = 'classic',
): string {
  const emojis = results.map(getResultEmoji).join('');
  const maxScore = getMaxDailyScore(mode);
  const title =
    mode === 'expert'
      ? `Fourchette #${puzzleNumber} ⚡ Expert · ${totalScore}/${maxScore} · ${emojis}`
      : `Fourchette #${puzzleNumber} · ${totalScore}/${maxScore} · ${emojis}`;
  return [title, `Largeur moyenne : ${averageWidthPct} %`].join('\n');
}

/**
 * Returns a short editorial appreciation based on total score (normalized to /100).
 */
export function getScoreVerdict(
  totalScore: number,
  mode: GameMode = 'classic',
): { title: string; subtitle: string } {
  const normalized = mode === 'expert' ? Math.round(totalScore / EXPERT_SCORE_MULTIPLIER) : totalScore;
  if (normalized >= 85) {
    return { title: 'Précision chirurgicale', subtitle: 'Un compas dans l’œil, chapeau bas.' };
  }
  if (normalized >= 65) {
    return { title: 'Très belle justesse', subtitle: 'Vous savez doser risque et intuition.' };
  }
  if (normalized >= 45) {
    return { title: 'Bon sens de la mesure', subtitle: 'Quelques ajustements et vous visez l’or.' };
  }
  if (normalized >= 20) {
    return { title: 'En échauffement', subtitle: 'Demain, élargissez… ou osez plus franc !' };
  }
  return { title: 'Hors cadre aujourd’hui', subtitle: 'C’est le charme du risque — revanche demain.' };
}
