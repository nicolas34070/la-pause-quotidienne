<script lang="ts">
  import { WORLD_BORDERS_PATH, WORLD_LAND_PATH } from '../data/world-paths';
  import { formatLatitude, type PlacementRecord } from '../engine/game';
  import type { Place } from '../engine/schema';

  interface Props {
    placed: readonly Place[];
    anchorId: string;
    records: readonly PlacementRecord[];
    latestPlacedId: string | null;
    hoveredPlaceId: string | null;
    previewRange: { northLat: number; southLat: number } | null;
    onHoverPlace: (placeId: string | null) => void;
  }

  let {
    placed,
    anchorId,
    records,
    latestPlacedId,
    hoveredPlaceId,
    previewRange,
    onHoverPlace,
  }: Props = $props();

  let expanded = $state(false);
  let pinnedPlaceId = $state<string | null>(null);

  const recordMap = $derived(new Map(records.map((r) => [r.placeId, r])));

  // Equirectangular projection: x in [0, 360], y in [0, 180]
  function latToY(lat: number): number {
    return 90 - lat;
  }

  function lngToX(lng: number): number {
    return 180 + lng;
  }

  function statusColor(placeId: string): string {
    if (placeId === anchorId) return 'var(--anchor)';
    const rec = recordMap.get(placeId);
    if (!rec) return 'var(--ink)';
    return rec.isCorrect ? 'var(--success)' : 'var(--danger)';
  }

  const activePlaceId = $derived(hoveredPlaceId ?? pinnedPlaceId ?? latestPlacedId);

  const activePlace = $derived(
    activePlaceId ? placed.find((p) => p.id === activePlaceId) ?? null : null
  );

  function handleTogglePin(placeId: string): void {
    pinnedPlaceId = pinnedPlaceId === placeId ? null : placeId;
  }

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (expanded && event.key === 'Escape') {
      expanded = false;
    }
  }

  function handleBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      expanded = false;
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#snippet mapSvg(isLarge: boolean)}
  <svg
    class="map-svg"
    viewBox="0 0 360 180"
    role="img"
    aria-label="Carte du monde affichant les parallèles des lieux déjà placés"
  >
    <!-- Subtle meridian graticule -->
    <g stroke="var(--ink-muted)" stroke-width="0.25" opacity="0.2">
      {#each [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150] as meridian}
        <line x1={lngToX(meridian)} y1="0" x2={lngToX(meridian)} y2="180" />
      {/each}
    </g>

    <!-- Natural Earth 1:110m landmasses & subtle country borders -->
    <path
      d={WORLD_LAND_PATH}
      fill="var(--map-land)"
      stroke="var(--map-land-stroke)"
      stroke-width={isLarge ? '0.35' : '0.45'}
      stroke-linejoin="round"
    />
    <path
      d={WORLD_BORDERS_PATH}
      fill="none"
      stroke="var(--map-land-stroke)"
      stroke-width={isLarge ? '0.25' : '0.3'}
      opacity="0.65"
    />

    <!-- Latitude reference lines -->
    <g stroke="var(--ink-muted)" stroke-width="0.4" opacity="0.35">
      <line x1="0" y1={latToY(60)} x2="360" y2={latToY(60)} />
      <line x1="0" y1={latToY(30)} x2="360" y2={latToY(30)} />
      <line x1="0" y1={latToY(-30)} x2="360" y2={latToY(-30)} />
      <line x1="0" y1={latToY(-60)} x2="360" y2={latToY(-60)} />
    </g>

    <!-- Tropics (23.44° N / S) -->
    <g stroke="var(--ink-muted)" stroke-width="0.55" stroke-dasharray="2.5 2.5" opacity="0.55">
      <line x1="0" y1={latToY(23.44)} x2="360" y2={latToY(23.44)} />
      <line x1="0" y1={latToY(-23.44)} x2="360" y2={latToY(-23.44)} />
    </g>

    <!-- Equator (0°) -->
    <line
      x1="0"
      y1="90"
      x2="360"
      y2="90"
      stroke="var(--accent)"
      stroke-width="0.85"
      stroke-dasharray="4 3"
      opacity="0.8"
    />
    <text x="4" y="88" font-size={isLarge ? '4.8' : '5.5'} fill="var(--accent)" font-family="var(--font-mono)">
      Équateur 0°
    </text>
    <text x="4" y={latToY(23.44) - 2} font-size={isLarge ? '4.2' : '4.8'} fill="var(--ink-muted)" font-family="var(--font-mono)">
      Cancer (23,4° N)
    </text>
    <text x="4" y={latToY(-23.44) - 2} font-size={isLarge ? '4.2' : '4.8'} fill="var(--ink-muted)" font-family="var(--font-mono)">
      Capricorne (23,4° S)
    </text>

    <!-- Preview latitude band for currently selected/hovered insertion slot -->
    {#if previewRange}
      {@const yTop = latToY(previewRange.northLat)}
      {@const yBottom = latToY(previewRange.southLat)}
      <rect
        x="0"
        y={Math.min(yTop, yBottom)}
        width="360"
        height={Math.max(1.5, Math.abs(yBottom - yTop))}
        fill="var(--accent)"
        opacity="0.14"
      />
    {/if}

    <!-- Placed cities: horizontal latitude parallel + exact coordinate dot -->
    {#each placed as place (place.id)}
      {@const y = latToY(place.lat)}
      {@const x = lngToX(place.lng)}
      {@const color = statusColor(place.id)}
      {@const isHighlighted = place.id === activePlaceId}
      {@const isDimmed = hoveredPlaceId !== null && place.id !== hoveredPlaceId}
      {@const alignRight = x > 280}
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <g
        role="button"
        tabindex="0"
        aria-label={`${place.name}, ${formatLatitude(place.lat)}`}
        onmouseenter={() => onHoverPlace(place.id)}
        onmouseleave={() => onHoverPlace(null)}
        onclick={() => handleTogglePin(place.id)}
        onkeydown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleTogglePin(place.id);
          }
        }}
        style="cursor: pointer;"
      >
        <line
          x1="0"
          y1={y}
          x2="360"
          y2={y}
          stroke={color}
          stroke-width={isHighlighted ? (isLarge ? '0.95' : '1.3') : '0.55'}
          opacity={isHighlighted ? '0.9' : isDimmed ? '0.18' : '0.4'}
        />
        <!-- Generous invisible touch target for mobile tapping -->
        <circle cx={x} cy={y} r={isLarge ? '7.5' : '9'} fill="transparent" />
        {#if isHighlighted}
          <circle cx={x} cy={y} r={isLarge ? '5.2' : '6.2'} fill={color} opacity="0.24" />
        {/if}
        <circle
          cx={x}
          cy={y}
          r={isHighlighted ? (isLarge ? '2.8' : '3.4') : (isLarge ? '2.1' : '2.3')}
          fill={color}
          opacity={isDimmed ? '0.45' : '1'}
          stroke="var(--bg-elevated)"
          stroke-width="0.6"
        >
          <title>{place.name} ({formatLatitude(place.lat)})</title>
        </circle>
        {#if isLarge}
          <text
            x={alignRight ? x - 4.5 : x + 4.5}
            y={y + 1.5}
            text-anchor={alignRight ? 'end' : 'start'}
            font-size={isHighlighted ? '4.8' : '4.0'}
            font-weight={isHighlighted ? '700' : '500'}
            fill="var(--ink)"
            opacity={isDimmed ? '0.4' : '0.95'}
            stroke="var(--bg-elevated)"
            stroke-width="1.2"
            paint-order="stroke"
          >
            {place.name}
          </text>
        {/if}
      </g>
    {/each}
  </svg>
{/snippet}

<aside class="map-panel" aria-label="Carte des latitudes placées">
  <div class="map-header">
    <h2 class="map-title">Planisphère latitudinal</h2>
    <div class="map-header-actions">
      <span class="map-sub">{placed.length} repère{placed.length > 1 ? 's' : ''}</span>
      <button
        type="button"
        class="icon-btn icon-only-btn map-expand-btn"
        onclick={() => (expanded = true)}
        aria-label="Agrandir le planisphère"
        title="Agrandir la carte"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="15 3 21 3 21 9" />
          <polyline points="9 21 3 21 3 15" />
          <line x1="21" y1="3" x2="14" y2="10" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </svg>
      </button>
    </div>
  </div>

  {@render mapSvg(false)}

  {#if activePlace}
    <div class="map-focus-box">
      <div class="map-focus-head">
        <strong>{activePlace.name} <span class="placed-country">{activePlace.country}</span></strong>
        <span class="placed-lat">{formatLatitude(activePlace.lat)}</span>
      </div>
      <p class="map-focus-note">{activePlace.note}</p>
    </div>
  {/if}

  <div class="map-legend">
    <span class="legend-item">
      <span class="legend-swatch" style="background: var(--anchor);"></span>
      Départ
    </span>
    <span class="legend-item">
      <span class="legend-swatch" style="background: var(--success);"></span>
      Bien placé
    </span>
    <span class="legend-item">
      <span class="legend-swatch" style="background: var(--danger);"></span>
      Replacé
    </span>
  </div>
</aside>

{#if expanded}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="modal-backdrop" onclick={handleBackdropClick}>
    <div class="modal-card map-modal-card" role="dialog" aria-modal="true" aria-labelledby="map-modal-title">
      <div class="modal-head">
        <h2 id="map-modal-title">Planisphère latitudinal · {placed.length} repère{placed.length > 1 ? 's' : ''}</h2>
        <button type="button" class="close-btn" onclick={() => (expanded = false)} aria-label="Fermer">×</button>
      </div>

      {@render mapSvg(true)}

      {#if activePlace}
        <div class="map-focus-box">
          <div class="map-focus-head">
            <strong>{activePlace.name} <span class="placed-country">{activePlace.country}</span></strong>
            <span class="placed-lat">{formatLatitude(activePlace.lat)}</span>
          </div>
          <p class="map-focus-note">{activePlace.note}</p>
        </div>
      {/if}

      <div class="map-legend">
        <span class="legend-item">
          <span class="legend-swatch" style="background: var(--anchor);"></span>
          Départ
        </span>
        <span class="legend-item">
          <span class="legend-swatch" style="background: var(--success);"></span>
          Bien placé
        </span>
        <span class="legend-item">
          <span class="legend-swatch" style="background: var(--danger);"></span>
          Replacé
        </span>
      </div>
    </div>
  </div>
{/if}
