interface Env {
  ASSETS: Fetcher;
  DB?: D1Database;
  RESEND_API_KEY?: string;
  CONTACT_TO_EMAIL?: string;
  CONTACT_FROM_EMAIL?: string;
}

interface ContactPayload {
  game?: unknown;
  topic?: unknown;
  name?: unknown;
  email?: unknown;
  message?: unknown;
  website?: unknown;
}

const VALID_GAMES: Record<string, string> = {
  general: 'La pause quotidienne',
  calibre: 'Calibre',
  fourchette: 'Fourchette',
  meridien: 'Méridien',
  timeliner: 'Timeliner',
};

const GAME_IDS = new Set(['calibre', 'fourchette', 'meridien', 'timeliner']);
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Lightweight per-isolate rate limiter (protects against burst spam on public endpoints)
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(
  request: Request,
  bucket: string,
  maxRequests: number,
  windowMs: number,
): Response | null {
  const ip =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (rateBuckets.get(key) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((timestamps[0]! + windowMs - now) / 1000));
    logEvent('warn', 'rate_limit_exceeded', { bucket, ip });
    return jsonResponse(
      { ok: false, error: 'Trop de requêtes. Merci de réessayer dans quelques instants.' },
      429,
      { 'Retry-After': String(retryAfterSec) },
    );
  }

  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  if (rateBuckets.size > 5000) {
    // Prevent unbounded growth in long-lived isolates
    const oldestKey = rateBuckets.keys().next().value;
    if (oldestKey) rateBuckets.delete(oldestKey);
  }
  return null;
}

function isDateKeyWithinAllowedWindow(dateKey: string): boolean {
  if (!DATE_KEY_REGEX.test(dateKey)) return false;
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== m - 1 ||
    parsed.getUTCDate() !== d
  ) {
    return false;
  }
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.abs(parsed.getTime() - todayUtc) / 86_400_000;
  // Allow +/- 1 day to accommodate all user timezones (UTC-12 to UTC+14)
  return diffDays <= 1;
}

const VALID_TOPICS: Record<string, string> = {
  suggestion: 'Suggestion de contenu',
  correction: 'Signalement d’erreur',
  bug: 'Bug technique',
  autre: 'Autre message',
};

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  extraHeaders?: HeadersInit,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function logEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  details: Record<string, unknown> = {},
): void {
  const entry = JSON.stringify({
    level,
    event,
    timestamp: new Date().toISOString(),
    ...details,
  });
  if (level === 'error') console.error(entry);
  else if (level === 'warn') console.warn(entry);
  else console.log(entry);
}

function randomCode(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length];
  }
  return out;
}

function generateRecoveryCode(): string {
  return `LPQ-${randomCode(4)}-${randomCode(4)}`;
}

function sanitizePseudo(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2 || trimmed.length > 24) return null;
  return trimmed;
}

function sanitizeLeagueName(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2 || trimmed.length > 36) return null;
  return trimmed;
}

function normalizeCode(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input.trim().toUpperCase().replace(/\s+/g, '');
}

async function parseJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw = await request.text();
    if (raw.length > 16_000) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function getDateRangeForPeriod(
  dateKey: string,
  period: 'day' | 'week' | 'month',
): { start: string; end: string } {
  if (period === 'day') {
    return { start: dateKey, end: dateKey };
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  const fmt = (date: Date): string => date.toISOString().slice(0, 10);

  if (period === 'week') {
    // ISO week: Monday -> Sunday
    const dayOfWeek = dt.getUTCDay(); // 0 = Sun, 1 = Mon, ...
    const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(dt);
    monday.setUTCDate(dt.getUTCDate() + offsetToMonday);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    return { start: fmt(monday), end: fmt(sunday) };
  }

  // Month: 1st -> last day of month
  const first = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), 1));
  const last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0));
  return { start: fmt(first), end: fmt(last) };
}

async function fetchPlayerLeagues(
  db: D1Database,
  playerId: string,
): Promise<Array<{ id: string; code: string; name: string; memberCount: number }>> {
  const res = await db
    .prepare(
      `SELECT l.id, l.code, l.name,
              (SELECT COUNT(*) FROM league_members lm2 WHERE lm2.league_id = l.id) AS member_count
       FROM leagues l
       INNER JOIN league_members lm ON lm.league_id = l.id
       WHERE lm.player_id = ?
       ORDER BY lm.joined_at ASC`,
    )
    .bind(playerId)
    .all<{ id: string; code: string; name: string; member_count: number }>();

  return (res.results ?? []).map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    memberCount: Number(row.member_count ?? 1),
  }));
}

