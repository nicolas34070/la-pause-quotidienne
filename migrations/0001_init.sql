-- La pause quotidienne — Schéma D1 (profils, scores, ligues privées)

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  recovery_code TEXT NOT NULL UNIQUE,
  pseudo TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_players_recovery_code ON players(recovery_code);

CREATE TABLE IF NOT EXISTS scores (
  player_id TEXT NOT NULL,
  date_key TEXT NOT NULL,
  game_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('classic', 'expert')),
  points INTEGER NOT NULL,
  raw_score TEXT NOT NULL,
  perfect INTEGER NOT NULL DEFAULT 0,
  submitted_at TEXT NOT NULL,
  PRIMARY KEY (player_id, date_key, game_id),
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_scores_date_game ON scores(date_key, game_id);
CREATE INDEX IF NOT EXISTS idx_scores_player_date ON scores(player_id, date_key);

CREATE TABLE IF NOT EXISTS leagues (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (created_by) REFERENCES players(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_leagues_code ON leagues(code);

CREATE TABLE IF NOT EXISTS league_members (
  league_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (league_id, player_id),
  FOREIGN KEY (league_id) REFERENCES leagues(id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_league_members_player ON league_members(player_id);
