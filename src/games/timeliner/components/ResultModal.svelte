<script lang="ts">
  import { onMount } from 'svelte';
  import {
    computeScorePoints,
    type DailyPuzzle,
    type GameMode,
  } from '../engine/dailyPuzzle';
  import { buildShareText, formatPoints, type PlayerStats } from '../state/storage';
  import NextGamesStrip from '../../../components/NextGamesStrip.svelte';
  import type { GameId } from '../../../lib/games';

  interface Props {
    open: boolean;
    completed: boolean;
    mode: GameMode;
    points: number;
    puzzle: DailyPuzzle;
    results: readonly boolean[];
    stats: PlayerStats;
    countdown: string;
    nextDayReady: boolean;
    onPlayNextDay: () => void;
    onClose: () => void;
    onNavigateGame: (id: GameId) => void;
    onGoHome: () => void;
    onOpenLeaderboard?: () => void;
  }

  let {
    open,
    completed,
    mode,
    points,
    puzzle,
    results,
    stats,
    countdown,
    nextDayReady,
    onPlayNextDay,
    onClose,
    onNavigateGame,
    onGoHome,
    onOpenLeaderboard,
  }: Props = $props();

  let copied = $state(false);
  let shared = $state(false);
  let canNativeShare = $state(false);

  const score = $derived(results.filter(Boolean).length);
  const total = $derived(puzzle.queue.length);
  const breakdown = $derived(computeScorePoints(mode, score, total));
  const maxDistValue = $derived(
    Math.max(1, ...Object.values(stats.scoreDistribution)),
  );
  const verdict = $derived.by(() => {
    if (score === total) {
      return mode === 'expert' ? 'Maître du temps !' : 'Sans-faute historique';
    }
    if (score >= total - 1) return 'Remarquable précision';
    if (score >= Math.ceil(total / 2)) return 'Belle maîtrise';
    return 'Rendez-vous demain';
  });

  onMount(() => {
    canNativeShare =
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  });

  function getShareText(): string {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : undefined;
    return buildShareText(puzzle, results, mode, points, shareUrl);
  }

  async function copyShareText(): Promise<void> {
    const text = getShareText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    copied = true;
    setTimeout(() => {
      copied = false;
    }, 2400);
  }

  async function handleShare(): Promise<void> {
    if (canNativeShare) {
      const text = getShareText();
      try {
        await navigator.share({
          title: `Timeliner #${puzzle.puzzleNumber}`,
          text,
        });
        shared = true;
        setTimeout(() => {
          shared = false;
        }, 2400);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }
    await copyShareText();
  }
</script>

{#if open}
  <div
    class="modal-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="result-modal-title"
    tabindex="-1"
    onclick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') onClose();
    }}
  >
    <div class="modal-panel">
      <div class="modal-header">
        <div>
          <h2 id="result-modal-title" class="modal-title">
            {completed ? verdict : 'Statistiques'}
          </h2>
          <p class="modal-sub">
            Édition n°{puzzle.puzzleNumber} · {puzzle.bucket.label}
            {#if completed}
              · <strong>{mode === 'expert' ? 'Expert ×2' : 'Classique'}</strong>
            {/if}
          </p>
        </div>
        <button type="button" class="icon-btn" onclick={onClose} aria-label="Fermer">
          ✕
        </button>
      </div>

      {#if completed}
        <div class="score-card">
          <div class="score-top-row">
            <div class="score-big">{score}<span>/{total}</span></div>
            <div class="points-badge" class:points-expert={mode === 'expert'}>
              +{formatPoints(points)} pts
            </div>
          </div>

          {#if breakdown.perfectBonus > 0}
            <p class="bonus-line">
              Dont +{formatPoints(breakdown.perfectBonus)} pts de bonus sans-faute
            </p>
          {/if}

          <div class="emoji-strip" aria-label="Résumé visuel">
            {#each results as ok}
              <span class="result-tile" class:tile-ok={ok} class:tile-err={!ok}>
                {ok ? '✓' : '✕'}
              </span>
            {/each}
          </div>
          <div class="share-actions">
            <button type="button" class="primary-btn share-btn" onclick={handleShare}>
              {#if shared}
                ✓ Résultat partagé
              {:else if copied && !canNativeShare}
                ✓ Copié dans le presse-papiers
              {:else}
                Partager le résultat
              {/if}
            </button>
            {#if canNativeShare}
              <button
                type="button"
                class="copy-btn"
                onclick={copyShareText}
                aria-label="Copier le texte du résultat"
              >
                {copied ? '✓ Copié' : 'Copier'}
              </button>
            {/if}
          </div>
        </div>
      {/if}

      <div class="stats-grid">
        <div class="stat-box">
          <span class="stat-val">{stats.gamesPlayed}</span>
          <span class="stat-label">Parties</span>
        </div>
        <div class="stat-box">
          <span class="stat-val">{formatPoints(stats.totalPoints)}</span>
          <span class="stat-label">Points</span>
        </div>
        <div class="stat-box">
          <span class="stat-val">{stats.currentStreak}</span>
          <span class="stat-label">Série</span>
        </div>
        <div class="stat-box">
          <span class="stat-val">{formatPoints(stats.bestPoints)}</span>
          <span class="stat-label">Record pts</span>
        </div>
      </div>

      <div class="dist-section">
        <h3 class="section-heading">Répartition des scores</h3>
        <div class="dist-bars">
          {#each [6, 5, 4, 3, 2, 1, 0] as bucketScore}
            {@const count = stats.scoreDistribution[bucketScore] ?? 0}
            {@const pct = Math.round((count / maxDistValue) * 100)}
            <div class="dist-row">
              <span class="dist-key">{bucketScore}/{total}</span>
              <div class="dist-track">
                <div
                  class="dist-fill"
                  class:dist-current={completed && score === bucketScore}
                  style={`width: ${Math.max(count > 0 ? 12 : 0, pct)}%`}
                >
                  {#if count > 0}
                    <span>{count}</span>
                  {/if}
                </div>
              </div>
            </div>
          {/each}
        </div>
      </div>

      <div class="next-footer">
        {#if nextDayReady}
          <span class="next-label">Nouvelle édition disponible</span>
          <button
            type="button"
            class="reload-btn"
            onclick={onPlayNextDay}
          >
            Jouer maintenant
          </button>
        {:else}
          <span class="next-label">Prochain Timeliner</span>
          <span class="next-timer">{countdown}</span>
        {/if}
      </div>

      <NextGamesStrip currentGameId="timeliner" {onNavigateGame} {onGoHome} {onOpenLeaderboard} />
    </div>
  </div>
{/if}

<style>
  .modal-sub {
    margin: 4px 0 0;
    font-size: 0.82rem;
    color: var(--ink-muted);
  }

  .score-card {
    background: var(--bg-paper);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    padding: 18px;
    text-align: center;
    margin-bottom: 18px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .score-top-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }

  .score-big {
    font-family: var(--font-serif);
    font-size: 2.4rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.02em;
  }

  .score-big span {
    font-size: 1.15rem;
    color: var(--ink-muted);
    font-weight: 400;
    margin-left: 2px;
  }

  .points-badge {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.92rem;
    font-weight: 700;
    padding: 5px 11px;
    border-radius: 999px;
    background: var(--ok-bg);
    color: var(--ok);
    border: 1px solid var(--ok-border);
  }

  .points-badge.points-expert {
    background: rgba(196, 74, 50, 0.12);
    color: var(--brand-accent);
    border-color: rgba(196, 74, 50, 0.35);
  }

  .bonus-line {
    margin: -4px 0 0;
    font-size: 0.76rem;
    font-weight: 600;
    color: var(--ok);
  }

  .emoji-strip {
    display: flex;
    gap: 6px;
  }

  .result-tile {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 6px;
    font-size: 0.82rem;
    font-weight: 700;
    color: #fff;
  }

  .tile-ok {
    background: var(--ok);
  }

  .tile-err {
    background: var(--err);
  }

  .share-actions {
    display: flex;
    gap: 8px;
    width: 100%;
    margin-top: 2px;
  }

  .share-btn {
    flex: 1;
  }

  .copy-btn {
    flex-shrink: 0;
    padding: 0 14px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--bg-card);
    color: var(--ink);
    font-size: 0.85rem;
    font-weight: 600;
    transition: background-color 140ms ease, border-color 140ms ease;
  }

  .copy-btn:hover {
    background: var(--bg-subtle);
  }

  .stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-bottom: 18px;
  }

  .stat-box {
    background: var(--bg-paper);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 10px 4px;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .stat-val {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 1.05rem;
    font-weight: 700;
  }

  .stat-label {
    font-size: 0.65rem;
    color: var(--ink-muted);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .section-heading {
    margin: 0 0 10px;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--ink-muted);
  }

  .dist-bars {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-bottom: 18px;
  }

  .dist-row {
    display: grid;
    grid-template-columns: 34px 1fr;
    align-items: center;
    gap: 8px;
  }

  .dist-key {
    font-family: var(--font-mono);
    font-size: 0.75rem;
    color: var(--ink-secondary);
  }

  .dist-track {
    height: 18px;
    background: var(--bg-subtle);
    border-radius: 4px;
    overflow: hidden;
  }

  .dist-fill {
    height: 100%;
    background: var(--ink-muted);
    color: var(--bg-paper);
    font-family: var(--font-mono);
    font-size: 0.7rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding-right: 6px;
    transition: width 300ms ease;
  }

  .dist-fill.dist-current {
    background: var(--ok);
  }

  .next-footer {
    padding-top: 14px;
    border-top: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .next-label {
    font-size: 0.82rem;
    color: var(--ink-muted);
  }

  .next-timer {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 1rem;
    font-weight: 700;
  }

  .reload-btn {
    padding: 7px 14px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--brand-accent);
    background: var(--brand-accent);
    color: #fff;
    font-size: 0.82rem;
    font-weight: 600;
    transition: opacity 140ms ease;
  }

  .reload-btn:hover {
    opacity: 0.9;
  }
</style>
