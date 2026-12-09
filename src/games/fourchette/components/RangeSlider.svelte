<script lang="ts">
  import { formatValue, snapToStep } from '../engine/scoring';

  interface Props {
    minBound: number;
    maxBound: number;
    step: number;
    unit: string;
    minVal: number;
    maxVal: number;
    maxWidth?: number;
    disabled?: boolean;
    revealed?: boolean;
    answer?: number;
    hit?: boolean;
    onChange: (nextMin: number, nextMax: number) => void;
  }

  let {
    minBound,
    maxBound,
    step,
    unit,
    minVal,
    maxVal,
    maxWidth,
    disabled = false,
    revealed = false,
    answer,
    hit = false,
    onChange,
  }: Props = $props();

  let trackEl: HTMLDivElement | undefined = $state();
  let activeDrag: 'min' | 'max' | 'range' | null = $state(null);
  let dragStartValue = 0;
  let dragStartMin = 0;
  let dragStartMax = 0;

  const span = $derived(Math.max(1e-9, maxBound - minBound));
  const minPct = $derived(((minVal - minBound) / span) * 100);
  const maxPct = $derived(((maxVal - minBound) / span) * 100);
  const answerPct = $derived(
    answer !== undefined ? Math.min(100, Math.max(0, ((answer - minBound) / span) * 100)) : null,
  );
  const pillsClose = $derived(maxPct - minPct < 18);

  const ticks = $derived([
    { pct: 0, value: minBound },
    { pct: 25, value: snapToStep(minBound + span * 0.25, minBound, maxBound, step) },
    { pct: 50, value: snapToStep(minBound + span * 0.5, minBound, maxBound, step) },
    { pct: 75, value: snapToStep(minBound + span * 0.75, minBound, maxBound, step) },
    { pct: 100, value: maxBound },
  ]);

  function clientXToValue(clientX: number): number {
    if (!trackEl) return minBound;
    const rect = trackEl.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
    return snapToStep(minBound + ratio * span, minBound, maxBound, step);
  }

  function startDrag(mode: 'min' | 'max' | 'range', e: PointerEvent): void {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    activeDrag = mode;
    dragStartValue = clientXToValue(e.clientX);
    dragStartMin = minVal;
    dragStartMax = maxVal;
  }

  function clampWithMaxWidth(
    anchor: 'min' | 'max',
    candidateMin: number,
    candidateMax: number,
  ): [number, number] {
    let lo = snapToStep(Math.min(candidateMin, candidateMax), minBound, maxBound, step);
    let hi = snapToStep(Math.max(candidateMin, candidateMax), minBound, maxBound, step);
    if (maxWidth !== undefined && hi - lo > maxWidth + 1e-9) {
      if (anchor === 'min') {
        hi = snapToStep(lo + maxWidth, minBound, maxBound, step);
      } else {
        lo = snapToStep(hi - maxWidth, minBound, maxBound, step);
      }
    }
    return [lo, hi];
  }

  function handleTrackPointerDown(e: PointerEvent): void {
    if (disabled) return;
    const clickedVal = clientXToValue(e.clientX);
    const distMin = Math.abs(clickedVal - minVal);
    const distMax = Math.abs(clickedVal - maxVal);

    if (distMin <= distMax) {
      const [nextMin, nextMax] = clampWithMaxWidth('min', Math.min(clickedVal, maxVal), maxVal);
      onChange(nextMin, nextMax);
      startDrag('min', e);
    } else {
      const [nextMin, nextMax] = clampWithMaxWidth('max', minVal, Math.max(clickedVal, minVal));
      onChange(nextMin, nextMax);
      startDrag('max', e);
    }
  }

  function handlePointerMove(e: PointerEvent): void {
    if (!activeDrag || disabled) return;
    const val = clientXToValue(e.clientX);

    if (activeDrag === 'min') {
      const [nextMin, nextMax] = clampWithMaxWidth('min', Math.min(val, maxVal), maxVal);
      if (nextMin !== minVal || nextMax !== maxVal) onChange(nextMin, nextMax);
    } else if (activeDrag === 'max') {
      const [nextMin, nextMax] = clampWithMaxWidth('max', minVal, Math.max(val, minVal));
      if (nextMin !== minVal || nextMax !== maxVal) onChange(nextMin, nextMax);
    } else if (activeDrag === 'range') {
      const rawDelta = val - dragStartValue;
      const width = dragStartMax - dragStartMin;
      let nextMin = snapToStep(dragStartMin + rawDelta, minBound, maxBound - width, step);
      let nextMax = snapToStep(nextMin + width, minBound, maxBound, step);
      if (nextMax > maxBound) {
        nextMax = maxBound;
        nextMin = snapToStep(maxBound - width, minBound, maxBound, step);
      }
      if (nextMin !== minVal || nextMax !== maxVal) {
        onChange(nextMin, nextMax);
      }
    }
  }

  function handlePointerUp(): void {
    activeDrag = null;
  }

  function handleKeyDown(handle: 'min' | 'max', e: KeyboardEvent): void {
    if (disabled) return;

    const largeStep = Math.max(step * 10, snapToStep(minBound + span * 0.1, minBound, maxBound, step) - minBound);
    const deltaUnit = e.shiftKey ? largeStep : step;
    const current = handle === 'min' ? minVal : maxVal;
    let next = current;

    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        next = current - deltaUnit;
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        next = current + deltaUnit;
        break;
      case 'PageDown':
        next = current - largeStep;
        break;
      case 'PageUp':
        next = current + largeStep;
        break;
      case 'Home':
        next = handle === 'min' ? minBound : minVal;
        break;
      case 'End':
        next = handle === 'max' ? maxBound : maxVal;
        break;
      default:
        return;
    }

    e.preventDefault();
    const snapped = snapToStep(next, minBound, maxBound, step);
    if (handle === 'min') {
      onChange(Math.min(snapped, maxVal), maxVal);
    } else {
      onChange(minVal, Math.max(snapped, minVal));
    }
  }
