<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { GameId } from '../lib/games';
  import { getGameMeta } from '../lib/games';
  import type { ThemeMode } from '../lib/theme';

  interface Props {
    gameId: GameId;
    puzzleNumber: number;
    subtitle?: string;
    theme: ThemeMode;
    extra?: Snippet;
    onGoHome: () => void;
    onToggleTheme: () => void;
    onOpenHelp: () => void;
    onOpenStats?: () => void;
  }

  let {
    gameId,
    puzzleNumber,
    subtitle,
    theme,
    extra,
    onGoHome,
    onToggleTheme,
    onOpenHelp,
    onOpenStats,
  }: Props = $props();

  const meta = $derived(getGameMeta(gameId));
</script>

<header class="lpq-game-header">
  <div class="header-inner">
    <div class="header-left">
      <button
        type="button"
        class="home-btn"
        onclick={onGoHome}
        aria-label="Retour à La pause quotidienne"
        title="Retour à l'accueil"
      >
        <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12.5 15L7.5 10L12.5 5" />
        </svg>
        <span class="home-label">Accueil</span>
      </button>

      <span class="divider" aria-hidden="true"></span>

      <div class="title-group">
        <div class="title-row">
          <span class="game-dot" style="background: {meta.accentVar}" aria-hidden="true"></span>
          <h1 class="game-title">{meta.name}</h1>
          <span class="edition-badge">#{puzzleNumber}</span>
        </div>
        {#if subtitle}
          <p class="game-subtitle">{subtitle}</p>
        {/if}
      </div>
    </div>

    <div class="header-right">
      {#if extra}
        <div class="header-extra">
          {@render extra()}
        </div>
      {/if}

      <div class="header-actions">
        {#if onOpenStats}
          <button
            type="button"
            class="lpq-icon-btn"
            onclick={onOpenStats}
            aria-label="Voir le bilan et les statistiques"
            title="Bilan & statistiques"
          >
            <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 16V10" />
              <path d="M10 16V4" />
              <path d="M16 16V7" />
            </svg>
          </button>
        {/if}

        <button
          type="button"
          class="lpq-icon-btn"
          onclick={onOpenHelp}
          aria-label="Règles du jeu"
          title="Comment jouer"
        >
          ?
        </button>

        <button
          type="button"
          class="lpq-icon-btn"
          onclick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
          title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
        >
          {#if theme === 'dark'}
            <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="10" cy="10" r="4" />
              <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M15.7 4.3l-1.4 1.4M5.7 14.3l-1.4 1.4" />
            </svg>
          {:else}
            <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M16.5 11.8A6.5 6.5 0 0 1 8.2 3.5a6.5 6.5 0 1 0 8.3 8.3Z" />
            </svg>
          {/if}
        </button>
      </div>
    </div>
  </div>
</header>

<style>
  .lpq-game-header {
    position: sticky;
    top: 0;
    z-index: 30;
    background: var(--dock-bg);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--border);
  }

  .header-inner {
    max-width: 1080px;
    margin: 0 auto;
    padding: 10px 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .header-left {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .home-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 34px;
    padding: 0 10px 0 7px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: var(--bg-elevated);
    color: var(--ink-secondary);
    font-size: 0.82rem;
    font-weight: 600;
    white-space: nowrap;
    transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
  }

  .home-btn:hover {
    background: var(--surface-hover);
    border-color: var(--border-strong);
    color: var(--ink);
  }

  .divider {
    width: 1px;
    height: 22px;
    background: var(--border);
    flex-shrink: 0;
  }

  .title-group {
    min-width: 0;
  }

  .title-row {
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .game-dot {
    width: 9px;
    height: 9px;
    border-radius: 3px;
    flex-shrink: 0;
  }

  .game-title {
    margin: 0;
    font-family: var(--font-serif);
    font-size: 1.32rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.1;
  }

  .edition-badge {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--ink-muted);
    background: var(--bg-subtle);
    border: 1px solid var(--border);
    padding: 2px 6px;
    border-radius: 999px;
  }

  .game-subtitle {
    margin: 2px 0 0;
    font-size: 0.76rem;
    color: var(--ink-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }

  .header-extra {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  @media (max-width: 640px) {
    .header-inner {
      padding: 8px 12px;
      gap: 8px;
    }

    .home-label {
      display: none;
    }

    .home-btn {
      width: 34px;
      padding: 0;
      justify-content: center;
    }

    .divider {
      display: none;
    }

    .game-title {
      font-size: 1.15rem;
    }

    .game-subtitle {
      display: none;
    }

    .header-extra {
      gap: 4px;
    }

    .header-right {
      gap: 6px;
    }
  }

  @media (max-width: 480px) {
    .header-inner {
      padding: 8px 10px;
      gap: 6px;
    }

    .edition-badge,
    .game-dot {
      display: none;
    }

    .header-left {
      gap: 6px;
    }

    .home-btn {
      width: 30px;
      height: 30px;
    }

    .game-title {
      font-size: 1.05rem;
    }

    .header-actions {
      gap: 4px;
    }

    .header-actions :global(.lpq-icon-btn) {
      width: 30px;
      height: 30px;
    }
  }
</style>
