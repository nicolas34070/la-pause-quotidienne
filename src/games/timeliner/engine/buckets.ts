import type { HistoricalEvent } from '../types/event';

export type BucketKind = 'period' | 'decade' | 'theme' | 'transversal';

export interface BucketDefinition {
  id: string;
  label: string;
  subtitle: string;
  kind: BucketKind;
  match: (event: HistoricalEvent) => boolean;
}

function makeDecadeBucket(startYear: number): BucketDefinition {
  const endYear = startYear + 9;
  return {
    id: `decade-${startYear}s`,
    label: `Années ${startYear}`,
    subtitle: `${startYear} – ${endYear}`,
    kind: 'decade',
    match: (ev) => ev.year >= startYear && ev.year <= endYear,
  };
}

/**
 * Canonical catalog of dynamic buckets.
 * Buckets are never stored in events.json — they are derived purely from `year` and `tags`.
 */
export const ALL_BUCKETS: readonly BucketDefinition[] = [
  // Grandes périodes historiques
  {
    id: 'period-antiquity',
    label: 'Antiquité',
    subtitle: 'Des origines à 476',
    kind: 'period',
    match: (ev) => ev.year <= 476,
  },
  {
    id: 'period-middle-ages',
    label: 'Moyen Âge',
    subtitle: '477 – 1492',
    kind: 'period',
    match: (ev) => ev.year >= 477 && ev.year <= 1492,
  },
  {
    id: 'period-early-modern',
    label: 'Époque moderne',
    subtitle: '1493 – 1789',
    kind: 'period',
    match: (ev) => ev.year >= 1493 && ev.year <= 1789,
  },
  {
    id: 'period-19th-century',
    label: 'XIXe siècle',
    subtitle: '1790 – 1899',
    kind: 'period',
    match: (ev) => ev.year >= 1790 && ev.year <= 1899,
  },

  // Décennies du XXe et XXIe siècles
  makeDecadeBucket(1900),
  makeDecadeBucket(1910),
  makeDecadeBucket(1920),
  makeDecadeBucket(1930),
  makeDecadeBucket(1940),
  makeDecadeBucket(1950),
  makeDecadeBucket(1960),
  makeDecadeBucket(1970),
  makeDecadeBucket(1980),
  makeDecadeBucket(1990),
  makeDecadeBucket(2000),
  makeDecadeBucket(2010),
  makeDecadeBucket(2020),

  // Journées thématiques basées sur les tags
  {
    id: 'theme-geopolitics',
    label: 'Géopolitique & Pouvoir',
    subtitle: 'Thématique · Traités, empires & révolutions',
    kind: 'theme',
    match: (ev) => ev.tags.includes('geopolitics'),
  },
  {
    id: 'theme-science',
    label: 'Sciences & Découvertes',
    subtitle: 'Thématique · Savoirs & percées scientifiques',
    kind: 'theme',
    match: (ev) => ev.tags.includes('science'),
  },
  {
    id: 'theme-inventions',
    label: 'Inventions & Techniques',
    subtitle: 'Thématique · Innovations qui ont changé le monde',
    kind: 'theme',
    match: (ev) => ev.tags.includes('inventions'),
  },
  {
    id: 'theme-culture',
    label: 'Culture & Idées',
    subtitle: 'Thématique · Lettres, cinéma & médias',
    kind: 'theme',
    match: (ev) => ev.tags.includes('culture'),
  },
  {
    id: 'theme-art',
    label: 'Arts & Architecture',
    subtitle: 'Thématique · Chefs-d’œuvre & mouvements',
    kind: 'theme',
    match: (ev) => ev.tags.includes('art'),
  },
  {
    id: 'theme-society',
    label: 'Société & Droits',
    subtitle: 'Thématique · Luttes sociales & transformations',
    kind: 'theme',
    match: (ev) => ev.tags.includes('society'),
  },

  // Journée transversale
  {
    id: 'transversal-all-history',
    label: 'Grande Frise',
    subtitle: 'Toutes époques confondues',
    kind: 'transversal',
    match: () => true,
  },
];

/**
 * Count how many distinct years exist in a list of events.
 */
export function countDistinctYears(events: readonly HistoricalEvent[]): number {
  return new Set(events.map((ev) => ev.year)).size;
}

/**
 * Return the primary period/decade bucket ID for a single event (for coverage reporting).
 */
export function getPrimaryEraBucketId(event: HistoricalEvent): string {
  const era = ALL_BUCKETS.find(
    (b) => (b.kind === 'period' || b.kind === 'decade') && b.match(event),
  );
  return era ? era.id : 'other';
}

export interface ActiveBucket {
  definition: BucketDefinition;
  events: HistoricalEvent[];
  distinctYearCount: number;
}

/**
 * Return all buckets that have at least `minDistinctYears` events with unique years,
 * making them eligible for daily puzzle generation.
 */
export function getActiveBuckets(
  allEvents: readonly HistoricalEvent[],
  minDistinctYears: number,
): ActiveBucket[] {
  const active: ActiveBucket[] = [];
  for (const definition of ALL_BUCKETS) {
    const matched = allEvents.filter(definition.match);
    const distinctYearCount = countDistinctYears(matched);
    if (distinctYearCount >= minDistinctYears) {
      active.push({ definition, events: matched, distinctYearCount });
    }
  }
  return active;
}
