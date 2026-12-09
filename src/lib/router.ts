import type { GameId } from './games';

export type AppRoute = 'hub' | GameId;

const VALID_GAMES = new Set<string>(['calibre', 'fourchette', 'meridien', 'timeliner']);

export function parseRoute(pathname: string): AppRoute {
  const cleaned = pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (VALID_GAMES.has(cleaned)) {
    return cleaned as GameId;
  }
  return 'hub';
}

export function routeToPath(route: AppRoute): string {
  return route === 'hub' ? '/' : `/${route}`;
}

export function pushRoute(route: AppRoute): void {
  if (typeof window === 'undefined') return;
  const target = routeToPath(route);
  if (window.location.pathname !== target) {
    window.history.pushState({ route }, '', target);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}
