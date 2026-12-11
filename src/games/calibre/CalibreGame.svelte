<script lang="ts">
  import './calibre.css';
  import ActiveCard from './components/ActiveCard.svelte';
  import ScaleBoard from './components/ScaleBoard.svelte';
  import HelpModal from './components/HelpModal.svelte';
  import ResultModal from './components/ResultModal.svelte';
  import GameHeader from '../../components/GameHeader.svelte';
  import AppFooter from '../../components/AppFooter.svelte';
  import ModeSelector, { type DifficultyMode } from '../../components/ModeSelector.svelte';

  import { getLocalDateKey } from './engine/date';
  import { buildDailyChallenge } from './engine/daily';
  import { createInitialGameState, placeActiveCard } from './engine/game';
  import {
    loadPlayerStats,
    loadSavedGame,
    recordCompletedGame,
    saveGameState,
  } from './engine/storage';
  import type { GameState, PlayerStats } from './engine/types';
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

  const dateKey = getLocalDateKey();
  const challenge = buildDailyChallenge(dateKey);
  const siteUrl =
    (import.meta.env.VITE_SITE_URL as string | undefined)?.trim() ||
    (typeof window !== 'undefined' ? `${window.location.origin}/calibre` : '');

  const initialSaved = loadSavedGame(dateKey);

  let game = $state<GameState | null>(initialSaved);
  let stats = $state<PlayerStats>(loadPlayerStats());
  let selectedSlot = $state<number>(0);

  let showHelp = $state(false);
  let showResult = $state(initialSaved !== null && initialSaved.status !== 'playing');

  const activeItem = $derived(
    game && game.status === 'playing' ? (challenge.deck[game.deckIndex] ?? null) : null,
  );

  const anyModalOpen = $derived(showHelp || showResult);

  function handleSelectMode(mode: DifficultyMode): void {
    const fresh = createInitialGameState(challenge, mode);
    game = fresh;
    saveGameState(fresh);
  }

  function handlePlaceAtSlot(slotIndex: number): void {
    if (!game || game.status !== 'playing') return;

    const next = placeActiveCard(game, challenge, slotIndex);
    game = next;
    saveGameState(next);

    selectedSlot = Math.min(slotIndex, next.board.length);

    if (next.status !== 'playing') {
      stats = recordCompletedGame(stats, next);
      void syncTodayScoresToServer(dateKey);
      setTimeout(() => {
        showResult = true;
      }, 520);
    }
  }

  function handleKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const isInput =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if (event.key === 'Escape' && anyModalOpen) {
      event.preventDefault();
      showHelp = false;
      showResult = false;
      return;
    }

    if (isInput || anyModalOpen || !game) return;

    if (event.key === '?') {
      event.preventDefault();
      showHelp = true;
      return;
    }

    if (game.status !== 'playing') return;

    const maxSlot = game.board.length;

    if (event.key === 'ArrowUp' || event.key === 'k') {
      event.preventDefault();
      selectedSlot = selectedSlot <= 0 ? maxSlot : selectedSlot - 1;
    } else if (event.key === 'ArrowDown' || event.key === 'j') {
      event.preventDefault();
      selectedSlot = selectedSlot >= maxSlot ? 0 : selectedSlot + 1;
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (target?.tagName === 'BUTTON') return;
      event.preventDefault();
      handlePlaceAtSlot(selectedSlot);
    } else if (/^[1-9]$/.test(event.key)) {
      const idx = Number(event.key) - 1;
      if (idx <= maxSlot) {
        event.preventDefault();
        selectedSlot = idx;
      }
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="lpq-shell" data-game="calibre">
  <GameHeader
    gameId="calibre"
    puzzleNumber={challenge.dayNumber}
    subtitle={game ? `Thème : ${challenge.dimensionMeta.label}` : 'Ordres de grandeur'}
    {theme}
    {onGoHome}
    {onToggleTheme}
    onOpenHelp={() => (showHelp = true)}
    onOpenStats={game ? () => (showResult = true) : undefined}
  >
    {#snippet extra()}
      {#if game}
        {#if game.mode === 'expert'}
          <span class="expert-chip" title="Mode Expert (points ×2)">
            <span class="expert-chip-full">⚡ Expert ×2</span>
            <span class="expert-chip-short" aria-hidden="true">⚡×2</span>
          </span>
        {/if}
        <span
          class="calibre-lives"
          title="Vies restantes : {game.livesRemaining}/{game.maxLives}"
          aria-label="Vies restantes : {game.livesRemaining} sur {game.maxLives}"
        >
          {#each Array.from({ length: game.maxLives }) as _, i}
            <span class="life-heart" class:lost={i >= game.livesRemaining}>
              {i < game.livesRemaining ? '❤️' : '🖤'}
            </span>
          {/each}
        </span>
      {/if}
    {/snippet}
  </GameHeader>

  {#if !game}
    <ModeSelector
      gameId="calibre"
      puzzleNumber={challenge.dayNumber}
      classic={{
        subtitle: 'Idéal pour découvrir la grandeur du jour.',
        pointsLabel: 'Max 100 pts',
        bullets: [
          '3 vies pour placer les 7 cartes',
          'Valeur exacte révélée sur chaque carte posée',
          'Jusqu’à 100 pts (dont +10 pts sans-faute)',
        ],
      }}
      expert={{
        subtitle: 'Raisonnez purement en ordres de grandeur relatifs.',
        pointsLabel: '×2 · Max 200 pts',
        bullets: [
          'Valeurs masquées sur les cartes posées jusqu’à la fin',
          '2 vies seulement (1 erreur tolérée)',
          'Points doublés : jusqu’à 200 pts',
        ],
      }}
      onSelect={handleSelectMode}
    />
  {:else}
    <div class="app-shell">
      <main style="display: flex; flex-direction: column; gap: 0.9rem;">
        <ActiveCard
          {challenge}
          {game}
          {activeItem}
          onOpenResult={() => (showResult = true)}
        />

        <ScaleBoard
          {challenge}
          {game}
          {selectedSlot}
          onSelectSlot={(idx) => (selectedSlot = idx)}
          onPlaceAtSlot={handlePlaceAtSlot}
        />
      </main>
    </div>

    <ResultModal
      open={showResult}
      {challenge}
      {game}
      {stats}
      {siteUrl}
      onClose={() => (showResult = false)}
      {onNavigateGame}
      {onGoHome}
      {onOpenLeaderboard}
    />
  {/if}

  <AppFooter
    contextLabel="Calibre"
    contactText="Signaler un bug ou suggérer un objet"
    onOpenContact={() => onOpenContact('calibre')}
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

  .calibre-lives {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 4px 8px;
    border-radius: 999px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
  }

  .life-heart {
    font-size: 0.85rem;
    line-height: 1;
    transition: opacity 180ms ease;
  }

  .life-heart.lost {
    opacity: 0.35;
    filter: grayscale(1);
  }

  @media (max-width: 640px) {
    .expert-chip-full {
      display: none;
    }

    .expert-chip-short {
      display: inline;
    }

    .expert-chip {
      padding: 3px 6px;
      font-size: 0.7rem;
    }
  }
</style>
