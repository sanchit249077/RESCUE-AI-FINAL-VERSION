import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
const adminPassword = randomUUID();
const adminHash = await bcrypt.hash(adminPassword, 4);
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { checkOutput } from "../validation.js";
test("AI output must match required types and ranges", () => {
  const schema = {
    properties: {
      confidence_percent: { type: "number" },
      actions: { type: "array" },
    },
  };
  assert.throws(() =>
    checkOutput({ confidence_percent: 500, actions: [] }, schema),
  );
  assert.throws(() =>
    checkOutput({ confidence_percent: 40, actions: [{}] }, schema),
  );
  assert.equal(
    checkOutput({ confidence_percent: 40, actions: ["Review"] }, schema)
      .confidence_percent,
    40,
  );
});
test("workspace integration", { timeout: 30000 }, async (t) => {
  const dir = await mkdtemp(tmpdir() + "/rescue-");
  const child = spawn(process.execPath, ["index.js"], {
    env: {
      ...process.env,
      ENABLE_ALERT_DELIVERY: "false",
      ENABLE_DEPARTMENT_EMAIL: "false",
      ADMIN_PASSWORD_HASH: adminHash,
      TEAM_EMAILS: "",
      NODE_ENV: "test",
      PORT: "0",
      DEMO_MODE: "true",
      DATA_FILE: dir + "/db",
      UPLOAD_DIR: dir + "/images",
      SMTP_HOST: "",
      SMTP_USER: "",
      GOOGLE_CLIENT_ID: "",
      OPENAI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
    await rm(dir, { recursive: true, force: true });
  });
  let logs = "";
  child.stdout.on("data", (chunk) => (logs += chunk));
  await once(child.stdout, "data");
  const host = "http://127.0.0.1:" + logs.match(/localhost:(\d+)/)[1];
  let token = "";
  async function api(path, body, status = 200, method = body ? "POST" : "GET") {
    const form = body instanceof FormData;
    const r = await fetch(host + "/api/" + path, {
      method,
      headers: {
        Authorization: "Bearer " + token,
        ...(form ? {} : { "Content-Type": "application/json" }),
      },
      body: form ? body : JSON.stringify(body),
    });
    const data = await r.json();
    assert.equal(r.status, status, path + " " + (data.message || ""));
    return data;
  }
  await api("auth/me", undefined, 401);
  assert.equal(
    (await api("public-settings")).public_settings.googleClientId,
    null,
  );
  await api("auth/google", { credential: "sample" }, 503);
  const email = "planner@example.org",
    password = "not-a-real-credential";
  await api("monitor", undefined, 401);
  await api("access", undefined, 401);
  await api("dispatch", undefined, 401);
  await api("auth/register", { email, password }, 403);
  const owner = "admin@rescueai.local";
  await api("auth/register", { email: owner, password }, 403);
  await api("auth/login", { email: owner, password: "wrong" }, 401);
  const admin = await api("auth/login", {
    email: owner,
    password: adminPassword,
  });
  assert.equal(admin.user.admin, true);
  token = admin.access_token;
  assert.ok((await api("dispatch")).targets.every((t) => !t.enabled));
  await api("access", { email, approve: true });
  await api("auth/register", { email, password });
  await api("auth/login", { email, password }, 403);
  const otpCode = logs.match(/code is (\d+)/)[1];
  token = (await api("auth/verify-otp", { email, otpCode })).access_token;
  await api("auth/verify-otp", { email, otpCode }, 400);
  await api("access", { email, approve: true }, 403);
  await api("dispatch", undefined, 403);
  await api("dispatch/approve", {}, 403);
  const first = token;
  token = admin.access_token;
  await api("access", { email, approve: false });
  token = first;
  await api("auth/me", undefined, 401);
  await api("monitor", undefined, 401);
  token = admin.access_token;
  await api("access", { email, approve: true });
  await api("auth/logout", {});
  await api("auth/me", undefined, 401);
  token = first;
  await api("auth/me", undefined, 401);
  token = (await api("auth/login", { email, password })).access_token;
  assert.deepEqual(await api("entities/Disaster"), []);
  const incident = {
    title: "Test",
    type: "flood",
    location_name: "Test",
    latitude: 0,
    longitude: 0,
    status: "pending",
    description: "Example",
  };
  const path = "entities/IncidentReport";
  await api(path, { ...incident, latitude: 100 }, 400);
  const row = await api(path, incident, 201);
  await api(path + "/" + row.id, { id: "changed" }, 400, "PATCH");
  await api(path + "/" + row.id, { status: "verified" }, 200, "PATCH");
  assert.equal((await api(path))[0].status, "verified");
  await api(
    "entities/Alert",
    {
      title: "Draft",
      priority: "info",
      message: "Test",
      channels: "app",
      language: "en",
      region: "Test",
      status: "sent",
    },
    400,
  );
  await api("integrations/llm", { prompt: "Test" }, 503);
  const form = new FormData();
  form.append("file", new Blob(["abc"]), "test.png");
  await api("integrations/upload-file", form, 400);
  form.set(
    "file",
    new Blob([
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    ]),
    "test.png",
  );
  const image = host + (await api("integrations/upload-file", form)).file_url;
  assert.equal((await fetch(image)).status, 401);
  assert.equal(
    (await fetch(image, { headers: { Authorization: "Bearer " + token } }))
      .status,
    200,
  );
  await api("auth/forgot-password", { email });
  const resetToken = logs.match(/token=(\w+)/)[1];
  const newPassword = password + "!";
  await api("auth/reset-password", { resetToken, newPassword });
  await api("auth/reset-password", { resetToken, newPassword }, 400);
  await api("auth/me", undefined, 401);
  token = (await api("auth/login", { email, password: newPassword }))
    .access_token;
  await api("auth/logout", {});
  await api("auth/me", undefined, 401);
  assert.equal(
    JSON.parse(await readFile(dir + "/db")).incidentReports.length,
    1,
  );
});
