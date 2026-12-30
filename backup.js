import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
const max = 12 * 1024 * 1024;
function check(ok) {
  if (!ok) throw Error("Invalid backup");
}
export function archives(secret, dir) {
  const key = crypto.hkdfSync(
    "sha256",
    secret,
    "rescueai",
    "preview-archive-v1",
    32,
  );
  function references(records) {
    const refs = new Set();
    for (const row of records.IncidentReport)
      if (row.image_url) {
        check(/^\/uploads\/[a-z0-9-]+\.(png|jpg|webp)$/i.test(row.image_url));
        refs.add(row.image_url.slice(9));
      }
    return refs;
  }
  async function save(records) {
    const snapshot = structuredClone(records),
      images = {};
    let size = Buffer.byteLength(JSON.stringify(snapshot));
    check(size < max);
    for (const name of references(snapshot)) {
      const bytes = await fs.readFile(path.join(dir, name));
      size += Math.ceil(bytes.length / 3) * 4 + 100;
      check(size < max);
      images[name] = bytes.toString("base64");
    }
    const iv = crypto.randomBytes(12),
      cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const out = Buffer.concat([
      iv,
      cipher.update(JSON.stringify({ records: snapshot, images })),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    return out.toString("base64");
  }
  function read(text) {
    check(typeof text === "string" && text.length < 17 * 1024 * 1024);
    const bytes = Buffer.from(text, "base64");
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      bytes.subarray(0, 12),
    );
    decipher.setAuthTag(bytes.subarray(-16));
    const { records, images } = JSON.parse(
      Buffer.concat([
        decipher.update(bytes.subarray(12, -16)),
        decipher.final(),
      ]).toString(),
    );
    for (const name of references(records))
      check(typeof images[name] === "string");
    return { records, images };
  }
  async function restoreImages({ records, images }) {
    for (const name of references(records)) {
      const file = path.join(dir, name),
        bytes = Buffer.from(images[name], "base64");
      try {
        await fs.writeFile(file, bytes, { flag: "wx", mode: 0o600 });
      } catch (err) {
        if (err.code !== "EEXIST" || !(await fs.readFile(file)).equals(bytes))
          throw err;
      }
    }
  }
  return { save, read, restoreImages };
}
