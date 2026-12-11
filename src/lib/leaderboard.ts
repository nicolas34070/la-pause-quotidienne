import type { GameId } from './games';

export interface LeagueSummary {
  id: string;
  code: string;
  name: string;
  memberCount: number;
}

export interface PlayerProfile {
  playerId: string;
  recoveryCode: string;
  pseudo: string;
  leagues: LeagueSummary[];
}

export type LeaderboardPeriod = 'day' | 'week' | 'month';
export type LeaderboardGameFilter = 'all' | GameId;

export interface LeaderboardEntry {
  rank: number;
  pseudo: string;
  totalPoints: number;
  gamesCount: number;
  expertCount: number;
  perfectCount: number;
  isMe: boolean;
}

export interface LeaderboardResponse {
  period: LeaderboardPeriod;
  game: LeaderboardGameFilter;
  dateRange: { start: string; end: string };
  league: { id: string; code: string; name: string } | null;
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
}

export interface ServerTodayScore {
  gameId: GameId;
  mode: 'classic' | 'expert';
  points: number;
  rawScore: string;
  perfect: boolean;
}

const PROFILE_STORAGE_KEY = 'lpq:profile:v1';

export function loadLocalProfile(): PlayerProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (
      typeof parsed.playerId === 'string' &&
      typeof parsed.recoveryCode === 'string' &&
      typeof parsed.pseudo === 'string'
    ) {
      return {
        playerId: parsed.playerId,
        recoveryCode: parsed.recoveryCode,
        pseudo: parsed.pseudo,
        leagues: Array.isArray(parsed.leagues) ? parsed.leagues : [],
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function saveLocalProfile(profile: PlayerProfile | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!profile) {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Ignore storage errors
  }
}

async function apiJson<T>(
  url: string,
  options: RequestInit = {},
  playerId?: string,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string> | undefined) ?? {}),
    };
    if (playerId) {
      headers['X-Player-Id'] = playerId;
    }
    const res = await fetch(url, { ...options, headers });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || json.ok === false) {
      return {
        ok: false,
        error: typeof json.error === 'string' ? json.error : 'Erreur serveur.',
      };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, error: 'Impossible de contacter le serveur.' };
  }
}

export async function createProfile(
  pseudo: string,
): Promise<{ ok: true; profile: PlayerProfile } | { ok: false; error: string }> {
  const res = await apiJson<{ profile: PlayerProfile }>('/api/profile', {
    method: 'POST',
    body: JSON.stringify({ pseudo }),
  });
  if (!res.ok) return res;
  saveLocalProfile(res.data.profile);
  return { ok: true, profile: res.data.profile };
}

export async function refreshProfile(
  playerId: string,
): Promise<{ ok: true; profile: PlayerProfile } | { ok: false; error: string }> {
  const res = await apiJson<{ profile: PlayerProfile }>(
    '/api/profile',
    { method: 'GET' },
    playerId,
  );
  if (!res.ok) return res;
  saveLocalProfile(res.data.profile);
  return { ok: true, profile: res.data.profile };
}

export async function updatePseudo(
  playerId: string,
  pseudo: string,
): Promise<{ ok: true; profile: PlayerProfile } | { ok: false; error: string }> {
  const res = await apiJson<{ profile: PlayerProfile }>(
    '/api/profile',
    {
      method: 'PATCH',
      body: JSON.stringify({ pseudo }),
    },
    playerId,
  );
  if (!res.ok) return res;
  saveLocalProfile(res.data.profile);
  return { ok: true, profile: res.data.profile };
}

export async function recoverProfile(
  recoveryCode: string,
): Promise<{ ok: true; profile: PlayerProfile } | { ok: false; error: string }> {
  const res = await apiJson<{ profile: PlayerProfile }>('/api/profile/recover', {
    method: 'POST',
    body: JSON.stringify({ recoveryCode }),
  });
  if (!res.ok) return res;
  saveLocalProfile(res.data.profile);
  return { ok: true, profile: res.data.profile };
}

export async function submitScore(payload: {
  dateKey: string;
  gameId: GameId;
  mode: 'classic' | 'expert';
  points: number;
  rawScore: string;
  perfect: boolean;
}): Promise<boolean> {
  const profile = loadLocalProfile();
  if (!profile) return false;
  const res = await apiJson<{ inserted: boolean }>(
    '/api/scores',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    profile.playerId,
  );
  return res.ok;
}

