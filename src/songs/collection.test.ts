import { readFileSync } from "node:fs";
import { describe, it, expect, vi, afterEach } from "vitest";
import { privateSongs } from "./model";
import { readPackage } from "./catalogue";
import manifest from "./collection.json";
import {
  checksum,
  codeBytes,
  collectionKey,
  companionKey,
  download,
  unseal,
} from "./collection";

const input = new TextEncoder();
const encode = (value: string) => input.encode(value);
const previous = structuredClone(manifest);
afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(manifest, structuredClone(previous));
});

// This synthetic collection exercises the real code path. No access code,
// musical data or private song package is needed in CI.
async function fixture() {
  const legacy = encode("test-only offline package");
  const bytes = (
    await crypto.subtle.digest(
      "SHA-256",
      encode("Pitch Story / collection 1\0test-only offline package"),
    )
  ).slice(0, 16);
  const code = Buffer.from(bytes).toString("hex").match(/.{8}/g)!.join("-");
  manifest.check = await checksum(bytes);
  const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [
    "encrypt",
  ]);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const payload = encode("synthetic arrangement");
  const id = "forrest-gump";
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce, additionalData: encode(id) },
    key,
    payload,
  );
  const envelope = new Uint8Array(nonce.byteLength + cipher.byteLength);
  envelope.set(nonce);
  envelope.set(new Uint8Array(cipher), nonce.byteLength);
  manifest.tracks[id].hash = await checksum(payload.buffer);
  return {
    id,
    legacy: legacy.buffer,
    bytes,
    code,
    envelope: envelope.buffer,
    payload: payload.buffer,
  } as const;
}

describe("Private songs on this device", () => {
  it("only accepts verified old song files and leaves their band recordings behind", async () => {
    for (const id of privateSongs) {
      const song = { id, version: 1, lines: [{ id: 0 }] };
      const old = encode(JSON.stringify({ song, bank: { values: "unused" } }));
      const current = { ...song, version: 2 };
      const bytes = encode(JSON.stringify(current)).buffer;
      const track = manifest.tracks[id];
      track.legacyHash = await checksum(old.buffer);
      track.hash = await checksum(bytes);

      const migrated = await readPackage(old.buffer, id);
      expect(migrated.song).toEqual(current);
      expect(migrated).not.toHaveProperty("bank");
      expect(migrated).toEqual(await readPackage(bytes, id));

      // If either checksum disagrees, even a valid JSON file must not load.
      track.hash = previous.tracks[id].hash;
      await expect(readPackage(old.buffer, id)).rejects.toThrow();
      track.hash = await checksum(bytes);
      old[old.length - 4] ^= 1;
      await expect(readPackage(old.buffer, id)).rejects.toThrow();
    }
  });

  it("ships two distinct encrypted archives with the public catalog", () => {
    expect(
      new Set(privateSongs.map((id) => manifest.tracks[id].name)).size,
    ).toBe(2);
    for (const id of privateSongs) {
      const track = manifest.tracks[id];
      expect(track.name).toEqual(
        id +
          "-" +
          track.hash.slice(0, 16) +
          "-" +
          (id === "no-surprises"
            ? manifest.check
            : manifest.tracks["no-surprises"].hash
          ).slice(0, 8) +
          ".bin",
      );
      const archive = readFileSync("public/songs/" + track.name);
      expect(archive.length).toBeGreaterThan(1000);
      expect(archive.length).toBeLessThan(50000);
      expect(track.legacyHash).not.toBe(track.hash);
      expect(archive.includes("Pitch Story song 1")).toBe(false);
      expect(archive.includes('"mp3":')).toBe(false);
    }
  });
  it("accepts a pasted code, a private link or the original installed package", async () => {
    const { code, bytes, legacy, id, payload, envelope } = await fixture();
    expect(codeBytes(" " + code.toUpperCase() + " ")).toEqual(bytes);
    const link = "https://example.test/klang/#sti/songs/add/" + code;
    expect(codeBytes(link)).toEqual(bytes);
    for (const item of [code, link, legacy]) {
      const key = await collectionKey(item);
      expect(key.extractable).toBe(false);
      expect(await unseal(id, envelope, key)).toEqual(payload);
    }
  });
  it("opens a companion chart only with the actual prior chart, never its public hash", async () => {
    const { id, legacy, payload } = await fixture();
    const prefix = "Pitch Story / companion 2\0";
    const raw = await crypto.subtle.digest(
      "SHA-256",
      encode(prefix + new TextDecoder().decode(legacy)),
    );
    const seal = await crypto.subtle.importKey(
      "raw",
      raw.slice(0, 16),
      "AES-GCM",
      false,
      ["encrypt"],
    );
    const nonce = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce, additionalData: encode(id) },
      seal,
      payload,
    );
    const envelope = new Uint8Array(12 + cipher.byteLength);
    envelope.set(nonce);
    envelope.set(new Uint8Array(cipher), 12);
    const key = await companionKey(legacy);
    expect(key.extractable).toBe(false);
    expect(await unseal(id, envelope.buffer, key)).toEqual(payload);
    await expect(
      unseal(
        id,
        envelope.buffer,
        await companionKey(encode(await checksum(legacy)).buffer),
      ),
    ).rejects.toThrow("incomplete");
  });
  it("rejects a wrong code locally and never treats the public package checksum as a key", async () => {
    const { legacy } = await fixture();
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    await expect(collectionKey("not a code")).rejects.toThrow(
      "full private link",
    );
    await expect(collectionKey("0".repeat(32))).rejects.toThrow(
      "does not match",
    );
    await expect(
      collectionKey((await checksum(legacy)).slice(0, 32)),
    ).rejects.toThrow("does not match");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("rejects a changed archive, an incomplete response, or swapped song IDs", async () => {
    const { id, code, envelope } = await fixture(),
      key = await collectionKey(code);
    const altered = envelope.slice(0);
    new Uint8Array(altered)[13] ^= 1;
    await expect(unseal(id, altered, key)).rejects.toThrow("incomplete");
    await expect(unseal(id, envelope.slice(0, -1), key)).rejects.toThrow(
      "incomplete",
    );
    await expect(unseal("no-surprises", envelope, key)).rejects.toThrow(
      "incomplete",
    );
    manifest.tracks[id].hash = "0".repeat(64);
    await expect(unseal(id, envelope, key)).rejects.toThrow("incomplete");
  });
  it("only requests the fixed asset without the link or credentials and recovers after a failed download", async () => {
    const { id, code, payload, envelope } = await fixture();
    const key = await collectionKey(code);
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(new Response(envelope));
    vi.stubGlobal("fetch", fetcher);
    await expect(download(id, key)).rejects.toThrow("Connect to the internet");
    expect(await download(id, key)).toEqual(payload);
    for (const [url, options] of fetcher.mock.calls) {
      expect(url).toBe(
        import.meta.env.BASE_URL + "songs/" + manifest.tracks[id].name,
      );
      expect(url).not.toContain(code);
      expect(options).toMatchObject({
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      });
    }
  });
});
