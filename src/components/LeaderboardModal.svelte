<script lang="ts">
  import { GAMES } from '../lib/games';
  import { getLocalDateKey } from '../games/calibre/engine/date';
  import {
    fetchLeaderboard,
    type LeaderboardEntry,
    type LeaderboardGameFilter,
    type LeaderboardPeriod,
    type PlayerProfile,
  } from '../lib/leaderboard';

  interface Props {
    open: boolean;
    profile: PlayerProfile | null;
    onOpenProfile: () => void;
    onClose: () => void;
  }

  let { open, profile, onOpenProfile, onClose }: Props = $props();

  let period = $state<LeaderboardPeriod>('day');
  let game = $state<LeaderboardGameFilter>('all');
  let selectedLeagueCode = $state<string>(''); // '' = Général

  let loading = $state(false);
  let errorMsg = $state('');
  let entries = $state<LeaderboardEntry[]>([]);
  let meEntry = $state<LeaderboardEntry | null>(null);

  async function load(): Promise<void> {
    loading = true;
    errorMsg = '';
    const res = await fetchLeaderboard({
      period,
      game,
      dateKey: getLocalDateKey(),
      leagueCode: selectedLeagueCode || undefined,
    });
    loading = false;
    if (!res.ok) {
      errorMsg = res.error;
      entries = [];
      meEntry = null;
      return;
    }
    entries = res.data.entries;
    meEntry = res.data.me ?? null;
  }

  $effect(() => {
    if (!open) return;
    // Track reactive dependencies
    void period;
    void game;
    void selectedLeagueCode;
    void profile?.playerId;
    void load();
  });

  function rankDisplay(rank: number): string {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  }

  function handleBackdropClick(e: MouseEvent): void {
    if (e.target === e.currentTarget) onClose();
  }

  function handleKeydown(e: KeyboardEvent): void {
    if (open && e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="modal-backdrop" onclick={handleBackdropClick}>
    <div class="modal-card lb-modal" role="dialog" aria-modal="true" aria-labelledby="lb-title">
      <div class="modal-header">
        <h2 id="lb-title">🏆 Classement</h2>
        <button type="button" class="modal-close" onclick={onClose} aria-label="Fermer">✕</button>
      </div>

      {#if !profile}
        <div class="join-banner">
          <span>Choisissez un pseudo en 2 secondes pour apparaître au classement !</span>
          <button type="button" class="primary-btn mini-cta" onclick={onOpenProfile}>
            Choisir mon pseudo
          </button>
        </div>
      {/if}

      <!-- Scope: Général + private leagues -->
      <div class="scope-row">
        <button
          type="button"
          class="pill-btn"
          class:active={selectedLeagueCode === ''}
          onclick={() => (selectedLeagueCode = '')}
        >
          Général
        </button>
        {#if profile}
          {#each profile.leagues as lg (lg.id)}
            <button
              type="button"
              class="pill-btn"
              class:active={selectedLeagueCode === lg.code}
              onclick={() => (selectedLeagueCode = lg.code)}
            >
              👥 {lg.name}
            </button>
          {/each}
        {/if}
        <button type="button" class="pill-btn ghost" onclick={onOpenProfile}>
          + Ligue
        </button>
      </div>

      <!-- Period & Game filters -->
      <div class="filters-bar">
        <div class="segmented" role="tablist" aria-label="Période">
          <button
            type="button"
            role="tab"
            aria-selected={period === 'day'}
            class:active={period === 'day'}
            onclick={() => (period = 'day')}
          >
            Jour
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={period === 'week'}
            class:active={period === 'week'}
            onclick={() => (period = 'week')}
          >
            Semaine
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={period === 'month'}
            class:active={period === 'month'}
            onclick={() => (period = 'month')}
          >
            Mois
          </button>
        </div>

        <select class="game-select" bind:value={game} aria-label="Filtrer par jeu">
          <option value="all">Tous les jeux (Global)</option>
          {#each GAMES as g (g.id)}
            <option value={g.id}>{g.name}</option>
          {/each}
        </select>
      </div>

      {#if loading}
        <p class="lb-state">Chargement du classement…</p>
      {:else if errorMsg}
        <p class="lb-state error">{errorMsg}</p>
      {:else if entries.length === 0}
        <p class="lb-state">
          Aucun score enregistré sur cette période pour le moment. Soyez le premier !
        </p>
      {:else}
        <ol class="lb-list">
          {#each entries as entry (entry.rank)}
            <li class="lb-row" class:is-me={entry.isMe}>
              <span class="lb-rank">{rankDisplay(entry.rank)}</span>
              <div class="lb-player">
                <span class="lb-pseudo">
                  {entry.pseudo}
                  {#if entry.isMe}<span class="me-tag">Vous</span>{/if}
                </span>
                <span class="lb-meta">
                  {entry.gamesCount} partie{entry.gamesCount > 1 ? 's' : ''}
                  {#if entry.expertCount > 0}
                    · ⚡ {entry.expertCount} Expert
                  {/if}
                </span>
              </div>
              <span class="lb-pts">{entry.totalPoints} pts</span>
            </li>
          {/each}
        </ol>

        {#if meEntry}
          <div class="lb-me-sep" aria-hidden="true">•••</div>
          <div class="lb-row is-me">
            <span class="lb-rank">{rankDisplay(meEntry.rank)}</span>
            <div class="lb-player">
              <span class="lb-pseudo">
                {meEntry.pseudo}
                <span class="me-tag">Vous</span>
              </span>
              <span class="lb-meta">
                {meEntry.gamesCount} partie{meEntry.gamesCount > 1 ? 's' : ''}
                {#if meEntry.expertCount > 0}
                  · ⚡ {meEntry.expertCount} Expert
                {/if}
              </span>
            </div>
            <span class="lb-pts">{meEntry.totalPoints} pts</span>
          </div>
        {/if}
      {/if}
    </div>
  </div>
{/if}

<style>
  .lb-modal {
    max-width: 580px;
  }

  .join-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 13px;
    border-radius: var(--radius-md);
    background: var(--accent-soft);
    border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
    font-size: 0.84rem;
    color: var(--ink);
    margin-bottom: 14px;
  }

  .mini-cta {
    padding: 7px 12px;
    font-size: 0.8rem;
    white-space: nowrap;
  }

  .scope-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
  }

  .pill-btn {
    padding: 6px 11px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--bg-subtle);
    color: var(--ink-secondary);
    font-size: 0.8rem;
    font-weight: 600;
  }

  .pill-btn.active {
    background: var(--ink);
    color: var(--bg);
    border-color: var(--ink);
  }

  .pill-btn.ghost {
    background: transparent;
    border-style: dashed;
  }

  .filters-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 14px;
    flex-wrap: wrap;
  }

  .segmented {
    display: inline-flex;
    padding: 3px;
    border-radius: var(--radius-sm);
    background: var(--bg-subtle);
    border: 1px solid var(--border);
  }

  .segmented button {
    padding: 6px 11px;
    border-radius: 6px;
    border: none;
    background: transparent;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--ink-secondary);
  }

  .segmented button.active {
    background: var(--bg-elevated);
    color: var(--ink);
    box-shadow: var(--shadow-xs);
  }

  .game-select {
    padding: 7px 10px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--bg);
    color: var(--ink);
    font-size: 0.82rem;
    font-weight: 600;
  }

  .lb-state {
    text-align: center;
    padding: 28px 12px;
    margin: 0;
    font-size: 0.88rem;
    color: var(--ink-muted);
  }

  .lb-state.error {
    color: var(--bad);
  }

  .lb-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .lb-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border-radius: var(--radius-sm);
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .lb-row.is-me {
    background: var(--accent-soft);
    border-color: color-mix(in srgb, var(--accent) 45%, transparent);
  }

  .lb-rank {
    width: 32px;
    text-align: center;
    font-family: var(--font-mono);
    font-size: 0.92rem;
    font-weight: 700;
    flex-shrink: 0;
  }

  .lb-player {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .lb-pseudo {
    font-weight: 700;
    font-size: 0.92rem;
    color: var(--ink);
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .me-tag {
    font-size: 0.68rem;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--ink);
    color: var(--bg);
  }

  .lb-meta {
    font-size: 0.75rem;
    color: var(--ink-muted);
  }

  .lb-pts {
    font-family: var(--font-mono);
    font-size: 0.96rem;
    font-weight: 700;
    color: var(--ink);
    white-space: nowrap;
  }

  .lb-me-sep {
    text-align: center;
    font-size: 0.78rem;
    letter-spacing: 0.25em;
    color: var(--ink-muted);
    padding: 6px 0;
  }
</style>
