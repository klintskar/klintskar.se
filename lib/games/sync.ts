/**
 * Keeps the worlds of a Godot game in the player's account. The game itself saves to the browser's storage. This
 * reads that storage and sends every change to the website, so the game needs to know nothing about accounts.
 * What could not be sent stays in the browser, and is sent the next time the same account plays there.
 */
const STORAGE = "/userfs"; // where Emscripten keeps Godot's user:// in IndexedDB
const FILES = "FILE_DATA";

type World = Record<string, unknown> & { id: string; played_at: number };
/** For each world that is in the account: its time in the browser and its time on the server. */
type Synced = Record<string, { local: number; server: number }>;
type Local = { folder: boolean; worlds: Map<string, World> };

export class NotSavedError extends Error {}

function done<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Everything that Emscripten has stored, or null when nobody has played here. */
async function openStorage() {
  const opening = indexedDB.open(STORAGE);
  // The game must create the storage itself.
  opening.onupgradeneeded = () => opening.transaction?.abort();
  const storage = await done(opening).catch(() => null);
  if (storage?.objectStoreNames.contains(FILES)) return storage;
  storage?.close();
  return null;
}

/** The folder itself and everything in it. */
const inside = (folder: string) => IDBKeyRange.bound(folder, `${folder}/\uffff`);

async function readLocal(folder: string): Promise<Local> {
  const local: Local = { folder: false, worlds: new Map() };
  const storage = await openStorage();
  if (!storage) return local;
  try {
    const files = storage.transaction(FILES, "readonly").objectStore(FILES);
    const [paths, entries] = await Promise.all([done(files.getAllKeys(inside(folder))), done(files.getAll(inside(folder)))]);
    paths.forEach((path, index) => {
      if (path === folder) local.folder = true;
      const id = /^\/([A-Za-z0-9_-]+)\.json$/.exec(String(path).slice(folder.length))?.[1];
      if (!id) return;
      try {
        const world = JSON.parse(new TextDecoder().decode(entries[index].contents)) as World;
        if (world && typeof world.played_at === "number") local.worlds.set(id, world);
      } catch {
        // A damaged file is left alone. The account keeps the last good version.
      }
    });
    return local;
  } finally {
    storage.close();
  }
}

/** Removes the worlds from the browser, but not settings and other things that the game keeps there. */
async function clearLocal(folder: string) {
  const storage = await openStorage();
  if (!storage) return;
  try {
    await done(storage.transaction(FILES, "readwrite").objectStore(FILES).delete(inside(folder)));
  } finally {
    storage.close();
  }
}

export class GameSync {
  private synced: Synced = {};
  private busy = false;
  private readonly address: string;
  private readonly note: string;

  constructor(game: string, private readonly folder: string, private readonly userId: string) {
    this.address = `/api/games/${game}/worlds`;
    this.note = `game-sync:${game}`;
  }

  private async call(path: string, method = "GET", body?: string) {
    const response = await fetch(this.address + path, { method, body, headers: { "Content-Type": "application/json", "x-my-space-request": "1" } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new NotSavedError(result.error ?? "Something went wrong.");
    return result;
  }

  private remember() {
    localStorage.setItem(this.note, JSON.stringify({ userId: this.userId, synced: this.synced }));
  }

  private async send(id: string, world: World) {
    const { played_at } = await this.call(`/${id}`, "PUT", JSON.stringify(world));
    this.synced[id] = { local: world.played_at, server: played_at };
    this.remember();
  }

  private async remove(id: string) {
    await this.call(`/${id}`, "DELETE");
    delete this.synced[id];
    this.remember();
  }

  /** Sends what was left since last time, and returns the files that the game should start with. */
  async prepare() {
    const note = JSON.parse(localStorage.getItem(this.note) ?? "null") as { userId: string; synced: Synced } | null;
    const local = await readLocal(this.folder);
    const server = new Map(((await this.call("")).worlds as World[]).map((world) => [world.id, world.played_at]));
    const unsent = new Map<string, World>();

    // Somebody else may have played in this browser. Their worlds must not end up in this account.
    if (!note || note.userId === this.userId) {
      this.synced = note?.synced ?? {};
      for (const [id, world] of local.worlds) {
        const last = this.synced[id];
        if (last?.local === world.played_at) continue;
        const online = server.get(id);
        // Played on another computer since then: the latest one counts.
        if (online !== undefined && online !== last?.server && online > world.played_at) continue;
        await this.send(id, world).catch(() => unsent.set(id, world));
      }
      if (local.folder) {
        for (const [id, last] of Object.entries(this.synced)) {
          if (!local.worlds.has(id) && server.get(id) === last.server) await this.remove(id);
        }
      }
    }

    const ids = ((await this.call("")).worlds as World[]).map((world) => world.id);
    const worlds = new Map<string, World>(await Promise.all(ids.map(async (id) => [id, (await this.call(`/${id}`)) as World] as const)));
    this.synced = Object.fromEntries([...worlds].map(([id, world]) => [id, { local: world.played_at, server: world.played_at }]));
    for (const [id, world] of unsent) worlds.set(id, world);

    // The account is the truth from here on, so the game starts without old worlds.
    await clearLocal(this.folder);
    this.remember();
    return [...worlds].map(([id, world]) => ({ path: `${this.folder}/${id}.json`, data: new TextEncoder().encode(JSON.stringify(world)).buffer }));
  }

  /** Sends everything that has changed since last time. */
  async update() {
    if (this.busy) return;
    this.busy = true;
    try {
      const local = await readLocal(this.folder);
      // No folder means that the game has not saved yet or that the browser's storage was cleared, not that worlds were deleted.
      if (!local.folder) return;
      let problem: unknown;
      for (const id of Object.keys(this.synced)) {
        if (!local.worlds.has(id)) await this.remove(id).catch((error) => (problem = error));
      }
      for (const [id, world] of local.worlds) {
        if (this.synced[id]?.local !== world.played_at) await this.send(id, world).catch((error) => (problem = error));
      }
      if (problem) throw problem;
    } finally {
      this.busy = false;
    }
  }
}
