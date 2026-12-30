import test from "node:test";
import assert from "node:assert/strict";
import {
  deliveryService,
  destinations,
  validSubscription,
  transport,
} from "../delivery.js";

const valid = "APPROVE SEND";
function setup(env = {}, fail = false) {
  let time = 1;
  const store = {
    dispatches: [],
    alerts: [
      {
        id: "sample",
        title: "Exercise",
        region: "Test",
        priority: "info",
        channels: "email,sms,app,web",
        message: "Synthetic test only",
        status: "draft",
      },
    ],
  };
  const calls = [];
  const svc = deliveryService({
    store,
    env,
    persist: async () => {},
    clock: () => time,
    send: async (target, content) => {
      assert.equal(store.dispatches.length, 1);
      calls.push({ target, content });
      if (fail) throw Error("Offline");
    },
  });
  return { ...svc, store, calls, expire: () => (time += 310000) };
}
const smtp = {
  SMTP_HOST: "mail.invalid",
  SMTP_USER: "sender@example.invalid",
  SMTP_PASS: "test-only",
  ALERT_EMAIL_TO: "test@example.invalid",
};
test("delivery defaults to locked even with credentials and previews disclose only the chosen payload", async () => {
  const svc = setup(smtp);
  assert.ok(svc.targets().every((t) => !t.enabled));
  for (const target of svc.targets()) {
    const review = svc.preview("sample", target.id, "session");
    assert.deepEqual(Object.keys(review.content), ["subject", "text"]);
    await assert.rejects(
      svc.approve(review.nonce, "session", valid),
      /disabled/,
    );
  }
  assert.equal(svc.calls.length, 0);
  assert.equal(svc.store.dispatches.length, 0);
  assert.throws(() => svc.preview("sample", "erss", "session"));
  assert.throws(() => svc.preview("sample", "someone@example.org", "session"));
});
test("team opt-in leaves department delivery locked; expired, changed and wrong-session reviews fail", async () => {
  const svc = setup({ ...smtp, ENABLE_ALERT_DELIVERY: "true" });
  for (const target of ["ndma", "ndrf"])
    assert.equal(svc.targets().find((t) => t.id === target).enabled, false);
  const a = svc.preview("sample", "team-email", "session");
  await assert.rejects(svc.approve(a.nonce, "other", valid));
  await assert.rejects(svc.approve(a.nonce, "session", ""));
  svc.expire();
  await assert.rejects(svc.approve(a.nonce, "session", valid));
  const b = svc.preview("sample", "team-email", "session");
  svc.store.alerts[0].message = "Altered";
  await assert.rejects(svc.approve(b.nonce, "session", valid), /changed/);
  assert.equal(svc.calls.length, 0);
});
test("mock transport receives the reviewed content once even with concurrent separate approvals", async () => {
  const svc = setup({ ...smtp, ENABLE_ALERT_DELIVERY: "true" });
  const a = svc.preview("sample", "team-email", "session"),
    b = svc.preview("sample", "team-email", "session");
  const attempts = await Promise.allSettled(
    [a, a, b].map((v) => svc.approve(v.nonce, "session", valid)),
  );
  assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 1);
  assert.equal(svc.calls.length, 1);
  assert.deepEqual(svc.calls[0].content, a.content);
  assert.equal(svc.store.dispatches[0].status, "Provider accepted");
});
test("no silent retry when the provider outcome is unknown", async () => {
  const svc = setup({ ...smtp, ENABLE_ALERT_DELIVERY: "true" }, true);
  const a = svc.preview("sample", "team-email", "session");
  assert.equal(
    (await svc.approve(a.nonce, "session", valid)).status,
    "Failed or unknown",
  );
  await assert.rejects(
    svc.approve(
      svc.preview("sample", "team-email", "session").nonce,
      "session",
      valid,
    ),
  );
  assert.equal(svc.calls.length, 1);
});
test("only validated push endpoints and explicit destinations are accepted", () => {
  assert.equal(
    validSubscription({ endpoint: "https://example.invalid/" }),
    false,
  );
  assert.equal(
    destinations({
      ...smtp,
      ENABLE_ALERT_DELIVERY: "true",
      ALERT_EMAIL_TO: "test@gov.in",
    }).find((t) => t.id === "team-email").enabled,
    false,
  );
});
