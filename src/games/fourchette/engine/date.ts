export const EPOCH_DATE = '2026-01-01';

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/**
 * Returns the local calendar date as YYYY-MM-DD.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKeyToUtcMs(dateKey: string): number {
  const match = DATE_KEY_RE.exec(dateKey);
  if (!match) {
    throw new Error(`Format de date invalide : "${dateKey}" (attendu YYYY-MM-DD)`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Date calendaire invalide : "${dateKey}"`);
  }
  return utcMs;
}

export function diffDays(fromDateKey: string, toDateKey: string): number {
  const fromMs = parseDateKeyToUtcMs(fromDateKey);
  const toMs = parseDateKeyToUtcMs(toDateKey);
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const baseMs = parseDateKeyToUtcMs(dateKey);
  const target = new Date(baseMs + deltaDays * MS_PER_DAY);
  const year = target.getUTCFullYear();
  const month = String(target.getUTCMonth() + 1).padStart(2, '0');
  const day = String(target.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPuzzleNumber(dateKey: string): number {
  return diffDays(EPOCH_DATE, dateKey) + 1;
}

export function formatFrenchDate(dateKey: string): string {
  const utcMs = parseDateKeyToUtcMs(dateKey);
  const formatted = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(utcMs));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}
