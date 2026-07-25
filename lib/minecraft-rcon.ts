import "server-only";
import net from "node:net";

const AUTH_PACKET_TYPE = 3;
const AUTH_RESPONSE_TYPE = 2;
const COMMAND_PACKET_TYPE = 2;
const MAX_PACKET_LENGTH = 4 * 1024 * 1024;
const MAX_RESPONSE_LENGTH = 256 * 1024;
const CONNECTION_TIMEOUT_MS = 5_000;
const RESPONSE_IDLE_MS = 250;

type Packet = {
  requestId: number;
  type: number;
  body: string;
};

function encodePacket(requestId: number, type: number, body: string) {
  const bodyBuffer = Buffer.from(body, "utf8");
  const packet = Buffer.alloc(14 + bodyBuffer.length);
  packet.writeInt32LE(10 + bodyBuffer.length, 0);
  packet.writeInt32LE(requestId, 4);
  packet.writeInt32LE(type, 8);
  bodyBuffer.copy(packet, 12);
  packet.writeInt16LE(0, 12 + bodyBuffer.length);
  return packet;
}

function readPackets(buffer: Buffer) {
  const packets: Packet[] = [];
  let offset = 0;

  while (buffer.length - offset >= 4) {
    const length = buffer.readInt32LE(offset);

    if (length < 10 || length > MAX_PACKET_LENGTH) {
      throw new Error("Invalid RCON response.");
    }

    if (buffer.length - offset < length + 4) {
      break;
    }

    const requestId = buffer.readInt32LE(offset + 4);
    const type = buffer.readInt32LE(offset + 8);
    const bodyEnd = offset + 4 + length - 2;
    const body = buffer.toString("utf8", offset + 12, bodyEnd);
    packets.push({ requestId, type, body });
    offset += length + 4;
  }

  return { packets, remaining: buffer.subarray(offset) };
}

export async function executeMinecraftRconCommand(config: {
  host: string;
  port: number;
  password: string;
}, command: string) {
  return new Promise<string>((resolve, reject) => {
    const socket = net.createConnection({
      host: config.host,
      port: config.port,
    });
    let buffer: Buffer = Buffer.alloc(0);
    let authenticated = false;
    let response = "";
    let settled = false;
    let idleTimer: NodeJS.Timeout | undefined;

    function finish(error?: Error) {
      if (settled) {
        return;
      }

      settled = true;
      if (idleTimer) {
        clearTimeout(idleTimer);
      }
      socket.destroy();
      if (error) {
        reject(error);
      } else {
        resolve(response || "(No response)");
      }
    }

    socket.setTimeout(CONNECTION_TIMEOUT_MS);
    socket.once("timeout", () => finish(new Error("RCON connection timed out.")));
    socket.once("error", () => finish(new Error("Unable to connect to RCON.")));
    socket.once("connect", () => {
      socket.write(encodePacket(1, AUTH_PACKET_TYPE, config.password));
    });

    socket.on("data", (chunk: Buffer) => {
      try {
        buffer = Buffer.concat([buffer, chunk]);
        const parsed = readPackets(buffer);
        buffer = parsed.remaining;

        for (const packet of parsed.packets) {
          if (!authenticated) {
            if (
              packet.type === AUTH_RESPONSE_TYPE &&
              packet.requestId === -1
            ) {
              finish(new Error("RCON authentication failed."));
              return;
            }

            if (
              packet.type === AUTH_RESPONSE_TYPE &&
              packet.requestId === 1
            ) {
              authenticated = true;
              socket.write(encodePacket(2, COMMAND_PACKET_TYPE, command));
            }
            continue;
          }

          if (packet.requestId === 2) {
            response += packet.body;

            if (response.length > MAX_RESPONSE_LENGTH) {
              response = `${response.slice(0, MAX_RESPONSE_LENGTH)}\n[Response truncated]`;
              finish();
              return;
            }

            if (idleTimer) {
              clearTimeout(idleTimer);
            }
            idleTimer = setTimeout(() => finish(), RESPONSE_IDLE_MS);
          }
        }
      } catch {
        finish(new Error("Invalid RCON response."));
      }
    });

    socket.once("close", () => {
      if (!settled) {
        finish(
          authenticated
            ? undefined
            : new Error("RCON closed before authentication."),
        );
      }
    });
  });
}
