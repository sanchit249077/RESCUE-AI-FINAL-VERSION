import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
test("admin preview restores a draft across a fresh server without enabling delivery", async (t) => {
  const pass = randomUUID(),
    secret = randomUUID();
  const dir = await mkdtemp(tmpdir() + "/preview-check-");
  t.after(() => rm(dir, { recursive: true, force: true }));
  let archive;
  for (const i of [0, 1]) {
    const child = spawn(process.execPath, ["index.js"], {
      env: {
        ...process.env,
        PORT: "0",
        RESCUE_PREVIEW: "true",
        JWT_SECRET: secret,
        ADMIN_PASSWORD_HASH: bcrypt.hashSync(pass, 4),
        DATA_FILE: dir + "/" + i + ".json",
        UPLOAD_DIR: dir + "/" + i,
        ENABLE_ALERT_DELIVERY: "false",
        ENABLE_DEPARTMENT_EMAIL: "false",
      },
    });
    try {
      const [log] = await once(child.stdout, "data");
      const host =
        "http://127.0.0.1:" + String(log).match(/localhost:(\d+)/)[1] + "/api/";
      let token = "";
      async function request(path, body, status = 200) {
        const raw = typeof body === "string";
        const res = await fetch(host + path, {
          method: body ? "POST" : "GET",
          headers: {
            "Content-Type": raw ? "text/plain" : "application/json",
            Authorization: "Bearer " + token,
          },
          body: raw ? body : JSON.stringify(body),
        });
        assert.equal(res.status, status, path);
        return res.json();
      }
      await request("backup", undefined, 401);
      token = (
        await request("auth/login", {
          email: "admin@rescueai.local",
          password: pass,
        })
      ).access_token;
      if (i === 0) {
        await request(
          "entities/Alert",
          {
            title: "Test only",
            message: "No delivery",
            status: "draft",
            priority: "warning",
            channels: "app",
            language: "en",
            region: "Test",
          },
          201,
        );
        archive = (await request("backup")).archive;
      } else {
        await request("backup", "bad-file", 400);
        assert.equal((await request("backup", archive)).count, 1);
        assert.equal((await request("entities/Alert"))[0].status, "draft");
        await request("backup", archive, 409);
        await request("dispatch/approve", {}, 403);
      }
    } finally {
      child.kill();
      await once(child, "exit");
    }
  }
});
