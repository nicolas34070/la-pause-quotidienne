export type DimensionId =
  | 'mass'
  | 'length'
  | 'speed'
  | 'duration'
  | 'distance'
  | 'area'
  | 'temperature';

export interface DimensionMeta {
  id: DimensionId;
  label: string;
  shortLabel: string;
  unit: string;
  prompt: string;
  lowLabel: string;
  highLabel: string;
  accent: string;
  /** True for dimensions that can be negative or zero (temperature in °C). */
  allowNonPositive?: boolean;
}

export interface CalibreItem {
  id: string;
  dimension: DimensionId;
  label: string;
  subtitle: string;
  value: number;
  displayValue: string;
  sourceNote: string;
}

export interface DailyChallenge {
  dateKey: string;
  dayNumber: number;
  dimension: DimensionId;
  dimensionMeta: DimensionMeta;
  anchor: CalibreItem;
  deck: CalibreItem[]; // 7 cards in draw order
  allItemsSorted: CalibreItem[]; // All 8 items sorted ascending
}

export type CardOutcome = 'anchor' | 'correct' | 'wrong';

export interface PlacedCard {
  item: CalibreItem;
  outcome: CardOutcome;
  turnPlaced: number; // 0 for anchor, 1..7 for player cards
}

export type GameMode = 'classic' | 'expert';

export interface GameState {
  dateKey: string;
  dayNumber: number;
  dimension: DimensionId;
  mode?: GameMode;
  board: PlacedCard[];
  deckIndex: number; // 0..7
  livesRemaining: number;
  maxLives: number;
  results: Array<'correct' | 'wrong'>;
  status: 'playing' | 'won' | 'lost';
  lastEvent: {
    itemId: string;
    outcome: 'correct' | 'wrong';
    chosenSlot: number;
    actualSlot: number;
  } | null;
}

export interface PlayerStats {
  gamesPlayed: number;
  gamesWon: number;
  currentStreak: number;
  maxStreak: number;
  lastPlayedDate: string | null;
  lastCompletedDate: string | null;
  totalCorrect: number;
  scoreDistribution: Record<number, number>; // 0..7
}
