import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { CATEGORIES, type Category } from '../src/games/fourchette/engine/types';

const MIN_TOTAL_QUESTIONS = 1000;
const MIN_QUESTIONS_PER_CATEGORY = 120;
const MIN_STEPS_PER_SCALE = 10;

const CategorySchema = z.enum([
  'science',
  'geographie',
  'corps-humain',
  'nature',
  'histoire',
  'gastronomie',
  'langue',
  'culture',
]);

const QuestionSchema = z.object({
  id: z
    .string()
    .min(3)
    .max(40)
    .regex(/^[a-z0-9-]+$/, 'id doit être en minuscules alphanumériques avec tirets'),
  category: CategorySchema,
  prompt: z.string().min(15, 'prompt trop court').max(220, 'prompt trop long'),
  minBound: z.number().finite(),
  maxBound: z.number().finite(),
  step: z.number().finite().positive('step doit être > 0'),
  unit: z.string().max(24),
  answer: z.number().finite(),
  explanation: z.string().min(20, 'explanation trop courte').max(360, 'explanation trop longue'),
});

const QuestionsArraySchema = z.array(QuestionSchema);

function isMultipleOfStep(offset: number, step: number): boolean {
  const ratio = offset / step;
  return Math.abs(ratio - Math.round(ratio)) < 1e-6;
}

/**
 * Checks whether the numeric answer leaks verbatim into the prompt.
 * We only flag numbers with >= 2 digits or exact decimal matches (or 1-digit numbers
 * explicitly paired with the same unit), to avoid false positives like "1 litre" when
 * the answer is 1 or "2e siècle" when the answer is 2.
 */
