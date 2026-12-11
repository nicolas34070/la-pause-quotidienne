<script lang="ts">
  import {
    buildShareText,
    CARDS_PER_DAY,
    computeScore,
    computeSurprisingFacts,
    formatLatitude,
    type DailyGameState,
  } from '../engine/game';
  import type { Place } from '../engine/schema';
  import type { PlayerStats } from '../engine/storage';
  import NextGamesStrip from '../../../components/NextGamesStrip.svelte';
  import { getLocalCountdown } from '../../../lib/countdown';
  import type { GameId } from '../../../lib/games';

  interface Props {
    open: boolean;
    gameState: DailyGameState;
    allDailyPlaces: readonly Place[];
    anchorId: string;
    stats: PlayerStats;
    puzzleNumber: number;
    formattedDate: string;
    onClose: () => void;
    onNavigateGame: (id: GameId) => void;
    onGoHome: () => void;
    onOpenLeaderboard?: () => void;
  }

  let {
    open,
    gameState,
    allDailyPlaces,
    anchorId,
    stats,
    puzzleNumber,
    formattedDate,
    onClose,
    onNavigateGame,
    onGoHome,
    onOpenLeaderboard,
  }: Props = $props();

  let copied = $state(false);
  let countdown = $state('');
  let nextDayReady = $state(false);

  const isFinished = $derived(gameState.status !== 'playing');
  const mode = $derived(gameState.mode === 'expert' ? 'expert' : 'classic');
  const scoreInfo = $derived(computeScore(gameState.records, mode));
  const facts = $derived(isFinished ? computeSurprisingFacts(allDailyPlaces) : []);
  const sortedPlaces = $derived(isFinished ? [...allDailyPlaces].sort((a, b) => b.lat - a.lat) : []);
  const recordMap = $derived(new Map(gameState.records.map((r) => [r.placeId, r])));

  $effect(() => {
    if (!open || !isFinished) return;
    const tick = (): void => {
      const next = getLocalCountdown(gameState.dateKey);
      countdown = next.countdown;
      nextDayReady = next.nextDayReady;
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  });

  const winRate = $derived(
    stats.gamesPlayed > 0 ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) : 0
  );

  async function handleCopyShare(): Promise<void> {
    const siteUrl = import.meta.env.VITE_SITE_URL as string | undefined;
    const text = buildShareText(gameState, siteUrl);
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2200);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'absolute';
      el.style.left = '-9999px';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2200);
    }
  }

  function handleBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  function placeBadge(placeId: string): string {
    if (placeId === anchorId) return '⚓';
    const rec = recordMap.get(placeId);
    if (!rec) return '⬜';
    return rec.isCorrect ? '🟩' : '🟥';
  }
</script>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="modal-backdrop" onclick={handleBackdropClick}>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div class="modal-head">
        <h2 id="result-title">
          {#if isFinished}
            Défi #{puzzleNumber}{mode === 'expert' ? ' ⚡ Expert' : ''} · {formattedDate}
          {:else}
            Vos statistiques
          {/if}
        </h2>
        <button type="button" class="close-btn" onclick={onClose} aria-label="Fermer">×</button>
      </div>

      {#if isFinished}
        <div class="result-hero">
          <p class="result-score">
            {scoreInfo.correctCount} / {CARDS_PER_DAY}
          </p>
          <p class="result-subtitle">
            {#if scoreInfo.isPerfect}
              Sans-faute parfait ! ({scoreInfo.points} pts{mode === 'expert' ? ' · Expert ×2' : ''})
            {:else if gameState.status === 'won'}
              Bravo, axe complété ({scoreInfo.points} pts{mode === 'expert' ? ' · Expert ×2' : ''}) · {gameState.livesRemaining} vie{gameState.livesRemaining > 1 ? 's' : ''} restante{gameState.livesRemaining > 1 ? 's' : ''}.
            {:else}
              Vies épuisées ({scoreInfo.points} pts) — rendez-vous demain pour un nouveau méridien !
            {/if}
          </p>
          <div class="result-actions">
            <button type="button" class="share-btn" onclick={handleCopyShare}>
              {copied ? '✓ Copié dans le presse-papiers !' : 'Partager le résultat (sans spoiler)'}
            </button>
            <button type="button" class="map-view-btn" onclick={onClose}>
              🗺️ Voir le planisphère
            </button>
          </div>
        </div>
      {/if}

      <div class="stats-grid" aria-label="Vos statistiques">
        <div class="stat-box">
          <div class="stat-value">{stats.gamesPlayed}</div>
          <div class="stat-label">Parties</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">{winRate}%</div>
          <div class="stat-label">Victoires</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">{stats.currentStreak}</div>
          <div class="stat-label">Série actuelle</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">{stats.maxStreak}</div>
          <div class="stat-label">Meilleure série</div>
        </div>
      </div>

      {#if isFinished}
        {#if facts.length > 0}
          <h3 class="section-heading">Repères & faits surprenants</h3>
          <div class="facts-list">
            {#each facts as fact}
              <div class="fact-item">
                <strong>{fact.title}</strong>
                {fact.text}
              </div>
            {/each}
          </div>
        {/if}

        <h3 class="section-heading">Classement complet (Nord → Sud)</h3>
        <div class="recap-list">
          {#each sortedPlaces as place (place.id)}
            <div class="recap-row">
              <div>
                <span aria-hidden="true">{placeBadge(place.id)}</span>
                <strong>{place.name}</strong>
                <span class="placed-country">{place.country}</span>
              </div>
              <span class="placed-lat">{formatLatitude(place.lat)}</span>
            </div>
          {/each}
        </div>

        <div class="meridien-countdown">
          {#if nextDayReady}
            <span>Nouveau Méridien disponible</span>
            <button type="button" class="map-view-btn" onclick={() => window.location.reload()}>
              Jouer maintenant
            </button>
          {:else}
            <span>Prochain Méridien dans</span>
            <strong class="meridien-countdown-val">{countdown}</strong>
          {/if}
        </div>
      {:else}
        <p class="stats-in-progress-note">
          Terminez la partie du jour pour révéler le classement complet, le planisphère et partager votre score.
        </p>
      {/if}

      <NextGamesStrip currentGameId="meridien" {onNavigateGame} {onGoHome} {onOpenLeaderboard} />
    </div>
  </div>
{/if}
