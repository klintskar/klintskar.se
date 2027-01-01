import http from "node:http";

// Odysseus is the program Ajax was trained to work in. Everybody has one of their own, in a closed box on this
// computer (the service ajax-odysseus). The box reaches the public web, but no files, servers or ports here.
const SOCKET = process.env.ODYSSEUS_SOCKET ?? "/run/odysseus/web.sock";

export type OdysseusDocument = { title: string; language: string; content: string };
export type OdysseusEvent = {
  type?: string;
  delta?: string;
  thinking?: boolean;
  tool?: string;
  command?: string;
  full_command?: string;
  content?: string;
  text?: string;
  output?: unknown;
  error?: boolean;
  processed?: number;
  total?: number;
  files?: string[];
  documents?: OdysseusDocument[];
  data?: unknown;
};

function call(path: string, data: object | null, signal: AbortSignal) {
  return new Promise<http.IncomingMessage>((resolve, reject) => {
    const body = data ? JSON.stringify(data) : "";
    const request = http.request({
      socketPath: SOCKET, path, signal, method: data ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) },
    }, resolve);
    request.on("error", reject);
    request.end(body);
  });
}

export async function isOdysseusReady() {
  try {
    const response = await call("/health", null, AbortSignal.timeout(1_500));
    response.resume();
    return response.statusCode === 200;
  } catch {
    return false;
  }
}

/** Asks the person's own Odysseus and hands over what happens, one event at a time. */
export async function* askOdysseus(person: string, chat: string, message: string, signal: AbortSignal): AsyncGenerator<OdysseusEvent> {
  const response = await call("/ask", { person, chat, message }, signal);
  if (response.statusCode !== 200) {
    response.resume();
    throw new Error(`Odysseus answered with ${response.statusCode}.`);
  }
  let buffer = "";
  response.setEncoding("utf8");
  for await (const part of response as AsyncIterable<string>) {
    buffer += part;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line) yield JSON.parse(line) as OdysseusEvent;
  }
}

/** Removes one chat, or everything Odysseus has about the person. */
export async function forgetInOdysseus(person: string, chat?: string) {
  try {
    const response = await call("/forget", { person, ...(chat ? { chat } : {}) }, AbortSignal.timeout(90_000));
    response.resume();
    if (response.statusCode !== 200) console.error("Odysseus: could not forget", response.statusCode);
  } catch (error) {
    console.error("Odysseus: could not forget", error instanceof Error ? error.message : error);
  }
}

export async function openOdysseusFile(person: string, name: string, signal: AbortSignal) {
  const response = await call("/file", { person, name }, signal);
  if (response.statusCode === 200) return response;
  response.resume();
  return null;
}
