import "server-only";
import { getServerOverview, type ManagedServer } from "@/lib/server-manager";

const CHECK_COOLDOWN_MS = 5_000;
const publicServerAddress = "klintskar.se";
const minecraftDefaultPort = 25565;
const websites = ["klintskar", "cozycrafts"];

export type ServiceStatus = {
  name: string;
  kind: "minecraft" | "ark" | "website" | "map" | "service";
  online: boolean;
  /** What to type in the game, only when the game needs an address. */
  address: string | null;
  players: number | null;
  memory: number;
  /** Seconds, or null when unknown. */
  uptime: number | null;
};

export type ServerStatus = {
  results: ServiceStatus[];
  memory: { used: number; total: number } | null;
  checkedAt: number;
};

type StatusCache = { value?: ServerStatus; inFlight?: Promise<ServerStatus> };

declare global {
  var serverStatusCache: StatusCache | undefined;
}

const cache: StatusCache = (global.serverStatusCache ??= {});
const order = ["minecraft", "ark", "map", "website", "service"];

function describe(server: ManagedServer): ServiceStatus {
  const kind =
    server.kind !== "service"
      ? server.kind
      : server.id === "bluemap"
        ? "map"
        : websites.includes(server.id)
          ? "website"
          : "service";
  return {
    name: server.name,
    kind,
    online: server.running,
    address:
      server.kind !== "minecraft"
        ? null
        : !server.port || server.port === minecraftDefaultPort
          ? publicServerAddress
          : `${publicServerAddress}:${server.port}`,
    players: server.running ? server.players : null,
    memory: server.memory,
    uptime: server.uptime || null,
  };
}

/** Everything that runs, and what should run because it starts with the computer. */
async function check(): Promise<ServerStatus> {
  try {
    const { servers, memory } = await getServerOverview();
    return {
      results: servers
        .filter((server) => server.running || server.autostart)
        .map(describe)
        .sort(
          (a, b) =>
            order.indexOf(a.kind) - order.indexOf(b.kind) || a.name.localeCompare(b.name),
        ),
      memory: { used: memory.used, total: memory.total },
      checkedAt: Date.now(),
    };
  } catch {
    return {
      results: [
        {
          name: publicServerAddress, kind: "website", online: true,
          address: null, players: null, memory: 0, uptime: null,
        },
      ],
      memory: null,
      checkedAt: Date.now(),
    };
  }
}

export async function getServerStatus() {
  if (cache.value && Date.now() - cache.value.checkedAt < CHECK_COOLDOWN_MS) {
    return cache.value;
  }
  // Visitors who ask at the same time share one check.
  cache.inFlight ??= check()
    .then((value) => (cache.value = value))
    .finally(() => {
      cache.inFlight = undefined;
    });
  return cache.inFlight;
}
