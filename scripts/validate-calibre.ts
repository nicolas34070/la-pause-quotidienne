import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const DIMENSION_IDS = [
  'mass',
  'length',
  'speed',
  'duration',
  'distance',
  'area',
  'temperature',
] as const;

const MIN_TOTAL_ITEMS = 800;
const MIN_PER_DIMENSION = 70;

/**
 * Allowed proper-noun tokens containing digits that are NOT numeric measurement leaks.
 */
const ALLOWED_PROPER_NOUN_PATTERNS: RegExp[] = [
  /\bAirbus A3\d{2}\b/gi,
  /\bBoeing 7\d{2}\b/gi,
  /\bConcorde\b/gi,
  /\bFormule 1\b/gi,
  /\bF1\b/g,
  /\bCitroën 2CV\b/gi,
  /\b2CV\b/gi,
  /\bFiat 500\b/gi,
  /\bRenault 5\b/gi,
  /\bPorsche 911\b/gi,
  /\bApollo 11\b/gi,
  /\bVoyager 1\b/gi,
  /\bAriane [56]\b/gi,
  /\bFalcon 9\b/gi,
  /\bSaturn V\b/gi,
  /\bA[0-6]\b/g, // paper formats like A4, A3, A5
  /\bK2\b/g,
  /\bTGV\b/g,
  /\b4x4\b/gi,
  /\b3D\b/gi,
];

/**
 * Checks whether a label leaks a numeric value or explicit measurement unit.
 */
function detectNumericLeak(label: string): string | null {
  let scrubbed = label;
  for (const pattern of ALLOWED_PROPER_NOUN_PATTERNS) {
    scrubbed = scrubbed.replace(pattern, '');
  }

  // Any remaining digit in label is treated as a potential numeric leak
  const digitMatch = scrubbed.match(/\d+/);
  if (digitMatch) {
    return `Contient un nombre suspect (« ${digitMatch[0]} »)`;
  }

  // Explicit unit abbreviations or degree symbols in label
  const unitMatch = scrubbed.match(
    /(°C|km\/h|m\/s|m²|km²|\bkg\b|\bcm\b|\bmm\b|\bkm\b|\bha\b|\btonnes?\b|\bgrammes?\b|\bmètres?\b|\bkilomètres?\b|\bhectares?\b|\bdegrés?\b)/i
  );
  if (unitMatch) {
    return `Contient une unité explicite (« ${unitMatch[0]} »)`;
  }

  return null;
}

const ItemSchema = z.object({
  id: z
    .string()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'ID doit être en minuscules alphanumériques avec tirets'),
  dimension: z.enum(DIMENSION_IDS),
  label: z.string().trim().min(2).max(90),
  subtitle: z.string().trim().min(2).max(110),
  value: z.number().finite(),
  displayValue: z.string().trim().min(1).max(40),
  sourceNote: z.string().trim().min(12).max(260),
});

const DatasetSchema = z.array(ItemSchema).min(MIN_TOTAL_ITEMS);

function normalizeLabel(label: string): string {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(un|une|le|la|les|l'|des|du|de la|de l')\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function main(): void {
  const dataPath = resolve(process.cwd(), 'src/games/calibre/data/items.json');
  const raw = readFileSync(dataPath, 'utf-8');
  const parsedJson: unknown = JSON.parse(raw);

  const result = DatasetSchema.safeParse(parsedJson);
  if (!result.success) {
    console.error('❌ Échec de validation du schéma Zod pour src/games/calibre/data/items.json :');
    for (const issue of result.error.issues.slice(0, 20)) {
      console.error(`  - [${issue.path.join('.')}] ${issue.message}`);
    }
    if (result.error.issues.length > 20) {
      console.error(`  ... et ${result.error.issues.length - 20} autres erreurs.`);
    }
    process.exit(1);
  }

  const items = result.data;
  const errors: string[] = [];

  const seenIds = new Set<string>();
  const seenLabelsPerDimension = new Map<string, Set<string>>();
  const counts: Record<string, number> = Object.fromEntries(DIMENSION_IDS.map((d) => [d, 0]));

  for (const item of items) {
    counts[item.dimension] = (counts[item.dimension] ?? 0) + 1;

    // 1. Unique ID
    if (seenIds.has(item.id)) {
      errors.push(`ID en doublon : "${item.id}"`);
    }
    seenIds.add(item.id);

    // 2. ID prefix matches dimension
    if (!item.id.startsWith(`${item.dimension}-`)) {
      errors.push(`L'ID "${item.id}" doit commencer par "${item.dimension}-"`);
    }

    // 3. Unique normalized label within dimension
    const dimLabels = seenLabelsPerDimension.get(item.dimension) ?? new Set<string>();
    const normLabel = normalizeLabel(item.label);
    if (dimLabels.has(normLabel)) {
      errors.push(`Label en doublon dans "${item.dimension}" : "${item.label}" (${item.id})`);
    }
    dimLabels.add(normLabel);
    seenLabelsPerDimension.set(item.dimension, dimLabels);

    // 4. Value bounds check
    if (item.dimension === 'temperature') {
      if (item.value < -273.15) {
        errors.push(`Température sous le zéro absolu pour "${item.id}" : ${item.value}`);
      }
    } else if (item.value <= 0) {
      errors.push(`Valeur non strictement positive pour "${item.id}" : ${item.value}`);
    }

    // 5. Numeric leak check in label
    const leak = detectNumericLeak(item.label);
    if (leak) {
      errors.push(`Fuite potentielle dans le label de "${item.id}" ("${item.label}") : ${leak}`);
    }
  }

  // 6. Dimension coverage check
  for (const dim of DIMENSION_IDS) {
    const count = counts[dim] ?? 0;
    if (count < MIN_PER_DIMENSION) {
      errors.push(
        `Dimension "${dim}" insuffisante : ${count} entrées (minimum requis : ${MIN_PER_DIMENSION})`
      );
    }
  }

  if (errors.length > 0) {
    console.error(`❌ Validation échouée (${errors.length} erreur(s)) :`);
    for (const err of errors.slice(0, 30)) {
      console.error(`  - ${err}`);
    }
    if (errors.length > 30) {
      console.error(`  ... et ${errors.length - 30} autres erreurs.`);
    }
    process.exit(1);
  }

  console.log(`✅ Validation réussie : ${items.length} entrées vérifiées dans src/games/calibre/data/items.json`);
  for (const dim of DIMENSION_IDS) {
    console.log(`   - ${dim.padEnd(12)} : ${counts[dim]} entrées`);
  }
}

main();
