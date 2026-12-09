<script lang="ts">
  import './meridien.css';
  import rawPlaces from './data/places.json';
  import { getDailyPuzzle } from './engine/daily';
  import { formatFrenchDate, getLocalDateKey, getPuzzleNumber } from './engine/date';
  import {
    CARDS_PER_DAY,
    computeScore,
    evaluatePlacement,
    formatLatitude,
    MAX_LIVES,
    type DailyGameState,
  } from './engine/game';
  import type { Place } from './engine/schema';
  import {
    loadDailyGameState,
    loadPlayerStats,
    recordCompletedGame,
    saveDailyGameState,
    type PlayerStats,
  } from './engine/storage';

  import GameBoard from './components/GameBoard.svelte';
  import HelpModal from './components/HelpModal.svelte';
  import LatitudeMap from './components/LatitudeMap.svelte';
  import ResultModal from './components/ResultModal.svelte';
  import GameHeader from '../../components/GameHeader.svelte';
  import AppFooter from '../../components/AppFooter.svelte';
  import type { GameId } from '../../lib/games';
  import type { ThemeMode } from '../../lib/theme';

  interface Props {
    theme: ThemeMode;
    onToggleTheme: () => void;
    onGoHome: () => void;
    onNavigateGame: (id: GameId) => void;
    onOpenContact: (game: GameId) => void;
  }

  let { theme, onToggleTheme, onGoHome, onNavigateGame, onOpenContact }: Props = $props();

  const places = rawPlaces as Place[];
  const placeById = new Map<string, Place>(places.map((p) => [p.id, p]));

  const dateKey = getLocalDateKey();
  const puzzleNumber = getPuzzleNumber(dateKey);
  const formattedDate = formatFrenchDate(dateKey);
  const puzzle = getDailyPuzzle(dateKey, places);

  function createInitialGameState(): DailyGameState {
    const saved = loadDailyGameState(dateKey);
    if (saved) {
      const validIds = saved.placedIds.filter((id) => placeById.has(id));
      if (validIds.length > 0) {
        return { ...saved, placedIds: validIds };
      }
    }
    return {
      dateKey,
      placedIds: [puzzle.anchor.id],
      records: [],
      livesRemaining: MAX_LIVES,
      status: 'playing',
    };
  }

  const initialGameState = createInitialGameState();
  let gameState = $state<DailyGameState>(initialGameState);
  let stats = $state<PlayerStats>(loadPlayerStats());

  let selectedSlot = $state(0);
  let hoveredPlaceId = $state<string | null>(null);
  let latestPlacedId = $state<string | null>(
    initialGameState.records.length > 0
      ? initialGameState.records[initialGameState.records.length - 1]!.placeId
      : puzzle.anchor.id,
  );
  let feedback = $state<{ isCorrect: boolean; place: Place } | null>(null);

  let showHelp = $state(false);
  let showResults = $state(initialGameState.status !== 'playing');

  const placedPlaces = $derived(
    gameState.placedIds
      .map((id) => placeById.get(id))
      .filter((p): p is Place => p !== undefined)
      .sort((a, b) => b.lat - a.lat),
  );

  const isPlaying = $derived(gameState.status === 'playing');

  const currentPlace = $derived<Place | null>(
    isPlaying ? (puzzle.queue[gameState.records.length] ?? null) : null,
  );

  const maxSlotIndex = $derived(placedPlaces.length);

  const previewRange = $derived.by(() => {
    if (!isPlaying || !currentPlace) return null;
    const idx = Math.max(0, Math.min(selectedSlot, placedPlaces.length));
    const northLat = idx === 0 ? 85 : placedPlaces[idx - 1]!.lat;
    const southLat = idx === placedPlaces.length ? -85 : placedPlaces[idx]!.lat;
    return { northLat, southLat };
  });

  const scoreInfo = $derived(computeScore(gameState.records));

  $effect(() => {
    saveDailyGameState(gameState);
  });

  $effect(() => {
    if (selectedSlot > maxSlotIndex) {
      selectedSlot = maxSlotIndex;
    }
  });

  function handlePlaceAt(slotIndex: number): void {
    if (!isPlaying || !currentPlace) return;

    const evaluation = evaluatePlacement(placedPlaces, currentPlace, slotIndex);
    const nextRecords = [
      ...gameState.records,
      {
        placeId: currentPlace.id,
        isCorrect: evaluation.isCorrect,
        chosenIndex: evaluation.chosenIndex,
        correctIndex: evaluation.correctIndex,
      },
    ];
    const nextLives = evaluation.isCorrect
      ? gameState.livesRemaining
      : Math.max(0, gameState.livesRemaining - 1);

    let nextStatus: DailyGameState['status'] = 'playing';
    if (nextLives <= 0) {
      nextStatus = 'lost';
    } else if (nextRecords.length >= CARDS_PER_DAY) {
      nextStatus = 'won';
    }

    const nextState: DailyGameState = {
      dateKey,
      placedIds: evaluation.nextPlaced.map((p) => p.id),
      records: nextRecords,
      livesRemaining: nextLives,
      status: nextStatus,
    };

    gameState = nextState;
    latestPlacedId = currentPlace.id;
    feedback = { isCorrect: evaluation.isCorrect, place: currentPlace };
    selectedSlot = Math.min(evaluation.correctIndex, evaluation.nextPlaced.length);

    if (nextStatus !== 'playing') {
      stats = recordCompletedGame(stats, nextState);
      showResults = true;
    }
  }

  function handleGlobalKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (showHelp) showHelp = false;
      if (showResults) showResults = false;
      return;
    }

    if (showHelp || showResults || !isPlaying || !currentPlace) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      selectedSlot = Math.max(0, selectedSlot - 1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      selectedSlot = Math.min(maxSlotIndex, selectedSlot + 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (target && target.tagName === 'BUTTON') return;
      event.preventDefault();
      handlePlaceAt(selectedSlot);
    } else if (/^[1-9]$/.test(event.key)) {
      const idx = Number(event.key) - 1;
      if (idx <= maxSlotIndex) {
        event.preventDefault();
        selectedSlot = idx;
      }
    }
  }
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<div class="lpq-shell" data-game="meridien">
  <GameHeader
    gameId="meridien"
    {puzzleNumber}
    subtitle={formattedDate}
    {theme}
    {onGoHome}
    {onToggleTheme}
    onOpenHelp={() => (showHelp = true)}
    onOpenStats={() => (showResults = true)}
  >
    {#snippet extra()}
      <span class="meridien-hud" title="Progression et vies">
        <span>{gameState.records.length}/{CARDS_PER_DAY}</span>
        <span class="hud-sep" aria-hidden="true">·</span>
        <span class="hud-lives">
          {#each Array.from({ length: MAX_LIVES }) as _, i}
            <span class="life-dot" class:lost={i >= gameState.livesRemaining}></span>
          {/each}
        </span>
      </span>
    {/snippet}
  </GameHeader>

  <div class="app-shell">
    <main class="workspace">
      <div>
        {#if isPlaying && currentPlace}
          <section class="candidate-panel" aria-live="polite">
            <div class="candidate-top">
              <span class="candidate-eyebrow">
                Lieu à placer · {gameState.records.length + 1}/{CARDS_PER_DAY}
              </span>
              <span class="continent-tag">{currentPlace.continent}</span>
            </div>
            <h2 class="candidate-name">{currentPlace.name}</h2>
            <p class="candidate-country">{currentPlace.country}</p>
            <div class="candidate-hint">
              <span>Cliquez sur un créneau de l’axe Nord → Sud</span>
              <span>
                Clavier : <kbd>↑</kbd><kbd>↓</kbd> ou <kbd>1</kbd>–<kbd>{maxSlotIndex + 1}</kbd> +
                <kbd>Entrée</kbd>
              </span>
            </div>
          </section>
        {:else}
          <section class="done-banner">
            <div>
              <h2>
                {gameState.status === 'won' ? 'Défi du jour terminé !' : 'Partie terminée'}
              </h2>
              <p>
                Score : <strong>{scoreInfo.correctCount}/{CARDS_PER_DAY}</strong>
                {#if scoreInfo.isPerfect}· Sans-faute ✨{/if}
              </p>
            </div>
            <button type="button" class="share-btn" onclick={() => (showResults = true)}>
              Voir le bilan & partager
            </button>
          </section>
        {/if}

        {#if feedback}
          <div
            class="feedback-banner"
            class:correct={feedback.isCorrect}
            class:wrong={!feedback.isCorrect}
            role="status"
            aria-live="polite"
          >
            <span>
              {#if feedback.isCorrect}
                <strong>Bien vu !</strong> {feedback.place.name} est au bon endroit.
              {:else}
                <strong>Pas tout à fait.</strong> {feedback.place.name} a été replacé à sa vraie latitude.
              {/if}
            </span>
            <span class="feedback-badge">{formatLatitude(feedback.place.lat)}</span>
          </div>
        {/if}

        <GameBoard
          placed={placedPlaces}
          anchorId={puzzle.anchor.id}
          records={gameState.records}
          {currentPlace}
          {latestPlacedId}
          {hoveredPlaceId}
          {selectedSlot}
          {isPlaying}
          onSelectSlot={(idx) => (selectedSlot = idx)}
          onPlaceAt={handlePlaceAt}
          onHoverPlace={(id) => (hoveredPlaceId = id)}
        />
      </div>

      <LatitudeMap
        placed={placedPlaces}
        anchorId={puzzle.anchor.id}
        records={gameState.records}
        {latestPlacedId}
        {hoveredPlaceId}
        {previewRange}
        onHoverPlace={(id) => (hoveredPlaceId = id)}
      />
    </main>
  </div>

  <AppFooter
    contextLabel="Méridien"
    contactText="Signaler un bug ou suggérer un lieu"
    onOpenContact={() => onOpenContact('meridien')}
  />

  <HelpModal open={showHelp} onClose={() => (showHelp = false)} />

  <ResultModal
    open={showResults}
    {gameState}
    allDailyPlaces={puzzle.allPlaces}
    anchorId={puzzle.anchor.id}
    {stats}
    {puzzleNumber}
    {formattedDate}
    onClose={() => (showResults = false)}
    {onNavigateGame}
    {onGoHome}
  />
</div>

<style>
  .meridien-hud {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 10px;
    border-radius: 999px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
    font-family: var(--font-mono);
    font-size: 0.76rem;
    font-weight: 600;
    color: var(--ink-secondary);
  }

  .hud-sep {
    opacity: 0.45;
  }

  .hud-lives {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .life-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: var(--accent);
  }

  .life-dot.lost {
    background: var(--border-strong);
    opacity: 0.45;
  }
</style>
