import http from "node:http";

// The model and the web reader are two separate, locked-down services on this computer (ajax-model and ajax-web).
const MODEL_SOCKET = process.env.AJAX_MODEL_SOCKET ?? "/run/ajax-model/model.sock";
const WEB_SOCKET = process.env.AJAX_WEB_SOCKET ?? "/run/ajax-web/web.sock";

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
export type ModelMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
};

const tools = [
  {
    type: "function",
    function: {
      name: "web_search",
      description: "Search the web. Returns titles, addresses and short summaries.",
      parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    },
  },
  {
    type: "function",
    function: {
      name: "read_page",
      description: "Read the text of a public web page.",
      parameters: { type: "object", properties: { url: { type: "string" } }, required: ["url"] },
    },
  },
];

/** Both services answer on a unix socket, which only this website can open. */
function call(socketPath: string, path: string, data: object | null, signal: AbortSignal) {
  return new Promise<http.IncomingMessage>((resolve, reject) => {
    const body = data ? JSON.stringify(data) : "";
    const request = http.request({
      socketPath, path, signal, method: data ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) },
    }, resolve);
    request.on("error", reject);
    request.end(body);
  });
}

export async function isModelReady() {
  try {
    const response = await call(MODEL_SOCKET, "/health", null, AbortSignal.timeout(1_500));
    response.resume();
    return response.statusCode === 200;
  } catch {
    return false;
  }
}

/** One turn of the model. Text is handed over as it is written, and tool calls come back when it is done. */
export async function askModel(options: {
  messages: ModelMessage[];
  maxTokens: number;
  useTools: boolean;
  signal: AbortSignal;
  onText: (text: string) => void;
}) {
  const response = await call(MODEL_SOCKET, "/v1/chat/completions", {
    messages: options.messages,
    ...(options.useTools ? { tools } : {}),
    stream: true,
    max_tokens: options.maxTokens,
    chat_template_kwargs: { enable_thinking: false },
  }, options.signal);
  if (response.statusCode !== 200) {
    response.resume();
    throw new Error(`The model answered with ${response.statusCode}.`);
  }

  const calls: ToolCall[] = [];
  let text = "";
  let buffer = "";
  const decoder = new TextDecoder();
  for await (const part of response as AsyncIterable<Buffer>) {
    buffer += decoder.decode(part, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
      const delta = JSON.parse(line.slice(6)).choices?.[0]?.delta;
      if (delta?.content) {
        text += delta.content;
        options.onText(delta.content);
      }
      for (const piece of delta?.tool_calls ?? []) {
        const call = (calls[piece.index] ??= { id: "", type: "function", function: { name: "", arguments: "" } });
        call.id ||= piece.id ?? "";
        call.function.name += piece.function?.name ?? "";
        call.function.arguments += piece.function?.arguments ?? "";
      }
    }
  }
  return { text, calls: calls.filter(Boolean) };
}

type WebAnswer = { error?: string; url?: string; title?: string; text?: string; results?: { url: string; title: string; text: string }[] };

export async function askWeb(path: "/search" | "/read", data: object, signal: AbortSignal): Promise<WebAnswer> {
  try {
    const response = await call(WEB_SOCKET, path, data, AbortSignal.any([signal, AbortSignal.timeout(40_000)]));
    let text = "";
    response.setEncoding("utf8");
    for await (const part of response) text += part;
    return JSON.parse(text) as WebAnswer;
  } catch {
    signal.throwIfAborted();
    return { error: "The web is not available right now." };
  }
}
