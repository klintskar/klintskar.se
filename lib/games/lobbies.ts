import "server-only";
import { randomUUID } from "node:crypto";
import { Lobbies } from "./lobby-rules";
import { Relay } from "./relay";

// One for each game. Next.js may load this file more than once, so they are kept in a place that all copies share.
const shared = globalThis as unknown as { gameLobbies?: Map<string, Lobbies>; gameRelay?: Relay };

export function lobbiesOf(game: string) {
  const all = (shared.gameLobbies ??= new Map());
  const lobbies = all.get(game) ?? new Lobbies(randomUUID);
  all.set(game, lobbies);
  return lobbies;
}

/** One for all games, because the players' ids are never the same. */
export function relay() {
  return (shared.gameRelay ??= new Relay());
}
