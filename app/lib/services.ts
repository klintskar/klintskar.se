export const services = [
  {
    name: "Website",
    port: 3000,
    protocol: "tcp",
    connectAddress: "203.0.113.10:3000",
  },
  {
    name: "Bilum",
    port: 17376,
    protocol: "tcp",
    connectAddress: "203.0.113.10:17376",
  },
  {
    name: "Create Server",
    port: 8246,
    protocol: "tcp",
    connectAddress: "203.0.113.10:8246",
  },
  {
    name: "Palworld",
    port: 8211,
    protocol: "udp",
    connectAddress: "203.0.113.10:8211",
  },
] as const;