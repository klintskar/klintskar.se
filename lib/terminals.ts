import "server-only";
import path from "node:path";
import { realpath, stat } from "node:fs/promises";
import { database } from "./database";

export const terminals = [
  {
    id: "create-server",
    name: "Create Server",
  },
] as const;

export type TerminalId = (typeof terminals)[number]["id"];

export function findTerminal(terminalId: string) {
  return terminals.find((terminal) => terminal.id === terminalId);
}

export function canAccessTerminal(
  user: { id: string; role?: string | null },
  terminalId: string,
) {
  if (!findTerminal(terminalId)) {
    return false;
  }

  if (user.role === "admin") {
    return true;
  }

  return Boolean(
    database
      .prepare(
        `
          SELECT 1
          FROM terminal_access
          WHERE user_id = ? AND terminal_id = ?
        `,
      )
      .get(user.id, terminalId),
  );
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Terminal configuration is incomplete: ${name}`);
  }

  return value;
}

export function getCreateServerRconConfig() {
  const rawPort = requiredEnvironment("CREATE_SERVER_RCON_PORT");
  const port = Number(rawPort);

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("CREATE_SERVER_RCON_PORT is invalid.");
  }

  return {
    host: "127.0.0.1",
    port,
    password: requiredEnvironment("CREATE_SERVER_RCON_PASSWORD"),
  };
}

export async function getCreateServerLogFile() {
  const configuredPath = requiredEnvironment("CREATE_SERVER_LOG_PATH");

  if (!path.isAbsolute(configuredPath) || path.extname(configuredPath) !== ".log") {
    throw new Error("CREATE_SERVER_LOG_PATH must be an absolute .log path.");
  }

  const resolvedPath = await realpath(configuredPath);
  const fileInfo = await stat(resolvedPath);

  if (!fileInfo.isFile()) {
    throw new Error("CREATE_SERVER_LOG_PATH is not a regular file.");
  }

  return { path: resolvedPath, size: fileInfo.size };
}
