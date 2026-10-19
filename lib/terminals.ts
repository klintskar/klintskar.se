import "server-only";
import path from "node:path";
import { realpath, stat } from "node:fs/promises";
import { database } from "./database";

export const terminals = [
  {
    id: "bilum-server",
    name: "Bilum",
    rconPortEnvironment: "BILUM_SERVER_RCON_PORT",
    rconPasswordEnvironment: "BILUM_SERVER_RCON_PASSWORD",
    logPathEnvironment: "BILUM_SERVER_LOG_PATH",
    startScriptsEnvironment: "BILUM_SERVER_START_SCRIPTS",
  },
  {
    id: "create-server",
    name: "Create Server",
    rconPortEnvironment: "CREATE_SERVER_RCON_PORT",
    rconPasswordEnvironment: "CREATE_SERVER_RCON_PASSWORD",
    logPathEnvironment: "CREATE_SERVER_LOG_PATH",
    startScriptsEnvironment: "CREATE_SERVER_START_SCRIPTS",
  },
] as const;

export type TerminalId = (typeof terminals)[number]["id"];

export function findTerminal(terminalId: string) {
  return terminals.find((terminal) => terminal.id === terminalId);
}

type ConfiguredStartScript = {
  id: string;
  name: string;
  path: string;
};

export type TerminalStartScript = Pick<ConfiguredStartScript, "id" | "name">;

export function getTerminalStartScripts(
  terminalId: string,
): ConfiguredStartScript[] {
  const terminal = findTerminal(terminalId);

  if (!terminal) {
    return [];
  }

  const rawConfiguration =
    process.env[terminal.startScriptsEnvironment]?.trim();

  if (!rawConfiguration) {
    return [];
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(rawConfiguration);
  } catch {
    throw new Error(
      `${terminal.startScriptsEnvironment} must contain valid JSON.`,
    );
  }

  if (!Array.isArray(parsed) || parsed.length > 20) {
    throw new Error(
      `${terminal.startScriptsEnvironment} must be an array of at most 20 scripts.`,
    );
  }

  const scripts = parsed.map((entry): ConfiguredStartScript => {
    if (
      typeof entry !== "object" ||
      entry === null ||
      !("id" in entry) ||
      !("name" in entry) ||
      !("path" in entry) ||
      typeof entry.id !== "string" ||
      typeof entry.name !== "string" ||
      typeof entry.path !== "string"
    ) {
      throw new Error(
        `${terminal.startScriptsEnvironment} contains an invalid script.`,
      );
    }

    const id = entry.id.trim();
    const name = entry.name.trim();
    const scriptPath = entry.path.trim();

    if (
      !/^[a-z0-9][a-z0-9-]{0,49}$/.test(id) ||
      name.length < 1 ||
      name.length > 80 ||
      !path.isAbsolute(scriptPath)
    ) {
      throw new Error(
        `${terminal.startScriptsEnvironment} contains an invalid script.`,
      );
    }

    return { id, name, path: scriptPath };
  });

  if (new Set(scripts.map((script) => script.id)).size !== scripts.length) {
    throw new Error(
      `${terminal.startScriptsEnvironment} contains duplicate script IDs.`,
    );
  }

  return scripts;
}

export function canAccessTerminalConsole(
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

export function canAccessTerminalScript(
  user: { id: string; role?: string | null },
  terminalId: string,
  scriptId: string,
) {
  if (!findTerminal(terminalId)) return false;
  if (user.role === "admin") return true;
  return Boolean(
    database.prepare(
      `SELECT 1 FROM terminal_script_access
       WHERE user_id = ? AND terminal_id = ? AND script_id = ?`,
    ).get(user.id, terminalId, scriptId),
  );
}

export function canAccessServerTools(
  user: { id: string; role?: string | null },
  terminalId: string,
) {
  if (!findTerminal(terminalId)) return false;
  if (user.role === "admin") return true;
  return canAccessTerminalConsole(user, terminalId) || getTerminalStartScripts(
    terminalId,
  ).some(
    (script) => canAccessTerminalScript(user, terminalId, script.id),
  );
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Terminal configuration is incomplete: ${name}`);
  }

  return value;
}

export function getTerminalRconConfig(terminalId: string) {
  const terminal = findTerminal(terminalId);
  if (!terminal) {
    throw new Error("Terminal not found.");
  }

  const rawPort = requiredEnvironment(terminal.rconPortEnvironment);
  const port = Number(rawPort);

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`${terminal.rconPortEnvironment} is invalid.`);
  }

  return {
    host: "127.0.0.1",
    port,
    password: requiredEnvironment(terminal.rconPasswordEnvironment),
  };
}

export async function getTerminalLogFile(terminalId: string) {
  const terminal = findTerminal(terminalId);
  if (!terminal) {
    throw new Error("Terminal not found.");
  }

  const configuredPath = requiredEnvironment(terminal.logPathEnvironment);

  if (!path.isAbsolute(configuredPath) || path.extname(configuredPath) !== ".log") {
    throw new Error(`${terminal.logPathEnvironment} must be an absolute .log path.`);
  }

  const resolvedPath = await realpath(configuredPath);
  const fileInfo = await stat(resolvedPath);

  if (!fileInfo.isFile()) {
    throw new Error(`${terminal.logPathEnvironment} is not a regular file.`);
  }

  return { path: resolvedPath, size: fileInfo.size };
}
