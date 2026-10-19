import "server-only";

const publicServerAddress = "klintskar.se";

export const services = [
  {
    name: "Website",
    port: 3000,
    protocol: "tcp",
    connectAddress: `https://${publicServerAddress}`,
  },
  {
    name: "Bilum",
    port: 25565,
    protocol: "tcp",
    connectAddress: `${publicServerAddress}:25565`,
  },
  {
    name: "Create Server",
    port: 8246,
    protocol: "tcp",
    connectAddress: `${publicServerAddress}:8246`,
  },
  {
    name: "Palworld",
    port: 8211,
    protocol: "udp",
    connectAddress: `${publicServerAddress}:8211`,
  },
] as const;
