<script lang="ts">
  import type { GameMode } from '../engine/dailyPuzzle';
  import type { HistoricalEvent } from '../types/event';
  import { formatPoints } from '../state/storage';

  interface Props {
    mode: GameMode;
    modeLocked: boolean;
    currentEvent: HistoricalEvent | null;
    currentStep: number;
    totalSteps: number;
    results: readonly boolean[];
    points: number;
    readyToValidate: boolean;
    completed: boolean;
    countdown: string;
    nextDayReady: boolean;
    isDragging: boolean;
    feedback: { ok: boolean; text: string; key: number } | null;
    onSelectMode: (mode: GameMode) => void;
    onValidateExpert: () => void;
    onDragStart: () => void;
    onDragEnd: () => void;
    onOpenSummary: () => void;
    onPlayNextDay: () => void;
  }

  let {
    mode,
    modeLocked,
    currentEvent,
    currentStep,
    totalSteps,
    results,
    points,
    readyToValidate,
    completed,
    countdown,
    nextDayReady,
    isDragging,
    feedback,
    onSelectMode,
    onValidateExpert,
    onDragStart,
    onDragEnd,
    onOpenSummary,
    onPlayNextDay,
  }: Props = $props();

  const score = $derived(results.filter(Boolean).length);

  function handleDragStart(event: DragEvent): void {
    if (!currentEvent) return;
    event.dataTransfer?.setData('text/plain', `new:${currentEvent.id}`);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
    }
    onDragStart();
  }
</script>

