import { z } from 'zod';

export const REGIONS = [
  'europe',
  'americas',
  'asia',
  'africa',
  'middle_east',
  'global',
] as const;

export const RegionSchema = z.enum(REGIONS);
export type Region = z.infer<typeof RegionSchema>;

export const DifficultySchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type Difficulty = z.infer<typeof DifficultySchema>;

export const CANONICAL_TAGS = [
  'geopolitics',
  'science',
  'culture',
  'art',
  'inventions',
  'society',
] as const;

export const HistoricalEventSchema = z
  .object({
    id: z
      .string()
      .min(3)
      .max(80)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'L’identifiant doit être un slug kebab-case minuscule'),
    year: z.number().int().min(-5000).max(2100),
    month: z.number().int().min(1).max(12).optional(),
    day: z.number().int().min(1).max(31).optional(),
    displayDate: z.string().min(1).max(40),
    title: z.string().min(4).max(110),
    context: z.string().min(15).max(260),
    tags: z.array(z.string().min(2).max(30)).min(1).max(5),
    region: RegionSchema,
    difficulty: DifficultySchema,
  })
  .refine((ev) => !(ev.day !== undefined && ev.month === undefined), {
    message: 'Un événement avec un jour (day) doit aussi spécifier un mois (month)',
    path: ['day'],
  });

export type HistoricalEvent = z.infer<typeof HistoricalEventSchema>;

export const EventsDatasetSchema = z.array(HistoricalEventSchema).min(1);

/**
 * Compare two events chronologically: year, then month (0 if absent), then day (0 if absent).
 */
export function compareEventsChronologically(a: HistoricalEvent, b: HistoricalEvent): number {
  if (a.year !== b.year) return a.year - b.year;
  const monthA = a.month ?? 0;
  const monthB = b.month ?? 0;
  if (monthA !== monthB) return monthA - monthB;
  const dayA = a.day ?? 0;
  const dayB = b.day ?? 0;
  return dayA - dayB;
}

/**
 * Exact date key used to guarantee no two events in the same puzzle share a date.
 */
export function getExactDateKey(event: HistoricalEvent): string {
  return `${event.year}-${event.month ?? 0}-${event.day ?? 0}`;
}
