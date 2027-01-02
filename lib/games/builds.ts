import "server-only";
import { stat } from "node:fs/promises";
import path from "node:path";
import { dataDirectory } from "../database";
import { findGame } from "./catalogue";

// Everything a web export from Godot consists of, apart from its own page, which this website replaces.
const TYPES: Record<string, string> = {
  "index.js": "text/javascript; charset=utf-8",
  "index.wasm": "application/wasm",
  "index.pck": "application/octet-stream",
  "index.audio.worklet.js": "text/javascript; charset=utf-8",
  "index.audio.position.worklet.js": "text/javascript; charset=utf-8",
};

/** One file of a game. Only known games and known file names lead to a path. */
export async function findBuildFile(game: string, name: string) {
  if (!findGame("en", game) || !Object.hasOwn(TYPES, name)) return null;
  const file = path.join(dataDirectory, "games", game, name);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return null;
  return { path: file, type: TYPES[name], size: info.size, version: `${info.size.toString(36)}-${Math.trunc(info.mtimeMs).toString(36)}` };
}

/** The size of the big files, for the progress bar, or null when the game is not here yet. */
export async function getBuildSizes(game: string) {
  const [script, wasm, pack] = await Promise.all(["index.js", "index.wasm", "index.pck"].map((name) => findBuildFile(game, name)));
  return script && wasm && pack ? { wasm: wasm.size, pack: pack.size } : null;
}
