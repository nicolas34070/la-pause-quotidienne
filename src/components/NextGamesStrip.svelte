<script lang="ts">
  import { GAMES, type GameId } from '../lib/games';
  import { getDailySummaries } from '../lib/dailySummary';

  interface Props {
    currentGameId: GameId;
    onNavigateGame: (id: GameId) => void;
    onGoHome: () => void;
    onOpenLeaderboard?: () => void;
  }

  let { currentGameId, onNavigateGame, onGoHome, onOpenLeaderboard }: Props = $props();

  const summaries = $derived(getDailySummaries());
  const otherGames = $derived(GAMES.filter((g) => g.id !== currentGameId));
  const remainingCount = $derived(
    otherGames.filter((g) => summaries[g.id].status !== 'done').length,
  );
</script>

<section class="next-games" aria-label="Autres jeux du jour">
  <div class="next-games-head">
    <h3>Autres jeux du jour</h3>
    <span class="next-games-hint">
      {#if remainingCount === 0}
        Tous terminés ✨
      {:else if remainingCount === 1}
        1 jeu restant
      {:else}
        {remainingCount} jeux restants
      {/if}
    </span>
  </div>

  <div class="next-games-grid">
    {#each otherGames as game (game.id)}
      {@const summary = summaries[game.id]}
      <button
        type="button"
        class="next-game-card"
        class:is-done={summary.status === 'done'}
        onclick={() => onNavigateGame(game.id)}
      >
        <div class="ng-top">
          <span class="ng-dot" style="background: {game.accentVar}" aria-hidden="true"></span>
          <span class="ng-name">{game.name}</span>
        </div>
        <span class="ng-status">
          {#if summary.status === 'done'}
            ✓ {summary.scoreLabel}
          {:else if summary.status === 'in_progress'}
            {summary.progressLabel}
          {:else}
            À jouer →
          {/if}
        </span>
      </button>
    {/each}
  </div>

  <div class="next-games-actions">
    {#if onOpenLeaderboard}
      <button type="button" class="lb-open-btn" onclick={onOpenLeaderboard}>
        🏆 Voir le classement
      </button>
    {/if}
    <button type="button" class="hub-return-btn" onclick={onGoHome}>
      Retour à l’accueil
    </button>
  </div>
</section>

<style>
  .next-games {
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1px solid var(--border);
  }

  .next-games-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
  }

  .next-games-head h3 {
    margin: 0;
    font-size: 0.78rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ink-muted);
  }

  .next-games-hint {
    font-size: 0.76rem;
    color: var(--ink-muted);
  }

  .next-games-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }

  .next-game-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 5px;
    padding: 10px 11px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: var(--bg-subtle);
    text-align: left;
    transition: border-color 140ms ease, background-color 140ms ease, transform 120ms ease;
  }

  .next-game-card:hover {
    border-color: var(--border-strong);
    background: var(--surface-hover);
    transform: translateY(-1px);
  }

  .next-game-card.is-done {
    opacity: 0.78;
  }

  .ng-top {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .ng-dot {
    width: 8px;
    height: 8px;
    border-radius: 2.5px;
    flex-shrink: 0;
  }

  .ng-name {
    font-family: var(--font-serif);
    font-size: 0.96rem;
    font-weight: 700;
    color: var(--ink);
  }

  .ng-status {
    font-size: 0.74rem;
    font-weight: 600;
    color: var(--ink-secondary);
  }

  .next-game-card.is-done .ng-status {
    color: var(--good);
  }

  .next-games-actions {
    margin-top: 10px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 8px;
  }

  .lb-open-btn {
    width: 100%;
    padding: 9px 12px;
    border-radius: var(--radius-sm);
    border: 1px solid color-mix(in srgb, var(--accent) 36%, var(--border));
    background: var(--accent-soft);
    color: var(--ink);
    font-size: 0.82rem;
    font-weight: 600;
    transition: background-color 140ms ease, border-color 140ms ease;
  }

  .lb-open-btn:hover {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 18%, transparent);
  }

  .hub-return-btn {
    width: 100%;
    padding: 9px 12px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: transparent;
    color: var(--ink-secondary);
    font-size: 0.82rem;
    font-weight: 600;
    transition: background-color 140ms ease, color 140ms ease;
  }

  .hub-return-btn:hover {
    background: var(--bg-subtle);
    color: var(--ink);
  }

  @media (max-width: 480px) {
    .next-games-grid {
      grid-template-columns: 1fr;
    }

    .next-game-card {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
  }
</style>