// ============================================================================
// Profile & Recovery API
// ============================================================================

async function handleProfileCreate(request: Request, db: D1Database): Promise<Response> {
  const body = await parseJsonBody(request);
  if (!body) return jsonResponse({ ok: false, error: 'Corps JSON invalide.' }, 400);

  const pseudo = sanitizePseudo(body.pseudo);
  if (!pseudo) {
    return jsonResponse(
      { ok: false, error: 'Le pseudo doit contenir entre 2 et 24 caractères.' },
      400,
    );
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  let recoveryCode = generateRecoveryCode();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await db
        .prepare(
          `INSERT INTO players (id, recovery_code, pseudo, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(id, recoveryCode, pseudo, now, now)
        .run();

      logEvent('info', 'player_created', { playerId: id });
      return jsonResponse({
        ok: true,
        profile: { playerId: id, recoveryCode, pseudo, leagues: [] },
      });
    } catch {
      recoveryCode = generateRecoveryCode();
    }
  }

  return jsonResponse({ ok: false, error: 'Impossible de créer le profil.' }, 500);
}

async function handleProfileGet(request: Request, db: D1Database): Promise<Response> {
  const playerId = request.headers.get('X-Player-Id')?.trim();
  if (!playerId) {
    return jsonResponse({ ok: false, error: 'Identifiant joueur manquant.' }, 401);
  }

  const row = await db
    .prepare(`SELECT id, recovery_code, pseudo FROM players WHERE id = ?`)
    .bind(playerId)
    .first<{ id: string; recovery_code: string; pseudo: string }>();

  if (!row) {
    return jsonResponse({ ok: false, error: 'Profil introuvable.' }, 404);
  }

  const leagues = await fetchPlayerLeagues(db, row.id);
  return jsonResponse({
    ok: true,
    profile: {
      playerId: row.id,
      recoveryCode: row.recovery_code,
      pseudo: row.pseudo,
      leagues,
    },
  });
}

async function handleProfileUpdate(request: Request, db: D1Database): Promise<Response> {
  const playerId = request.headers.get('X-Player-Id')?.trim();
  if (!playerId) {
    return jsonResponse({ ok: false, error: 'Identifiant joueur manquant.' }, 401);
  }

  const body = await parseJsonBody(request);
  if (!body) return jsonResponse({ ok: false, error: 'Corps JSON invalide.' }, 400);

  const pseudo = sanitizePseudo(body.pseudo);
  if (!pseudo) {
    return jsonResponse(
      { ok: false, error: 'Le pseudo doit contenir entre 2 et 24 caractères.' },
      400,
    );
  }

  const now = new Date().toISOString();
  const result = await db
    .prepare(`UPDATE players SET pseudo = ?, updated_at = ? WHERE id = ?`)
    .bind(pseudo, now, playerId)
    .run();

  if (!result.meta.changes) {
    return jsonResponse({ ok: false, error: 'Profil introuvable.' }, 404);
  }

  const row = await db
    .prepare(`SELECT id, recovery_code, pseudo FROM players WHERE id = ?`)
    .bind(playerId)
    .first<{ id: string; recovery_code: string; pseudo: string }>();

  const leagues = await fetchPlayerLeagues(db, playerId);
  return jsonResponse({
    ok: true,
    profile: {
      playerId,
      recoveryCode: row?.recovery_code ?? '',
      pseudo,
      leagues,
    },
  });
}

async function handleProfileRecover(request: Request, db: D1Database): Promise<Response> {
  const body = await parseJsonBody(request);
  if (!body) return jsonResponse({ ok: false, error: 'Corps JSON invalide.' }, 400);

  const code = normalizeCode(body.recoveryCode);
  if (code.length < 8) {
    return jsonResponse({ ok: false, error: 'Code de récupération invalide.' }, 400);
  }

  const row = await db
    .prepare(`SELECT id, recovery_code, pseudo FROM players WHERE recovery_code = ?`)
    .bind(code)
    .first<{ id: string; recovery_code: string; pseudo: string }>();

  if (!row) {
    return jsonResponse(
      { ok: false, error: 'Aucun profil trouvé avec ce code de récupération.' },
      404,
    );
  }

  const leagues = await fetchPlayerLeagues(db, row.id);
  logEvent('info', 'player_recovered', { playerId: row.id });
  return jsonResponse({
    ok: true,
    profile: {
      playerId: row.id,
      recoveryCode: row.recovery_code,
      pseudo: row.pseudo,
      leagues,
    },
  });
}

// ============================================================================
// Scores API
// ============================================================================

async function handleScoreSubmit(request: Request, db: D1Database): Promise<Response> {
  const playerId = request.headers.get('X-Player-Id')?.trim();
  if (!playerId) {
    return jsonResponse({ ok: false, error: 'Identifiant joueur manquant.' }, 401);
  }

  const body = await parseJsonBody(request);
  if (!body) return jsonResponse({ ok: false, error: 'Corps JSON invalide.' }, 400);

  const dateKey = typeof body.dateKey === 'string' ? body.dateKey.trim() : '';
  const gameId = typeof body.gameId === 'string' ? body.gameId.trim() : '';
  const mode = body.mode === 'expert' ? 'expert' : body.mode === 'classic' ? 'classic' : null;
  const points = typeof body.points === 'number' && Number.isFinite(body.points) ? Math.round(body.points) : -1;
  const rawScore = typeof body.rawScore === 'string' ? body.rawScore.trim().slice(0, 32) : '';
  const perfect = body.perfect === true ? 1 : 0;

  if (!DATE_KEY_REGEX.test(dateKey)) {
    return jsonResponse({ ok: false, error: 'Date invalide.' }, 400);
  }
  if (!isDateKeyWithinAllowedWindow(dateKey)) {
    return jsonResponse(
      { ok: false, error: 'Seuls les scores du jour en cours peuvent être enregistrés.' },
      400,
    );
  }
  if (!GAME_IDS.has(gameId)) {
    return jsonResponse({ ok: false, error: 'Jeu invalide.' }, 400);
  }
  if (!mode) {
    return jsonResponse({ ok: false, error: 'Mode invalide.' }, 400);
  }

  const maxPoints = mode === 'expert' ? 200 : 100;
  if (points < 0 || points > maxPoints) {
    return jsonResponse({ ok: false, error: 'Score hors limites.' }, 400);
  }

  const playerExists = await db
    .prepare(`SELECT id FROM players WHERE id = ?`)
    .bind(playerId)
    .first<{ id: string }>();

  if (!playerExists) {
    return jsonResponse({ ok: false, error: 'Profil introuvable.' }, 404);
  }

  const now = new Date().toISOString();
  const res = await db
    .prepare(
      `INSERT OR IGNORE INTO scores
         (player_id, date_key, game_id, mode, points, raw_score, perfect, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(playerId, dateKey, gameId, mode, points, rawScore, perfect, now)
    .run();

  return jsonResponse({ ok: true, inserted: (res.meta.changes ?? 0) > 0 });
}

async function handleScoresTodayGet(request: Request, db: D1Database): Promise<Response> {
  const playerId = request.headers.get('X-Player-Id')?.trim();
  if (!playerId) {
    return jsonResponse({ ok: false, error: 'Identifiant joueur manquant.' }, 401);
  }

  const url = new URL(request.url);
  const dateParam = url.searchParams.get('date') || new Date().toISOString().slice(0, 10);
  if (!DATE_KEY_REGEX.test(dateParam)) {
    return jsonResponse({ ok: false, error: 'Date invalide.' }, 400);
  }

  const rows = await db
    .prepare(
      `SELECT game_id, mode, points, raw_score, perfect
       FROM scores
       WHERE player_id = ? AND date_key = ?`,
    )
    .bind(playerId, dateParam)
    .all<{
      game_id: string;
      mode: 'classic' | 'expert';
      points: number;
      raw_score: string;
      perfect: number;
    }>();

  const scores = (rows.results ?? []).map((row) => ({
    gameId: row.game_id,
    mode: row.mode,
    points: Number(row.points ?? 0),
    rawScore: row.raw_score,
    perfect: Number(row.perfect ?? 0) === 1,
  }));

  return jsonResponse({ ok: true, dateKey: dateParam, scores });
}

// ============================================================================
// Leaderboard API
// ============================================================================

async function handleLeaderboardGet(request: Request, db: D1Database): Promise<Response> {
  const url = new URL(request.url);
  const periodParam = url.searchParams.get('period') || 'day';
  const period: 'day' | 'week' | 'month' =
    periodParam === 'week' || periodParam === 'month' ? periodParam : 'day';
  const gameParam = url.searchParams.get('game') || 'all';
  const gameFilter = GAME_IDS.has(gameParam) ? gameParam : 'all';
  const dateParam = url.searchParams.get('date') || new Date().toISOString().slice(0, 10);
  const dateKey = DATE_KEY_REGEX.test(dateParam)
    ? dateParam
    : new Date().toISOString().slice(0, 10);
  const leagueCode = normalizeCode(url.searchParams.get('leagueCode'));
  const currentPlayerId = request.headers.get('X-Player-Id')?.trim() || null;

  const { start, end } = getDateRangeForPeriod(dateKey, period);

  let leagueInfo: { id: string; code: string; name: string } | null = null;
  if (leagueCode) {
    const found = await db
      .prepare(`SELECT id, code, name FROM leagues WHERE code = ?`)
      .bind(leagueCode)
      .first<{ id: string; code: string; name: string }>();
    if (!found) {
      return jsonResponse({ ok: false, error: 'Ligue introuvable.' }, 404);
    }
    leagueInfo = found;
  }

  const whereClauses: string[] = ['s.date_key >= ?', 's.date_key <= ?'];
  const params: Array<string | number> = [start, end];

  if (gameFilter !== 'all') {
    whereClauses.push('s.game_id = ?');
    params.push(gameFilter);
  }

  let joinLeague = '';
  if (leagueInfo) {
    joinLeague = 'INNER JOIN league_members lm ON lm.player_id = p.id AND lm.league_id = ?';
    params.unshift(leagueInfo.id);
  }

  const sql = `
    SELECT
      p.id AS player_id,
      p.pseudo AS pseudo,
      SUM(s.points) AS total_points,
      COUNT(*) AS games_count,
      SUM(CASE WHEN s.mode = 'expert' THEN 1 ELSE 0 END) AS expert_count,
      SUM(s.perfect) AS perfect_count,
      MIN(s.submitted_at) AS first_submitted
    FROM scores s
    INNER JOIN players p ON p.id = s.player_id
    ${joinLeague}
    WHERE ${whereClauses.join(' AND ')}
    GROUP BY p.id, p.pseudo
    ORDER BY total_points DESC, expert_count DESC, games_count DESC, first_submitted ASC
    LIMIT 100
  `;

  const rows = await db
    .prepare(sql)
    .bind(...params)
    .all<{
      player_id: string;
      pseudo: string;
      total_points: number;
      games_count: number;
      expert_count: number;
      perfect_count: number;
    }>();

  const entries = (rows.results ?? []).map((row, idx) => ({
    rank: idx + 1,
    pseudo: row.pseudo,
    totalPoints: Number(row.total_points ?? 0),
    gamesCount: Number(row.games_count ?? 0),
    expertCount: Number(row.expert_count ?? 0),
    perfectCount: Number(row.perfect_count ?? 0),
    isMe: currentPlayerId !== null && row.player_id === currentPlayerId,
  }));

  // If the current player is not in the top 100, compute their exact rank & stats
  let me: {
    rank: number;
    pseudo: string;
    totalPoints: number;
    gamesCount: number;
    expertCount: number;
    perfectCount: number;
    isMe: true;
  } | null = null;

  if (currentPlayerId && !entries.some((e) => e.isMe)) {
    const meParams: Array<string | number> = [...params, currentPlayerId];
    const meSql = `
      WITH ranked AS (
        SELECT
          p.id AS player_id,
          p.pseudo AS pseudo,
          SUM(s.points) AS total_points,
          COUNT(*) AS games_count,
          SUM(CASE WHEN s.mode = 'expert' THEN 1 ELSE 0 END) AS expert_count,
          SUM(s.perfect) AS perfect_count,
          ROW_NUMBER() OVER (
            ORDER BY
              SUM(s.points) DESC,
              SUM(CASE WHEN s.mode = 'expert' THEN 1 ELSE 0 END) DESC,
              COUNT(*) DESC,
              MIN(s.submitted_at) ASC
          ) AS rank_num
        FROM scores s
        INNER JOIN players p ON p.id = s.player_id
        ${joinLeague}
        WHERE ${whereClauses.join(' AND ')}
        GROUP BY p.id, p.pseudo
      )
      SELECT rank_num, pseudo, total_points, games_count, expert_count, perfect_count
      FROM ranked
      WHERE player_id = ?
    `;

    const meRow = await db
      .prepare(meSql)
      .bind(...meParams)
      .first<{
        rank_num: number;
        pseudo: string;
        total_points: number;
        games_count: number;
        expert_count: number;
        perfect_count: number;
      }>();

    if (meRow) {
      me = {
        rank: Number(meRow.rank_num),
        pseudo: meRow.pseudo,
        totalPoints: Number(meRow.total_points ?? 0),
        gamesCount: Number(meRow.games_count ?? 0),
        expertCount: Number(meRow.expert_count ?? 0),
        perfectCount: Number(meRow.perfect_count ?? 0),
        isMe: true,
      };
    }
  }

  return jsonResponse({
    ok: true,
    period,
    game: gameFilter,
    dateRange: { start, end },
    league: leagueInfo,
    entries,
    me,
  });
}

// ============================================================================
// Private Leagues API
// ============================================================================

async function handleLeagueCreate(request: Request, db: D1Database): Promise<Response> {
  const playerId = request.headers.get('X-Player-Id')?.trim();
  if (!playerId) {
    return jsonResponse({ ok: false, error: 'Identifiant joueur manquant.' }, 401);
  }

  const body = await parseJsonBody(request);
  if (!body) return jsonResponse({ ok: false, error: 'Corps JSON invalide.' }, 400);

  const name = sanitizeLeagueName(body.name);
  if (!name) {
    return jsonResponse(
      { ok: false, error: 'Le nom de la ligue doit contenir entre 2 et 36 caractères.' },
      400,
    );
  }

  const playerExists = await db
    .prepare(`SELECT id FROM players WHERE id = ?`)
    .bind(playerId)
    .first<{ id: string }>();
  if (!playerExists) {
    return jsonResponse({ ok: false, error: 'Profil introuvable.' }, 404);
  }

  const now = new Date().toISOString();
  const leagueId = crypto.randomUUID();
  let code = randomCode(6);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await db
        .prepare(
          `INSERT INTO leagues (id, code, name, created_by, created_at)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(leagueId, code, name, playerId, now)
        .run();

      await db
        .prepare(
          `INSERT OR IGNORE INTO league_members (league_id, player_id, joined_at)
           VALUES (?, ?, ?)`,
        )
        .bind(leagueId, playerId, now)
        .run();

      const leagues = await fetchPlayerLeagues(db, playerId);
      logEvent('info', 'league_created', { leagueId, code });
      return jsonResponse({ ok: true, league: { id: leagueId, code, name }, leagues });
    } catch {
      code = randomCode(6);
    }
  }

  return jsonResponse({ ok: false, error: 'Impossible de créer la ligue.' }, 500);
}

async function handleLeagueJoin(request: Request, db: D1Database): Promise<Response> {
  const playerId = request.headers.get('X-Player-Id')?.trim();
  if (!playerId) {
    return jsonResponse({ ok: false, error: 'Identifiant joueur manquant.' }, 401);
  }

  const body = await parseJsonBody(request);
  if (!body) return jsonResponse({ ok: false, error: 'Corps JSON invalide.' }, 400);

  const code = normalizeCode(body.code);
  if (code.length < 4) {
    return jsonResponse({ ok: false, error: 'Code de ligue invalide.' }, 400);
  }

  const playerExists = await db
    .prepare(`SELECT id FROM players WHERE id = ?`)
    .bind(playerId)
    .first<{ id: string }>();
  if (!playerExists) {
    return jsonResponse({ ok: false, error: 'Profil introuvable.' }, 404);
  }

  const league = await db
    .prepare(`SELECT id, code, name FROM leagues WHERE code = ?`)
    .bind(code)
    .first<{ id: string; code: string; name: string }>();

  if (!league) {
    return jsonResponse({ ok: false, error: 'Aucune ligue trouvée avec ce code.' }, 404);
  }

  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR IGNORE INTO league_members (league_id, player_id, joined_at)
       VALUES (?, ?, ?)`,
    )
    .bind(league.id, playerId, now)
    .run();

  const leagues = await fetchPlayerLeagues(db, playerId);
  return jsonResponse({ ok: true, league, leagues });
}

async function handleLeagueLeave(request: Request, db: D1Database): Promise<Response> {
  const playerId = request.headers.get('X-Player-Id')?.trim();
  if (!playerId) {
    return jsonResponse({ ok: false, error: 'Identifiant joueur manquant.' }, 401);
  }

  const body = await parseJsonBody(request);
  if (!body) return jsonResponse({ ok: false, error: 'Corps JSON invalide.' }, 400);

  const leagueId = typeof body.leagueId === 'string' ? body.leagueId.trim() : '';
  if (!leagueId) {
    return jsonResponse({ ok: false, error: 'Identifiant de ligue manquant.' }, 400);
  }

  await db
    .prepare(`DELETE FROM league_members WHERE league_id = ? AND player_id = ?`)
    .bind(leagueId, playerId)
    .run();

  // Clean up orphaned league if no members remain
  await db
    .prepare(
      `DELETE FROM leagues
       WHERE id = ?
         AND NOT EXISTS (SELECT 1 FROM league_members WHERE league_id = ?)`,
    )
    .bind(leagueId, leagueId)
    .run();

  const leagues = await fetchPlayerLeagues(db, playerId);
  return jsonResponse({ ok: true, leagues });
}

// ============================================================================
// Contact API (Resend)
// ============================================================================

async function handleContactPost(request: Request, env: Env): Promise<Response> {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return jsonResponse({ ok: false, error: 'Format JSON attendu.' }, 415);
  }

  let body: ContactPayload;
  try {
    const raw = await request.text();
    if (raw.length > 10_000) {
      return jsonResponse({ ok: false, error: 'Requête trop volumineuse.' }, 413);
    }
    body = JSON.parse(raw) as ContactPayload;
  } catch {
    return jsonResponse({ ok: false, error: 'Corps JSON invalide.' }, 400);
  }

  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    logEvent('info', 'contact_honeypot_triggered');
    return jsonResponse({ ok: true });
  }

  const gameKey =
    typeof body.game === 'string' && body.game in VALID_GAMES ? body.game : 'general';
  const topicKey =
    typeof body.topic === 'string' && body.topic in VALID_TOPICS ? body.topic : 'autre';
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
  const email = typeof body.email === 'string' ? body.email.trim().slice(0, 120) : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (message.length < 10 || message.length > 2000) {
    return jsonResponse(
      { ok: false, error: 'Le message doit contenir entre 10 et 2 000 caractères.' },
      400,
    );
  }

  if (email.length > 0 && !EMAIL_REGEX.test(email)) {
    return jsonResponse({ ok: false, error: 'Adresse e-mail invalide.' }, 400);
  }

  const apiKey = env.RESEND_API_KEY?.trim();
  const toEmail = env.CONTACT_TO_EMAIL?.trim();
  const fromEmail =
    env.CONTACT_FROM_EMAIL?.trim() || 'La pause quotidienne <onboarding@resend.dev>';

  if (!apiKey || !toEmail) {
    logEvent('warn', 'contact_not_configured', {
      hasApiKey: Boolean(apiKey),
      hasToEmail: Boolean(toEmail),
    });
    return jsonResponse(
      { ok: false, error: 'Le formulaire de contact n’est pas encore configuré sur ce serveur.' },
      503,
    );
  }

  const gameLabel = VALID_GAMES[gameKey] ?? 'La pause quotidienne';
  const topicLabel = VALID_TOPICS[topicKey] ?? 'Message';

  const subject = `[${gameLabel}] ${topicLabel}${name ? ` — ${name}` : ''}`;
  const textBody = [
    `Application : La pause quotidienne`,
    `Jeu : ${gameLabel}`,
    `Sujet : ${topicLabel}`,
    `Nom : ${name || '(non renseigné)'}`,
    `E-mail : ${email || '(non renseigné)'}`,
    '',
    'Message :',
    message,
  ].join('\n');

  const resendPayload: Record<string, unknown> = {
    from: fromEmail,
    to: [toEmail],
    subject,
    text: textBody,
  };
  if (email) {
    resendPayload.reply_to = email;
  }

  try {
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(resendPayload),
    });

    if (!resendResponse.ok) {
      logEvent('error', 'resend_api_error', { status: resendResponse.status, game: gameKey });
      return jsonResponse(
        { ok: false, error: 'Erreur lors de l’envoi du message. Merci de réessayer plus tard.' },
        502,
      );
    }

    logEvent('info', 'contact_sent', { game: gameKey, topic: topicKey });
    return jsonResponse({ ok: true });
  } catch (err) {
    logEvent('error', 'resend_fetch_failed', {
      message: err instanceof Error ? err.message : 'unknown',
    });
    return jsonResponse(
      { ok: false, error: 'Service d’envoi temporairement indisponible.' },
      502,
    );
  }
}

