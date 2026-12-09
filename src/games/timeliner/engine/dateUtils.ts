/**
 * Deterministic local calendar date utilities (YYYY-MM-DD <-> dayIndex).
 * Uses UTC arithmetic on parsed calendar components so DST transitions never shift day indices.
 */

export const EPOCH_DATE = '2026-01-01';
const MS_PER_DAY = 86_400_000;
const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDateToUtcMs(dateString: string): number {
  const match = DATE_REGEX.exec(dateString);
  if (!match) {
    throw new Error(`Format de date invalide (attendu YYYY-MM-DD) : "${dateString}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Date calendaire invalide : "${dateString}"`);
  }
  return ms;
}

const EPOCH_MS = parseDateToUtcMs(EPOCH_DATE);

/**
 * Convert a local YYYY-MM-DD string into an integer dayIndex relative to EPOCH_DATE.
 */
export function dateStringToDayIndex(dateString: string): number {
  const ms = parseDateToUtcMs(dateString);
  return Math.round((ms - EPOCH_MS) / MS_PER_DAY);
}

/**
 * Convert a dayIndex relative to EPOCH_DATE back into a YYYY-MM-DD string.
 */
export function dayIndexToDateString(dayIndex: number): string {
  const d = new Date(EPOCH_MS + dayIndex * MS_PER_DAY);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Format a JS Date object using the player's local calendar date as YYYY-MM-DD.
 */
export function formatLocalDate(date: Date = new Date()): string {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Format a YYYY-MM-DD string into a readable French date (e.g. "4 décembre 2026").
 */
export function formatDisplayCalendarDate(dateString: string): string {
  const ms = parseDateToUtcMs(dateString);
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(ms));
}

/**
 * Euclidean modulo that always returns a value in [0, modulus - 1].
 */
export function positiveMod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

export interface NextDayCountdown {
  countdown: string;
  nextDayReady: boolean;
}

/**
 * Compute the remaining HH:MM:SS countdown until the next local midnight,
 * or signal that the next day's puzzle is already available.
 */
export function getCountdownToNextDay(
  puzzleDateString: string,
  now: Date = new Date(),
): NextDayCountdown {
  if (formatLocalDate(now) !== puzzleDateString) {
    return { countdown: '00:00:00', nextDayReady: true };
  }
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const diffSec = Math.max(0, Math.floor((tomorrow.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  return { countdown: `${h}:${m}:${s}`, nextDayReady: false };
}
