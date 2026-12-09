<script lang="ts">
  import { getGameMeta, type GameId } from '../lib/games';

  export type DifficultyMode = 'classic' | 'expert';

  interface ModeCardInfo {
    subtitle: string;
    pointsLabel: string;
    bullets: readonly string[];
  }

  interface Props {
    gameId: GameId;
    puzzleNumber: number;
    editionContext?: string;
    classic: ModeCardInfo;
    expert: ModeCardInfo;
    onSelect: (mode: DifficultyMode) => void;
  }

  let { gameId, puzzleNumber, editionContext, classic, expert, onSelect }: Props = $props();

  const meta = $derived(getGameMeta(gameId));
</script>

<section class="mode-gate" aria-labelledby="mode-gate-title">
  <div class="gate-head">
    <span class="gate-eyebrow" style="color: {meta.accentVar}">
      {meta.name} #{puzzleNumber}
      {#if editionContext}
        · {editionContext}
      {/if}
    </span>
    <h2 id="mode-gate-title" class="gate-title">Choisissez votre mode</h2>
    <p class="gate-lead">
      Même défi du jour dans les deux modes. Votre choix est verrouillé pour l’édition d’aujourd’hui.
    </p>
  </div>

  <div class="mode-grid">
    <button type="button" class="mode-card" onclick={() => onSelect('classic')}>
      <div class="mode-top">
        <span class="mode-name">Classique</span>
        <span class="mode-pts">{classic.pointsLabel}</span>
      </div>
      <p class="mode-sub">{classic.subtitle}</p>
      <ul class="mode-bullets">
        {#each classic.bullets as line}
          <li>{line}</li>
        {/each}
      </ul>
      <span class="mode-cta">Jouer en Classique →</span>
    </button>

    <button
      type="button"
      class="mode-card is-expert"
      style="--expert-accent: {meta.accentVar}"
      onclick={() => onSelect('expert')}
    >
      <div class="mode-top">
        <span class="mode-name">⚡ Expert</span>
        <span class="mode-pts expert-pts">{expert.pointsLabel}</span>
      </div>
      <p class="mode-sub">{expert.subtitle}</p>
      <ul class="mode-bullets">
        {#each expert.bullets as line}
          <li>{line}</li>
        {/each}
      </ul>
      <span class="mode-cta expert-cta">Jouer en Expert →</span>
    </button>
  </div>
</section>

<style>
  .mode-gate {
    max-width: 720px;
    margin: 24px auto 36px;
    padding: 0 16px;
  }

  .gate-head {
    text-align: center;
    margin-bottom: 24px;
  }

  .gate-eyebrow {
    display: inline-block;
    font-family: var(--font-mono);
    font-size: 0.78rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    margin-bottom: 8px;
  }

  .gate-title {
    margin: 0 0 8px;
    font-family: var(--font-serif);
    font-size: clamp(1.7rem, 4vw, 2.2rem);
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--ink);
  }

  .gate-lead {
    margin: 0 auto;
    max-width: 480px;
    font-size: 0.92rem;
    line-height: 1.5;
    color: var(--ink-secondary);
  }

  .mode-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .mode-card {
    display: flex;
    flex-direction: column;
    text-align: left;
    padding: 22px 20px 18px;
    border-radius: var(--radius-lg);
    border: 1.5px solid var(--border);
    background: var(--bg-elevated);
    box-shadow: var(--shadow-sm);
    transition: transform 150ms ease, box-shadow 150ms ease, border-color 150ms ease;
  }

  .mode-card:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-md);
    border-color: var(--border-strong);
  }

  .mode-card.is-expert {
    border-color: color-mix(in srgb, var(--expert-accent) 45%, var(--border));
    background: linear-gradient(
      to bottom,
      color-mix(in srgb, var(--expert-accent) 6%, var(--bg-elevated)),
      var(--bg-elevated)
    );
  }

  .mode-card.is-expert:hover {
    border-color: var(--expert-accent);
  }

  .mode-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
  }

  .mode-name {
    font-family: var(--font-serif);
    font-size: 1.38rem;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: var(--ink);
  }

  .mode-pts {
    font-family: var(--font-mono);
    font-size: 0.74rem;
    font-weight: 700;
    padding: 4px 9px;
    border-radius: 999px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
    color: var(--ink-secondary);
    white-space: nowrap;
  }

  .expert-pts {
    background: color-mix(in srgb, var(--expert-accent) 14%, transparent);
    border-color: color-mix(in srgb, var(--expert-accent) 36%, transparent);
    color: var(--expert-accent);
  }

  .mode-sub {
    margin: 0 0 14px;
    font-size: 0.86rem;
    color: var(--ink-muted);
    line-height: 1.4;
  }

  .mode-bullets {
    margin: 0 0 18px;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 0.86rem;
    line-height: 1.45;
    color: var(--ink-secondary);
    flex: 1;
  }

  .mode-cta {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    padding: 10px 14px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--bg-subtle);
    color: var(--ink);
    font-size: 0.88rem;
    font-weight: 600;
    transition: background-color 140ms ease, color 140ms ease;
  }

  .mode-card:hover .mode-cta {
    background: var(--ink);
    color: var(--bg);
    border-color: var(--ink);
  }

  .mode-card.is-expert .expert-cta {
    background: var(--expert-accent);
    border-color: var(--expert-accent);
    color: #fffdf9;
  }

  .mode-card.is-expert:hover .expert-cta {
    opacity: 0.92;
  }

  @media (max-width: 620px) {
    .mode-gate {
      margin: 14px auto 28px;
      padding: 0 12px;
    }

    .mode-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
