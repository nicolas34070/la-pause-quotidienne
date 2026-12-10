<script lang="ts">
  import { getMaxDailyScore, QUESTIONS_PER_DAY } from '../engine/scoring';
  import type { GameMode, QuestionResult } from '../engine/types';

  interface Props {
    totalQuestions?: number;
    currentIndex: number;
    results: readonly QuestionResult[];
    totalScore: number;
    mode?: GameMode;
    onSelectQuestion?: (index: number) => void;
  }

  let {
    totalQuestions = QUESTIONS_PER_DAY,
    currentIndex,
    results,
    totalScore,
    mode = 'classic',
    onSelectQuestion,
  }: Props = $props();

  const maxDailyScore = $derived(getMaxDailyScore(mode));
  const slots = $derived(Array.from({ length: totalQuestions }, (_, i) => i));
</script>

<section class="score-bar" aria-label="Progression du jour">
  <div class="segments" role="list">
    {#each slots as idx (idx)}
      {@const res = results[idx]}
      {@const isCurrent = idx === currentIndex && !res}
      {@const isViewing = idx === currentIndex}
      {@const canSelect = Boolean(onSelectQuestion && (res !== undefined || idx === results.length))}
      {#if canSelect}
        <button
          type="button"
          class="segment clickable"
          class:current={isCurrent}
          class:viewing={isViewing && res !== undefined}
          class:hit={res?.hit === true}
          class:bull={res?.hit === true && res.score >= 16}
          class:miss={res?.hit === false}
          aria-current={isViewing ? 'step' : undefined}
          aria-label={res
            ? `Revoir la question ${idx + 1} : ${res.hit ? `${res.score} points` : 'manquée'}`
            : `Question ${idx + 1} en cours`}
          onclick={() => onSelectQuestion?.(idx)}
        >
          <span class="seg-index tabular">Q{idx + 1}</span>
          <span class="seg-score tabular">
            {#if res}
              {res.hit ? `+${res.score}` : '0'}
            {:else}
              •••
            {/if}
          </span>
        </button>
      {:else}
        <div
          role="listitem"
          class="segment"
          class:current={isCurrent}
          class:hit={res?.hit === true}
          class:bull={res?.hit === true && res.score >= 16}
          class:miss={res?.hit === false}
          aria-label={res
            ? `Question ${idx + 1} : ${res.hit ? `${res.score} points` : 'manquée'}`
            : isCurrent
              ? `Question ${idx + 1} en cours`
              : `Question ${idx + 1} à venir`}
        >
          <span class="seg-index tabular">Q{idx + 1}</span>
          <span class="seg-score tabular">
            {#if res}
              {res.hit ? `+${res.score}` : '0'}
            {:else if isCurrent}
              •••
            {:else}
              —
            {/if}
          </span>
        </div>
      {/if}
    {/each}
  </div>

  <div class="total-box" aria-live="polite">
    <span class="total-label">Score</span>
    <span class="total-value tabular">
      <strong>{totalScore}</strong><span class="total-max">/{maxDailyScore}</span>
    </span>
  </div>
</section>

<style>
  .score-bar {
    display: flex;
    align-items: stretch;
    gap: 12px;
    margin-bottom: 18px;
  }

  .segments {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
  }

  .segment {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 8px 4px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--bg-elevated);
    color: var(--ink);
    transition: border-color 0.2s ease, background-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
  }

  .segment.clickable {
    cursor: pointer;
  }

  .segment.clickable:hover {
    transform: translateY(-1px);
  }

  .segment.viewing {
    box-shadow: 0 0 0 2px var(--accent-ring);
  }

  .segment.current {
    border-color: var(--accent);
    background: var(--accent-soft);
    box-shadow: 0 0 0 2px var(--accent-ring);
  }

  .segment.hit {
    background: var(--hit-bg);
    border-color: var(--hit-border);
    color: var(--hit);
  }

  .segment.bull {
    background: var(--hit-bg);
    border-color: var(--hit);
    color: var(--hit);
  }

  .segment.miss {
    background: var(--miss-bg);
    border-color: var(--miss-border);
    color: var(--miss);
  }

  .seg-index {
    font-size: 0.68rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.72;
  }

  .seg-score {
    font-size: 0.88rem;
    font-weight: 700;
    line-height: 1.1;
  }

  .total-box {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: center;
    padding: 6px 14px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--bg-elevated);
    min-width: 92px;
  }

  .total-label {
    font-size: 0.68rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ink-muted);
  }

  .total-value {
    font-family: var(--font-serif);
    font-size: 1.25rem;
    line-height: 1.15;
    color: var(--ink);
  }

  .total-max {
    font-family: var(--font-sans);
    font-size: 0.82rem;
    font-weight: 500;
    color: var(--ink-muted);
  }

  @media (max-width: 480px) {
    .score-bar {
      gap: 8px;
    }

    .total-box {
      min-width: 78px;
      padding: 6px 10px;
    }

    .seg-score {
      font-size: 0.8rem;
    }
  }
</style>
