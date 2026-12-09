<script lang="ts">
  import { onMount, type Component } from 'svelte';
  import HubPage from './components/HubPage.svelte';
  import ContactModal from './components/ContactModal.svelte';
  import { getGameMeta, type GameId } from './lib/games';
  import { parseRoute, pushRoute, type AppRoute } from './lib/router';
  import { applyGlobalTheme, loadGlobalTheme, type ThemeMode } from './lib/theme';

  interface GameComponentProps {
    theme: ThemeMode;
    onToggleTheme: () => void;
    onGoHome: () => void;
    onNavigateGame: (id: GameId) => void;
    onOpenContact: (game: GameId) => void;
  }

  let route = $state<AppRoute>(
    typeof window !== 'undefined' ? parseRoute(window.location.pathname) : 'hub',
  );
  let theme = $state<ThemeMode>(loadGlobalTheme());
  let showContact = $state(false);
  let contactGame = $state<GameId | 'general'>('general');

  // Dynamic lazy loaders so each game's dataset JSON is only fetched when played
  let loadedGame = $state<{ id: GameId; component: Component<GameComponentProps> } | null>(null);
  let loadError = $state<string | null>(null);

  const loaders: Record<GameId, () => Promise<{ default: Component<GameComponentProps> }>> = {
    calibre: () => import('./games/calibre/CalibreGame.svelte'),
    fourchette: () => import('./games/fourchette/FourchetteGame.svelte'),
    meridien: () => import('./games/meridien/MeridienGame.svelte'),
    timeliner: () => import('./games/timeliner/TimelinerGame.svelte'),
  };

  $effect(() => {
    applyGlobalTheme(theme);
  });

  $effect(() => {
    if (typeof document === 'undefined') return;
    if (route === 'hub') {
      document.title = 'La pause quotidienne — 4 mini-jeux quotidiens';
      loadedGame = null;
      loadError = null;
      return;
    }

    const targetId = route;
    const meta = getGameMeta(targetId);
    document.title = `${meta.name} — La pause quotidienne`;

    if (loadedGame?.id === targetId) return;

    let cancelled = false;
    loadError = null;

    loaders[targetId]()
      .then((mod) => {
        if (!cancelled) {
          loadedGame = { id: targetId, component: mod.default };
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load game chunk:', err);
          loadError = `Impossible de charger ${meta.name}.`;
        }
      });

    return () => {
      cancelled = true;
    };
  });

  onMount(() => {
    const onPopState = (): void => {
      route = parseRoute(window.location.pathname);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  });

  function handleToggleTheme(): void {
    theme = theme === 'dark' ? 'light' : 'dark';
  }

  function handleGoHome(): void {
    route = 'hub';
    pushRoute('hub');
  }

  function handleNavigateGame(id: GameId): void {
    route = id;
    pushRoute(id);
  }

  function handleOpenContact(game: GameId | 'general' = 'general'): void {
    contactGame = game;
    showContact = true;
  }
</script>

{#if route === 'hub'}
  <HubPage
    {theme}
    onToggleTheme={handleToggleTheme}
    onSelectGame={handleNavigateGame}
    onOpenContact={() => handleOpenContact('general')}
  />
{:else if loadError}
  <div class="lpq-shell">
    <main class="lpq-main narrow loading-box">
      <p>{loadError}</p>
      <button type="button" class="secondary-btn" onclick={handleGoHome}>
        Retour à l’accueil
      </button>
    </main>
  </div>
{:else if loadedGame && loadedGame.id === route}
  {@const ActiveGame = loadedGame.component}
  {#key loadedGame.id}
    <ActiveGame
      {theme}
      onToggleTheme={handleToggleTheme}
      onGoHome={handleGoHome}
      onNavigateGame={handleNavigateGame}
      onOpenContact={(g) => handleOpenContact(g)}
    />
  {/key}
{:else}
  <div class="lpq-shell">
    <main class="lpq-main narrow loading-box" aria-busy="true">
      <span class="loader-dot"></span>
      <p>Chargement de {getGameMeta(route).name}…</p>
    </main>
  </div>
{/if}

<ContactModal
  open={showContact}
  defaultGame={contactGame}
  onClose={() => (showContact = false)}
/>

<style>
  .loading-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    min-height: 60vh;
    color: var(--ink-muted);
    font-size: 0.92rem;
  }

  .loader-dot {
    width: 14px;
    height: 14px;
    border-radius: 4px;
    background: var(--accent);
    animation: pulse-dot 900ms ease-in-out infinite;
  }

  @keyframes pulse-dot {
    0%,
    100% {
      opacity: 0.35;
      transform: scale(0.85);
    }
    50% {
      opacity: 1;
      transform: scale(1.1);
    }
  }
</style>
