import raw from "./silent-night.json";
import scots from "./auld-lang-syne.json";
import {
  privateSongs,
  type PrivateSongId,
  type Song,
  type SongFile,
  type SongId,
} from "./model";
import manifest from "./collection.json";
import { checksum, collectionKey, companionKey, download } from "./collection";

const samples =
  " Piano samples from Salamander Grand Piano by Alexander Holm, CC BY 3.0, trimmed and tuned.";

const silent: SongFile = {
  song: { ...raw, id: "silent-night" } satisfies Song,
  credits:
    "Music by Franz Xaver Gruber (1818) after Joseph Mohr. English words by John Freeman Young (1859). Practice arrangement for Pitch Story." +
    samples,
};

const auld: SongFile = {
  song: { ...scots, id: "auld-lang-syne" } satisfies Song,
  credits:
    "Traditional Scottish tune. Words after Robert Burns (1788). New practice arrangement for Pitch Story." +
    samples,
};

const credits: Record<PrivateSongId, string> = {
  "no-surprises":
    "No Surprises · Radiohead. Song by Colin Greenwood, Jonny Greenwood, Ed O’Brien, Philip Selway and Thom Yorke. Unofficial practice arrangement for piano and one voice. No original recording is included.",
  "forrest-gump":
    "Forrest Gump · Frank Ocean · channel ORANGE (2012). Unofficial practice arrangement for piano and one voice. Runs and outro are simplified. Speech, background vocals and whistling are omitted. No original recording is included.",
};

// Both editions have pinned digests. A previously unlocked archive can
// supply the same chart offline. Its old instrument bank never reaches audio.
async function chartBytes(data: ArrayBuffer, id: PrivateSongId) {
  const entry = manifest.tracks[id],
    hash = await checksum(data);
  if (hash === entry.hash) return data;
  if (hash === entry.legacyHash) {
    const { song } = JSON.parse(new TextDecoder().decode(data));
    const compact = new TextEncoder().encode(
      JSON.stringify({ ...song, version: 2 }),
    ).buffer;
    if ((await checksum(compact)) === entry.hash) return compact;
  }
  throw Error(
    id === "no-surprises"
      ? "Choose the original No-Surprises.pitchstory file. Your other songs and scores are unchanged."
      : "This copy is incomplete. Unlock your songs again to restore it.",
  );
}
export async function readPackage(
  data: ArrayBuffer,
  id: PrivateSongId = "no-surprises",
): Promise<SongFile> {
  const chart = await chartBytes(data, id);
  const song: Song = JSON.parse(new TextDecoder().decode(chart));
  return { song, credits: credits[id] + samples };
}

// Keep the original database and store so existing home-screen installs upgrade in place.
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("pitch-story.songs", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onerror = () => reject(req.error);
    req.onblocked = () =>
      reject(Error("Close other Pitch Story tabs and try again."));
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
  });
}
async function storage<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  let db: IDBDatabase | undefined;
  try {
    db = await database();
    const tx = db.transaction("files", mode);
    return await new Promise<T>((resolve, reject) => {
      tx.onabort = () => reject(tx.error);
      try {
        const req = run(tx.objectStore("files"));
        tx.oncomplete = () => resolve(req.result);
      } catch (err) {
        tx.abort();
        reject(err);
      }
    });
  } catch {
    throw Error(
      mode === "readonly"
        ? "Device storage is unavailable. Try opening the app in Safari."
        : "Your songs could not be saved. Check free space and open Pitch Story outside private browsing.",
    );
  } finally {
    db?.close();
  }
}

const stored = (id: PrivateSongId): Promise<ArrayBuffer | undefined> =>
  storage("readonly", (s) => s.get(id));
const added = "private-collection-v1";

export async function inventory() {
  const keys = await storage("readonly", (s) => s.getAllKeys());
  return {
    songs: privateSongs.filter((id) => keys.includes(id)),
    upgrade:
      keys.includes("no-surprises") &&
      !keys.includes("forrest-gump") &&
      !keys.includes(added),
  };
}

// Wait until all requested tracks authenticate before writing any of them.
// An interrupted upgrade leaves the old song and its scores usable.
let upgrading: Promise<void> | undefined;
export function unlockSongs(code?: string) {
  // Opening the card while the book is adding the new song reuses that request.
  if (code !== undefined) return addCollection(code);
  return (upgrading ??= addCollection().finally(() => {
    upgrading = undefined;
  }));
}
async function installedChart(id: PrivateSongId) {
  const bytes = await stored(id);
  if (bytes instanceof ArrayBuffer)
    return chartBytes(bytes, id).catch(() => undefined);
}
async function addCollection(code?: string) {
  const key = code === undefined ? undefined : await collectionKey(code);
  const [first, second] = await Promise.all([
    installedChart("no-surprises"),
    installedChart("forrest-gump"),
  ]);
  if (first && second) return;
  if (!first && !key) throw Error("Paste your private song code to continue.");
  const ns = first ?? (await download("no-surprises", key!));
  const fg = second ?? (await download("forrest-gump", await companionKey(ns)));
  await storage("readwrite", (s) => {
    if (!first) s.put(ns, "no-surprises");
    if (!second) s.put(fg, "forrest-gump");
    return s.put(true, added);
  });
}

export async function removeSong(id: PrivateSongId) {
  await storage("readwrite", (s) => {
    // Explicit removal must never trigger automatic reinstallation on reload.
    s.put(true, added);
    return s.delete(id);
  });
}

// Older copies still work offline, even if the second song cannot download yet.
export async function installSong(selected: File) {
  if (selected.size > 8 * 1024 * 1024)
    throw Error("Choose the No-Surprises.pitchstory file, not a recording.");
  const bytes = await chartBytes(await selected.arrayBuffer(), "no-surprises");
  const pack = await readPackage(bytes);
  await storage("readwrite", (s) => s.put(bytes, "no-surprises"));
  return pack;
}
export async function getSong(id: SongId): Promise<SongFile | null> {
  if (id === "silent-night") return silent;
  if (id === "auld-lang-syne") return auld;
  const data = await stored(id);
  return data instanceof ArrayBuffer ? readPackage(data, id) : null;
}