</script>

<div class="slider-wrapper" class:disabled>
  <!-- Answer reveal pin -->
  {#if revealed && answer !== undefined && answerPct !== null}
    <div
      class="answer-pin"
      class:hit
      class:miss={!hit}
      style:left="{answerPct}%"
      aria-label="Bonne réponse : {formatValue(answer, unit, step)}"
    >
      <span class="answer-badge tabular">{formatValue(answer, unit, step)}</span>
      <span class="answer-arrow" aria-hidden="true"></span>
    </div>
  {/if}

  <!-- Floating handle pills -->
  <div class="pills-layer" aria-hidden="true">
    {#if pillsClose}
      <div
        class="value-pill combined tabular"
        style:left="{Math.min(92, Math.max(8, (minPct + maxPct) / 2))}%"
      >
        {formatValue(minVal, unit, step)} — {formatValue(maxVal, unit, step)}
      </div>
    {:else}
      <div
        class="value-pill tabular"
        class:active={activeDrag === 'min'}
        style:left="{Math.min(94, Math.max(6, minPct))}%"
      >
        {formatValue(minVal, unit, step)}
      </div>
      <div
        class="value-pill tabular"
        class:active={activeDrag === 'max'}
        style:left="{Math.min(94, Math.max(6, maxPct))}%"
      >
        {formatValue(maxVal, unit, step)}
      </div>
    {/if}
  </div>

  <!-- Interactive track -->
  <div
    bind:this={trackEl}
    role="presentation"
    class="track-hit-area"
    onpointerdown={handleTrackPointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerUp}
    onpointercancel={handlePointerUp}
  >
    <div class="track-rail">
      <div
        role="presentation"
        class="track-fill"
        class:revealed-hit={revealed && hit}
        class:revealed-miss={revealed && !hit}
        class:dragging={activeDrag === 'range'}
        style:left="{minPct}%"
        style:width="{Math.max(0, maxPct - minPct)}%"
        onpointerdown={(e) => startDrag('range', e)}
      ></div>

      {#if revealed && answerPct !== null}
        <div
          class="answer-dot"
          class:hit
          class:miss={!hit}
          style:left="{answerPct}%"
        ></div>
      {/if}
    </div>

    <!-- Min thumb -->
    <div
      role="slider"
      tabindex={disabled ? -1 : 0}
      class="thumb"
      class:active={activeDrag === 'min'}
      class:revealed-hit={revealed && hit}
      class:revealed-miss={revealed && !hit}
      style:left="{minPct}%"
      aria-label="Borne minimale de la fourchette"
      aria-valuemin={minBound}
      aria-valuemax={maxVal}
      aria-valuenow={minVal}
      aria-valuetext={formatValue(minVal, unit, step)}
      aria-disabled={disabled}
      onpointerdown={(e) => startDrag('min', e)}
      onkeydown={(e) => handleKeyDown('min', e)}
    >
      <span class="thumb-grip" aria-hidden="true"></span>
    </div>

    <!-- Max thumb -->
    <div
      role="slider"
      tabindex={disabled ? -1 : 0}
      class="thumb"
      class:active={activeDrag === 'max'}
      class:revealed-hit={revealed && hit}
      class:revealed-miss={revealed && !hit}
      style:left="{maxPct}%"
      aria-label="Borne maximale de la fourchette"
      aria-valuemin={minVal}
      aria-valuemax={maxBound}
      aria-valuenow={maxVal}
      aria-valuetext={formatValue(maxVal, unit, step)}
      aria-disabled={disabled}
      onpointerdown={(e) => startDrag('max', e)}
      onkeydown={(e) => handleKeyDown('max', e)}
    >
      <span class="thumb-grip" aria-hidden="true"></span>
    </div>
  </div>

  <!-- Scale ticks -->
  <div class="ticks" aria-hidden="true">
    {#each ticks as tick (tick.pct)}
      <div
        class="tick"
        class:first={tick.pct === 0}
        class:last={tick.pct === 100}
        style:left="{tick.pct}%"
      >
        <span class="tick-mark"></span>
        <span class="tick-label tabular">{formatValue(tick.value, unit, step)}</span>
      </div>
    {/each}
  </div>
</div>

<style>
  .slider-wrapper {
    position: relative;
    padding-top: 46px;
    padding-bottom: 28px;
    user-select: none;
    -webkit-user-select: none;
  }

  .pills-layer {
    position: absolute;
    top: 8px;
    left: 0;
    right: 0;
    height: 28px;
    pointer-events: none;
  }

  .value-pill {
    position: absolute;
    transform: translateX(-50%);
    padding: 3px 9px;
    border-radius: 7px;
    background: var(--bg-subtle);
    border: 1px solid var(--border-strong);
    color: var(--ink);
    font-size: 0.78rem;
    font-weight: 700;
    white-space: nowrap;
    transition: background-color 0.12s ease, border-color 0.12s ease, transform 0.12s ease;
  }

  .value-pill.active {
    background: var(--accent);
    border-color: var(--accent);
    color: #ffffff;
    transform: translateX(-50%) scale(1.06);
  }

  .value-pill.combined {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg-elevated);
  }

  .answer-pin {
    position: absolute;
    top: -6px;
    transform: translateX(-50%);
    z-index: 20;
    display: flex;
    flex-direction: column;
    align-items: center;
    pointer-events: none;
    animation: pinDrop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .answer-badge {
    padding: 4px 10px;
    border-radius: 8px;
    font-size: 0.82rem;
    font-weight: 800;
    white-space: nowrap;
    color: #ffffff;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
  }

  .answer-pin.hit .answer-badge {
    background: var(--hit);
  }

  .answer-pin.miss .answer-badge {
    background: var(--miss);
  }

  .answer-arrow {
    width: 0;
    height: 0;
    border-left: 6px solid transparent;
    border-right: 6px solid transparent;
    border-top: 7px solid currentColor;
  }

  .answer-pin.hit .answer-arrow {
    color: var(--hit);
  }

  .answer-pin.miss .answer-arrow {
    color: var(--miss);
  }

  .track-hit-area {
    position: relative;
    height: 44px;
    display: flex;
    align-items: center;
    touch-action: none;
    cursor: pointer;
  }

  .slider-wrapper.disabled .track-hit-area {
    cursor: default;
  }

  .track-rail {
    position: relative;
    width: 100%;
    height: 10px;
    border-radius: 999px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
  }

  .track-fill {
    position: absolute;
    top: -1px;
    bottom: -1px;
    border-radius: 999px;
    background: var(--accent);
    cursor: grab;
    transition: background-color 0.2s ease;
  }

  .track-fill.dragging {
    cursor: grabbing;
  }

  .slider-wrapper.disabled .track-fill {
    cursor: default;
  }

  .track-fill.revealed-hit {
    background: var(--hit);
  }

  .track-fill.revealed-miss {
    background: var(--ink-muted);
    opacity: 0.55;
  }

  .answer-dot {
    position: absolute;
    top: 50%;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    border: 3px solid var(--bg-elevated);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
    z-index: 15;
    animation: dotPop 0.35s 0.12s cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .answer-dot.hit {
    background: var(--hit);
  }

  .answer-dot.miss {
    background: var(--miss);
  }

  .thumb {
    position: absolute;
    top: 50%;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--bg-elevated);
    border: 3px solid var(--accent);
    box-shadow: 0 2px 8px rgba(24, 24, 27, 0.16);
    transform: translate(-50%, -50%);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: grab;
    z-index: 10;
    transition: transform 0.12s ease, box-shadow 0.12s ease, border-color 0.2s ease;
  }

  .thumb:hover:not([aria-disabled='true']),
  .thumb.active {
    transform: translate(-50%, -50%) scale(1.12);
    box-shadow: 0 0 0 6px var(--accent-ring), 0 4px 12px rgba(24, 24, 27, 0.2);
    z-index: 12;
  }

  .thumb.active {
    cursor: grabbing;
  }

  .thumb:focus-visible {
    outline: none;
    box-shadow: 0 0 0 6px var(--accent-ring);
    z-index: 12;
  }

  .thumb[aria-disabled='true'] {
    cursor: default;
    width: 22px;
    height: 22px;
  }

  .thumb.revealed-hit {
    border-color: var(--hit);
  }

  .thumb.revealed-miss {
    border-color: var(--ink-muted);
  }

  .thumb-grip {
    width: 6px;
    height: 10px;
    border-left: 2px solid var(--border-strong);
    border-right: 2px solid var(--border-strong);
  }

  .ticks {
    position: relative;
    height: 24px;
    margin-top: 2px;
  }

  .tick {
    position: absolute;
    top: 0;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
  }

  .tick.first {
    transform: translateX(0);
    align-items: flex-start;
  }

  .tick.last {
    transform: translateX(-100%);
    align-items: flex-end;
  }

  .tick-mark {
    width: 1px;
    height: 5px;
    background: var(--border-strong);
  }

  .tick-label {
    font-size: 0.72rem;
    color: var(--ink-muted);
    white-space: nowrap;
  }

  @keyframes pinDrop {
    0% {
      opacity: 0;
      transform: translate(-50%, -18px) scale(0.85);
    }
    70% {
      opacity: 1;
      transform: translate(-50%, 3px) scale(1.03);
    }
    100% {
      opacity: 1;
      transform: translate(-50%, 0) scale(1);
    }
  }

  @keyframes dotPop {
    0% {
      opacity: 0;
      transform: translate(-50%, -50%) scale(0.2);
    }
    100% {
      opacity: 1;
      transform: translate(-50%, -50%) scale(1);
    }
  }

  @media (max-width: 480px) {
    .tick:nth-child(2),
    .tick:nth-child(4) {
      display: none;
    }
  }
</style>
