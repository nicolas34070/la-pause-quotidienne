const EPOCH_UTC_MS = Date.UTC(2026, 0, 1); // 2026-01-01 = puzzle #1
const MS_PER_DAY = 86_400_000;

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKeyToDayIndex(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    throw new Error(`Format de date invalide (attendu YYYY-MM-DD) : ${dateKey}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  return Math.floor((utcMs - EPOCH_UTC_MS) / MS_PER_DAY);
}

export function dayIndexToDateKey(dayIndex: number): string {
  const d = new Date(EPOCH_UTC_MS + dayIndex * MS_PER_DAY);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPuzzleNumber(dateKey: string): number {
  return parseDateKeyToDayIndex(dateKey) + 1;
}

export function formatFrenchDate(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export function formatShortFrenchDate(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function isConsecutiveDate(prevDateKey: string | null, currentDateKey: string): boolean {
  if (!prevDateKey) return false;
  try {
    return parseDateKeyToDayIndex(currentDateKey) - parseDateKeyToDayIndex(prevDateKey) === 1;
  } catch {
    return false;
  }
}
