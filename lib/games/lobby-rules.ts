/**
 * Who is playing right now, and the lobbies they meet in. Works for every game and knows nothing about accounts,
 * the web or the database: the caller says who somebody is. Everything is kept in memory, because it is only about
 * this moment. After a restart the players are back at their next sign of life.
 */
export const MAX_MEMBERS = 4;
const GONE = 90_000; // a browser may slow down a tab in the background to one sign of life a minute
const INVITE_TIME = 120_000;
const NEW_TRY = 30_000; // after a no
const MAX_WAITING = 20;

type Player = { id: string; name: string; seen: number; playing: boolean; hidden: boolean };
type Lobby = {
  id: string;
  host: string;
  members: string[];
  world: string;
  started: boolean;
  asked: Map<string, number>;
  invited: Map<string, number>;
  refused: Map<string, number>;
};

export type LobbyState = {
  me: { id: string; name: string; hidden: boolean };
  players: { id: string; name: string; playing: boolean; lobby: string; full: boolean; asked: boolean; invited: boolean }[];
  lobby: null | {
    id: string;
    host: boolean;
    world: string;
    started: boolean;
    max: number;
    members: { id: string; name: string; host: boolean }[];
    asking: { id: string; name: string }[];
  };
  invites: { lobby: string; name: string; world: string }[];
  /** Why the last action did nothing. */
  error: string;
};

const text = (value: unknown, length: number) => (typeof value === "string" ? value.replace(/\p{C}/gu, "").trim().slice(0, length) : "");

export class Lobbies {
  /** By account. Others only ever see the random id, never the account's. */
  private players = new Map<string, Player>();
  private lobbies = new Map<string, Lobby>();

  private readonly newId: () => string;

  constructor(newId: () => string) {
    this.newId = newId;
  }

  /** Every call is a sign of life. Unknown actions change nothing. */
  act(account: string, name: string, action: string, target: unknown, now: number): LobbyState {
    this.tidy(now);
    const me = this.players.get(account) ?? { id: this.newId(), name, seen: now, playing: false, hidden: false };
    me.name = name;
    me.seen = now;
    this.players.set(account, me);
    if (action === "bye") {
      this.remove(account);
      return this.look(me, "");
    }
    return this.look(me, this.change(me, action, text(target, 40), now));
  }

  /** Who a message from this account goes to. The host talks to everybody, the others only to the host. */
  route(account: string, to: unknown) {
    const me = this.players.get(account);
    const mine = me && this.lobbyOf(me.id);
    if (!me || !mine) return null;
    const others = mine.members.filter((id) => id !== me.id);
    const ids = mine.host !== me.id ? [mine.host] : to === "all" ? others : others.filter((id) => id === to);
    return { id: me.id, name: me.name, ids };
  }

  private change(me: Player, action: string, target: string, now: number): string {
    const mine = this.lobbyOf(me.id);
    const hosting = mine?.host === me.id ? mine : null;
    const lobby = this.lobbies.get(target);
    const player = this.find(target);

    switch (action) {
      case "playing":
        me.playing = target === "yes";
        return "";
      case "hide":
        me.hidden = target === "yes";
        return "";
      case "open": {
        if (mine) return "";
        this.withdraw(me.id);
        const id = this.newId();
        this.lobbies.set(id, { id, host: me.id, members: [me.id], world: "", started: false, asked: new Map(), invited: new Map(), refused: new Map() });
        return "";
      }
      case "leave":
        this.leave(me.id);
        return "";
      case "world":
        if (hosting) hosting.world = target;
        return "";
      // The host is in the world now, so that the others can come along.
      case "start":
        if (hosting) hosting.started = true;
        return "";
      case "stop":
        if (hosting) hosting.started = false;
        return "";
      case "ask": {
        if (mine) return "Leave your lobby first.";
        if (!lobby) return "That lobby is closed.";
        if (lobby.members.length >= MAX_MEMBERS) return "That lobby is full.";
        if (now - (lobby.refused.get(me.id) ?? 0) < NEW_TRY) return "They said no. Wait a little before you ask again.";
        if (lobby.asked.size >= MAX_WAITING) return "Too many are asking right now.";
        this.withdraw(me.id); // one question at a time
        lobby.asked.set(me.id, now);
        return "";
      }
      case "cancel":
        this.withdraw(me.id);
        return "";
      case "accept":
        if (!hosting || !hosting.asked.has(target)) return "They are not asking any more.";
        return this.enter(hosting, target);
      case "decline":
        if (hosting?.asked.delete(target)) hosting.refused.set(target, now);
        return "";
      case "kick":
        if (hosting && target !== me.id && hosting.members.includes(target)) {
          this.leave(target);
          hosting.refused.set(target, now);
        }
        return "";
      case "invite": {
        if (!hosting) return "Only the host can invite.";
        if (!player || player.hidden) return "They are not playing any more.";
        if (hosting.members.length >= MAX_MEMBERS) return "Your lobby is full.";
        if (this.lobbyOf(player.id)) return "They are already in a lobby.";
        if (now - (hosting.refused.get(player.id) ?? 0) < NEW_TRY) return "They said no. Wait a little before you ask again.";
        if (hosting.asked.has(player.id)) return this.enter(hosting, player.id);
        if (hosting.invited.size >= MAX_WAITING) return "You have invited many already.";
        hosting.invited.set(player.id, now);
        return "";
      }
      case "join":
        if (!lobby?.invited.has(me.id)) return "That invite has run out.";
        if (mine === lobby) return "";
        if (lobby.members.length >= MAX_MEMBERS) return "That lobby is full.";
        this.leave(me.id);
        return this.enter(lobby, me.id);
      case "refuse":
        if (lobby?.invited.delete(me.id)) lobby.refused.set(me.id, now);
        return "";
      default:
        return "";
    }
  }

