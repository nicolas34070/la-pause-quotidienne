<script lang="ts">
  import type { PlacedCard } from '../engine/dailyPuzzle';

  interface Props {
    timeline: readonly PlacedCard[];
    canInsert: boolean;
    canReorder: boolean;
    isDragging: boolean;
    lastPlacedId: string | null;
    onInsertAt: (index: number) => void;
    onMoveCard: (fromIndex: number, toIndex: number) => void;
  }

  let {
    timeline,
    canInsert,
    canReorder,
    isDragging,
    lastPlacedId,
    onInsertAt,
    onMoveCard,
  }: Props = $props();

  let hoveredSlot = $state<number | null>(null);
  let draggingCardIndex = $state<number | null>(null);
  let hoveredCardIndex = $state<number | null>(null);
  let manualExpandedIds = $state<Set<string>>(new Set());
  let allExpanded = $state(false);

  const hasRevealableCards = $derived(
    timeline.filter((item) => item.status !== 'pending').length > 1,
  );

  // Automatically focus the newly placed revealed card's context while collapsing older ones
  $effect(() => {
    if (lastPlacedId) {
      const card = timeline.find((t) => t.event.id === lastPlacedId);
      if (card && card.status !== 'pending') {
        allExpanded = false;
        manualExpandedIds = new Set([lastPlacedId]);
      }
    }
  });

  function isExpanded(item: PlacedCard): boolean {
    if (item.status === 'pending') return false;
    if (allExpanded) return true;
    return manualExpandedIds.has(item.event.id);
  }

  function toggleCard(item: PlacedCard): void {
    if (item.status === 'pending') return;
    const id = item.event.id;
    if (allExpanded) {
      allExpanded = false;
      const next = new Set(
        timeline.filter((t) => t.status !== 'pending').map((t) => t.event.id),
      );
      next.delete(id);
      manualExpandedIds = next;
      return;
    }
    const next = new Set(manualExpandedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    manualExpandedIds = next;
  }

  function toggleAll(): void {
    allExpanded = !allExpanded;
    if (!allExpanded) {
      manualExpandedIds = new Set();
    }
  }

  function getSlotLabel(index: number): string {
    if (index === 0) return 'Avant';
    if (index === timeline.length) return 'Après';
    return 'Insérer ici';
  }

  function handleSlotDragOver(event: DragEvent, index: number): void {
    if (!canInsert && draggingCardIndex === null) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    hoveredSlot = index;
  }

  function handleSlotDragLeave(index: number): void {
    if (hoveredSlot === index) {
      hoveredSlot = null;
    }
  }

  function handleSlotDrop(event: DragEvent, index: number): void {
    event.preventDefault();
    hoveredSlot = null;
    if (draggingCardIndex !== null) {
      const from = draggingCardIndex;
      draggingCardIndex = null;
      const target = from < index ? index - 1 : index;
      if (target !== from) {
        onMoveCard(from, target);
      }
      return;
    }
    if (canInsert) {
      onInsertAt(index);
    }
  }

  function handleCardDragStart(event: DragEvent, index: number, item: PlacedCard): void {
    if (!canReorder || item.status !== 'pending') return;
    draggingCardIndex = index;
    event.dataTransfer?.setData('text/plain', `reorder:${index}`);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
    }
  }

  function handleCardDragOver(event: DragEvent, index: number): void {
    if (draggingCardIndex === null || draggingCardIndex === index) return;
    event.preventDefault();
    hoveredCardIndex = index;
  }

  function handleCardDragLeave(index: number): void {
    if (hoveredCardIndex === index) {
      hoveredCardIndex = null;
    }
  }

  function handleCardDrop(event: DragEvent, index: number): void {
    if (draggingCardIndex === null) return;
    event.preventDefault();
    const from = draggingCardIndex;
    draggingCardIndex = null;
    hoveredCardIndex = null;
    if (from !== index) {
      onMoveCard(from, index);
    }
  }

  function handleCardDragEnd(): void {
    draggingCardIndex = null;
    hoveredCardIndex = null;
    hoveredSlot = null;
  }

  function statusAria(status: PlacedCard['status']): string {
    if (status === 'reference') return 'Carte repère';
    if (status === 'correct') return 'Bien placé';
    if (status === 'pending') return 'En attente de validation';
    return 'Replacé à sa vraie date';
  }
</script>

