import manifest from "./collection.json";
import type { PrivateSongId } from "./model";

export async function checksum(bytes: ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export function codeBytes(value: string) {
  // A full link can be pasted from Safari into a home-screen installation.
  // Never follow the pasted URL or send it to any server.
  const text = value
    .trim()
    .split(/#(?:sti\/)?songs\/add\//)
    .at(-1)!
    .replace(/[-\s]/g, "");
  if (!/^[\da-f]{32}$/i.test(text))
    throw Error("Paste your full private link or song code.");
  return new Uint8Array(
    text.match(/../g)!.map((pair) => Number.parseInt(pair, 16)),
  ).buffer;
}

async function derive(prefix: string, input: ArrayBuffer) {
  const tag = new TextEncoder().encode(prefix);
  const bytes = new Uint8Array(tag.length + input.byteLength);
  bytes.set(tag);
  bytes.set(new Uint8Array(input), tag.length);
  return (await crypto.subtle.digest("SHA-256", bytes)).slice(0, 16);
}
const importKey = (bits: ArrayBuffer) =>
  crypto.subtle.importKey("raw", bits, "AES-GCM", false, ["decrypt"]);

export async function collectionKey(input: string | ArrayBuffer) {
  const bits =
    typeof input === "string"
      ? codeBytes(input)
      : await derive("Pitch Story / collection 1\0", input);
  if ((await checksum(bits)) !== manifest.check)
    throw Error(
      "This code does not match your songs. Check the link and try again.",
    );
  return importKey(bits);
}

// A verified first chart grants access to the second song even after
// deleting it on purpose. Never use a public chart checksum as a key.
export async function companionKey(chart: ArrayBuffer) {
  return importKey(await derive("Pitch Story / companion 2\0", chart));
}

export async function unseal(
  id: PrivateSongId,
  bytes: ArrayBuffer,
  key: CryptoKey,
) {
  try {
    const plain = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: bytes.slice(0, 12),
        additionalData: new TextEncoder().encode(id),
      },
      key,
      bytes.slice(12),
    );
    if ((await checksum(plain)) === manifest.tracks[id].hash) return plain;
  } catch {
    // Includes truncated or substituted responses, even with HTTP 200.
  }
  throw Error("The song download was incomplete. Reconnect and try again.");
}

export async function download(id: PrivateSongId, key: CryptoKey) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 45000);
  let payload: ArrayBuffer;
  try {
    const res = await fetch(
      import.meta.env.BASE_URL + "songs/" + manifest.tracks[id].name,
      {
        signal: abort.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      },
    );
    if (!res.ok) throw Error();
    payload = await res.arrayBuffer();
  } catch {
    throw Error(
      "Connect to the internet to add your songs. You can sing offline once they’re saved.",
    );
  } finally {
    clearTimeout(timeout);
  }
  return unseal(id, payload, key);
}
