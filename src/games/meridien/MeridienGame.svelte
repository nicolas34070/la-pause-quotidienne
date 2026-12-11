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
    type GameMode,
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
  import ModeSelector, { type DifficultyMode } from '../../components/ModeSelector.svelte';
  import type { GameId } from '../../lib/games';
  import type { ThemeMode } from '../../lib/theme';
  import { syncTodayScoresToServer } from '../../lib/dailySummary';

  interface Props {
    theme: ThemeMode;
    onToggleTheme: () => void;
    onGoHome: () => void;
    onNavigateGame: (id: GameId) => void;
    onOpenContact: (game: GameId) => void;
    onOpenLeaderboard: () => void;
  }

  let { theme, onToggleTheme, onGoHome, onNavigateGame, onOpenContact, onOpenLeaderboard }: Props = $props();

  const places = rawPlaces as Place[];
  const placeById = new Map<string, Place>(places.map((p) => [p.id, p]));

  const dateKey = getLocalDateKey();
  const puzzleNumber = getPuzzleNumber(dateKey);
  const formattedDate = formatFrenchDate(dateKey);
  const puzzle = getDailyPuzzle(dateKey, places);

  function loadValidSaved(): DailyGameState | null {
    const saved = loadDailyGameState(dateKey);
    if (!saved) return null;
    const validIds = saved.placedIds.filter((id) => placeById.has(id));
    if (validIds.length === 0) return null;
    return { ...saved, placedIds: validIds };
  }

  const initialSaved = loadValidSaved();
  let gameState = $state<DailyGameState | null>(initialSaved);
  let stats = $state<PlayerStats>(loadPlayerStats());

  let selectedSlot = $state(0);
  let hoveredPlaceId = $state<string | null>(null);
  let latestPlacedId = $state<string | null>(
    initialSaved && initialSaved.records.length > 0
      ? initialSaved.records[initialSaved.records.length - 1]!.placeId
      : puzzle.anchor.id,
  );
  let feedback = $state<{ isCorrect: boolean; place: Place } | null>(null);

  let showHelp = $state(false);
  let showResults = $state(initialSaved !== null && initialSaved.status !== 'playing');

  const activeMode = $derived<GameMode>(gameState?.mode === 'expert' ? 'expert' : 'classic');
  const isExpert = $derived(activeMode === 'expert');

  const placedPlaces = $derived(
    gameState
      ? gameState.placedIds
          .map((id) => placeById.get(id))
          .filter((p): p is Place => p !== undefined)
          .sort((a, b) => b.lat - a.lat)
      : [],
  );

  const isPlaying = $derived(gameState?.status === 'playing');
  const showMap = $derived(!isExpert || !isPlaying);

  const currentPlace = $derived<Place | null>(
    gameState && isPlaying ? (puzzle.queue[gameState.records.length] ?? null) : null,
  );

  const maxSlotIndex = $derived(placedPlaces.length);

  const previewRange = $derived.by(() => {
    if (!isPlaying || !currentPlace) return null;
    const idx = Math.max(0, Math.min(selectedSlot, placedPlaces.length));
    const northLat = idx === 0 ? 85 : placedPlaces[idx - 1]!.lat;
    const southLat = idx === placedPlaces.length ? -85 : placedPlaces[idx]!.lat;
    return { northLat, southLat };
  });

  const scoreInfo = $derived(
    gameState ? computeScore(gameState.records, activeMode) : null,
  );

  $effect(() => {
    if (gameState) {
      saveDailyGameState(gameState);
    }
  });

  $effect(() => {
    if (selectedSlot > maxSlotIndex) {
      selectedSlot = maxSlotIndex;
    }
  });

  function handleSelectMode(mode: DifficultyMode): void {
    const fresh: DailyGameState = {
      dateKey,
      mode,
      placedIds: [puzzle.anchor.id],
      records: [],
      livesRemaining: MAX_LIVES,
      status: 'playing',
    };
    gameState = fresh;
    latestPlacedId = puzzle.anchor.id;
    saveDailyGameState(fresh);
  }

  function handlePlaceAt(slotIndex: number): void {
    if (!gameState || !isPlaying || !currentPlace) return;
    const placed = currentPlace;

    const evaluation = evaluatePlacement(placedPlaces, placed, slotIndex);
    const nextRecords = [
      ...gameState.records,
      {
        placeId: placed.id,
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
      mode: activeMode,
      placedIds: evaluation.nextPlaced.map((p) => p.id),
      records: nextRecords,
      livesRemaining: nextLives,
      status: nextStatus,
    };

    gameState = nextState;
    latestPlacedId = placed.id;
    feedback = { isCorrect: evaluation.isCorrect, place: placed };
    selectedSlot = Math.min(evaluation.correctIndex, evaluation.nextPlaced.length);

    if (nextStatus !== 'playing') {
      stats = recordCompletedGame(stats, nextState);
      void syncTodayScoresToServer(dateKey);
      setTimeout(() => {
        showResults = true;
      }, 600);
    }
  }

  function handleGlobalKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (showHelp) showHelp = false;
      if (showResults) showResults = false;
      return;
    }

    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    if (event.key === '?' && !showHelp && !showResults) {
      event.preventDefault();
      showHelp = true;
      return;
    }

    if (showHelp || showResults || !gameState || !isPlaying || !currentPlace) {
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
    onOpenStats={gameState ? () => (showResults = true) : undefined}
  >
    {#snippet extra()}
      {#if gameState}
        {#if isExpert}
          <span class="expert-chip" title="Mode Expert (points ×2)">
            <span class="expert-chip-full">⚡ Expert ×2</span>
            <span class="expert-chip-short" aria-hidden="true">⚡×2</span>
          </span>
        {/if}
        <span
          class="meridien-hud"
          title="Vies restantes : {gameState.livesRemaining}/{MAX_LIVES}"
          aria-label="Vies restantes : {gameState.livesRemaining} sur {MAX_LIVES}"
        >
          <span class="hud-progress">{gameState.records.length}/{CARDS_PER_DAY}</span>
          <span class="hud-sep" aria-hidden="true">·</span>
          <span class="hud-lives" aria-hidden="true">
            {#each Array.from({ length: MAX_LIVES }) as _, i}
              <span class="life-heart" class:lost={i >= gameState.livesRemaining}>
                {i < gameState.livesRemaining ? '❤️' : '🖤'}
              </span>
            {/each}
          </span>
        </span>
      {/if}
    {/snippet}
  </GameHeader>

  {#if !gameState}
    <ModeSelector
      gameId="meridien"
      {puzzleNumber}
      editionContext={formattedDate}
      classic={{
        subtitle: 'Avec planisphère visuel et latitudes révélées.',
        pointsLabel: 'Max 100 pts',
        bullets: [
          'Planisphère latitudinal affiché en direct',
          'Latitudes révélées sur chaque lieu posé',
          '3 vies pour classer les 8 lieux (max 100 pts)',
        ],
      }}
      expert={{
        subtitle: 'Sans carte ni latitudes — pure intuition géographique.',
        pointsLabel: '×2 · Max 200 pts',
        bullets: [
          'Planisphère masqué pendant toute la partie',
          'Latitudes chiffrées masquées jusqu’à la fin',
          '3 vies · Points doublés (max 200 pts)',
        ],
      }}
      onSelect={handleSelectMode}
    />
  {:else}
    <div class="app-shell">
      <main class="workspace" class:expert-solo={!showMap}>
        <div>
          {#if isPlaying && currentPlace}
            <section class="candidate-panel" aria-live="polite">
              <div class="candidate-top">
                <span class="candidate-eyebrow">
                  Lieu à placer · {gameState.records.length + 1}/{CARDS_PER_DAY}
                </span>
                <span class="candidate-right-meta">
                  <span
                    class="inline-lives"
                    title="Vies restantes : {gameState.livesRemaining}/{MAX_LIVES}"
                    aria-label="Vies restantes : {gameState.livesRemaining} sur {MAX_LIVES}"
                  >
                    {#each Array.from({ length: MAX_LIVES }) as _, i}
                      <span class="life-heart" class:lost={i >= gameState.livesRemaining}>
                        {i < gameState.livesRemaining ? '❤️' : '🖤'}
                      </span>
                    {/each}
                  </span>
                  <span class="continent-tag">{currentPlace.continent}</span>
                </span>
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
          {:else if scoreInfo}
            <section class="done-banner">
              <div>
                <h2>
                  {gameState.status === 'won' ? 'Défi du jour terminé !' : 'Partie terminée'}
                </h2>
                <p>
                  Score : <strong>{scoreInfo.correctCount}/{CARDS_PER_DAY}</strong> ·
                  <strong>{scoreInfo.points} pts</strong>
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
              {#if !isExpert || !isPlaying}
                <span class="feedback-badge">{formatLatitude(feedback.place.lat)}</span>
              {/if}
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
            hideLatitudes={isExpert && isPlaying}
            onSelectSlot={(idx) => (selectedSlot = idx)}
            onPlaceAt={handlePlaceAt}
            onHoverPlace={(id) => (hoveredPlaceId = id)}
          />
        </div>

        {#if showMap}
          <LatitudeMap
            placed={placedPlaces}
            anchorId={puzzle.anchor.id}
            records={gameState.records}
            {latestPlacedId}
            {hoveredPlaceId}
            {previewRange}
            onHoverPlace={(id) => (hoveredPlaceId = id)}
          />
        {/if}
      </main>
    </div>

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
      {onOpenLeaderboard}
    />
  {/if}

  <AppFooter
    contextLabel="Méridien"
    contactText="Signaler un bug ou suggérer un lieu"
    onOpenContact={() => onOpenContact('meridien')}
  />

  <HelpModal open={showHelp} onClose={() => (showHelp = false)} />
</div>

<style>
  .expert-chip {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 700;
    padding: 4px 8px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    border: 1px solid color-mix(in srgb, var(--accent) 32%, transparent);
  }

  .expert-chip-short {
    display: none;
  }

  .workspace.expert-solo {
    grid-template-columns: minmax(0, 680px);
    justify-content: center;
  }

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

  .hud-lives,
  .inline-lives {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }

  .candidate-right-meta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .life-heart {
    font-size: 0.85rem;
    line-height: 1;
    transition: opacity 180ms ease, transform 180ms ease;
  }

  .life-heart.lost {
    opacity: 0.35;
    filter: grayscale(1);
  }

  @media (max-width: 640px) {
    .expert-chip-full,
    .hud-progress,
    .hud-sep {
      display: none;
    }

    .expert-chip-short {
      display: inline;
    }

    .expert-chip {
      padding: 3px 6px;
      font-size: 0.7rem;
    }

    .meridien-hud {
      padding: 3px 6px;
      gap: 4px;
    }

    .life-heart {
      font-size: 0.78rem;
    }
  }
</style>
