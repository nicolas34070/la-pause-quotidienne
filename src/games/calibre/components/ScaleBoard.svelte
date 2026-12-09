<script lang="ts">
  import type { DailyChallenge, GameState } from '../engine/types';

  interface Props {
    challenge: DailyChallenge;
    game: GameState;
    selectedSlot: number;
    onSelectSlot: (slotIndex: number) => void;
    onPlaceAtSlot: (slotIndex: number) => void;
  }

  let { challenge, game, selectedSlot, onSelectSlot, onPlaceAtSlot }: Props = $props();

  const isPlaying = $derived(game.status === 'playing');
  const hideValues = $derived(game.mode === 'expert' && isPlaying);
  const lastPlacedItem = $derived(
    game.lastEvent ? game.board.find((c) => c.item.id === game.lastEvent?.itemId) ?? null : null
  );

  function slotLabel(slotIndex: number, boardLength: number): string {
    if (slotIndex === 0) return `Placer ici (${challenge.dimensionMeta.lowLabel.toLowerCase()})`;
    if (slotIndex === boardLength) {
      return `Placer ici (${challenge.dimensionMeta.highLabel.toLowerCase()})`;
    }
    return 'Placer entre ces deux cartes';
  }
</script>

{#if lastPlacedItem && game.lastEvent}
  <div
    class="feedback-strip"
    class:correct={game.lastEvent.outcome === 'correct'}
    class:wrong={game.lastEvent.outcome === 'wrong'}
    role="status"
    aria-live="polite"
  >
    <span class="feedback-tag">
      {game.lastEvent.outcome === 'correct' ? 'Exact' : 'Replacé'}
    </span>
    <div>
      {#if hideValues}
        <strong>{lastPlacedItem.item.label}</strong> —
        {game.lastEvent.outcome === 'correct'
          ? 'bien placé sur l’échelle ! (valeur révélée en fin de partie)'
          : 'replacé à sa vraie position (valeur révélée en fin de partie)'}
      {:else}
        <strong>{lastPlacedItem.item.label}</strong> ({lastPlacedItem.item.displayValue}) — {lastPlacedItem.item.sourceNote}
      {/if}
    </div>
  </div>
{/if}

<section class="scale-board" aria-label="Échelle de mesure">
  <div class="scale-pole">↑ {challenge.dimensionMeta.lowLabel}</div>

  {#if isPlaying}
    <button
      type="button"
      class="insert-slot"
      class:selected={selectedSlot === 0}
      onmouseenter={() => onSelectSlot(0)}
      onfocus={() => onSelectSlot(0)}
      onclick={() => onPlaceAtSlot(0)}
    >
      <span>+ {slotLabel(0, game.board.length)}</span>
      <span class="slot-index">1</span>
    </button>
  {/if}

  {#each game.board as placed, idx (placed.item.id)}
    <article
      class="scale-card"
      class:outcome-anchor={placed.outcome === 'anchor'}
      class:outcome-correct={placed.outcome === 'correct'}
      class:outcome-wrong={placed.outcome === 'wrong'}
      class:just-placed={game.lastEvent?.itemId === placed.item.id}
    >
      <div class="card-main">
        <div class="card-title-row">
          <span class="card-label">{placed.item.label}</span>
          {#if placed.outcome === 'anchor'}
            <span class="card-badge anchor">Repère</span>
          {:else if placed.outcome === 'correct'}
            <span class="card-badge correct">✓ Correct</span>
          {:else}
            <span class="card-badge wrong">✕ Replacé</span>
          {/if}
        </div>
        <div class="card-subtitle">{placed.item.subtitle}</div>
      </div>

      <div class="card-value">
        {#if hideValues && placed.outcome !== 'anchor'}
          •••
        {:else}
          {placed.item.displayValue}
        {/if}
      </div>
    </article>

    {#if isPlaying}
      <button
        type="button"
        class="insert-slot"
        class:selected={selectedSlot === idx + 1}
        onmouseenter={() => onSelectSlot(idx + 1)}
        onfocus={() => onSelectSlot(idx + 1)}
        onclick={() => onPlaceAtSlot(idx + 1)}
      >
        <span>+ {slotLabel(idx + 1, game.board.length)}</span>
        <span class="slot-index">{idx + 2}</span>
      </button>
    {/if}
  {/each}

  <div class="scale-pole">↓ {challenge.dimensionMeta.highLabel}</div>
</section>
