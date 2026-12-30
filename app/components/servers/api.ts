import type { ServerPermission } from "@/lib/server-permissions";

export type Server = {
  id: string;
  name: string;
  kind: "ark" | "minecraft" | "service";
  folder: string;
  state: string;
  running: boolean;
  autostart: boolean;
  memory: number;
  port: number | null;
  players: number | null;
  rights: ServerPermission[];
  keep_running?: boolean;
  site?: boolean;
};

export type Job = {
  id: number;
  title: string;
  server: string;
  who: string;
  state: "running" | "done" | "failed";
  started: number;
  ended: number | null;
  last: string;
  output?: string;
};

export type Overview = {
  servers: Server[];
  memory: { used: number; total: number; swap: number; swapTotal: number };
  jobs: Job[];
  folders?: string[];
  backup?: [string, string, boolean] | null;
};

export async function ask<T = Record<string, never>>(
  action: string,
  data: Record<string, unknown> = {},
): Promise<T> {
  const response = await fetch("/api/my-space/servers", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "x-my-space-request": "1" },
    body: JSON.stringify({ action, data }),
  });
  const reply = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(reply.error ?? "The action failed.");
  return reply as T;
}

export function message(error: unknown) {
  return error instanceof Error && error.name === "Error"
    ? error.message
    : "The website is not answering.";
}

export function size(bytes: number) {
  return bytes < 2 ** 30
    ? `${Math.max(1, Math.round(bytes / 2 ** 20))} MB`
    : `${(bytes / 2 ** 30).toFixed(1)} GB`;
}

export function can(server: Server, ...needed: ServerPermission[]) {
  return needed.every((permission) => server.rights.includes(permission));
}
