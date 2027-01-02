/** The line to the other players in the lobby. Sends what has gathered as soon as the last parcel has arrived. */

type Message = { to: string; text: string; slot: string };

const MAX_INBOX = 4000;
const MAX_PARCEL = 400_000;
const SMALLEST_WAIT = 30;

export class Line {
  private outbox: Message[] = [];
  private inbox: [string, string, string][] = [];
  private stream: EventSource | null = null;
  private busy = false;
  private seq = Date.now(); // always higher than before, also after the page is loaded again

  constructor(private readonly address: string) {}

  open() {
    if (this.stream && this.stream.readyState !== EventSource.CLOSED) return;
    this.stream = new EventSource(this.address);
    this.stream.onmessage = (event) => this.take(JSON.parse(event.data));
    this.stream.addEventListener("gap", () => this.gap());
  }

  close() {
    this.stream?.close();
    this.stream = null;
    this.outbox = [];
    this.inbox = [];
  }

  /** A message with a slot replaces an older one in the same slot that is still waiting. Without a slot, all arrive in order. */
  send(to: string, text: string, slot: string) {
    if (!this.stream) return;
    if (slot) this.outbox = this.outbox.filter((message) => message.to !== to || message.slot !== slot);
    this.outbox.push({ to, text, slot });
    if (!this.busy) void this.post();
  }

  /** Everything that has come since the last time, as JSON: [[from, name, text]]. An empty sender means that messages were lost. */
  receive() {
    if (this.inbox.length === 0) return "";
    const all = JSON.stringify(this.inbox);
    this.inbox = [];
    return all;
  }

  private take(message: [string, string, string]) {
    this.inbox.push(message);
    if (this.inbox.length > MAX_INBOX) this.gap();
  }

  private gap() {
    this.inbox = [["", "", ""]];
  }

  private async post() {
    this.busy = true;
    while (this.outbox.length > 0) {
      const parcel: Message[] = [];
      let size = 0;
      while (this.outbox.length > 0 && parcel.length < 200 && (size === 0 || size + this.outbox[0].text.length < MAX_PARCEL)) {
        const message = this.outbox.shift()!;
        size += message.text.length;
        parcel.push(message);
      }
      const body = JSON.stringify({ seq: ++this.seq, messages: parcel.map(({ to, text, slot }) => [to, text, slot !== ""]) });
      for (let attempt = 0; attempt < 8 && this.stream; attempt++) {
        try {
          const response = await fetch(this.address, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-my-space-request": "1" },
            body,
          });
          if (response.status < 500) break; // it arrived, or trying again will not help
        } catch { /* No contact: try again with the same number, so it never arrives twice. */ }
        await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
      }
      await new Promise((resolve) => setTimeout(resolve, SMALLEST_WAIT));
    }
    this.busy = false;
  }
}