  private find(id: string) {
    for (const player of this.players.values()) if (player.id === id) return player;
    return undefined;
  }

  private lobbyOf(id: string) {
    for (const lobby of this.lobbies.values()) if (lobby.members.includes(id)) return lobby;
    return undefined;
  }

  private enter(lobby: Lobby, id: string) {
    if (lobby.members.length >= MAX_MEMBERS) return "The lobby is full.";
    this.withdraw(id);
    lobby.invited.delete(id);
    lobby.members.push(id);
    return "";
  }

  private withdraw(id: string) {
    for (const lobby of this.lobbies.values()) lobby.asked.delete(id);
  }

  /** The lobby belongs to its host and closes without one. */
  private leave(id: string) {
    const lobby = this.lobbyOf(id);
    if (!lobby) return;
    if (lobby.host === id) this.lobbies.delete(lobby.id);
    else lobby.members = lobby.members.filter((member) => member !== id);
  }

  private remove(account: string) {
    const player = this.players.get(account);
    if (!player) return;
    this.leave(player.id);
    this.withdraw(player.id);
    for (const lobby of this.lobbies.values()) lobby.invited.delete(player.id);
    this.players.delete(account);
  }

  private tidy(now: number) {
    for (const [account, player] of this.players) if (now - player.seen > GONE) this.remove(account);
    for (const lobby of this.lobbies.values()) {
      for (const [id, time] of lobby.invited) if (now - time > INVITE_TIME) lobby.invited.delete(id);
      for (const [id, time] of lobby.refused) if (now - time > NEW_TRY) lobby.refused.delete(id);
    }
  }

  private look(me: Player, error: string): LobbyState {
    const name = (id: string) => this.find(id)?.name ?? "";
    const mine = this.lobbyOf(me.id);
    const hosting = mine?.host === me.id ? mine : null;
    return {
      me: { id: me.id, name: me.name, hidden: me.hidden },
      players: [...this.players.values()]
        .filter((player) => player !== me && !player.hidden)
        .map((player) => {
          const lobby = this.lobbyOf(player.id);
          return {
            id: player.id,
            name: player.name,
            playing: player.playing,
            lobby: lobby?.id ?? "",
            full: (lobby?.members.length ?? 0) >= MAX_MEMBERS,
            asked: Boolean(lobby?.asked.has(me.id)),
            invited: Boolean(hosting?.invited.has(player.id)),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
      lobby: mine
        ? {
            id: mine.id,
            host: Boolean(hosting),
            world: mine.world,
            started: mine.started,
            max: MAX_MEMBERS,
            members: mine.members.map((id) => ({ id, name: name(id), host: id === mine.host })),
            asking: hosting ? [...mine.asked.keys()].map((id) => ({ id, name: name(id) })) : [],
          }
        : null,
      invites: [...this.lobbies.values()]
        .filter((lobby) => lobby.invited.has(me.id))
        .map((lobby) => ({ lobby: lobby.id, name: name(lobby.host), world: lobby.world })),
      error,
    };
  }
}
