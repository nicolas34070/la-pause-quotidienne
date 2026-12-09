export type Category =
  | 'science'
  | 'geographie'
  | 'corps-humain'
  | 'nature'
  | 'histoire'
  | 'gastronomie'
  | 'langue'
  | 'culture';

export const CATEGORIES: readonly Category[] = [
  'science',
  'geographie',
  'corps-humain',
  'nature',
  'histoire',
  'gastronomie',
  'langue',
  'culture',
] as const;

export const CATEGORY_META: Record<
  Category,
  { label: string; shortLabel: string; color: string }
> = {
  science: { label: 'Science & Physique', shortLabel: 'Science', color: '#2563eb' },
  geographie: { label: 'Géographie physique', shortLabel: 'Géographie', color: '#0d9488' },
  'corps-humain': { label: 'Corps humain', shortLabel: 'Corps humain', color: '#dc2626' },
  nature: { label: 'Nature & Vivant', shortLabel: 'Nature', color: '#16a34a' },
  histoire: { label: 'Histoire', shortLabel: 'Histoire', color: '#b45309' },
  gastronomie: { label: 'Gastronomie', shortLabel: 'Gastronomie', color: '#c2410c' },
  langue: { label: 'Langue & Mots', shortLabel: 'Langue', color: '#7c3aed' },
  culture: { label: 'Arts & Culture', shortLabel: 'Culture', color: '#be185d' },
};

export interface Question {
  id: string;
  category: Category;
  prompt: string;
  minBound: number;
  maxBound: number;
  step: number;
  unit: string;
  answer: number;
  explanation: string;
}

export interface QuestionResult {
  questionId: string;
  min: number;
  max: number;
  answer: number;
  hit: boolean;
  score: number;
  potentialScore: number;
  widthRatio: number;
}

export type GameMode = 'classic' | 'expert';

export interface DailyProgress {
  dateKey: string;
  puzzleNumber: number;
  mode?: GameMode;
  results: QuestionResult[];
  completed: boolean;
  totalScore: number;
  averageWidthPct: number;
}

export interface PlayerStats {
  gamesPlayed: number;
  currentStreak: number;
  maxStreak: number;
  lastCompletedDate: string | null;
  bestScore: number;
  totalScoreSum: number;
  totalHits: number;
  totalQuestions: number;
  /** Buckets: 0-20, 21-40, 41-60, 61-80, 81-100 */
  scoreDistribution: [number, number, number, number, number];
}

export type ThemeMode = 'light' | 'dark';
