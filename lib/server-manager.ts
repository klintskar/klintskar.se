import "server-only";
import http from "node:http";
import { database } from "./database";
import { SERVER_PERMISSIONS, type ServerPermission } from "./server-permissions";

const socketPath =
  process.env.SERVER_MANAGER_SOCKET?.trim() || "/run/server-manager/web.sock";
const MAX_REPLY = 16 * 1024 * 1024;

export class ServerManagerError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

type Caller = { id: string; name: string; role?: string | null };
type Rename = { id: number; old: string; new: string };
export type ServerRights = Record<string, ServerPermission[]>;

export type ManagedServer = {
  id: string;
  name: string;
  kind: "ark" | "minecraft" | "service";
  folder: string;
  running: boolean;
  memory: number;
  uptime?: number;
  players: number | null;
  autostart: boolean;
  port: number | null;
};

function send(body: object) {
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const unavailable = () =>
      reject(new ServerManagerError("The server manager is not answering.", 503));
    const data = Buffer.from(JSON.stringify(body));
    const request = http.request(
      {
        socketPath,
        method: "POST",
        path: "/",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": data.length,
        },
        timeout: 60_000,
      },
      (response) => {
        const parts: Buffer[] = [];
        let size = 0;
        response.on("data", (part: Buffer) => {
          size += part.length;
          if (size > MAX_REPLY) request.destroy();
          else parts.push(part);
        });
        response.on("error", unavailable);
        response.on("end", () => {
          try {
            const reply = JSON.parse(Buffer.concat(parts).toString("utf8"));
            if (response.statusCode === 200) resolve(reply);
            else {
              reject(
                new ServerManagerError(
                  String(reply.error ?? "The action failed."),
                  response.statusCode ?? 502,
                ),
              );
            }
          } catch {
            unavailable();
          }
        });
      },
    );
    request.on("timeout", () => request.destroy());
    request.on("error", unavailable);
    request.end(data);
  });
}

/** Permissions follow a server that was renamed, on the website or on the computer. */
function applyRenames(renames: Rename[]) {
  const last = database
    .prepare("SELECT value FROM server_manager_state WHERE key = 'last_rename'")
    .get() as { value: number } | undefined;
  const fresh = renames.filter((entry) => entry.id > (last?.value ?? 0));
  if (fresh.length === 0) return false;

  database.transaction(() => {
    for (const entry of fresh) {
      database.prepare("DELETE FROM server_access WHERE server_id = ?").run(entry.new);
      database
        .prepare("UPDATE server_access SET server_id = ? WHERE server_id = ?")
        .run(entry.new, entry.old);
    }
    database
      .prepare(
        `INSERT INTO server_manager_state (key, value) VALUES ('last_rename', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .run(fresh[fresh.length - 1].id);
  })();
  return true;
}

export function getServerRights(userId: string): ServerRights {
  const rights: ServerRights = {};
  const rows = database
    .prepare("SELECT server_id, permission FROM server_access WHERE user_id = ?")
    .all(userId) as { server_id: string; permission: ServerPermission }[];
  for (const row of rows) {
    if (SERVER_PERMISSIONS.includes(row.permission)) {
      (rights[row.server_id] ??= []).push(row.permission);
    }
  }
  return rights;
}

/**
 * Asks the server manager to do something for a signed-in user. The manager
 * decides which permissions the action needs and refuses everything else.
 */
export async function callServerManager(
  user: Caller,
  action: string,
  data: Record<string, unknown> = {},
) {
  const ask = () =>
    send({
      user: {
        name: user.name,
        admin: user.role === "admin",
        rights: getServerRights(user.id),
      },
      action,
      data,
    });
  const reply = await ask();
  if (action !== "overview") return reply;
  const { renames, ...overview } =
    applyRenames((reply.renames as Rename[] | undefined) ?? []) ? await ask() : reply;
  void renames;
  return overview;
}

/** Every server and the computer's memory, asked for by the website itself. */
export async function getServerOverview() {
  const reply = await callServerManager(
    { id: "", name: "website", role: "admin" },
    "overview",
  );
  return reply as { servers: ManagedServer[]; memory: { used: number; total: number } };
}

export async function listManagedServers() {
  return (await getServerOverview()).servers;
}
