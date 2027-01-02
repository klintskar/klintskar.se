/**
 * What a game can ask of the page it runs in, as window.gameHost. Everything is plain text and nothing waits, so
 * that any engine can use it. A game that does not find it is simply played without other people.
 *
 *   state()              what the multiplayer menu shows, as JSON: LobbyState and `online`
 *   act(action, target)  one of the actions in lobby-rules.ts
 *   watch("yes" | "no")  ask the server often, while the multiplayer menu is open
 *   send(to, text, slot) a message to "all", "host" or a player's id in the same lobby. See line.ts about the slot
 *   receive()            the messages that have come since the last time, as JSON, or ""
 *   leave()              back to the website
 */
import { Line } from "./line";
import type { LobbyState } from "./lobby-rules";

const OFTEN = 2000;
const SELDOM = 15_000;

export function startGameHost(game: string, leave: () => void) {
  const address = `/api/games/${game}/lobby`;
  let state: Partial<LobbyState> & { online: boolean } = { online: false };
  const messages = new Line(`/api/games/${game}/relay`);
  let often = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let line: Promise<void> = Promise.resolve();

  const post = (action: string, target: string, keepalive = false) =>
    fetch(address, {
      method: "POST",
      keepalive,
      headers: { "Content-Type": "application/json", "x-my-space-request": "1" },
      body: JSON.stringify({ action, target }),
    });

  /** One at a time and in order, so that an old answer never replaces a newer one. */
  function send(action: string, target = "") {
    line = line.then(async () => {
      try {
        const response = await post(action, target);
        const answer = await response.json();
        if (!response.ok) throw new Error(answer.error);
        // A problem stays on the screen until the player does something else.
        state = { ...answer, online: true, error: answer.error || (action === "" ? state.error : "") };
        if (state.lobby) messages.open();
        else messages.close();
      } catch {
        state = { ...state, online: false };
      }
    });
    return line;
  }

  function next() {
    clearTimeout(timer);
    timer = setTimeout(() => void send("").then(next), often || state.lobby ? OFTEN : SELDOM);
  }

  const goodbye = () => void post("bye", "", true).catch(() => {});
  // Also when the browser brings the page back from its memory.
  const hello = () => void send("");

  const host = {
    state: () => JSON.stringify(state),
    act: (action: string, target: string) => void send(String(action), String(target ?? "")),
    watch: (on: string) => {
      often = on === "yes";
      if (often) hello();
      next();
    },
    send: (to: string, text: string, slot: string) => messages.send(String(to), String(text), String(slot ?? "")),
    receive: () => messages.receive(),
    leave,
  };
  (window as unknown as { gameHost?: typeof host }).gameHost = host;
  window.addEventListener("pagehide", goodbye);
  window.addEventListener("pageshow", hello);
  hello();
  next();
}
