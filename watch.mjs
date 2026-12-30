// Local-only public data collector. No login, app records, hosting pings or dispatch.
import { createMonitor } from "./hazardFeeds.js";
import { mkdir, writeFile, rename, readdir, unlink } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
const monitor = createMonitor(),
  dir = "data/public-history";
await mkdir(dir, { recursive: true });
do {
  const data = await monitor();
  const date = new Date(data.checked).toISOString();
  console.log(date, data.feeds.map((f) => f.name + " " + f.status).join(", "));
  if (data.feeds.some((f) => f.status === "ok")) {
    const file = dir + "/" + date.slice(0, 10) + ".json";
    await writeFile(file + ".tmp", JSON.stringify(data), { mode: 0o600 });
    await rename(file + ".tmp", file);
    for (const name of await readdir(dir)) {
      if (
        /^\d{4}-\d\d-\d\d\.json$/.test(name) &&
        Date.parse(name.slice(0, 10)) < data.checked - 30 * 86400000
      )
        await unlink(dir + "/" + name);
    }
    console.log(
      data.events.filter((e) => !e.stale).length,
      "fresh reports ·",
      file,
    );
  }
  if (process.argv.includes("--once")) break;
  await wait(300000);
} while (true);