// ============================================================================
// Main Router
// ============================================================================

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/contact') {
      if (request.method !== 'POST') {
        return jsonResponse({ ok: false, error: 'Méthode non autorisée.' }, 405, { Allow: 'POST' });
      }
      const limited = checkRateLimit(request, 'contact', 5, 10 * 60_000);
      if (limited) return limited;
      return handleContactPost(request, env);
    }

    if (pathname.startsWith('/api/')) {
      if (!env.DB) {
        return jsonResponse(
          { ok: false, error: 'Base de données classement non configurée.' },
          503,
        );
      }

      try {
        if (pathname === '/api/profile') {
          if (request.method === 'POST') {
            const limited = checkRateLimit(request, 'profile_create', 10, 10 * 60_000);
            if (limited) return limited;
            return await handleProfileCreate(request, env.DB);
          }
          if (request.method === 'GET') return await handleProfileGet(request, env.DB);
          if (request.method === 'PATCH') return await handleProfileUpdate(request, env.DB);
          return jsonResponse({ ok: false, error: 'Méthode non autorisée.' }, 405);
        }

        if (pathname === '/api/profile/recover') {
          if (request.method === 'POST') {
            const limited = checkRateLimit(request, 'profile_recover', 15, 10 * 60_000);
            if (limited) return limited;
            return await handleProfileRecover(request, env.DB);
          }
          return jsonResponse({ ok: false, error: 'Méthode non autorisée.' }, 405);
        }

        if (pathname === '/api/scores') {
          if (request.method === 'POST') return await handleScoreSubmit(request, env.DB);
          return jsonResponse({ ok: false, error: 'Méthode non autorisée.' }, 405);
        }

        if (pathname === '/api/scores/today') {
          if (request.method === 'GET') return await handleScoresTodayGet(request, env.DB);
          return jsonResponse({ ok: false, error: 'Méthode non autorisée.' }, 405);
        }

        if (pathname === '/api/leaderboard') {
          if (request.method === 'GET') return await handleLeaderboardGet(request, env.DB);
          return jsonResponse({ ok: false, error: 'Méthode non autorisée.' }, 405);
        }

        if (pathname === '/api/leagues') {
          if (request.method === 'POST') {
            const limited = checkRateLimit(request, 'league_create', 10, 10 * 60_000);
            if (limited) return limited;
            return await handleLeagueCreate(request, env.DB);
          }
          return jsonResponse({ ok: false, error: 'Méthode non autorisée.' }, 405);
        }

        if (pathname === '/api/leagues/join') {
          if (request.method === 'POST') return await handleLeagueJoin(request, env.DB);
          return jsonResponse({ ok: false, error: 'Méthode non autorisée.' }, 405);
        }

        if (pathname === '/api/leagues/leave') {
          if (request.method === 'POST') return await handleLeagueLeave(request, env.DB);
          return jsonResponse({ ok: false, error: 'Méthode non autorisée.' }, 405);
        }
      } catch (err) {
        logEvent('error', 'api_unhandled_error', {
          pathname,
          message: err instanceof Error ? err.message : String(err),
        });
        return jsonResponse({ ok: false, error: 'Erreur interne du serveur.' }, 500);
      }

      return jsonResponse({ ok: false, error: 'Route API introuvable.' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
