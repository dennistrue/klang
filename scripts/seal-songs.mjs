// Inputs are the two private .pitchstory packages. Run outside of CI.
// The key file is written next to the first input, outside the checkout.
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const files = process.argv.slice(2);
if (
  files.length !== 2 ||
  files.some((f) => !relative(root, resolve(f)).startsWith(".." + sep))
) {
  throw Error(
    "Supply No-Surprises.pitchstory and Forrest-Gump.pitchstory from outside the repository.",
  );
}
const folder = resolve(root, "public/songs");
mkdirSync(folder, { recursive: true });
const tracks = files.map((f) => readFileSync(f));
const digest = (data) => createHash("sha256").update(data).digest("hex");
// Domain separation is important. The package checksum is public. A copy
// of the earlier private song, not its checksum, can unlock the new one.
const key = createHash("sha256")
  .update("Pitch Story / collection 1\0")
  .update(tracks[0])
  .digest()
  .subarray(0, 16);
const manifest = { check: digest(key), tracks: {} };
for (const [i, id] of ["no-surprises", "forrest-gump"].entries()) {
  const input = tracks[i];
  const { song, format } = JSON.parse(input);
  if (format !== "Pitch Story song 1" || song.id !== id)
    throw Error("Check package order or format.");
  const hash = digest(input);
  const name =
    id + "-" + hash.slice(0, 16) + "-" + manifest.check.slice(0, 8) + ".bin";
  const file = resolve(folder, name);
  if (!existsSync(file)) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-128-gcm", key, nonce);
    cipher.setAAD(Buffer.from(id));
    const output = Buffer.concat([
      nonce,
      cipher.update(input),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    writeFileSync(file, output);
  }
  manifest.tracks[id] = { hash, name };
}
writeFileSync(
  resolve(root, "src/songs/collection.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
writeFileSync(
  resolve(dirname(files[0]), "private.song-key"),
  key.toString("hex").match(/.{8}/g).join("-") + "\n",
  { mode: 0o600 },
);
console.log(
  "Sealed two tracks. Keep the key and both original packages private.",
);
