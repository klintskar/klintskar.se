/**
 * Passes messages between players who are in the same lobby. It never looks inside them, so any game can use it.
 * Everything goes through the server, so the players never see each other's IP address.
 */
const MAX_KEPT = 4_000_000; // characters, for one player whose connection is away for a moment
const FORGET = 120_000;

type Box = { n: number; kept: { n: number; event: string }[]; size: number; seq: number; used: number; push: ((event: string) => void) | null };

export class Relay {
  private boxes = new Map<string, Box>();

  private box(id: string, now: number) {
    const box = this.boxes.get(id) ?? { n: 0, kept: [], size: 0, seq: 0, used: now, push: null };
    box.used = now;
    this.boxes.set(id, box);
    return box;
  }

  /** False when this was already sent, which happens when a browser tries again after losing the answer. */
  isNew(from: string, seq: number, now: number) {
    const box = this.box(from, now);
    if (seq <= box.seq) return false;
    box.seq = seq;
    return true;
  }

  /** `passing` messages are soon replaced by newer ones, so they are not kept for somebody who is away. */
  send(ids: string[], from: { id: string; name: string }, text: string, passing: boolean, now: number) {
    const data = `data: ${JSON.stringify([from.id, from.name, text])}\n\n`;
    for (const id of ids) {
      const box = this.box(id, now);
      if (passing) {
        box.push?.(data);
        continue;
      }
      const event = `id: ${++box.n}\n${data}`;
      box.kept.push({ n: box.n, event });
      box.size += event.length;
      while (box.size > MAX_KEPT || box.kept.length > 500) box.size -= box.kept.shift()?.event.length ?? 0;
      box.push?.(event);
    }
  }

  /** `after` is the last message the player got before the connection broke, or null for a new one. */
  listen(id: string, after: number | null, push: (event: string) => void, now: number) {
    for (const [other, box] of this.boxes) if (!box.push && now - box.used > FORGET) this.boxes.delete(other);
    const box = this.box(id, now);
    box.push = push;
    if (after !== null) {
      // The game has to start over if something is missing.
      if (after > box.n || (after < box.n && (box.kept[0]?.n ?? Infinity) > after + 1)) push(`id: ${box.n}\nevent: gap\ndata: \n\n`);
      else for (const item of box.kept) if (item.n > after) push(item.event);
    }
    return () => {
      if (box.push === push) box.push = null;
    };
  }
}
