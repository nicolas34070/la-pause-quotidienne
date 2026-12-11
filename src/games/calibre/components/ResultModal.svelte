<script lang="ts">
  import { DECK_SIZE } from '../engine/daily';
  import { computePoints, computeProportionalScale, formatShareText, getScore } from '../engine/game';
  import type { DailyChallenge, GameState, PlayerStats } from '../engine/types';
  import NextGamesStrip from '../../../components/NextGamesStrip.svelte';
  import { getLocalCountdown } from '../../../lib/countdown';
  import type { GameId } from '../../../lib/games';

  interface Props {
    open: boolean;
    challenge: DailyChallenge;
    game: GameState;
    stats: PlayerStats;
    siteUrl: string;
    onClose: () => void;
    onNavigateGame: (id: GameId) => void;
    onGoHome: () => void;
    onOpenLeaderboard?: () => void;
  }

  let { open, challenge, game, stats, siteUrl, onClose, onNavigateGame, onGoHome, onOpenLeaderboard }: Props = $props();

  let copied = $state(false);
  let activeDotId = $state<string | null>(null);
  let countdown = $state('');
  let nextDayReady = $state(false);

  const isFinished = $derived(game.status !== 'playing');

  $effect(() => {
    if (!open || !isFinished) return;
    const tick = (): void => {
      const next = getLocalCountdown(challenge.dateKey);
      countdown = next.countdown;
      nextDayReady = next.nextDayReady;
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  });
  const isExpert = $derived(game.mode === 'expert');
  const score = $derived(getScore(game));
  const points = $derived(computePoints(game));
  const winRate = $derived(
    stats.gamesPlayed > 0 ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) : 0
  );

  const outcomeById = $derived.by(() => {
    const map = new Map<string, 'anchor' | 'correct' | 'wrong' | 'unplayed'>();
    for (const item of challenge.allItemsSorted) {
      map.set(item.id, 'unplayed');
    }
    for (const placed of game.board) {
      map.set(placed.item.id, placed.outcome);
    }
    return map;
  });

  const scaleViz = $derived(
    computeProportionalScale(challenge.allItemsSorted, challenge.dimension)
  );

  const emojiRow = $derived.by(() => {
    const out: string[] = [];
    for (let i = 0; i < DECK_SIZE; i += 1) {
      const r = game.results[i];
      if (r === 'correct') out.push('🟩');
      else if (r === 'wrong') out.push('🟥');
      else out.push('⬜');
    }
    return out.join('');
  });

  const activeDotInfo = $derived(
    activeDotId ? challenge.allItemsSorted.find((i) => i.id === activeDotId) ?? null : null
  );

  async function handleShare(): Promise<void> {
    const text = formatShareText(game, challenge, siteUrl);
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2200);
    } catch {
      // Fallback copy
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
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
</script>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="modal-backdrop" onclick={handleBackdropClick}>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div class="modal-header">
        <div>
          <h2 id="result-title" class="modal-title">
            {#if isFinished}
              {game.status === 'won' ? 'Bilan du jour' : 'Partie terminée'} — Calibre #{challenge.dayNumber}{isExpert ? ' ⚡ Expert' : ''}
            {:else}
              Vos statistiques
            {/if}
          </h2>
          <p class="modal-subtitle">
            Thème du jour : {challenge.dimensionMeta.label} ({challenge.dimensionMeta.prompt.toLowerCase()})
          </p>
        </div>
        <button type="button" class="icon-btn" onclick={onClose} aria-label="Fermer">✕</button>
      </div>

      {#if isFinished}
        <div class="result-summary-row">
          <div>
            <div class="result-score-big">{score} / {DECK_SIZE}</div>
            <div style="font-family: var(--font-mono); font-size: 0.85rem; font-weight: 700; color: var(--accent); margin-bottom: 4px;">
              {points} pts {isExpert ? '(Expert ×2)' : ''}
            </div>
            <div class="result-grid-emojis" aria-label="Grille de résultats">{emojiRow}</div>
          </div>

          <button type="button" class="btn-primary" onclick={handleShare}>
            {#if copied}
              ✓ Copié dans le presse-papiers
            {:else}
              Partager mon résultat
            {/if}
          </button>
        </div>
      {/if}

      <div class="stats-grid" aria-label="Statistiques enregistrées">
        <div class="stat-box">
          <div class="stat-value">{stats.gamesPlayed}</div>
          <div class="stat-label">Parties</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">{winRate} %</div>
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
        <div class="viz-box">
          <div class="viz-header">
            <span>Écarts proportionnels</span>
            <span>{scaleViz.isLogScale ? 'Échelle logarithmique' : 'Échelle linéaire'}</span>
          </div>

          <div class="viz-track" role="img" aria-label="Position proportionnelle des 8 objets du jour">
            <div class="viz-line"></div>
            {#each scaleViz.markers as marker, idx (marker.id)}
              {@const outcome = outcomeById.get(marker.id) ?? 'unplayed'}
              <button
                type="button"
                class={`viz-dot outcome-${outcome}`}
                style={`left: ${marker.percent}%;`}
                title={`${idx + 1}. ${marker.label} — ${marker.displayValue}`}
                onmouseenter={() => (activeDotId = marker.id)}
                onfocus={() => (activeDotId = marker.id)}
                onclick={() => (activeDotId = marker.id)}
              >
                {idx + 1}
              </button>
            {/each}
          </div>

          <div class="viz-endpoints">
            <span>{challenge.allItemsSorted[0]?.displayValue}</span>
            <span>
              {#if activeDotInfo}
                {activeDotInfo.label} : <strong>{activeDotInfo.displayValue}</strong>
              {:else}
                Survolez ou touchez un point numéroté
              {/if}
            </span>
            <span>{challenge.allItemsSorted[challenge.allItemsSorted.length - 1]?.displayValue}</span>
          </div>
        </div>

        <div>
          <h3 style="margin: 0 0 0.5rem; font-size: 0.9rem; font-family: var(--font-mono); text-transform: uppercase; letter-spacing: 0.05em; color: var(--ink-muted);">
            Échelle complète ordonnée
          </h3>
          <ol class="ordered-list">
            {#each challenge.allItemsSorted as item, idx (item.id)}
              {@const outcome = outcomeById.get(item.id) ?? 'unplayed'}
              <li class="ordered-item">
                <div class="ordered-item-top">
                  <div>
                    <span class="ordered-rank">#{idx + 1}</span>
                    <strong>{item.label}</strong>
                    {#if outcome === 'anchor'}
                      <span class="card-badge anchor">Repère</span>
                    {:else if outcome === 'correct'}
                      <span class="card-badge correct">✓</span>
                    {:else if outcome === 'wrong'}
                      <span class="card-badge wrong">✕</span>
                    {:else}
                      <span class="card-badge anchor">Non joué</span>
                    {/if}
                  </div>
                  <span class="card-value" style="font-size: 0.82rem; padding: 0.12rem 0.4rem;">
                    {item.displayValue}
                  </span>
                </div>
                <div class="ordered-note">{item.subtitle} — {item.sourceNote}</div>
              </li>
            {/each}
          </ol>
        </div>

        <div class="calibre-countdown">
          {#if nextDayReady}
            <span>Nouveau Calibre disponible</span>
            <button type="button" class="btn-primary" onclick={() => window.location.reload()}>
              Jouer maintenant
            </button>
          {:else}
            <span>Prochain Calibre dans</span>
            <strong class="calibre-countdown-val">{countdown}</strong>
          {/if}
        </div>
      {:else}
        <p style="margin: 0; font-size: 0.88rem; color: var(--ink-muted);">
          Terminez la partie du jour pour révéler l’échelle complète, les écarts proportionnels et
          partager votre score.
        </p>
      {/if}

      <NextGamesStrip currentGameId="calibre" {onNavigateGame} {onGoHome} {onOpenLeaderboard} />
    </div>
  </div>
{/if}

<style>
  .calibre-countdown {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 0.86rem;
    color: var(--ink-muted);
  }

  .calibre-countdown-val {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 1rem;
    color: var(--ink);
  }
</style>
