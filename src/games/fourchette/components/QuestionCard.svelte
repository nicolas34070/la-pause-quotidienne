<script lang="ts">
  import {
    calculatePotentialScore,
    formatValue,
    getMaxBracketWidth,
    getMaxPointsPerQuestion,
  } from '../engine/scoring';
  import { CATEGORY_META, type GameMode, type Question, type QuestionResult } from '../engine/types';
  import RangeSlider from './RangeSlider.svelte';

  interface Props {
    question: Question;
    questionNumber: number;
    totalQuestions: number;
    mode?: GameMode;
    minVal: number;
    maxVal: number;
    result: QuestionResult | null;
    isLastQuestion: boolean;
    onRangeChange: (nextMin: number, nextMax: number) => void;
    onSubmit: () => void;
    onNext: () => void;
  }

  let {
    question,
    questionNumber,
    totalQuestions,
    mode = 'classic',
    minVal,
    maxVal,
    result,
    isLastQuestion,
    onRangeChange,
    onSubmit,
    onNext,
  }: Props = $props();

  const categoryInfo = $derived(CATEGORY_META[question.category]);
  const maxPoints = $derived(getMaxPointsPerQuestion(mode));
  const maxWidth = $derived(
    mode === 'expert'
      ? getMaxBracketWidth(question.minBound, question.maxBound, question.step, 'expert')
      : undefined,
  );
  const potentialScore = $derived(
    calculatePotentialScore(minVal, maxVal, question.minBound, question.maxBound, mode),
  );
  const widthPct = $derived(
    Math.round(((maxVal - minVal) / Math.max(1e-9, question.maxBound - question.minBound)) * 100),
  );
  const riskLabel = $derived(
    potentialScore === 0
      ? 'Resserrez la fourchette'
      : potentialScore >= maxPoints * 0.8
        ? 'Audacieux'
        : potentialScore >= maxPoints * 0.5
          ? 'Équilibré'
          : 'Prudent',
  );
  const revealed = $derived(result !== null);
</script>

