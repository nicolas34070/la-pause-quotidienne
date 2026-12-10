<script lang="ts">
  import { formatLatitude, type PlacementRecord } from '../engine/game';
  import type { Place } from '../engine/schema';

  interface Props {
    placed: readonly Place[];
    anchorId: string;
    records: readonly PlacementRecord[];
    currentPlace: Place | null;
    latestPlacedId: string | null;
    hoveredPlaceId: string | null;
    selectedSlot: number;
    isPlaying: boolean;
    hideLatitudes?: boolean;
    onSelectSlot: (index: number) => void;
    onPlaceAt: (index: number) => void;
    onHoverPlace: (placeId: string | null) => void;
  }

  let {
    placed,
    anchorId,
    records,
    currentPlace,
    latestPlacedId,
    hoveredPlaceId,
    selectedSlot,
    isPlaying,
    hideLatitudes = false,
    onSelectSlot,
    onPlaceAt,
    onHoverPlace,
  }: Props = $props();

  let expandedPlaceId = $state<string | null>(null);

  const recordMap = $derived(new Map(records.map((r) => [r.placeId, r])));

  // Index of the first Southern Hemisphere place when both hemispheres are present
  const equatorIndex = $derived.by(() => {
    const firstSouth = placed.findIndex((p) => p.lat < 0);
    if (firstSouth > 0) return firstSouth;
    return -1;
  });

  function getCardStatus(placeId: string): 'anchor' | 'correct' | 'wrong' {
    if (placeId === anchorId) return 'anchor';
    const rec = recordMap.get(placeId);
    if (!rec) return 'anchor';
    return rec.isCorrect ? 'correct' : 'wrong';
  }

  function slotLabel(index: number): string {
    if (index === 0) {
      return `+ Plus au nord que ${placed[0]?.name ?? ''}`;
    }
    if (index === placed.length) {
      return `+ Plus au sud que ${placed[placed.length - 1]?.name ?? ''}`;
    }
    return `+ Entre ${placed[index - 1]?.name ?? ''} et ${placed[index]?.name ?? ''}`;
  }

  function toggleExpanded(placeId: string): void {
    expandedPlaceId = expandedPlaceId === placeId ? null : placeId;
  }
</script>

<section class="axis-board" aria-label="Axe Nord vers Sud">
  <div class="axis-cap north">
    <span>▲ Nord</span>
    <span>90° N</span>
  </div>

  <div class="axis-list">
    {#each placed as place, index (place.id)}
      {#if index === equatorIndex}
        <div class="equator-divider" aria-label="Ligne de l'équateur, 0 degré">
          <span>Équateur · 0°</span>
        </div>
      {/if}

      {#if isPlaying && currentPlace}
        <button
          type="button"
          class="insert-slot"
          class:selected={selectedSlot === index}
          onmouseenter={() => onSelectSlot(index)}
          onfocus={() => onSelectSlot(index)}
          onclick={() => onPlaceAt(index)}
          aria-label={`Placer ${currentPlace.name} : ${slotLabel(index)}`}
        >
          <span class="insert-slot-label">{slotLabel(index)}</span>
          <span class="insert-slot-num">{index + 1}</span>
        </button>
      {/if}

      {@const status = getCardStatus(place.id)}
      <button
        type="button"
        class="placed-card status-{status}"
        class:latest={place.id === latestPlacedId}
        class:hovered={place.id === hoveredPlaceId}
        onmouseenter={() => onHoverPlace(place.id)}
        onmouseleave={() => onHoverPlace(null)}
        onfocus={() => onHoverPlace(place.id)}
        onblur={() => onHoverPlace(null)}
        onclick={() => toggleExpanded(place.id)}
        aria-expanded={expandedPlaceId === place.id}
      >
        <div class="placed-main">
          <span class="placed-name">{place.name}</span>
          <span class="placed-country">{place.country}</span>
        </div>
        <span class="placed-meta-right">
          <span class="placed-lat">
            {#if hideLatitudes && status !== 'anchor'}
              •••
            {:else}
              {formatLatitude(place.lat)}
            {/if}
          </span>
          <span
            class="placed-chevron"
            class:expanded={expandedPlaceId === place.id}
            aria-hidden="true"
            title="Voir l'anecdote"
          >
            ▸
          </span>
        </span>
        {#if expandedPlaceId === place.id}
          <p class="placed-note">{place.note}</p>
        {/if}
      </button>
    {/each}

    {#if isPlaying && currentPlace}
      <button
        type="button"
        class="insert-slot"
        class:selected={selectedSlot === placed.length}
        onmouseenter={() => onSelectSlot(placed.length)}
        onfocus={() => onSelectSlot(placed.length)}
        onclick={() => onPlaceAt(placed.length)}
        aria-label={`Placer ${currentPlace.name} : ${slotLabel(placed.length)}`}
      >
        <span class="insert-slot-label">{slotLabel(placed.length)}</span>
        <span class="insert-slot-num">{placed.length + 1}</span>
      </button>
    {/if}
  </div>

  <div class="axis-cap south">
    <span>▼ Sud</span>
    <span>90° S</span>
  </div>
</section>
