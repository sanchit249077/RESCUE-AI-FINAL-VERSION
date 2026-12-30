import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { readFile, writeFile, chmod } from "node:fs/promises";

const hidden = new Writable({
  write(chunk, encoding, done) {
    done();
  },
});
const terminal = createInterface({
  input: process.stdin,
  output: hidden,
  terminal: true,
});
async function prompt(label) {
  process.stderr.write(label);
  const answer = await terminal.question("");
  process.stderr.write("\n");
  return answer;
}
try {
  const password = await prompt("New admin password (hidden): ");
  if (password.length < 8 || Buffer.byteLength(password) > 72)
    throw Error("Use at least 8 characters and at most 72 bytes.");
  if (password !== (await prompt("Confirm password (hidden): ")))
    throw Error("Passwords did not match.");
  const hash = await bcrypt.hash(password, 12);
  const existing = await readFile(".env", "utf8").catch((e) => {
    if (e.code === "ENOENT") return "";
    throw e;
  });
  const setting = "ADMIN_PASSWORD_HASH=" + hash;
  const pattern = /^\s*(?:export\s+)?ADMIN_PASSWORD_HASH\s*=.*$/gm;
  const updated = pattern.test(existing)
    ? existing.replace(pattern, () => setting)
    : existing + "\n" + setting + "\n";
  await writeFile(".env", updated, { mode: 0o600 });
  await chmod(".env", 0o600);
  console.log("Admin password saved locally. Restart the API to apply it.");
} finally {
  terminal.close();
}
