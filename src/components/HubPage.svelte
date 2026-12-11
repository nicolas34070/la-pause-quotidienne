<script lang="ts">
  import { GAMES, type GameId } from '../lib/games';
  import {
    buildGlobalShareText,
    formatTodayLabel,
    getDailySummaries,
    getGlobalDailyTotals,
    syncGlobalStats,
  } from '../lib/dailySummary';
  import type { PlayerProfile } from '../lib/leaderboard';
  import type { ThemeMode } from '../lib/theme';
  import { getLocalCountdown } from '../lib/countdown';
  import AppFooter from './AppFooter.svelte';

  interface Props {
    theme: ThemeMode;
    profile: PlayerProfile | null;
    syncVersion?: number;
    onToggleTheme: () => void;
    onSelectGame: (id: GameId) => void;
    onOpenLeaderboard: () => void;
    onOpenProfile: () => void;
    onOpenContact: () => void;
  }

  let {
    theme,
    profile,
    syncVersion = 0,
    onToggleTheme,
    onSelectGame,
    onOpenLeaderboard,
    onOpenProfile,
    onOpenContact,
  }: Props = $props();

  const todayLabel = formatTodayLabel();
  const summaries = $derived.by(() => {
    void syncVersion;
    return getDailySummaries();
  });
  const totals = $derived.by(() => {
    void syncVersion;
    return getGlobalDailyTotals();
  });
  const globalStats = $derived.by(() => {
    void syncVersion;
    return syncGlobalStats();
  });
  const completedCount = $derived(totals.completedCount);
  const nextUnplayed = $derived(
    GAMES.find((g) => summaries[g.id].status !== 'done') ?? null,
  );

  let copiedGlobal = $state(false);
  let countdown = $state('');
  let nextDayReady = $state(false);

  const initialDateKey = (() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  })();

  $effect(() => {
    if (nextUnplayed) return;
    const tick = (): void => {
      const next = getLocalCountdown(initialDateKey);
      countdown = next.countdown;
      nextDayReady = next.nextDayReady;
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  });

  async function handleShareGlobal(): Promise<void> {
    const siteUrl =
      (import.meta.env.VITE_SITE_URL as string | undefined)?.trim() ||
      (typeof window !== 'undefined' ? window.location.origin : '');
    const text = buildGlobalShareText(undefined, siteUrl);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    copiedGlobal = true;
    setTimeout(() => {
      copiedGlobal = false;
    }, 2200);
  }
</script>

<div class="lpq-shell">
  <header class="hub-topbar">
    <div class="hub-topbar-inner">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">
          <span style="background: var(--game-calibre)"></span>
          <span style="background: var(--game-fourchette)"></span>
          <span style="background: var(--game-meridien)"></span>
          <span style="background: var(--game-timeliner)"></span>
        </span>
        <span class="brand-name">La pause quotidienne</span>
      </div>

      <div class="topbar-right">
        <button type="button" class="nav-pill" onclick={onOpenLeaderboard}>
          🏆 <span class="pill-text">Classement</span>
        </button>

        <button type="button" class="nav-pill" onclick={onOpenProfile}>
          👤 <span class="pill-text">{profile ? profile.pseudo : 'Pseudo'}</span>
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
  </header>

  <main class="lpq-main">
    <section class="hero">
      <p class="hero-date">{todayLabel}</p>
      <h1 class="hero-title">La pause quotidienne</h1>
      <p class="hero-lead">
        Quatre défis courts de culture, d’intuition et de logique. 100 pts max en Classique,
        200 pts en Expert par jeu.
      </p>

      <div class="progress-bar-wrap">
        {#if completedCount > 0}
          <div class="global-score-pill">
            <span>Score du jour</span>
            <strong>{totals.totalPoints} pts</strong>
            <span class="score-sep">·</span>
            <span>{completedCount}/{GAMES.length}</span>
          </div>
        {/if}

        <div class="progress-segments" aria-label="{completedCount} sur {GAMES.length} jeux terminés">
          {#each GAMES as g (g.id)}
            {@const st = summaries[g.id].status}
            <span
              class="progress-seg"
              class:done={st === 'done'}
              class:in-progress={st === 'in_progress'}
              style="--seg-color: {g.accentVar}"
              title="{g.name} : {st === 'done' ? 'Terminé' : st === 'in_progress' ? 'En cours' : 'À jouer'}"
            ></span>
          {/each}
        </div>

        <div class="hero-actions">
          {#if nextUnplayed}
            <button
              type="button"
              class="primary-btn hero-cta"
              onclick={() => onSelectGame(nextUnplayed.id)}
            >
              {completedCount === 0
                ? `Commencer avec ${nextUnplayed.name}`
                : `Continuer avec ${nextUnplayed.name}`}
              <span aria-hidden="true">→</span>
            </button>
          {:else}
            <span class="all-done-badge">
              ✓ Pause du jour complète !
            </span>
          {/if}

          {#if completedCount > 0}
            <button type="button" class="secondary-btn hero-cta" onclick={handleShareGlobal}>
              {copiedGlobal ? '✓ Bilan copié !' : '📤 Partager mon score global'}
            </button>
          {/if}
        </div>

        {#if globalStats.bestDailyPoints > 0 || globalStats.totalFullDays > 0}
          <div class="global-stats-strip" aria-label="Vos records globaux">
            {#if globalStats.currentFullStreak > 0}
              <span class="gstat-pill" title="Jours consécutifs avec les 4 jeux terminés">
                🔥 <strong>{globalStats.currentFullStreak}</strong> jour{globalStats.currentFullStreak > 1 ? 's' : ''} à 4/4
              </span>
            {/if}
            {#if globalStats.bestDailyPoints > 0}
              <span class="gstat-pill" title="Meilleur total cumulé sur une journée">
                ⭐ Record : <strong>{globalStats.bestDailyPoints} pts</strong>
              </span>
            {/if}
            {#if globalStats.totalFullDays > 0}
              <span class="gstat-pill" title="Nombre total de pauses complètes">
                📅 <strong>{globalStats.totalFullDays}</strong> pause{globalStats.totalFullDays > 1 ? 's' : ''} complète{globalStats.totalFullDays > 1 ? 's' : ''}
              </span>
            {/if}
          </div>
        {/if}

        {#if !nextUnplayed}
          <div class="hub-countdown" aria-live="polite">
            {#if nextDayReady}
              <span>Les nouveaux défis du jour sont prêts !</span>
              <button type="button" class="countdown-reload-btn" onclick={() => window.location.reload()}>
                Charger les nouveaux défis
              </button>
            {:else}
              <span>Prochains défis dans</span>
              <strong class="hub-countdown-val">{countdown}</strong>
            {/if}
          </div>
        {/if}
      </div>
    </section>

    <section class="games-grid" aria-label="Les 4 jeux quotidiens">
      {#each GAMES as game (game.id)}
        {@const summary = summaries[game.id]}
        <button
          type="button"
          class="game-card"
          class:is-done={summary.status === 'done'}
          style="--card-accent: {game.accentVar}"
          onclick={() => onSelectGame(game.id)}
        >
          <div class="card-accent-bar" aria-hidden="true"></div>

          <div class="card-head">
            <div class="card-icon" aria-hidden="true">
              {#if game.id === 'calibre'}
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <path d="M4 18h16M7 18V12M12 18V8M17 18V5" />
                </svg>
              {:else if game.id === 'fourchette'}
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <path d="M4 12h16" />
                  <circle cx="8" cy="12" r="3" fill="var(--bg-elevated)" />
                  <circle cx="16" cy="12" r="3" fill="var(--bg-elevated)" />
                </svg>
              {:else if game.id === 'meridien'}
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <circle cx="12" cy="12" r="8.5" />
                  <path d="M3.8 12h16.4M12 3.5a12 12 0 0 1 0 17M12 3.5a12 12 0 0 0 0 17" />
                </svg>
              {:else}
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <path d="M12 4v16" />
                  <circle cx="12" cy="7" r="2.2" fill="var(--bg-elevated)" />
                  <circle cx="12" cy="12" r="2.2" fill="var(--bg-elevated)" />
                  <circle cx="12" cy="17" r="2.2" fill="var(--bg-elevated)" />
                </svg>
              {/if}
            </div>

            <div class="card-badges">
              {#if summary.isExpert}
                <span class="streak-pill" title="Mode Expert">⚡ Expert</span>
              {/if}
              {#if summary.streak > 0}
                <span class="streak-pill" title="Série en cours">
                  🔥 {summary.streak}
                </span>
              {/if}
              <span
                class="status-pill"
                class:done={summary.status === 'done'}
                class:progress={summary.status === 'in_progress'}
              >
                {#if summary.status === 'done'}
                  ✓ {summary.points} pts
                {:else if summary.status === 'in_progress'}
                  {summary.progressLabel}
                {:else}
                  {game.duration}
                {/if}
              </span>
            </div>
          </div>

          <div class="card-body">
            <h2 class="card-title">{game.name}</h2>
            <p class="card-tagline">{game.tagline}</p>
            <p class="card-desc">{game.description}</p>
          </div>

          <div class="card-foot">
            <span class="card-action">
              {#if summary.status === 'done'}
                Revoir le bilan ({summary.scoreLabel})
              {:else if summary.status === 'in_progress'}
                Reprendre la partie
              {:else}
                Jouer
              {/if}
            </span>
            <span class="card-arrow" aria-hidden="true">→</span>
          </div>
        </button>
      {/each}
    </section>
  </main>

  <AppFooter onOpenContact={onOpenContact} />
</div>

<style>
  .hub-topbar {
    position: sticky;
    top: 0;
    z-index: 30;
    background: var(--dock-bg);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--border);
  }

  .hub-topbar-inner {
    max-width: 960px;
    margin: 0 auto;
    padding: 11px 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .brand-mark {
    display: grid;
    grid-template-columns: repeat(2, 8px);
    gap: 3px;
  }

  .brand-mark span {
    width: 8px;
    height: 8px;
    border-radius: 2px;
  }

  .brand-name {
    font-family: var(--font-serif);
    font-size: 1.12rem;
    font-weight: 700;
    letter-spacing: -0.015em;
  }

  .topbar-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .nav-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 36px;
    padding: 0 11px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: var(--bg-elevated);
    color: var(--ink);
    font-size: 0.82rem;
    font-weight: 600;
    transition: background-color 140ms ease, border-color 140ms ease;
  }

  .nav-pill:hover {
    background: var(--surface-hover);
    border-color: var(--border-strong);
  }

  .hero {
    text-align: center;
    padding: 24px 8px 28px;
    max-width: 640px;
    margin: 0 auto;
  }

  .hero-date {
    margin: 0 0 8px;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--ink-muted);
  }

  .hero-title {
    margin: 0 0 10px;
    font-family: var(--font-serif);
    font-size: clamp(2.1rem, 5vw, 2.9rem);
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.08;
  }

  .hero-lead {
    margin: 0 auto 20px;
    font-size: 0.96rem;
    line-height: 1.55;
    color: var(--ink-secondary);
    max-width: 520px;
  }

  .progress-bar-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  .global-score-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 14px;
    border-radius: 999px;
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    font-size: 0.84rem;
    color: var(--ink-secondary);
    box-shadow: var(--shadow-xs);
  }

  .global-score-pill strong {
    font-family: var(--font-mono);
    font-size: 0.94rem;
    color: var(--ink);
  }

  .score-sep {
    opacity: 0.45;
  }

  .progress-segments {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
    width: 100%;
    max-width: 280px;
  }

  .progress-seg {
    height: 7px;
    border-radius: 999px;
    background: var(--border);
    transition: background-color 220ms ease;
  }

  .progress-seg.in-progress {
    background: color-mix(in srgb, var(--seg-color) 45%, var(--border));
  }

  .progress-seg.done {
    background: var(--seg-color);
  }

  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }

  .hero-cta {
    padding: 10px 18px;
    border-radius: 999px;
  }

  .all-done-badge {
    display: inline-flex;
    align-items: center;
    padding: 8px 16px;
    border-radius: 999px;
    background: var(--good-bg);
    border: 1px solid var(--good-border);
    color: var(--good);
    font-size: 0.88rem;
    font-weight: 600;
  }

  .global-stats-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-top: 2px;
  }

  .gstat-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
    font-size: 0.76rem;
    color: var(--ink-secondary);
  }

  .gstat-pill strong {
    font-family: var(--font-mono);
    color: var(--ink);
  }

  .hub-countdown {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 0.82rem;
    color: var(--ink-muted);
  }

  .hub-countdown-val {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 0.9rem;
    color: var(--ink);
  }

  .countdown-reload-btn {
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--bg-elevated);
    color: var(--ink);
    font-size: 0.78rem;
    font-weight: 600;
  }

  .countdown-reload-btn:hover {
    background: var(--surface-hover);
  }

  .games-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    margin-top: 6px;
  }

  .game-card {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-align: left;
    padding: 20px 20px 18px;
    border-radius: var(--radius-lg);
    border: 1px solid var(--border);
    background: var(--bg-elevated);
    box-shadow: var(--shadow-sm);
    transition: transform 150ms ease, box-shadow 160ms ease, border-color 160ms ease;
  }

  .game-card:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-md);
    border-color: var(--border-strong);
  }

  .game-card:focus-visible {
    outline: 2px solid var(--card-accent);
    outline-offset: 2px;
  }

  .card-accent-bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 4px;
    background: var(--card-accent);
  }

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 14px;
  }

  .card-icon {
    width: 42px;
    height: 42px;
    border-radius: 11px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--card-accent);
    background: color-mix(in srgb, var(--card-accent) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--card-accent) 24%, transparent);
  }

  .card-badges {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .streak-pill {
    font-family: var(--font-mono);
    font-size: 0.74rem;
    font-weight: 600;
    padding: 3px 8px;
    border-radius: 999px;
    background: var(--bg-subtle);
    color: var(--ink-secondary);
  }

  .status-pill {
    font-family: var(--font-mono);
    font-size: 0.74rem;
    font-weight: 600;
    padding: 4px 9px;
    border-radius: 999px;
    background: var(--bg-subtle);
    border: 1px solid var(--border);
    color: var(--ink-muted);
  }

  .status-pill.done {
    background: var(--good-bg);
    border-color: var(--good-border);
    color: var(--good);
  }

  .status-pill.progress {
    background: color-mix(in srgb, var(--card-accent) 12%, transparent);
    border-color: color-mix(in srgb, var(--card-accent) 30%, transparent);
    color: var(--card-accent);
  }

  .card-body {
    flex: 1;
  }

  .card-title {
    margin: 0 0 2px;
    font-family: var(--font-serif);
    font-size: 1.48rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--ink);
  }

  .card-tagline {
    margin: 0 0 10px;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--card-accent);
  }

  .card-desc {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.5;
    color: var(--ink-secondary);
  }

  .card-foot {
    margin-top: 18px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.86rem;
    font-weight: 600;
    color: var(--ink);
  }

  .card-arrow {
    color: var(--card-accent);
    transition: transform 150ms ease;
  }

  .game-card:hover .card-arrow {
    transform: translateX(3px);
  }

  @media (max-width: 680px) {
    .games-grid {
      grid-template-columns: 1fr;
    }

    .hero {
      padding: 18px 4px 24px;
    }

    .pill-text {
      display: none;
    }
  }
</style>
