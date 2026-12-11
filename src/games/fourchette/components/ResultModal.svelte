<script lang="ts">
  import {
    buildShareText,
    formatValue,
    getMaxDailyScore,
    getResultEmoji,
    getScoreVerdict,
  } from '../engine/scoring';
  import type { DailyProgress, PlayerStats, Question } from '../engine/types';
  import NextGamesStrip from '../../../components/NextGamesStrip.svelte';
  import type { GameId } from '../../../lib/games';

  interface Props {
    open: boolean;
    puzzleNumber: number;
    questions: readonly Question[];
    progress: DailyProgress;
    stats: PlayerStats;
    onClose: () => void;
    onNavigateGame: (id: GameId) => void;
    onGoHome: () => void;
    onOpenLeaderboard?: () => void;
  }

  let { open, puzzleNumber, questions, progress, stats, onClose, onNavigateGame, onGoHome, onOpenLeaderboard }: Props = $props();

  let copied = $state(false);
  let copyError = $state(false);
  let countdown = $state('');

  const mode = $derived(progress.mode === 'expert' ? 'expert' : 'classic');
  const maxDailyScore = $derived(getMaxDailyScore(mode));
  const verdict = $derived(getScoreVerdict(progress.totalScore, mode));
  const avgScore = $derived(
    stats.gamesPlayed > 0 ? Math.round(stats.totalScoreSum / stats.gamesPlayed) : 0,
  );
  const hitRate = $derived(
    stats.totalQuestions > 0 ? Math.round((stats.totalHits / stats.totalQuestions) * 100) : 0,
  );
  const maxDist = $derived(Math.max(1, ...stats.scoreDistribution));
  const distLabels = ['0–20', '21–40', '41–60', '61–80', '81–100'];

  function updateCountdown(): void {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    const diffSec = Math.max(0, Math.floor((tomorrow.getTime() - now.getTime()) / 1000));
    const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
    const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
    const s = String(diffSec % 60).padStart(2, '0');
    countdown = `${h}:${m}:${s}`;
  }

  $effect(() => {
    if (!open) return;
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  });

  async function handleShare(): Promise<void> {
    const text = buildShareText(
      puzzleNumber,
      progress.results,
      progress.totalScore,
      progress.averageWidthPct,
      mode,
    );
    copyError = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2400);
    } catch {
      copyError = true;
    }
  }

  function handleKeyDown(e: KeyboardEvent): void {
    if (open && e.key === 'Escape') {
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeyDown} />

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
    onkeydown={handleKeyDown}
  >
    <div class="modal-panel">
      <div class="modal-header">
        <h2 id="result-modal-title" class="modal-title">
          {progress.completed
            ? `Bilan · Fourchette #${puzzleNumber}${mode === 'expert' ? ' ⚡ Expert' : ''}`
            : 'Vos statistiques'}
        </h2>
        <button type="button" class="icon-btn" onclick={onClose} aria-label="Fermer">
          ✕
        </button>
      </div>

      {#if progress.completed}
        <div class="hero-score">
          <div class="big-score tabular">
            {progress.totalScore}<span class="big-max">/{maxDailyScore}</span>
          </div>
          <p class="verdict-title">{verdict.title}</p>
          <p class="verdict-sub">{verdict.subtitle}</p>
          <div class="emoji-strip" aria-hidden="true">
            {progress.results.map(getResultEmoji).join(' ')}
          </div>
          <p class="width-stat tabular">
            Largeur moyenne de vos fourchettes : <strong>{progress.averageWidthPct} %</strong>
          </p>
        </div>

        <div class="share-block">
          <button type="button" class="primary-btn" onclick={handleShare}>
            {copied ? '✓ Résultat copié dans le presse-papiers !' : 'Partager mon résultat'}
          </button>
          {#if copyError}
            <p class="copy-fallback tabular">
              {buildShareText(
                puzzleNumber,
                progress.results,
                progress.totalScore,
                progress.averageWidthPct,
              )}
            </p>
          {/if}
        </div>

        <div class="recap-section">
          <h3 class="section-heading">Récapitulatif du jour</h3>
          <ul class="recap-list">
            {#each progress.results as res, i (res.questionId)}
              {@const q = questions[i]}
              {#if q}
                <li class="recap-item">
                  <span class="recap-emoji">{getResultEmoji(res)}</span>
                  <div class="recap-body">
                    <div class="recap-prompt">{q.prompt}</div>
                    <div class="recap-numbers tabular">
                      Votre fourchette : {formatValue(res.min, q.unit, q.step)} – {formatValue(res.max, q.unit, q.step)}
                      · Réponse : <strong>{formatValue(res.answer, q.unit, q.step)}</strong>
                    </div>
                  </div>
                  <span class="recap-pts tabular" class:hit={res.hit} class:miss={!res.hit}>
                    {res.hit ? `+${res.score}` : '0'}
                  </span>
                </li>
              {/if}
            {/each}
          </ul>
        </div>
      {/if}

      <div class="stats-section">
        <h3 class="section-heading">Statistiques personnelles</h3>
        <div class="stats-grid">
          <div class="stat-tile">
            <span class="stat-val tabular">{stats.gamesPlayed}</span>
            <span class="stat-lbl">Parties</span>
          </div>
          <div class="stat-tile">
            <span class="stat-val tabular">{stats.currentStreak}</span>
            <span class="stat-lbl">Série</span>
          </div>
          <div class="stat-tile">
            <span class="stat-val tabular">{stats.bestScore}</span>
            <span class="stat-lbl">Record</span>
          </div>
          <div class="stat-tile">
            <span class="stat-val tabular">{avgScore}</span>
            <span class="stat-lbl">Moyenne</span>
          </div>
        </div>

        {#if stats.gamesPlayed > 0}
          <p class="precision-note tabular">
            Taux de réussite dans la fourchette : <strong>{hitRate} %</strong> · Meilleure série : <strong>{stats.maxStreak}</strong>
          </p>

          <div class="dist-chart" aria-label="Répartition des scores">
            {#each stats.scoreDistribution as count, idx (idx)}
              <div class="dist-row">
                <span class="dist-label tabular">{distLabels[idx]}</span>
                <div class="dist-bar-wrap">
                  <div
                    class="dist-bar"
                    style:width="{Math.max(count > 0 ? 10 : 2, Math.round((count / maxDist) * 100))}%"
                    class:empty={count === 0}
                  ></div>
                </div>
                <span class="dist-count tabular">{count}</span>
              </div>
            {/each}
          </div>
        {:else}
          <p class="empty-stats">Terminez votre première partie pour voir vos statistiques.</p>
        {/if}
      </div>

      {#if progress.completed}
        <div class="countdown-box">
          <span>Prochaine Fourchette dans</span>
          <strong class="tabular">{countdown}</strong>
        </div>
      {/if}

      <NextGamesStrip currentGameId="fourchette" {onNavigateGame} {onGoHome} {onOpenLeaderboard} />
    </div>
  </div>
{/if}

<style>
  .hero-score {
    text-align: center;
    padding: 18px 14px;
    border-radius: var(--radius-md);
    background: var(--bg);
    border: 1px solid var(--border);
    margin-bottom: 16px;
  }

  .big-score {
    font-family: var(--font-serif);
    font-size: 3rem;
    font-weight: 700;
    line-height: 1;
    color: var(--ink);
  }

  .big-max {
    font-family: var(--font-sans);
    font-size: 1.15rem;
    font-weight: 500;
    color: var(--ink-muted);
  }

  .verdict-title {
    margin: 8px 0 2px;
    font-weight: 700;
    font-size: 1.05rem;
    color: var(--ink);
  }

  .verdict-sub {
    margin: 0 0 10px;
    font-size: 0.86rem;
    color: var(--ink-secondary);
  }

  .emoji-strip {
    font-size: 1.35rem;
    letter-spacing: 0.08em;
    margin-bottom: 6px;
  }

  .width-stat {
    margin: 0;
    font-size: 0.82rem;
    color: var(--ink-muted);
  }

  .share-block {
    margin-bottom: 20px;
  }

  .copy-fallback {
    margin: 10px 0 0;
    padding: 10px;
    border-radius: var(--radius-sm);
    background: var(--bg-subtle);
    font-size: 0.82rem;
    white-space: pre-line;
  }

  .section-heading {
    margin: 0 0 10px;
    font-size: 0.76rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ink-muted);
  }

  .recap-section {
    margin-bottom: 20px;
  }

  .recap-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .recap-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .recap-emoji {
    font-size: 1rem;
    line-height: 1.3;
  }

  .recap-body {
    flex: 1;
    min-width: 0;
  }

  .recap-prompt {
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--ink);
    line-height: 1.35;
    margin-bottom: 2px;
  }

  .recap-numbers {
    font-size: 0.78rem;
    color: var(--ink-muted);
  }

  .recap-pts {
    font-weight: 700;
    font-size: 0.88rem;
    white-space: nowrap;
  }

  .recap-pts.hit {
    color: var(--hit);
  }

  .recap-pts.miss {
    color: var(--miss);
  }

  .stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-bottom: 12px;
  }

  .stat-tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 10px 6px;
    border-radius: 10px;
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .stat-val {
    font-family: var(--font-serif);
    font-size: 1.35rem;
    font-weight: 700;
    color: var(--ink);
  }

  .stat-lbl {
    font-size: 0.72rem;
    color: var(--ink-muted);
  }

  .precision-note {
    margin: 0 0 12px;
    font-size: 0.82rem;
    color: var(--ink-secondary);
    text-align: center;
  }

  .dist-chart {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .dist-row {
    display: grid;
    grid-template-columns: 52px 1fr 26px;
    align-items: center;
    gap: 8px;
    font-size: 0.78rem;
  }

  .dist-label {
    color: var(--ink-muted);
    text-align: right;
  }

  .dist-bar-wrap {
    height: 12px;
    border-radius: 999px;
    background: var(--bg-subtle);
    overflow: hidden;
  }

  .dist-bar {
    height: 100%;
    border-radius: 999px;
    background: var(--accent);
  }

  .dist-bar.empty {
    background: var(--border-strong);
    opacity: 0.45;
  }

  .dist-count {
    font-weight: 600;
    color: var(--ink-secondary);
  }

  .empty-stats {
    margin: 6px 0 0;
    font-size: 0.86rem;
    color: var(--ink-muted);
    text-align: center;
  }

  .countdown-box {
    margin-top: 18px;
    padding-top: 14px;
    border-top: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.88rem;
    color: var(--ink-secondary);
  }

  .countdown-box strong {
    font-size: 1.05rem;
    color: var(--ink);
  }
</style>