export async function fetchLeaderboard(params: {
  period: LeaderboardPeriod;
  game: LeaderboardGameFilter;
  dateKey: string;
  leagueCode?: string;
}): Promise<{ ok: true; data: LeaderboardResponse } | { ok: false; error: string }> {
  const profile = loadLocalProfile();
  const qs = new URLSearchParams({
    period: params.period,
    game: params.game,
    date: params.dateKey,
  });
  if (params.leagueCode) {
    qs.set('leagueCode', params.leagueCode);
  }
  return apiJson<LeaderboardResponse>(
    `/api/leaderboard?${qs.toString()}`,
    { method: 'GET' },
    profile?.playerId,
  );
}

const SERVER_TODAY_CACHE_KEY = 'lpq:server-today:v1';

export function loadCachedServerTodayScores(dateKey: string): Partial<Record<GameId, ServerTodayScore>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SERVER_TODAY_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { dateKey?: string; scores?: Partial<Record<GameId, ServerTodayScore>> };
    if (parsed.dateKey !== dateKey || !parsed.scores) return {};
    return parsed.scores;
  } catch {
    return {};
  }
}

export function saveCachedServerTodayScores(
  dateKey: string,
  scores: ServerTodayScore[],
): Partial<Record<GameId, ServerTodayScore>> {
  const map: Partial<Record<GameId, ServerTodayScore>> = {};
  for (const s of scores) {
    map[s.gameId] = s;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        SERVER_TODAY_CACHE_KEY,
        JSON.stringify({ dateKey, scores: map }),
      );
    } catch {
      // Ignore storage errors
    }
  }
  return map;
}

export async function fetchTodayServerScores(
  dateKey: string,
): Promise<Partial<Record<GameId, ServerTodayScore>>> {
  const profile = loadLocalProfile();
  if (!profile) return {};
  const qs = new URLSearchParams({ date: dateKey });
  const res = await apiJson<{ scores: ServerTodayScore[] }>(
    `/api/scores/today?${qs.toString()}`,
    { method: 'GET' },
    profile.playerId,
  );
  if (!res.ok) return loadCachedServerTodayScores(dateKey);
  return saveCachedServerTodayScores(dateKey, res.data.scores ?? []);
}

export async function createLeague(
  playerId: string,
  name: string,
): Promise<{ ok: true; league: { id: string; code: string; name: string }; leagues: LeagueSummary[] } | { ok: false; error: string }> {
  const res = await apiJson<{
    league: { id: string; code: string; name: string };
    leagues: LeagueSummary[];
  }>(
    '/api/leagues',
    { method: 'POST', body: JSON.stringify({ name }) },
    playerId,
  );
  if (!res.ok) return res;
  const current = loadLocalProfile();
  if (current) {
    saveLocalProfile({ ...current, leagues: res.data.leagues });
  }
  return { ok: true, league: res.data.league, leagues: res.data.leagues };
}

export async function joinLeague(
  playerId: string,
  code: string,
): Promise<{ ok: true; league: { id: string; code: string; name: string }; leagues: LeagueSummary[] } | { ok: false; error: string }> {
  const res = await apiJson<{
    league: { id: string; code: string; name: string };
    leagues: LeagueSummary[];
  }>(
    '/api/leagues/join',
    { method: 'POST', body: JSON.stringify({ code }) },
    playerId,
  );
  if (!res.ok) return res;
  const current = loadLocalProfile();
  if (current) {
    saveLocalProfile({ ...current, leagues: res.data.leagues });
  }
  return { ok: true, league: res.data.league, leagues: res.data.leagues };
}

export async function leaveLeague(
  playerId: string,
  leagueId: string,
): Promise<{ ok: true; leagues: LeagueSummary[] } | { ok: false; error: string }> {
  const res = await apiJson<{ leagues: LeagueSummary[] }>(
    '/api/leagues/leave',
    { method: 'POST', body: JSON.stringify({ leagueId }) },
    playerId,
  );
  if (!res.ok) return res;
  const current = loadLocalProfile();
  if (current) {
    saveLocalProfile({ ...current, leagues: res.data.leagues });
  }
  return { ok: true, leagues: res.data.leagues };
}
