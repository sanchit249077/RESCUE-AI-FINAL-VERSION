import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
const adminPassword = randomUUID();
const adminHash = await bcrypt.hash(adminPassword, 4);
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { once } from "node:events";
import assert from "node:assert/strict";
const dir = await mkdtemp(tmpdir() + "/rescue-ui-");
import { createServer } from "node:http";
const mock = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const result = body.includes("visible_evidence")
    ? {
        visible_evidence: ["Image test evidence"],
        limitations: "Test only",
        field_checks: ["Test check"],
      }
    : body.includes("verification_notes")
      ? {
          assessed_severity: "unknown",
          verification_notes: "Review test",
          checks: ["Test only"],
        }
      : body.includes("ai_priority")
        ? {
            ai_priority: 45,
            estimated_urgency: "Test",
            ai_recommendation: "Test priority",
          }
        : { summary: "Test summary", limitations: "Test", checks: ["Test"] };
  res.setHeader("Content-Type", "application/json");
  res.end(
    JSON.stringify({
      choices: [
        { message: { role: "assistant", content: JSON.stringify(result) } },
      ],
    }),
  );
});
mock.listen(0, "127.0.0.1");
await once(mock, "listening");
const server = spawn(process.execPath, ["index.js"], {
  env: {
    ...process.env,
    ENABLE_ALERT_DELIVERY: "false",
    ENABLE_DEPARTMENT_EMAIL: "false",
    ADMIN_PASSWORD_HASH: adminHash,
    TEAM_EMAILS: "",
    PORT: "0",
    NODE_ENV: "test",
    DATA_FILE: dir + "/db",
    UPLOAD_DIR: dir + "/images",
    SMTP_USER: "",
    SMTP_HOST: "",
    GOOGLE_CLIENT_ID: "",
    OPENAI_API_KEY: "mock-only",
    OPENAI_BASE_URL: "http://127.0.0.1:" + mock.address().port + "/v1",
  },
});
let log = "";
server.stdout.on("data", (b) => (log += b));
await once(server.stdout, "data");
const url = "http://127.0.0.1:" + log.match(/localhost:(\d+)/)[1];
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await page.route("https://**/*", (r) => r.abort());
  const time = Date.now();
  const sample = {
    feeds: ["USGS", "GDACS", "Open-Meteo"].map((name) => ({
      name,
      status: name === "Open-Meteo" ? "unavailable" : "ok",
      at: time,
    })),
    events: [
      {
        id: "test",
        source: "USGS",
        type: "Earthquake",
        name: "Test earthquake",
        time,
        latitude: 26,
        longitude: 92,
        status: "Reviewed",
        url: "https://earthquake.usgs.gov/",
        location_name: "Test area",
      },
    ],
    weather: [],
    observations: [],
    checked: time,
  };
  if (process.env.LIVE_FEEDS !== "1")
    await page.route("**/api/monitor", (r) => r.fulfill({ json: sample }));
  await page.goto(url + "/monitor");
  await page.waitForURL("**/login?returnTo=*");
  await page.fill("#email", "admin@rescueai.local");
  await page.fill("#password", adminPassword);
  await page.click("button[type=submit]");
  await page.waitForURL(url + "/monitor");
  await page.getByRole("link", { name: "Access", exact: true }).waitFor();
  await page.goto(url + "/access");
  await page.getByLabel("Team email").fill("test@example.org");
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByText("test@example.org", { exact: true }).waitFor();
  if (process.env.LIVE_FEEDS === "1") {
    await page.goto(url + "/monitor");
    await page
      .getByRole("main")
      .getByText("Feeds connected")
      .waitFor({ timeout: 25000 });
    await page.getByLabel("Map region").selectOption("World");
    await page.locator("article a").first().waitFor();
    const liveCount = await page.locator("article").count();
    const pending = page.waitForEvent("download");
    await page.getByText("Download public data (JSON)").click();
    const snapshot = JSON.parse(
      await readFile(await (await pending).path(), "utf8"),
    );
    assert.equal(snapshot.events.length, liveCount);
    assert.ok(snapshot.observations.length > 0);
    assert.ok(!("users" in snapshot));
    console.log(
      "Live reports",
      liveCount,
      "Observations",
      snapshot.observations.length,
      "Forecasts",
      snapshot.weather.length,
    );
    console.log(snapshot.feeds);
    await page.locator("summary").first().click();
    await page
      .getByText(snapshot.observations[0].report, { exact: true })
      .waitFor();
    await page.setViewportSize({ width: 390, height: 850 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      390,
    );

    await page.getByText("Guwahati", { exact: true }).waitFor();
  }
  if (process.env.LIVE_FEEDS === "1")
    await page.route("**/api/monitor", (r) => r.fulfill({ json: sample }));
  await page.goto(url + "/alerts");
  await page.getByPlaceholder("e.g. Evacuation").fill("Practice preview");
  await page.getByPlaceholder("Alert message").fill("Synthetic only");
  await page.getByPlaceholder("e.g. Mumbai").fill("Exercise");
  await page.getByRole("button", { name: /^email$/i }).click();
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByLabel("Draft for review").selectOption({ index: 1 });
  await page.getByLabel("Exact destination").selectOption("ndma");
  await page.getByRole("button", { name: "Preview only" }).click();
  await page.getByText("Locked · Nothing sent").waitFor();
  assert.equal(await page.getByText("Approve and send once").count(), 0);
  await page.goto(url + "/predictions");
  await page.getByRole("button", { name: "Earthquake", exact: true }).click();
  await page.getByText("Check seismic reports").click();
  await page.getByText("Recent reports within 250 km").waitFor();
  await page.goto(url + "/damage-assessment");
  const image = {
    name: "example.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    ),
  };
  await page.locator("input[type=file]").first().setInputFiles(image);
  await page.getByLabel("Earlier image").setInputFiles(image);
  await page.getByText(/0.0% of sampled pixels/).waitFor();
  await page.getByText("Run AI Damage Analysis").click();
  await page.getByText("Image test evidence").waitFor();
  for (const width of [1363, 390]) {
    await page.setViewportSize({ width, height: 936 });
    await page.goto(url + "/monitor");
    await page.getByText("Test earthquake", { exact: true }).click();
    await page.locator(".leaflet-popup").waitFor();
    await page.getByLabel("Event type").selectOption("Flood");
    await page.getByText(/No matching reports/).waitFor();
    await page.getByText(/Forecast unavailable/).waitFor();
    assert.equal(await page.locator("summary").count(), 0);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );

    await page.setViewportSize({ width, height: 936 });
    await page.goto(url + "/login");
    await page.getByText("Welcome back").waitFor();
    await page.getByText("Forgot password?").click();
    await page.getByText("Send reset link").waitFor();
    await page.getByText("Back to log in").click();
    await page.getByText("Create one").click();
    await page.getByText("Create your account").waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.evaluate(() => localStorage.clear());
  await page.fill("#email", "test@example.org");
  for (const selector of ["#password", "#confirm"])
    await page.fill(selector, "example-password");
  await page.click("button[type=submit]");
  await page.waitForSelector("input[data-input-otp]");
  await page.fill("input[data-input-otp]", log.match(/code is (\d+)/)[1]);
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await page.waitForSelector(".leaflet-container");
  await page.getByText("Track a disaster", { exact: true }).click();
  for (const [name, value] of Object.entries({
    name: "Practice scenario",
    type: "flood",
    location_name: "Example",
    latitude: "28",
    longitude: "77",
    affected_population: "200",
    risk_score: "20",
  }))
    await page.fill("[name=" + name + "]", value);
  await page.click("form button");
  await page.getByText("Practice scenario", { exact: true }).first().waitFor();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const fill = async (entries) => {
    for (const [key, value] of Object.entries(entries))
      await page.getByPlaceholder(key).fill(value);
  };
  const coords = {
    "Location name": "Exercise area",
    Latitude: "25",
    Longitude: "76",
  };
  await page.goto(url + "/incidents");
  await click("New Report");
  await fill({
    ...coords,
    Title: "Exercise report",
    "Describe the incident": "Test only",
  });
  await click("Submit Report");
  await click("AI review");
  await page
    .getByText(/Review test/)
    .first()
    .waitFor();
  await click("Mark verified");
  await page.getByText("verified", { exact: true }).waitFor();
  await page.goto(url + "/victims");
  await click("Report Victim");
  await fill({ ...coords, "Describe the situation": "Example group" });
  await click("Submit Report");
  await click("AI Prioritize");
  await page
    .getByText(/Test priority/)
    .first()
    .waitFor();
  await click("Start Rescue");
  await click("Mark Rescued");
  await page.getByText("rescued", { exact: true }).first().waitFor();
  await page.goto(url + "/resources");
  await click("Add Resource");
  await fill({ ...coords, "Resource name": "Training vehicle" });
  await click("Register Resource");
  await click("Assign");
  await click("Mark deployed");
  await click("Release resource");
  await page
    .getByRole("button", { name: "Assign", exact: true })
    .first()
    .waitFor();
  await page.goto(url + "/alerts");
  await fill({
    "e.g. Evacuation": "Exercise draft",
    "Alert message": "Example only",
    "e.g. Mumbai": "Exercise area",
  });
  await click("Save draft");
  await page.getByText("Exercise draft", { exact: true }).waitFor();
  await page.goto(url + "/analytics");
  await page.getByText("Reports by hazard").waitFor();
  await page.getByLabel("Analytics region").selectOption("Northeast");
  await page.getByText("Earthquake", { exact: true }).waitFor();
  await click("Generate AI Insights");
  await page
    .getByText(/Test summary/)
    .first()
    .waitFor();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of [
      "/",
      "/incidents",
      "/resources",
      "/victims",
      "/alerts",
      "/analytics",
      "/predictions",
      "/damage-assessment",
    ]) {
      await page.goto(url + path, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("h1");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      console.log(width, path, overflow);
      if (overflow > 1) errors.push(path + " overflows at " + width);
    }
  }
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForSelector("#password");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.kill();
  mock.close();
  await rm(dir, { recursive: true, force: true });
}