function hasAnswerLeak(prompt: string, answer: number, unit: string): boolean {
  const normalized = prompt.replace(/\u00A0|\u202F/g, ' ');
  const absAnswer = Math.abs(answer);

  // Build candidate string representations of the answer
  const rawStr = String(answer);
  const commaStr = rawStr.replace('.', ',');
  const spacedInt =
    Number.isInteger(answer) && absAnswer >= 1000
      ? rawStr.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
      : null;

  const candidates = [rawStr, commaStr, spacedInt].filter((s): s is string => Boolean(s));

  for (const cand of candidates) {
    const escaped = cand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (absAnswer >= 10 || !Number.isInteger(answer)) {
      // Standalone number match (not part of a larger number)
      const re = new RegExp(`(?<![\\d.,])${escaped}(?![\\d.,])`);
      if (re.test(normalized)) {
        return true;
      }
    } else if (unit.trim().length > 0) {
      // For small single-digit integers, only flag if directly followed by the same unit
      const escapedUnit = unit.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?<![\\d.,])${escaped}\\s*${escapedUnit}\\b`, 'i');
      if (re.test(normalized)) {
        return true;
      }
    }
  }
  return false;
}

function main(): void {
  const dataPath = resolve(process.cwd(), 'src/games/fourchette/data/questions.json');
  let rawJson: unknown;
  try {
    const text = readFileSync(dataPath, 'utf-8');
    rawJson = JSON.parse(text);
  } catch (err) {
    console.error(`❌ Impossible de lire ou parser ${dataPath}:`, err);
    process.exit(1);
  }

  const parsed = QuestionsArraySchema.safeParse(rawJson);
  if (!parsed.success) {
    console.error('❌ Erreurs de schéma Zod dans src/games/fourchette/data/questions.json :');
    for (const issue of parsed.error.issues.slice(0, 30)) {
      console.error(`  - [${issue.path.join('.')}] ${issue.message}`);
    }
    if (parsed.error.issues.length > 30) {
      console.error(`  ... et ${parsed.error.issues.length - 30} autres erreurs.`);
    }
    process.exit(1);
  }

  const questions = parsed.data;
  const errors: string[] = [];

  if (questions.length < MIN_TOTAL_QUESTIONS) {
    errors.push(
      `Nombre total de questions insuffisant : ${questions.length} (minimum requis : ${MIN_TOTAL_QUESTIONS}).`,
    );
  }

  const seenIds = new Set<string>();
  const seenPrompts = new Set<string>();
  const categoryCounts = new Map<Category, number>();
  for (const cat of CATEGORIES) categoryCounts.set(cat, 0);

  for (const q of questions) {
    categoryCounts.set(q.category, (categoryCounts.get(q.category) ?? 0) + 1);

    if (seenIds.has(q.id)) {
      errors.push(`[${q.id}] ID dupliqué.`);
    }
    seenIds.add(q.id);

    const normalizedPrompt = q.prompt.trim().toLowerCase();
    if (seenPrompts.has(normalizedPrompt)) {
      errors.push(`[${q.id}] Énoncé dupliqué : "${q.prompt}"`);
    }
    seenPrompts.add(normalizedPrompt);

    if (q.minBound >= q.maxBound) {
      errors.push(`[${q.id}] minBound (${q.minBound}) doit être < maxBound (${q.maxBound}).`);
    }

    if (q.answer < q.minBound || q.answer > q.maxBound) {
      errors.push(
        `[${q.id}] answer (${q.answer}) hors des bornes [${q.minBound}, ${q.maxBound}].`,
      );
    }

    const span = q.maxBound - q.minBound;
    if (!isMultipleOfStep(span, q.step)) {
      errors.push(
        `[${q.id}] L'étendue (${span}) n'est pas un multiple exact de step (${q.step}).`,
      );
    }

    if (!isMultipleOfStep(q.answer - q.minBound, q.step)) {
      errors.push(
        `[${q.id}] answer (${q.answer}) n'est pas alignée sur minBound (${q.minBound}) + k * step (${q.step}).`,
      );
    }

    if (span / q.step < MIN_STEPS_PER_SCALE) {
      errors.push(
        `[${q.id}] Échelle trop grossière : ${span / q.step} crans (minimum ${MIN_STEPS_PER_SCALE}).`,
      );
    }

    if (hasAnswerLeak(q.prompt, q.answer, q.unit)) {
      errors.push(
        `[${q.id}] Fuite potentielle de la réponse (${q.answer}) dans l'énoncé : "${q.prompt}"`,
      );
    }
  }

  for (const cat of CATEGORIES) {
    const count = categoryCounts.get(cat) ?? 0;
    if (count < MIN_QUESTIONS_PER_CATEGORY) {
      errors.push(
        `Catégorie "${cat}" sous-représentée : ${count} questions (minimum ${MIN_QUESTIONS_PER_CATEGORY}).`,
      );
    }
  }

  // Anti-center-bias check: answers must be spread across the scale, not clustered in the middle
  let lowCount = 0;
  let centerCount = 0;
  let highCount = 0;
  for (const q of questions) {
    const ratio = (q.answer - q.minBound) / (q.maxBound - q.minBound);
    if (ratio < 0.25) lowCount += 1;
    if (ratio >= 0.35 && ratio <= 0.65) centerCount += 1;
    if (ratio > 0.75) highCount += 1;
  }
  const lowPct = (lowCount / questions.length) * 100;
  const centerPct = (centerCount / questions.length) * 100;
  const highPct = (highCount / questions.length) * 100;

  if (centerPct > 42) {
    errors.push(
      `Biais central détecté : ${centerPct.toFixed(1)} % des réponses sont dans [35 %, 65 %] (maximum autorisé : 42 %).`,
    );
  }
  if (lowPct < 15 || highPct < 15) {
    errors.push(
      `Extrémités sous-représentées : ${lowPct.toFixed(1)} % sous 25 %, ${highPct.toFixed(1)} % au-dessus de 75 % (minimum 15 % chacun).`,
    );
  }

  if (errors.length > 0) {
    console.error(`❌ Validation échouée (${errors.length} erreur(s)) :`);
    for (const err of errors.slice(0, 50)) {
      console.error(`  - ${err}`);
    }
    if (errors.length > 50) {
      console.error(`  ... et ${errors.length - 50} autres erreurs.`);
    }
    process.exit(1);
  }

  console.log(`✅ Validation réussie : ${questions.length} questions valides.`);
  for (const cat of CATEGORIES) {
    console.log(`   • ${cat.padEnd(14)} : ${categoryCounts.get(cat)} questions`);
  }
}

main();