<section class="dock" aria-live="polite">
  {#if !modeLocked}
    <div class="mode-switcher" role="radiogroup" aria-label="Choix du mode de jeu">
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'classic'}
        class="mode-btn"
        class:mode-active={mode === 'classic'}
        onclick={() => onSelectMode('classic')}
      >
        <span class="mode-name">Classique</span>
        <span class="mode-desc">Retour immédiat · 100 pts/carte</span>
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={mode === 'expert'}
        class="mode-btn"
        class:mode-active={mode === 'expert'}
        class:mode-expert={mode === 'expert'}
        onclick={() => onSelectMode('expert')}
      >
        <span class="mode-name">Expert <span class="mult-tag">×2</span></span>
        <span class="mode-desc">À l'aveugle · 200 pts/carte</span>
      </button>
    </div>
  {/if}

  <div class="status-strip">
    <div class="progress-segments" aria-label="Progression de la partie">
      {#each Array.from({ length: totalSteps }) as _, idx}
        {@const outcome = results[idx]}
        {@const isPendingPlaced =
          mode === 'expert' && !completed && idx < currentStep && outcome === undefined}
        <span
          class="seg"
          class:seg-ok={outcome === true}
          class:seg-err={outcome === false}
          class:seg-pending={isPendingPlaced}
          class:seg-active={!isPendingPlaced && outcome === undefined && idx === currentStep}
        ></span>
      {/each}
    </div>

    <div class="status-right">
      {#if feedback}
        {#key feedback.key}
          <span
            class="feedback-pill"
            class:pill-ok={feedback.ok}
            class:pill-err={!feedback.ok}
            role="status"
          >
            <span class="pill-icon">{feedback.ok ? '✓' : '✕'}</span>
            <span>{feedback.text}</span>
          </span>
        {/key}
      {:else if modeLocked && !completed}
        <span class="mode-live-pill" class:live-expert={mode === 'expert'}>
          {#if mode === 'expert'}
            Expert ×2 · À l'aveugle
          {:else}
            {formatPoints(points)} pts
          {/if}
        </span>
      {:else if completed}
        <span class="points-pill">{formatPoints(points)} pts</span>
      {:else}
        <span class="step-counter">{currentStep + 1} / {totalSteps}</span>
      {/if}
    </div>
  </div>

  {#if currentEvent}
    {#key currentEvent.id}
      <div
        class="active-card"
        class:card-expert={mode === 'expert'}
        class:dragging={isDragging}
        draggable="true"
        role="region"
        aria-label="Événement à placer"
        ondragstart={handleDragStart}
        ondragend={onDragEnd}
      >
        <div class="card-top-bar">
          <span class="kicker">
            <span class="kicker-dot" aria-hidden="true"></span>
            Carte {currentStep + 1} sur {totalSteps} · {mode === 'expert'
              ? 'Placement à l’aveugle'
              : 'À placer'}
          </span>
          <span class="drag-hint" aria-hidden="true">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="9" cy="6" r="1.8" />
              <circle cx="15" cy="6" r="1.8" />
              <circle cx="9" cy="12" r="1.8" />
              <circle cx="15" cy="12" r="1.8" />
              <circle cx="9" cy="18" r="1.8" />
              <circle cx="15" cy="18" r="1.8" />
            </svg>
            Glisser ou toucher un créneau
          </span>
        </div>
        <h2 class="card-title">{currentEvent.title}</h2>
      </div>
    {/key}
  {:else if readyToValidate}
    <div class="validate-banner">
      <div>
        <p class="complete-title">Les 6 cartes sont posées</p>
        <p class="complete-sub">
          Réajustez l'ordre avec ↑/↓ ou en glissant, puis validez pour révéler les dates.
        </p>
      </div>
      <button type="button" class="validate-btn" onclick={onValidateExpert}>
        Valider ma frise
      </button>
    </div>
  {:else if completed}
    <div class="complete-banner">
      <div class="complete-top">
        <div class="complete-text">
          <p class="complete-title">
            Frise complétée · {score}/{totalSteps}
            <span class="complete-points">({formatPoints(points)} pts)</span>
          </p>
          <p class="complete-sub">
            Mode {mode === 'expert' ? 'Expert ×2' : 'Classique'} · Touchez une carte pour son contexte.
          </p>
        </div>
        <button type="button" class="primary-btn" onclick={onOpenSummary}>
          Bilan &amp; partage
        </button>
      </div>

      <div class="complete-countdown">
        {#if nextDayReady}
          <span class="countdown-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            Nouvelle partie disponible
          </span>
          <button type="button" class="next-day-btn" onclick={onPlayNextDay}>
            Jouer maintenant
          </button>
        {:else}
          <span class="countdown-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            Prochaine partie dans
          </span>
          <span class="countdown-timer" aria-label={`Prochaine partie dans ${countdown}`}>
            {countdown}
          </span>
        {/if}
      </div>
    </div>
  {/if}
</section>

<style>
  .dock {
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--dock-bg);
    backdrop-filter: blur(10px);
    padding: 10px 0 12px;
    border-bottom: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .mode-switcher {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    padding: 3px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
  }

  .mode-btn {
    border: 1px solid transparent;
    background: transparent;
    border-radius: 7px;
    padding: 6px 10px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 1px;
    text-align: left;
    transition:
      background-color 150ms ease,
      border-color 150ms ease,
      box-shadow 150ms ease;
  }

  .mode-btn:hover:not(.mode-active) {
    background: rgba(255, 255, 255, 0.5);
  }

  .mode-active {
    background: var(--bg-card);
    border-color: var(--border-strong);
    box-shadow: var(--shadow-xs);
  }

  .mode-active.mode-expert {
    border-color: var(--brand-accent);
  }

  .mode-name {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--ink);
  }

  .mult-tag {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    font-weight: 700;
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--brand-accent);
    color: #fff;
  }

  .mode-desc {
    font-size: 0.72rem;
    color: var(--ink-muted);
  }

  .status-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 24px;
  }

  .progress-segments {
    display: flex;
    align-items: center;
    gap: 5px;
  }

  .seg {
    width: 18px;
    height: 6px;
    border-radius: 999px;
    background: var(--border);
    transition:
      background-color 220ms ease,
      transform 220ms ease;
  }

  .seg-active {
    background: var(--ink);
    transform: scaleY(1.25);
  }

  .seg-pending {
    background: var(--ink-secondary);
  }

  .seg-ok {
    background: var(--ok);
  }

  .seg-err {
    background: var(--err);
  }

  .status-right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-width: 0;
  }

  .step-counter,
  .points-pill,
  .mode-live-pill {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.74rem;
    font-weight: 600;
    color: var(--ink-secondary);
  }

  .mode-live-pill,
  .points-pill {
    padding: 2px 9px;
    border-radius: 999px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
  }

  .live-expert {
    background: rgba(196, 74, 50, 0.1);
    border-color: rgba(196, 74, 50, 0.35);
    color: var(--brand-accent);
  }

  .feedback-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
    animation: pillPop 220ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .pill-ok {
    background: var(--ok-bg);
    color: var(--ok);
    border: 1px solid var(--ok-border);
  }

  .pill-err {
    background: var(--err-bg);
    color: var(--err);
    border: 1px solid var(--err-border);
  }

  .pill-icon {
    font-weight: 700;
  }

  .active-card {
    position: relative;
    background: var(--bg-card);
    border: 1.5px solid var(--ink);
    border-top: 3px solid var(--ink);
    border-radius: var(--radius-md);
    padding: 12px 16px 14px;
    box-shadow: var(--shadow-md);
    cursor: grab;
    animation: cardDeal 240ms cubic-bezier(0.16, 1, 0.3, 1);
    transition:
      transform 160ms ease,
      opacity 160ms ease,
      box-shadow 160ms ease;
  }

  .active-card.card-expert {
    border-top-color: var(--brand-accent);
  }

  .active-card:hover {
    transform: translateY(-1px);
    box-shadow: 0 14px 32px rgba(23, 21, 19, 0.12);
  }

  .active-card:active {
    cursor: grabbing;
  }

  .active-card.dragging {
    opacity: 0.52;
    transform: scale(0.98);
    box-shadow: var(--shadow-xs);
  }

  .card-top-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 5px;
  }

  .kicker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--brand-accent);
  }

  .kicker-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--brand-accent);
  }

  .drag-hint {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 0.72rem;
    color: var(--ink-muted);
  }

  .card-title {
    margin: 0;
    font-family: var(--font-serif);
    font-size: clamp(1.12rem, 2.8vw, 1.32rem);
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.01em;
    color: var(--ink);
  }

  .validate-banner,
  .complete-banner {
    background: var(--bg-card);
    border: 1px solid var(--border-strong);
    border-left: 4px solid var(--ink);
    border-radius: var(--radius-md);
    padding: 12px 14px;
    box-shadow: var(--shadow-sm);
    animation: cardDeal 240ms ease-out;
  }

  .validate-banner {
    border-left-color: var(--brand-accent);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .complete-banner {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .complete-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .complete-countdown {
    padding-top: 9px;
    border-top: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .countdown-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.78rem;
    color: var(--ink-muted);
  }

  .countdown-timer {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.92rem;
    font-weight: 700;
    color: var(--ink);
    padding: 2px 9px;
    border-radius: 999px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
  }

  .next-day-btn {
    padding: 5px 12px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--brand-accent);
    background: var(--brand-accent);
    color: #fff;
    font-size: 0.78rem;
    font-weight: 600;
    transition: opacity 140ms ease;
  }

  .next-day-btn:hover {
    opacity: 0.9;
  }

  .validate-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 10px 18px;
    border-radius: var(--radius-md);
    border: 1px solid var(--brand-accent);
    background: var(--brand-accent);
    color: #fff;
    font-weight: 700;
    font-size: 0.9rem;
    box-shadow: var(--shadow-sm);
    transition: opacity 140ms ease, transform 100ms ease;
  }

  .validate-btn:hover {
    opacity: 0.92;
  }

  .validate-btn:active {
    transform: translateY(1px);
  }

  .complete-title {
    margin: 0;
    font-family: var(--font-serif);
    font-size: 1.1rem;
    font-weight: 700;
  }

  .complete-points {
    font-family: var(--font-mono);
    font-size: 0.88rem;
    font-weight: 600;
    color: var(--ok);
    margin-left: 4px;
  }

  .complete-sub {
    margin: 2px 0 0;
    font-size: 0.8rem;
    color: var(--ink-muted);
  }

  @keyframes cardDeal {
    from {
      opacity: 0;
      transform: translateY(-6px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @keyframes pillPop {
    from {
      opacity: 0;
      transform: scale(0.92);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  @media (max-width: 520px) {
    .drag-hint {
      display: none;
    }

    .seg {
      width: 14px;
    }

    .mode-desc {
      font-size: 0.68rem;
    }
  }
</style>
