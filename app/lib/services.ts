import "server-only";

const publicServerAddress =
  process.env.PUBLIC_SERVER_ADDRESS?.trim() || "Not configured";

export const services = [
  {
    name: "Website",
    port: 3000,
    protocol: "tcp",
    connectAddress: publicServerAddress,
  },
  {
    name: "Bilum",
    port: 17376,
    protocol: "tcp",
    connectAddress: `${publicServerAddress}:17376`,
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
