import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { services } from "./services";

const execFileAsync = promisify(execFile);
const CHECK_COOLDOWN_MS = 5_000;

export type ServiceStatus = {
  name: string;
  port: number;
  protocol: "tcp" | "udp";
  connectAddress: string;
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

const cache: StatusCache =
  global.serverStatusCache ?? {
    checkedAt: 0,
    results: [],
  };

global.serverStatusCache = cache;

async function getListeningPorts(
  protocol: "tcp" | "udp",
): Promise<Set<number>> {
  const protocolFlag = protocol === "tcp" ? "-t" : "-u";

  const { stdout } = await execFileAsync(
    "ss",
    ["-H", "-l", "-n", protocolFlag],
    { maxBuffer: 1024 * 1024 },
  );

  const ports = new Set<number>();

  for (const line of stdout.split("\n")) {
    // Finds the local port in output such as "*:3000" or "[::]:8211".
    const match = line.match(/(?:\[[^\]]+\]|[^:\s]+):(\d+)/);

    if (match) {
      ports.add(Number(match[1]));
    }
  }

  return ports;
}

async function checkAllServices(): Promise<ServiceStatus[]> {
  const [tcpPorts, udpPorts] = await Promise.all([
    getListeningPorts("tcp"),
    getListeningPorts("udp"),
  ]);

  return services.map((service) => ({
    ...service,
    online:
      service.protocol === "tcp"
        ? tcpPorts.has(service.port)
        : udpPorts.has(service.port),
  }));
}

export async function getServerStatus() {
  const now = Date.now();

  // All visitors receive the same cached result during the five-second window.
  if (cache.results.length > 0 && now - cache.checkedAt < CHECK_COOLDOWN_MS) {
    return {
      results: cache.results,
      checkedAt: cache.checkedAt,
      nextCheckAllowedAt: cache.checkedAt + CHECK_COOLDOWN_MS,
    };
  }

  // If several visitors request a refresh simultaneously, they share one check.
  if (!cache.inFlight) {
    cache.inFlight = checkAllServices()
      .then((results) => {
        cache.results = results;
        cache.checkedAt = Date.now();
        return results;
      })
      .finally(() => {
        cache.inFlight = undefined;
      });
  }

  const results = await cache.inFlight;

  return {
    results,
    checkedAt: cache.checkedAt,
    nextCheckAllowedAt: cache.checkedAt + CHECK_COOLDOWN_MS,
  };
}