<section class="timeline-wrapper" aria-label="Frise chronologique">
  <div class="axis-bar">
    <span class="axis-label">↑ Plus ancien</span>
    {#if hasRevealableCards}
      <button type="button" class="toggle-all-btn" onclick={toggleAll}>
        {allExpanded ? 'Tout replier' : 'Tout déplier'}
      </button>
    {/if}
  </div>

  <div class="timeline-list" class:list-dragging={isDragging || draggingCardIndex !== null}>
    {#if canInsert}
      <button
        type="button"
        class="insert-rail"
        class:rail-drag-active={isDragging || draggingCardIndex !== null}
        class:rail-hovered={hoveredSlot === 0}
        onclick={() => onInsertAt(0)}
        ondragover={(e) => handleSlotDragOver(e, 0)}
        ondragleave={() => handleSlotDragLeave(0)}
        ondrop={(e) => handleSlotDrop(e, 0)}
        aria-label="Placer avant le premier événement"
      >
        <span class="rail-line" aria-hidden="true"></span>
        <span class="rail-pill">
          <span class="rail-plus" aria-hidden="true">+</span>
          <span>{getSlotLabel(0)}</span>
        </span>
        <span class="rail-line" aria-hidden="true"></span>
      </button>
    {/if}

    {#each timeline as item, idx (item.event.id)}
      {@const expanded = isExpanded(item)}
      {@const isRecent = item.event.id === lastPlacedId}
      {@const isPending = item.status === 'pending'}
      <article
        class="timeline-card"
        class:status-reference={item.status === 'reference'}
        class:status-correct={item.status === 'correct'}
        class:status-wrong={item.status === 'wrong'}
        class:status-pending={isPending}
        class:is-expanded={expanded}
        class:is-draggable={canReorder && isPending}
        class:is-card-dragging={draggingCardIndex === idx}
        class:is-card-drop-target={hoveredCardIndex === idx}
        class:anim-correct={isRecent && item.status === 'correct'}
        class:anim-wrong={isRecent && item.status === 'wrong'}
        class:anim-pending={isRecent && isPending}
        draggable={canReorder && isPending}
        ondragstart={(e) => handleCardDragStart(e, idx, item)}
        ondragover={(e) => handleCardDragOver(e, idx)}
        ondragleave={() => handleCardDragLeave(idx)}
        ondrop={(e) => handleCardDrop(e, idx)}
        ondragend={handleCardDragEnd}
      >
        <div class="card-row">
          {#if isPending}
            <div class="card-summary card-summary-static">
              <span class="date-col">
                <span class="date-pill date-hidden" aria-label="Date masquée">• • • •</span>
              </span>
              <span class="title-col">
                <span class="event-title">{item.event.title}</span>
              </span>
            </div>

            {#if canReorder}
              <div class="reorder-controls" aria-label="Déplacer cette carte">
                <button
                  type="button"
                  class="move-btn"
                  disabled={idx === 0}
                  onclick={() => onMoveCard(idx, idx - 1)}
                  aria-label="Monter la carte"
                  title="Monter"
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="move-btn"
                  disabled={idx === timeline.length - 1}
                  onclick={() => onMoveCard(idx, idx + 1)}
                  aria-label="Descendre la carte"
                  title="Descendre"
                >
                  ↓
                </button>
              </div>
            {/if}
          {:else}
            <button
              type="button"
              class="card-summary"
              aria-expanded={expanded}
              onclick={() => toggleCard(item)}
            >
              <span class="date-col">
                <time class="date-pill">{item.event.displayDate}</time>
              </span>

              <span class="title-col">
                <span class="event-title">{item.event.title}</span>
              </span>

              <span class="meta-col">
                <span
                  class="status-icon"
                  title={statusAria(item.status)}
                  aria-label={statusAria(item.status)}
                >
                  {#if item.status === 'reference'}
                    ★
                  {:else if item.status === 'correct'}
                    ✓
                  {:else}
                    ✕
                  {/if}
                </span>
                <svg
                  class="chevron"
                  class:chevron-open={expanded}
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  aria-hidden="true"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </span>
            </button>
          {/if}
        </div>

        {#if expanded}
          <div class="card-details">
            <p class="event-context">{item.event.context}</p>
          </div>
        {/if}
      </article>

      {#if canInsert}
        <button
          type="button"
          class="insert-rail"
          class:rail-drag-active={isDragging || draggingCardIndex !== null}
          class:rail-hovered={hoveredSlot === idx + 1}
          onclick={() => onInsertAt(idx + 1)}
          ondragover={(e) => handleSlotDragOver(e, idx + 1)}
          ondragleave={() => handleSlotDragLeave(idx + 1)}
          ondrop={(e) => handleSlotDrop(e, idx + 1)}
          aria-label={idx === timeline.length - 1
            ? 'Placer après le dernier événement'
            : `Insérer entre ${item.event.title} et l'événement suivant`}
        >
          <span class="rail-line" aria-hidden="true"></span>
          <span class="rail-pill">
            <span class="rail-plus" aria-hidden="true">+</span>
            <span>{getSlotLabel(idx + 1)}</span>
          </span>
          <span class="rail-line" aria-hidden="true"></span>
        </button>
      {/if}
    {/each}
  </div>

  <div class="axis-bar axis-bottom">
    <span class="axis-label">↓ Plus récent</span>
  </div>
</section>

<style>
  .timeline-wrapper {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .axis-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 2px;
  }

  .axis-bottom {
    margin-top: 2px;
  }

  .axis-label {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-muted);
  }

  .toggle-all-btn {
    border: none;
    background: transparent;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 0.74rem;
    font-weight: 500;
    color: var(--ink-muted);
    transition: color 140ms ease, background-color 140ms ease;
  }

  .toggle-all-btn:hover {
    color: var(--ink);
    background: var(--bg-subtle);
  }

  .timeline-list {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-left: 18px;
  }

  .timeline-list::before {
    content: '';
    position: absolute;
    left: 6px;
    top: 12px;
    bottom: 12px;
    width: 1.5px;
    background: linear-gradient(
      to bottom,
      transparent,
      var(--border-strong) 8%,
      var(--border-strong) 92%,
      transparent
    );
  }

  /* Slim, sleek insertion rail */
  .insert-rail {
    position: relative;
    width: 100%;
    height: 28px;
    padding: 0 4px;
    border: none;
    background: transparent;
    display: flex;
    align-items: center;
    gap: 8px;
    transition: height 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  .insert-rail::before {
    content: '';
    position: absolute;
    left: -15px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--bg-paper);
    border: 1.5px solid var(--border-strong);
    transition:
      transform 150ms ease,
      background-color 150ms ease,
      border-color 150ms ease;
  }

  .rail-line {
    flex: 1;
    height: 1px;
    background: transparent;
    border-top: 1px dashed var(--border-strong);
    opacity: 0.55;
    transition: opacity 150ms ease, border-color 150ms ease;
  }

  .rail-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 10px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--bg-card);
    color: var(--ink-muted);
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.02em;
    box-shadow: var(--shadow-xs);
    transition:
      background-color 150ms ease,
      border-color 150ms ease,
      color 150ms ease,
      transform 150ms ease,
      box-shadow 150ms ease;
  }

  .rail-plus {
    font-size: 0.86rem;
    line-height: 1;
    font-weight: 700;
  }

  .insert-rail:hover,
  .insert-rail:focus-visible,
  .insert-rail.rail-hovered {
    height: 38px;
  }

  .insert-rail:hover::before,
  .insert-rail.rail-hovered::before {
    transform: scale(1.35);
    background: var(--brand-accent);
    border-color: var(--brand-accent);
  }

  .insert-rail:hover .rail-line,
  .insert-rail.rail-hovered .rail-line {
    opacity: 1;
    border-top-style: solid;
    border-color: var(--brand-accent);
  }

  .insert-rail:hover .rail-pill,
  .insert-rail.rail-hovered .rail-pill {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg-paper);
    transform: scale(1.04);
    box-shadow: var(--shadow-sm);
  }

  .insert-rail.rail-drag-active {
    height: 36px;
  }

  .insert-rail.rail-drag-active .rail-line {
    opacity: 0.9;
    border-color: var(--ink-muted);
  }

  .insert-rail.rail-drag-active .rail-pill {
    border-color: var(--ink-secondary);
    color: var(--ink);
  }

  .insert-rail.rail-hovered {
    height: 44px;
  }

  /* Compact editorial card */
  .timeline-card {
    position: relative;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-left: 3.5px solid var(--border-strong);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-xs);
    transition:
      border-color 180ms ease,
      box-shadow 180ms ease,
      background-color 180ms ease,
      opacity 150ms ease;
  }

  .timeline-card:hover {
    border-color: var(--border-strong);
    box-shadow: var(--shadow-sm);
  }

  .timeline-card.is-draggable {
    cursor: grab;
  }

  .timeline-card.is-draggable:active {
    cursor: grabbing;
  }

  .timeline-card.is-card-dragging {
    opacity: 0.45;
  }

  .timeline-card.is-card-drop-target {
    border-color: var(--brand-accent);
    box-shadow: 0 0 0 2px rgba(196, 74, 50, 0.18);
  }

  .timeline-card::before {
    content: '';
    position: absolute;
    left: -17px;
    top: 18px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    border: 2px solid var(--bg-paper);
    background: var(--ink);
    box-shadow: 0 0 0 1px rgba(23, 21, 19, 0.12);
  }

  .status-reference {
    border-left-color: var(--ref);
    background: linear-gradient(to right, var(--ref-grad), var(--bg-card) 35%);
  }

  .status-reference::before {
    background: var(--ref);
  }

  .status-pending {
    border-left-color: var(--ink-secondary);
    background: var(--bg-card-tinted);
  }

  .status-pending::before {
    background: var(--ink-secondary);
  }

  .status-correct {
    border-left-color: var(--ok);
  }

  .status-correct::before {
    background: var(--ok);
  }

  .status-wrong {
    border-left-color: var(--err);
  }

  .status-wrong::before {
    background: var(--err);
  }

  .card-row {
    display: flex;
    align-items: center;
  }

  .card-summary {
    width: 100%;
    border: none;
    background: transparent;
    padding: 10px 12px;
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 10px 12px;
    text-align: left;
  }

  .card-summary-static {
    flex: 1;
    grid-template-columns: auto 1fr;
    padding-right: 6px;
  }

  .reorder-controls {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding-right: 10px;
  }

  .move-btn {
    width: 26px;
    height: 26px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--bg-card);
    color: var(--ink-secondary);
    font-size: 0.78rem;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
  }

  .move-btn:hover:not(:disabled) {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg-paper);
  }

  .move-btn:disabled {
    opacity: 0.3;
    cursor: default;
  }

  .date-col {
    display: flex;
    align-items: center;
    min-width: 146px;
  }

  .date-pill {
    display: inline-block;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.75rem;
    font-weight: 600;
    padding: 3px 8px;
    border-radius: 6px;
    white-space: nowrap;
  }

  .date-hidden {
    background: var(--bg-subtle);
    color: var(--ink-muted);
    border: 1px dashed var(--border-strong);
    letter-spacing: 0.08em;
  }

  .status-reference .date-pill {
    background: var(--ref-bg);
    color: var(--ref);
    border: 1px solid var(--ref-border);
  }

  .status-correct .date-pill {
    background: var(--ok-bg);
    color: var(--ok);
    border: 1px solid var(--ok-border);
  }

  .status-wrong .date-pill {
    background: var(--err-bg);
    color: var(--err);
    border: 1px solid var(--err-border);
  }

  .title-col {
    min-width: 0;
  }

  .event-title {
    display: block;
    font-family: var(--font-serif);
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.28;
    color: var(--ink);
  }

  .meta-col {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--ink-muted);
  }

  .status-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    font-size: 0.7rem;
    font-weight: 700;
  }

  .status-reference .status-icon {
    background: var(--ref-bg);
    color: var(--ref);
  }

  .status-correct .status-icon {
    background: var(--ok-bg);
    color: var(--ok);
  }

  .status-wrong .status-icon {
    background: var(--err-bg);
    color: var(--err);
  }

  .chevron {
    transition: transform 180ms ease;
    opacity: 0.65;
  }

  .chevron-open {
    transform: rotate(180deg);
    opacity: 1;
  }

  .card-details {
    padding: 0 14px 12px 14px;
    border-top: 1px solid rgba(228, 221, 209, 0.65);
    margin-top: 2px;
    padding-top: 9px;
    animation: expandFade 180ms ease-out;
  }

  .event-context {
    margin: 0;
    font-size: 0.85rem;
    line-height: 1.5;
    color: var(--ink-secondary);
  }

  /* Gratifying placement animations */
  .anim-pending {
    animation: revealPending 240ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .anim-correct {
    animation: revealCorrect 420ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .anim-wrong {
    animation: revealWrong 440ms cubic-bezier(0.36, 0.07, 0.19, 0.97);
  }

  @keyframes revealPending {
    from {
      opacity: 0;
      transform: translateY(-4px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @keyframes revealCorrect {
    0% {
      opacity: 0;
      transform: translateY(-6px) scale(0.97);
      box-shadow: 0 0 0 0 rgba(30, 115, 72, 0.35);
    }
    55% {
      opacity: 1;
      transform: translateY(0) scale(1.01);
      box-shadow: 0 0 0 6px rgba(30, 115, 72, 0.12);
    }
    100% {
      transform: scale(1);
      box-shadow: var(--shadow-xs);
    }
  }

  @keyframes revealWrong {
    0% {
      opacity: 0;
      transform: translateX(0) scale(0.97);
    }
    20% {
      opacity: 1;
      transform: translateX(-5px);
      box-shadow: 0 0 0 5px rgba(192, 57, 43, 0.14);
    }
    45% {
      transform: translateX(5px);
    }
    70% {
      transform: translateX(-3px);
    }
    100% {
      transform: translateX(0) scale(1);
      box-shadow: var(--shadow-xs);
    }
  }

  @keyframes expandFade {
    from {
      opacity: 0;
      transform: translateY(-3px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @media (max-width: 520px) {
    .card-summary {
      grid-template-columns: 1fr auto;
      grid-template-rows: auto auto;
      gap: 4px 10px;
      padding: 10px 11px;
    }

    .card-summary-static {
      grid-template-columns: 1fr;
    }

    .date-col {
      grid-column: 1;
      grid-row: 1;
      min-width: 0;
    }

    .meta-col {
      grid-column: 2;
      grid-row: 1 / span 2;
    }

    .title-col {
      grid-column: 1;
      grid-row: 2;
    }

    .insert-rail {
      height: 32px;
    }
  }
</style>
