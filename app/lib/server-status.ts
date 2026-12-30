import "server-only";
import { listManagedServers } from "@/lib/server-manager";

const CHECK_COOLDOWN_MS = 5_000;
const publicServerAddress = "klintskar.se";

export type ServiceStatus = {
  name: string;
  connectAddress: string | null;
  online: boolean;
};

type StatusCache = {
  checkedAt: number;
  results: ServiceStatus[];
  inFlight?: Promise<ServiceStatus[]>;
};

declare global {
  var serverStatusCache: StatusCache | undefined;
}

const cache: StatusCache = (global.serverStatusCache ??= { checkedAt: 0, results: [] });

/** Game servers that run, or that should run because they start with the computer. */
async function checkAllServices(): Promise<ServiceStatus[]> {
  const website = { name: "Website", connectAddress: `https://${publicServerAddress}`, online: true };
  try {
    const servers = await listManagedServers();
    return [
      website,
      ...servers
        .filter((server) => server.kind !== "service" && (server.running || server.autostart))
        .map((server) => ({
          name: server.name,
          connectAddress:
            server.kind === "minecraft" && server.port
              ? `${publicServerAddress}:${server.port}`
              : null,
          online: server.running,
        })),
    ];
  } catch {
    return [website];
  }
}

export async function getServerStatus() {
  const now = Date.now();

  if (cache.results.length === 0 || now - cache.checkedAt >= CHECK_COOLDOWN_MS) {
    // Visitors who ask at the same time share one check.
    cache.inFlight ??= checkAllServices()
      .then((results) => {
        cache.results = results;
        cache.checkedAt = Date.now();
        return results;
      })
      .finally(() => {
        cache.inFlight = undefined;
      });
    await cache.inFlight;
  }

  return {
    results: cache.results,
    checkedAt: cache.checkedAt,
    nextCheckAllowedAt: cache.checkedAt + CHECK_COOLDOWN_MS,
  };
}
