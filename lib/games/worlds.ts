import "server-only";
import { database } from "../database";

export const MAX_WORLD_BYTES = 1024 * 1024;
const MAX_WORLDS = 20;
const WORLD_ID = /^[A-Za-z0-9_-]{1,40}$/;

type Row = { id: string; summary: string; updated_at: number };

/** The time is the server's own, in seconds like Godot counts it. */
function withTime(world: object, row: Row) {
  return { ...world, id: row.id, played_at: row.updated_at / 1000 };
}

/** What a list of worlds needs to show: the short values in each save, but not the world itself. */
export function listWorlds(userId: string, game: string) {
  const rows = database
    .prepare("SELECT id, summary, updated_at FROM game_worlds WHERE user_id = ? AND game = ? ORDER BY updated_at DESC")
    .all(userId, game) as Row[];
  return rows.map((row) => withTime(JSON.parse(row.summary), row));
}

export function readWorld(userId: string, game: string, id: string) {
  const row = database
    .prepare("SELECT id, data, summary, updated_at FROM game_worlds WHERE user_id = ? AND game = ? AND id = ?")
    .get(userId, game, id) as (Row & { data: string }) | undefined;
  return row ? withTime(JSON.parse(row.data), row) : null;
}

/** The save comes from the player's own browser, so it is only stored and given back, never trusted. */
export function parseWorld(text: string) {
  try {
    const world: unknown = JSON.parse(text);
    return world && typeof world === "object" && !Array.isArray(world) ? (world as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function writeWorld(userId: string, game: string, id: string, world: Record<string, unknown>): { played_at: number } | "invalid" | "full" {
  if (!WORLD_ID.test(id)) return "invalid";
  const summary = Object.fromEntries(
    Object.entries(world)
      .filter(([key, value]) => key.length <= 40 && (typeof value === "number" || typeof value === "boolean" || (typeof value === "string" && value.length <= 100)))
      .slice(0, 30),
  );
  const now = Date.now();
  return database.transaction(() => {
    const exists = database.prepare("SELECT 1 FROM game_worlds WHERE user_id = ? AND game = ? AND id = ?").get(userId, game, id);
    if (!exists) {
      const { count } = database
        .prepare("SELECT COUNT(*) AS count FROM game_worlds WHERE user_id = ? AND game = ?")
        .get(userId, game) as { count: number };
      if (count >= MAX_WORLDS) return "full" as const;
    }
    database
      .prepare(`
        INSERT INTO game_worlds (user_id, game, id, data, summary, updated_at) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, game, id) DO UPDATE SET data = excluded.data, summary = excluded.summary, updated_at = excluded.updated_at
      `)
      .run(userId, game, id, JSON.stringify(world), JSON.stringify(summary), now);
    return { played_at: now / 1000 };
  }).immediate();
}

export function deleteWorld(userId: string, game: string, id: string) {
  database.prepare("DELETE FROM game_worlds WHERE user_id = ? AND game = ? AND id = ?").run(userId, game, id);
}
