import raw from "./silent-night.json";
import samples from "./audio.json";
import scots from "./auld-lang-syne.json";
import type { Song, SongFile, SongId } from "./model";

const silent: SongFile = {
  song: { ...raw, id: "silent-night" } satisfies Song,
  bank: samples,
  credits:
    "Music by Franz Xaver Gruber (1818) after Joseph Mohr. English words by John Freeman Young (1859). Practice arrangement for Pitch Story. Piano samples from Salamander Grand Piano by Alexander Holm, CC BY 3.0, trimmed and tuned.",
};

const auld: SongFile = {
  song: { ...scots, id: "auld-lang-syne" } satisfies Song,
  bank: samples,
  credits:
    "Traditional Scottish tune. Words after Robert Burns (1788). New practice arrangement for Pitch Story. Piano samples from Salamander Grand Piano by Alexander Holm, CC BY 3.0, trimmed and tuned.",
};

// An exact, versioned data file keeps the private arrangement on this device.
// Never execute a file, load embedded URLs, or parse markup supplied by a user.
const PRIVATE_DIGEST =
  "e71f173081ae4e0c5b5a15c181177c09a33ae2eb9d8be684fb3785049b8fee29";
export async function readPackage(data: ArrayBuffer): Promise<SongFile> {
  const bytes = await crypto.subtle.digest("SHA-256", data);
  const digest = Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  if (digest !== PRIVATE_DIGEST)
    throw new Error(
      "Choose the original No-Surprises.pitchstory file. Your other songs and scores are unchanged.",
    );
  const pack: SongFile = JSON.parse(new TextDecoder().decode(data));
  return { ...pack, bank: { ...samples, ...pack.bank } };
}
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
async function file(
  action: "load" | "save" | "exists" | "remove",
  data?: ArrayBuffer,
) {
  const db = await database();
  try {
    return await new Promise<ArrayBuffer | undefined | number>(
      (resolve, reject) => {
        const tx = db.transaction(
          "files",
          action === "load" || action === "exists" ? "readonly" : "readwrite",
        );
        const store = tx.objectStore("files"),
          key = "no-surprises";
        const request =
          action === "save"
            ? store.put(data, key)
            : action === "remove"
              ? store.delete(key)
              : action === "exists"
                ? store.count(key)
                : store.get(key);
        tx.onabort = () =>
          reject(tx.error ?? Error("Device storage was unavailable."));
        tx.oncomplete = () => resolve(request.result);
      },
    );
  } finally {
    db.close();
  }
}
export const installed = async () => !!(await file("exists"));
export const removeSong = async () => {
  await file("remove");
};
export async function installSong(selected: File) {
  if (selected.size > 8 * 1024 * 1024)
    throw Error("Choose the No-Surprises.pitchstory file, not a recording.");
  const bytes = await selected.arrayBuffer();
  const pack = await readPackage(bytes);
  try {
    await file("save", bytes);
  } catch {
    throw Error(
      "This device could not save the song. Check storage and open Pitch Story outside private browsing.",
    );
  }
  return pack;
}
export async function getSong(id: SongId): Promise<SongFile | null> {
  if (id === "silent-night") return silent;
  if (id === "auld-lang-syne") return auld;
  const data = await file("load");
  return data instanceof ArrayBuffer ? readPackage(data) : null;
}
