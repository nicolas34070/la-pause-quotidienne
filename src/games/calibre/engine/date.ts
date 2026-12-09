export const EPOCH_DATE_KEY = '2026-01-01';

const MS_PER_DAY = 86_400_000;

const FRENCH_MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const;

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    throw new Error(`Format de date invalide (attendu YYYY-MM-DD) : "${dateKey}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return { year, month, day };
}

export function dayIndexFromDateKey(dateKey: string): number {
  const { year, month, day } = parseDateKey(dateKey);
  const utcMs = Date.UTC(year, month - 1, day);
  return Math.floor(utcMs / MS_PER_DAY);
}

export function dateKeyFromDayIndex(dayIndex: number): string {
  const d = new Date(dayIndex * MS_PER_DAY);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  return dateKeyFromDayIndex(dayIndexFromDateKey(dateKey) + deltaDays);
}

const EPOCH_DAY_INDEX = dayIndexFromDateKey(EPOCH_DATE_KEY);

export function getDayNumber(dateKey: string): number {
  return dayIndexFromDateKey(dateKey) - EPOCH_DAY_INDEX + 1;
}

export function formatFrenchDate(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  const monthName = FRENCH_MONTHS[month - 1] ?? '';
  const dayLabel = day === 1 ? '1er' : String(day);
  return `${dayLabel} ${monthName} ${year}`;
}
