import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EventsDatasetSchema, CANONICAL_TAGS, type HistoricalEvent } from '../src/games/timeliner/types/event';
import { ALL_BUCKETS, countDistinctYears, getActiveBuckets } from '../src/games/timeliner/engine/buckets';
import { DEFAULT_PUZZLE_SIZE } from '../src/games/timeliner/engine/dailyPuzzle';

/**
 * Regex rules to detect accidental date/century leaks in event titles.
 */
const TITLE_LEAK_RULES: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  {
    label: 'année à 3 ou 4 chiffres',
    pattern: /\b\d{3,4}\b/,
  },
  {
    label: 'référence de siècle ou millénaire',
    pattern: /\b(si[eè]cle|mill[eé]naire|d[eé]cennie)\b/i,
  },
  {
    label: 'mention av./ap. J.-C.',
    pattern: /\b(av\.|ap\.)\s*j\.?-?c\.?/i,
  },
  {
    label: 'siècle en chiffres romains',
    pattern: /\b[IVXLCDM]{1,5}(?:e|er|[eè]me)\b/,
  },
  {
    label: 'décennie explicite (années XX)',
    pattern: /\bann[eé]es\s+\d{2,4}\b/i,
  },
  {
    label: 'date calendaire explicite',
    pattern:
      /\b(\d{1,2}\s+(janvier|f[eé]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[eé]cembre))\b/i,
  },
];

// Exceptions allowed when a number is part of a proper name (e.g. "Apollo 11" has 2 digits, already safe).
// Add explicit allowlist here only if a 3-digit proper noun ever appears (e.g. "Airbus A380").
const ALLOWED_TITLE_TOKENS = new Set<string>([]);

function checkTitleLeaks(event: HistoricalEvent): string[] {
  const issues: string[] = [];
  for (const rule of TITLE_LEAK_RULES) {
    const match = rule.pattern.exec(event.title);
    if (match && !ALLOWED_TITLE_TOKENS.has(match[0])) {
      issues.push(`${rule.label} (« ${match[0]} »)`);
    }
  }
  return issues;
}

function main(): void {
  const dataPath = resolve(process.cwd(), 'src/games/timeliner/data/events.json');
  const rawJson = readFileSync(dataPath, 'utf-8');
  let parsedJson: unknown;

  try {
    parsedJson = JSON.parse(rawJson);
  } catch (err) {
    console.error('❌ JSON invalide dans src/games/timeliner/data/events.json :', err);
    process.exit(1);
  }

  // 1. Zod schema validation
  const result = EventsDatasetSchema.safeParse(parsedJson);
  if (!result.success) {
    console.error('❌ Échec de validation du schéma Zod :');
    for (const issue of result.error.issues) {
      console.error(`  - [${issue.path.join('.')}] ${issue.message}`);
    }
    process.exit(1);
  }

  const events = result.data;
  const errors: string[] = [];

  // 2. Uniqueness of IDs
  const seenIds = new Set<string>();
  for (const ev of events) {
    if (seenIds.has(ev.id)) {
      errors.push(`ID en doublon : "${ev.id}"`);
    }
    seenIds.add(ev.id);
  }

  // 3. Date leak detection in titles
  for (const ev of events) {
    const leaks = checkTitleLeaks(ev);
    if (leaks.length > 0) {
      errors.push(`Fuite de date dans le titre de "${ev.id}" ("${ev.title}") : ${leaks.join(', ')}`);
    }
  }

  // 4. Coverage check across periods & themes
  const activeBuckets = getActiveBuckets(events, DEFAULT_PUZZLE_SIZE);
  const activePeriodBuckets = activeBuckets.filter(
    (b) => b.definition.kind === 'period' || b.definition.kind === 'decade',
  );
  const activeThemeBuckets = activeBuckets.filter((b) => b.definition.kind === 'theme');

  if (activePeriodBuckets.length < 4) {
    errors.push(
      `Couverture temporelle insuffisante : ${activePeriodBuckets.length} tranches actives (minimum 4 requises avec ≥ ${DEFAULT_PUZZLE_SIZE} années distinctes).`,
    );
  }

  for (const tag of CANONICAL_TAGS) {
    const tagged = events.filter((ev) => ev.tags.includes(tag));
    const distinctYears = countDistinctYears(tagged);
    if (distinctYears < DEFAULT_PUZZLE_SIZE) {
      errors.push(
        `Couverture thématique insuffisante pour "${tag}" : ${distinctYears} années distinctes (minimum ${DEFAULT_PUZZLE_SIZE}).`,
      );
    }
  }

  // Print summary
  console.log(`\n📊 Rapport de validation Timeliner (${events.length} événements)`);
  console.log(`   Années distinctes totales : ${countDistinctYears(events)}`);
  console.log(
    `   Buckets actifs (≥ ${DEFAULT_PUZZLE_SIZE} années distinctes) : ${activeBuckets.length} / ${ALL_BUCKETS.length}`,
  );
  console.log(
    `   • Périodes/décennies actives (${activePeriodBuckets.length}) : ${activePeriodBuckets
      .map((b) => `${b.definition.label} (${b.distinctYearCount})`)
      .join(', ')}`,
  );
  console.log(
    `   • Thématiques actives (${activeThemeBuckets.length}) : ${activeThemeBuckets
      .map((b) => `${b.definition.label} (${b.distinctYearCount})`)
      .join(', ')}`,
  );

  if (errors.length > 0) {
    console.error(`\n❌ ${errors.length} erreur(s) bloquante(s) détectée(s) :`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log('\n✅ Validation réussie : 0 erreur, 0 fuite de date, couverture valide.\n');
}

main();
