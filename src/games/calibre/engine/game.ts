import { DECK_SIZE } from './daily';
import type {
  CalibreItem,
  DailyChallenge,
  DimensionId,
  GameMode,
  GameState,
  PlacedCard,
} from './types';

export const MAX_LIVES = 3;
export const EXPERT_MAX_LIVES = 2;

export function createInitialGameState(
  challenge: DailyChallenge,
  mode: GameMode = 'classic'
): GameState {
  const lives = mode === 'expert' ? EXPERT_MAX_LIVES : MAX_LIVES;
  return {
    dateKey: challenge.dateKey,
    dayNumber: challenge.dayNumber,
    dimension: challenge.dimension,
    mode,
    board: [
      {
        item: challenge.anchor,
        outcome: 'anchor',
        turnPlaced: 0,
      },
    ],
    deckIndex: 0,
    livesRemaining: lives,
    maxLives: lives,
    results: [],
    status: 'playing',
    lastEvent: null,
  };
}

/**
 * Returns the exact ascending insertion slot (0..board.length) for `value`.
 */
export function findCorrectInsertionIndex(
  board: readonly PlacedCard[],
  value: number
): number {
  let idx = 0;
  while (idx < board.length && board[idx]!.item.value < value) {
    idx += 1;
  }
  return idx;
}

/**
 * Applies a player's placement choice for the current active card.
 * If incorrect, the card automatically slides into its true sorted position and costs 1 life.
 */
export function placeActiveCard(
  state: GameState,
  challenge: DailyChallenge,
  chosenSlot: number
): GameState {
  if (state.status !== 'playing') {
    return state;
  }

  const activeItem = challenge.deck[state.deckIndex];
  if (!activeItem) {
    return state;
  }

  const clampedChosen = Math.max(0, Math.min(state.board.length, chosenSlot));
  const actualSlot = findCorrectInsertionIndex(state.board, activeItem.value);
  const isCorrect = clampedChosen === actualSlot;

  const placed: PlacedCard = {
    item: activeItem,
    outcome: isCorrect ? 'correct' : 'wrong',
    turnPlaced: state.deckIndex + 1,
  };

  const nextBoard = state.board.slice();
  nextBoard.splice(actualSlot, 0, placed);

  const nextLives = isCorrect ? state.livesRemaining : Math.max(0, state.livesRemaining - 1);
  const nextDeckIndex = state.deckIndex + 1;
  const nextResults = [...state.results, placed.outcome as 'correct' | 'wrong'];

  let nextStatus: GameState['status'] = 'playing';
  if (nextLives <= 0) {
    nextStatus = 'lost';
  } else if (nextDeckIndex >= DECK_SIZE) {
    nextStatus = 'won';
  }

  return {
    ...state,
    board: nextBoard,
    deckIndex: nextDeckIndex,
    livesRemaining: nextLives,
    results: nextResults,
    status: nextStatus,
    lastEvent: {
      itemId: activeItem.id,
      outcome: isCorrect ? 'correct' : 'wrong',
      chosenSlot: clampedChosen,
      actualSlot,
    },
  };
}

export function getScore(state: GameState): number {
  return state.results.filter((r) => r === 'correct').length;
}

export interface ScaleMarker {
  id: string;
  label: string;
  displayValue: string;
  percent: number;
}

/**
 * Computes proportional marker positions (0..100) for the end-of-game gap visualization.
 * Automatically switches to a logarithmic scale when values span more than ~25x.
 */
export function computeProportionalScale(
  sortedItems: readonly CalibreItem[],
  dimension: DimensionId
): { markers: ScaleMarker[]; isLogScale: boolean } {
  if (sortedItems.length === 0) {
    return { markers: [], isLogScale: false };
  }
  if (sortedItems.length === 1) {
    const only = sortedItems[0]!;
    return {
      markers: [{ id: only.id, label: only.label, displayValue: only.displayValue, percent: 50 }],
      isLogScale: false,
    };
  }

  const values = sortedItems.map((i) => i.value);
  const minVal = values[0]!;
  const maxVal = values[values.length - 1]!;

  if (dimension === 'temperature') {
    const span = maxVal - minVal;
    const useSymlog = span > 500;
    const transform = (v: number) =>
      useSymlog ? Math.sign(v) * Math.log10(1 + Math.abs(v) / 20) : v;
    const tMin = transform(minVal);
    const tMax = transform(maxVal);
    const denom = tMax - tMin || 1;
    return {
      isLogScale: useSymlog,
      markers: sortedItems.map((item) => ({
        id: item.id,
        label: item.label,
        displayValue: item.displayValue,
        percent: Math.round(((transform(item.value) - tMin) / denom) * 1000) / 10,
      })),
    };
  }

  const ratio = maxVal / Math.max(minVal, Number.EPSILON);
  const useLog = ratio > 25;
  const transform = (v: number) => (useLog ? Math.log10(v) : v);
  const tMin = transform(minVal);
  const tMax = transform(maxVal);
  const denom = tMax - tMin || 1;

  return {
    isLogScale: useLog,
    markers: sortedItems.map((item) => ({
      id: item.id,
      label: item.label,
      displayValue: item.displayValue,
      percent: Math.round(((transform(item.value) - tMin) / denom) * 1000) / 10,
    })),
  };
}

export function computePoints(state: GameState): number {
  const correct = getScore(state);
  const isPerfect = state.status === 'won' && correct === DECK_SIZE;
  const base = Math.round((correct / DECK_SIZE) * 90) + (isPerfect ? 10 : 0);
  return state.mode === 'expert' ? base * 2 : base;
}

/**
 * Formats a spoiler-free share string for 1-click clipboard copy.
 */
export function formatShareText(
  state: GameState,
  challenge: DailyChallenge,
  siteUrl?: string
): string {
  const score = getScore(state);
  const squares: string[] = [];
  for (let i = 0; i < DECK_SIZE; i += 1) {
    const res = state.results[i];
    if (res === 'correct') squares.push('🟩');
    else if (res === 'wrong') squares.push('🟥');
    else squares.push('⬜');
  }

  const isExpert = state.mode === 'expert';
  const points = computePoints(state);
  const header = isExpert
    ? `Calibre #${challenge.dayNumber} ⚡ Expert — ${challenge.dimensionMeta.label}`
    : `Calibre #${challenge.dayNumber} — ${challenge.dimensionMeta.label}`;
  const grid = isExpert
    ? `${squares.join('')} ${score}/${DECK_SIZE} · ${points} pts`
    : `${squares.join('')} ${score}/${DECK_SIZE}`;
  const cleanUrl = siteUrl?.trim().replace(/\/+$/, '');
  return cleanUrl ? `${header}\n${grid}\n${cleanUrl}` : `${header}\n${grid}`;
}
