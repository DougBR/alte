import { createHash, randomBytes, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { START_RATING } from "../../shared/rating.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const RANKING_SIZE = 100;
const HISTORY_SIZE = 200;

const hash = (token) => createHash("sha256").update(token).digest("hex");
const nameKey = (name) => name.toLocaleLowerCase("pt-BR");

const publicPlayer = (row) =>
  row && {
    id: row.id,
    name: row.name,
    avatar: row.avatar,
    rating: row.rating,
    wins: row.wins,
    draws: row.draws,
    losses: row.losses,
  };

export function openStore(path = ":memory:") {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      name_key TEXT NOT NULL UNIQUE,
      avatar TEXT NOT NULL,
      rating INTEGER NOT NULL,
      wins INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS players_by_rating ON players (rating DESC);
    CREATE TABLE IF NOT EXISTS games (
      id TEXT NOT NULL,
      player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      variant TEXT NOT NULL,
      level TEXT,
      opponent_name TEXT,
      opponent_avatar TEXT,
      you TEXT NOT NULL,
      first TEXT NOT NULL,
      moves TEXT NOT NULL,
      result TEXT NOT NULL,
      reason TEXT,
      delta INTEGER,
      played_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (player_id, id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS games_by_time ON games (created_at);
  `);

  const sql = {
    insertPlayer: db.prepare(
      "INSERT INTO players (id, token_hash, name, name_key, avatar, rating, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ),
    byToken: db.prepare("SELECT * FROM players WHERE token_hash = ?"),
    byId: db.prepare("SELECT * FROM players WHERE id = ?"),
    byName: db.prepare("SELECT id FROM players WHERE name_key = ?"),
    rename: db.prepare("UPDATE players SET name = ?, name_key = ?, avatar = ? WHERE id = ?"),
    remove: db.prepare("DELETE FROM players WHERE id = ?"),
    score: db.prepare(
      "UPDATE players SET rating = rating + ?, wins = wins + ?, draws = draws + ?, losses = losses + ? WHERE id = ?"
    ),
    insertGame: db.prepare(`INSERT INTO games
      (id, player_id, kind, variant, level, opponent_name, opponent_avatar, you, first, moves, result, reason, delta, played_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    game: db.prepare("SELECT * FROM games WHERE player_id = ? AND id = ?"),
    games: db.prepare("SELECT * FROM games WHERE player_id = ? ORDER BY played_at DESC LIMIT ?"),
    rankAll: db.prepare(`SELECT *, rating AS points, RANK() OVER (ORDER BY rating DESC) AS rank
      FROM players WHERE wins + draws + losses > 0`),
    rankWeek: db.prepare(`SELECT p.*, SUM(g.delta) AS points, RANK() OVER (ORDER BY SUM(g.delta) DESC) AS rank
      FROM games g JOIN players p ON p.id = g.player_id
      WHERE g.created_at > ? AND g.delta IS NOT NULL GROUP BY p.id`),
  };

  function transaction(work) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const value = work();
      db.exec("COMMIT");
      return value;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  const gameView = (row) => ({
    id: row.id,
    kind: row.kind,
    variant: row.variant,
    level: row.level,
    opponent: row.opponent_name ? { name: row.opponent_name, avatar: row.opponent_avatar } : null,
    you: row.you,
    first: row.first,
    moves: JSON.parse(row.moves),
    result: row.result,
    reason: row.reason,
    delta: row.delta,
    at: row.played_at,
  });

  function saveGame(playerId, game) {
    sql.insertGame.run(
      game.id, playerId, game.kind, game.variant, game.level ?? null,
      game.opponent?.name ?? null, game.opponent?.avatar ?? null,
      game.you, game.first, JSON.stringify(game.moves), game.result, game.reason ?? null, game.delta ?? null,
      game.at, Date.now()
    );
    if (game.delta === null || game.delta === undefined) return;
    const { result } = game;
    sql.score.run(game.delta, +(result === "win"), +(result === "draw"), +(result === "loss"), playerId);
  }

  return {
    createPlayer(name, avatar) {
      if (sql.byName.get(nameKey(name))) return null;
      const id = randomUUID();
      const token = randomBytes(18).toString("base64url");
      sql.insertPlayer.run(id, hash(token), name, nameKey(name), avatar, START_RATING, Date.now());
      return { player: this.player(id), token };
    },
    playerByToken: (token) => publicPlayer(sql.byToken.get(hash(token))),
    player: (id) => publicPlayer(sql.byId.get(id)),
    updatePlayer(id, name, avatar) {
      const holder = sql.byName.get(nameKey(name));
      if (holder && holder.id !== id) return null;
      sql.rename.run(name, nameKey(name), avatar, id);
      return this.player(id);
    },
    deletePlayer: (id) => sql.remove.run(id),
    game: (playerId, id) => {
      const row = sql.game.get(playerId, id);
      return row ? gameView(row) : null;
    },
    games: (playerId) => sql.games.all(playerId, HISTORY_SIZE).map(gameView),
    /** Saves the same match for one or two players, all or nothing. */
    saveGames: (entries) => transaction(() => entries.forEach(({ playerId, game }) => saveGame(playerId, game))),
    ranking(period, playerId) {
      const rows = period === "week" ? sql.rankWeek.all(Date.now() - WEEK_MS) : sql.rankAll.all();
      const view = (row) => ({ ...publicPlayer(row), rank: row.rank, points: row.points });
      rows.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
      const mine = rows.find((row) => row.id === playerId);
      return { total: rows.length, players: rows.slice(0, RANKING_SIZE).map(view), me: mine ? view(mine) : null };
    },
    close: () => db.close(),
  };
}