<article class="card" aria-live="polite">
  <div class="card-meta">
    <span class="category-chip">
      <span class="category-dot" style:background={categoryInfo.color}></span>
      {categoryInfo.label}
    </span>
    <span class="step-badge tabular">Question {questionNumber} / {totalQuestions}</span>
  </div>

  <h2 class="prompt">{question.prompt}</h2>

  <p class="scale-hint">
    Échelle :
    <strong class="tabular">{formatValue(question.minBound, question.unit, question.step)}</strong>
    à
    <strong class="tabular">{formatValue(question.maxBound, question.unit, question.step)}</strong>
  </p>

  <!-- Tension / potential gain meter -->
  <div class="tension-panel" class:revealed>
    <div class="tension-col">
      <span class="tension-label">Votre fourchette</span>
      <span class="tension-range tabular">
        {formatValue(minVal, question.unit, question.step)}
        <span class="dash">–</span>
        {formatValue(maxVal, question.unit, question.step)}
      </span>
      <span class="tension-sub tabular">
        Largeur : {widthPct} % de l’échelle{mode === 'expert' ? ' (max 30 %)' : ''}
      </span>
    </div>

    <div class="tension-col right">
      <span class="tension-label">
        {revealed ? 'Points gagnés' : 'Gain potentiel'}
      </span>
      {#if revealed && result}
        <span
          class="potential-score tabular"
          class:hit={result.hit && result.score > 0}
          class:miss={!result.hit || result.score === 0}
        >
          {result.hit && result.score > 0 ? `+${result.score}` : '0'}
          <span class="pts-unit">pts</span>
        </span>
        <span class="tension-sub">
          {!result.hit
            ? 'Hors fourchette'
            : result.score === 0
              ? 'Échelle entière (0 pt)'
              : 'Dans le mille !'}
        </span>
      {:else}
        <span class="potential-score tabular accent">
          +{potentialScore} <span class="pts-unit">/ {maxPoints}</span>
        </span>
        <span class="tension-sub">{riskLabel}</span>
      {/if}
    </div>
  </div>

  <RangeSlider
    minBound={question.minBound}
    maxBound={question.maxBound}
    step={question.step}
    unit={question.unit}
    {minVal}
    {maxVal}
    {maxWidth}
    disabled={revealed}
    {revealed}
    answer={result?.answer}
    hit={result?.hit ?? false}
    onChange={onRangeChange}
  />

  {#if !revealed}
    <div class="actions">
      <button type="button" class="primary-btn" onclick={onSubmit}>
        Valider ma fourchette
      </button>
      <p class="kbd-hint">
        Glissez les poignées ou la barre centrale · Clavier : ← → (Shift pour aller vite)
      </p>
    </div>
  {:else if result}
    <div class="reveal-box" class:hit={result.hit} class:miss={!result.hit}>
      <div class="reveal-header">
        <span class="reveal-verdict">
          {#if result.hit}
            {result.score >= 16 ? '🎯 Coup de maître !' : '✓ Dans la fourchette !'}
          {:else}
            ✕ Hors fourchette
          {/if}
        </span>
        <span class="reveal-answer tabular">
          Réponse : <strong>{formatValue(question.answer, question.unit, question.step)}</strong>
        </span>
      </div>
      <p class="reveal-explanation">{question.explanation}</p>
    </div>

    <div class="actions">
      <button type="button" class="primary-btn" onclick={onNext}>
        {isLastQuestion ? 'Voir mon bilan du jour →' : 'Question suivante →'}
      </button>
    </div>
  {/if}
</article>

<style>
  .card {
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    padding: 26px 26px 24px;
    box-shadow: var(--shadow-md);
  }

  .card-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 14px;
  }

  .category-chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 4px 11px;
    border-radius: 999px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--ink-secondary);
  }

  .category-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .step-badge {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--ink-muted);
  }

  .prompt {
    margin: 0 0 8px;
    font-family: var(--font-serif);
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1.3;
    letter-spacing: -0.015em;
    color: var(--ink);
  }

  .scale-hint {
    margin: 0 0 18px;
    font-size: 0.84rem;
    color: var(--ink-muted);
  }

  .scale-hint strong {
    color: var(--ink-secondary);
    font-weight: 600;
  }

  .tension-panel {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 16px;
    border-radius: var(--radius-md);
    background: var(--bg);
    border: 1px solid var(--border);
    margin-bottom: 10px;
  }

  .tension-col {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .tension-col.right {
    align-items: flex-end;
    text-align: right;
  }

  .tension-label {
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ink-muted);
  }

  .tension-range {
    font-size: 1.12rem;
    font-weight: 700;
    color: var(--ink);
  }

  .dash {
    color: var(--ink-muted);
    margin: 0 3px;
  }

  .tension-sub {
    font-size: 0.78rem;
    color: var(--ink-muted);
  }

  .potential-score {
    font-family: var(--font-serif);
    font-size: 1.65rem;
    font-weight: 700;
    line-height: 1.05;
  }

  .potential-score.accent {
    color: var(--accent);
  }

  .potential-score.hit {
    color: var(--hit);
  }

  .potential-score.miss {
    color: var(--miss);
  }

  .pts-unit {
    font-family: var(--font-sans);
    font-size: 0.85rem;
    font-weight: 600;
    opacity: 0.75;
  }

  .actions {
    margin-top: 16px;
  }

  .kbd-hint {
    margin: 10px 0 0;
    text-align: center;
    font-size: 0.75rem;
    color: var(--ink-muted);
  }

  .reveal-box {
    margin-top: 12px;
    padding: 15px 16px;
    border-radius: var(--radius-md);
    border: 1px solid var(--border);
    animation: fadeIn 0.25s ease-out;
  }

  .reveal-box.hit {
    background: var(--hit-bg);
    border-color: var(--hit-border);
  }

  .reveal-box.miss {
    background: var(--miss-bg);
    border-color: var(--miss-border);
  }

  .reveal-header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 6px;
  }

  .reveal-verdict {
    font-weight: 700;
    font-size: 0.95rem;
  }

  .reveal-box.hit .reveal-verdict {
    color: var(--hit);
  }

  .reveal-box.miss .reveal-verdict {
    color: var(--miss);
  }

  .reveal-answer {
    font-size: 0.92rem;
    color: var(--ink);
  }

  .reveal-explanation {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.5;
    color: var(--ink-secondary);
  }

  @media (max-width: 520px) {
    .card {
      padding: 20px 16px 18px;
    }

    .prompt {
      font-size: 1.28rem;
    }

    .tension-range {
      font-size: 0.98rem;
    }

    .potential-score {
      font-size: 1.45rem;
    }
  }
</style>
