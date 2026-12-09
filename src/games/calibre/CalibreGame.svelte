<script lang="ts">
  import './calibre.css';
  import ActiveCard from './components/ActiveCard.svelte';
  import ScaleBoard from './components/ScaleBoard.svelte';
  import HelpModal from './components/HelpModal.svelte';
  import ResultModal from './components/ResultModal.svelte';
  import GameHeader from '../../components/GameHeader.svelte';
  import AppFooter from '../../components/AppFooter.svelte';

  import { getLocalDateKey } from './engine/date';
  import { buildDailyChallenge } from './engine/daily';
  import { createInitialGameState, MAX_LIVES, placeActiveCard } from './engine/game';
  import {
    loadPlayerStats,
    loadSavedGame,
    recordCompletedGame,
    saveGameState,
  } from './engine/storage';
  import type { GameState, PlayerStats } from './engine/types';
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

  const dateKey = getLocalDateKey();
  const challenge = buildDailyChallenge(dateKey);
  const siteUrl =
    (import.meta.env.VITE_SITE_URL as string | undefined)?.trim() ||
    (typeof window !== 'undefined' ? `${window.location.origin}/calibre` : '');

  const initialSaved = loadSavedGame(dateKey);
  const initialGame = initialSaved ?? createInitialGameState(challenge);

  let game = $state<GameState>(initialGame);
  let stats = $state<PlayerStats>(loadPlayerStats());
  let selectedSlot = $state<number>(0);

  let showHelp = $state(false);
  let showResult = $state(initialGame.status !== 'playing');

  const activeItem = $derived(
    game.status === 'playing' ? (challenge.deck[game.deckIndex] ?? null) : null,
  );

  const anyModalOpen = $derived(showHelp || showResult);

  function handlePlaceAtSlot(slotIndex: number): void {
    if (game.status !== 'playing') return;

    const next = placeActiveCard(game, challenge, slotIndex);
    game = next;
    saveGameState(next);

    selectedSlot = Math.min(slotIndex, next.board.length);

    if (next.status !== 'playing') {
      stats = recordCompletedGame(stats, next);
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

    if (isInput || anyModalOpen) return;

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
    subtitle="Thème : {challenge.dimensionMeta.label}"
    {theme}
    {onGoHome}
    {onToggleTheme}
    onOpenHelp={() => (showHelp = true)}
    onOpenStats={() => (showResult = true)}
  >
    {#snippet extra()}
      <span class="calibre-lives" title="Vies restantes">
        {#each Array.from({ length: MAX_LIVES }) as _, i}
          <span class="life-dot" class:lost={i >= game.livesRemaining}></span>
        {/each}
      </span>
    {/snippet}
  </GameHeader>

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

  <AppFooter
    contextLabel="Calibre"
    contactText="Signaler un bug ou suggérer un objet"
    onOpenContact={() => onOpenContact('calibre')}
  />

  <HelpModal open={showHelp} onClose={() => (showHelp = false)} />

  <ResultModal
    open={showResult}
    {challenge}
    {game}
    {stats}
    {siteUrl}
    onClose={() => (showResult = false)}
    {onNavigateGame}
    {onGoHome}
  />
</div>

<style>
  .calibre-lives {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 9px;
    border-radius: 999px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
  }

  .life-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: var(--accent);
    transition: opacity 180ms ease, background-color 180ms ease;
  }

  .life-dot.lost {
    background: var(--border-strong);
    opacity: 0.45;
  }
</style>
