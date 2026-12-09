import { describe, expect, it } from 'vitest';
import rawPlaces from '../../src/games/meridien/data/places.json';
import { getDailyPuzzle } from '../../src/games/meridien/engine/daily';
import {
  dayIndexToDateKey,
  formatFrenchDate,
  getPuzzleNumber,
  isConsecutiveDate,
  parseDateKeyToDayIndex,
} from '../../src/games/meridien/engine/date';
import {
  buildShareText,
  computeScore,
  computeSurprisingFacts,
  evaluatePlacement,
  formatLatitude,
  type DailyGameState,
} from '../../src/games/meridien/engine/game';
import { createRng, hashString, shuffleDeterministic } from '../../src/games/meridien/engine/prng';
import type { Place } from '../../src/games/meridien/engine/schema';

const places = rawPlaces as Place[];

describe('PRNG déterministe', () => {
  it('produit une séquence identique pour une même graine', () => {
    const rngA = createRng('2026-12-05');
    const rngB = createRng('2026-12-05');
    const seqA = Array.from({ length: 20 }, () => rngA());
    const seqB = Array.from({ length: 20 }, () => rngB());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it('produit des empreintes différentes pour des dates différentes', () => {
    expect(hashString('2026-12-05')).not.toBe(hashString('2026-12-06'));
  });

  it('mélange de manière déterministe sans muter le tableau source', () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8];
    const copy = [...src];
    const a = shuffleDeterministic(src, createRng('seed-a'));
    const b = shuffleDeterministic(src, createRng('seed-a'));
    expect(a).toEqual(b);
    expect(src).toEqual(copy);
    expect([...a].sort((x, y) => x - y)).toEqual(src);
  });
});

describe('Utilitaires de dates', () => {
  it('convertit aller-retour YYYY-MM-DD <-> dayIndex', () => {
    expect(parseDateKeyToDayIndex('2026-01-01')).toBe(0);
    expect(getPuzzleNumber('2026-01-01')).toBe(1);
    expect(dayIndexToDateKey(0)).toBe('2026-01-01');
    expect(dayIndexToDateKey(parseDateKeyToDayIndex('2026-12-05'))).toBe('2026-12-05');
  });

  it('détecte les jours consécutifs y compris au changement d’année', () => {
    expect(isConsecutiveDate('2026-12-31', '2027-01-01')).toBe(true);
    expect(isConsecutiveDate('2026-12-30', '2027-01-01')).toBe(false);
    expect(isConsecutiveDate(null, '2026-12-05')).toBe(false);
  });

  it('formate une date en français', () => {
    expect(formatFrenchDate('2026-12-05')).toContain('2026');
  });
});

describe('Mécanique de placement, score et partage', () => {
  const oslo = places.find((p) => p.name === 'Oslo')!;
  const paris = places.find((p) => p.name === 'Paris')!;
  const sydney = places.find((p) => p.name === 'Sydney')!;

  it('formate correctement les latitudes Nord et Sud', () => {
    expect(formatLatitude(48.86)).toBe('48,86° N');
    expect(formatLatitude(-33.87)).toBe('33,87° S');
    expect(formatLatitude(0)).toBe('0,00°');
  });

  it('valide un placement correct et repositionne en cas d’erreur', () => {
    const initial = [oslo, sydney]; // 59.91° N, -33.87° S

    const ok = evaluatePlacement(initial, paris, 1);
    expect(ok.isCorrect).toBe(true);
    expect(ok.correctIndex).toBe(1);
    expect(ok.nextPlaced.map((p) => p.name)).toEqual(['Oslo', 'Paris', 'Sydney']);

    const wrong = evaluatePlacement(initial, paris, 0);
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.correctIndex).toBe(1);
    expect(wrong.nextPlaced.map((p) => p.name)).toEqual(['Oslo', 'Paris', 'Sydney']);
  });

  it('calcule le bonus sans-faute sur 8 placements réussis', () => {
    const perfectRecords = Array.from({ length: 8 }, (_, i) => ({
      placeId: `p-${i}`,
      isCorrect: true,
      chosenIndex: 0,
      correctIndex: 0,
    }));
    const score = computeScore(perfectRecords);
    expect(score.correctCount).toBe(8);
    expect(score.isPerfect).toBe(true);
    expect(score.points).toBe(100);
    expect(computeScore(perfectRecords, 'expert').points).toBe(200);
  });

  it('génère des faits surprenants et un texte de partage sans spoiler les villes', () => {
    const puzzle = getDailyPuzzle('2026-12-05', places);
    const facts = computeSurprisingFacts(puzzle.allPlaces);
    expect(facts.length).toBeGreaterThanOrEqual(2);

    const state: DailyGameState = {
      dateKey: '2026-12-05',
      placedIds: puzzle.allPlaces.map((p) => p.id),
      records: puzzle.queue.map((p, idx) => ({
        placeId: p.id,
        isCorrect: idx !== 2,
        chosenIndex: 0,
        correctIndex: 0,
      })),
      livesRemaining: 2,
      status: 'won',
    };

    const share = buildShareText(state);
    expect(share).toContain('Méridien #');
    expect(share).toContain('🟩🟩🟥🟩🟩🟩🟩🟩');
    for (const p of puzzle.allPlaces) {
      expect(share).not.toContain(p.name);
    }
  });
});
