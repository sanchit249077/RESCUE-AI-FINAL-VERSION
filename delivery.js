import crypto from "node:crypto";
import * as webpush from "web-push";
import bcrypt from "bcryptjs";
import { departments } from "./departments.js";

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status, data: {} });
}
export function destinations(env) {
  const mail = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
  const sms = Boolean(
    env.TWILIO_ACCOUNT_SID &&
    env.TWILIO_AUTH_TOKEN &&
    env.TWILIO_FROM &&
    /^\+[1-9]\d{7,14}$/.test(env.ALERT_SMS_TO),
  );
  const push = Boolean(
    env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT,
  );
  const live = env.ENABLE_ALERT_DELIVERY === "true";
  const govt = live && env.ENABLE_DEPARTMENT_EMAIL === "true";
  return [
    ...departments
      .filter((d) => d.email)
      .map((d) => ({
        id: d.id,
        channel: "email",
        label: d.description,
        to: d.email,
        enabled: govt && mail,
      })),
    {
      id: "team-email",
      channel: "email",
      label: "Configured team email",
      to: env.ALERT_EMAIL_TO || "",
      enabled:
        live &&
        mail &&
        /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(env.ALERT_EMAIL_TO || "") &&
        !/@([\w-]+\.)*(gov|nic)\.in$/i.test(env.ALERT_EMAIL_TO),
    },
    {
      id: "team-sms",
      channel: "sms",
      label: "Configured team mobile",
      to: env.ALERT_SMS_TO || "",
      enabled: live && sms,
    },
    {
      id: "app",
      channel: "app",
      label: "In-app notice",
      to: "All approved workspace members",
      enabled: live,
    },
    {
      id: "push",
      channel: "web",
      label: "Browser push",
      to: "Your registered admin browser",
      enabled: live && push,
    },
  ];
}
export function validSubscription(s) {
  try {
    const u = new URL(s.endpoint);
    return (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      [
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
        "web.push.apple.com",
      ].includes(u.hostname) &&
      ["p256dh", "auth"].every(
        (k) =>
          typeof s.keys?.[k] === "string" && /^[\w-]{16,160}$/.test(s.keys[k]),
      )
    );
  } catch {
    return false;
  }
}
export async function transport(
  target,
  content,
  subscription,
  sendMail,
  env = process.env,
) {
  if (target.channel === "email") {
    const accepted = await sendMail({ to: target.to, ...content });
    check(accepted, "SMTP rejected the message", 502);
  } else if (target.channel === "sms") {
    const response = await fetch(
      "https://api.twilio.com/2010-04-01/Accounts/" +
        encodeURIComponent(env.TWILIO_ACCOUNT_SID) +
        "/Messages.json",
      {
        method: "POST",
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(
              env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN,
            ).toString("base64"),
        },
        body: new URLSearchParams({
          To: target.to,
          From: env.TWILIO_FROM,
          Body: content.subject + "\n" + content.text,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      },
    );
    check(
      response.ok && (await response.json()).sid,
      "SMS provider rejected the message",
      502,
    );
  } else if (target.channel === "web") {
    check(validSubscription(subscription), "Register this browser first");
    await webpush.sendNotification(subscription, JSON.stringify(content), {
      TTL: 300,
      timeout: 12000,
      vapidDetails: {
        subject: env.VAPID_SUBJECT,
        publicKey: env.VAPID_PUBLIC_KEY,
        privateKey: env.VAPID_PRIVATE_KEY,
      },
    });
  } else check(target.channel === "app", "Unsupported channel");
}
export function deliveryService({
  store,
  persist,
  env,
  send,
  clock = Date.now,
}) {
  const pending = new Map();
  const targets = () => destinations(env);
  function details(id, targetId) {
    const draft = store.alerts.find((a) => a.id === id && a.status === "draft");
    const target = targets().find((d) => d.id === targetId);
    check(draft && target, "Choose a saved draft and destination");
    check(
      draft.channels.split(",").includes(target.channel),
      "Select this channel when saving the draft",
    );
    check(
      !/[\r\n]/.test(draft.title) && draft.title.length <= 150,
      "Use a single-line title up to 150 characters",
    );
    const content = {
      subject: "[RescueAI] " + draft.title,
      text:
        "Region: " +
        draft.region +
        "\nPriority: " +
        draft.priority +
        "\n\n" +
        draft.message,
    };
    return { id, target, content };
  }
  function preview(id, targetId, session, subscription) {
    for (const [key, v] of pending)
      if (v.expires <= clock()) pending.delete(key);
    check(pending.size < 100, "Too many previews. Wait five minutes.", 429);
    const view = details(id, targetId);
    if (view.target.id === "push" && view.target.enabled)
      check(
        validSubscription(subscription),
        "Register your admin browser first.",
      );
    const nonce = crypto.randomUUID(),
      expires = clock() + 300000;
    pending.set(nonce, { view, session, subscription, expires });
    return { ...view, nonce, expires };
  }
  async function approve(nonce, session, confirmation) {
    const ticket = pending.get(nonce);
    check(
      ticket && ticket.session === session && ticket.expires > clock(),
      "Preview expired. Review again.",
      409,
    );
    check(
      confirmation === "APPROVE SEND",
      "Type APPROVE SEND to authorize this one message",
    );
    const { view, subscription } = ticket;
    const { id, target, content } = view;
    check(target.enabled, "Delivery disabled. Nothing sent.", 403);
    check(
      JSON.stringify(view) === JSON.stringify(details(id, target.id)),
      "Draft or destination changed. Review again.",
      409,
    );
    check(
      !store.dispatches.some((d) => d.id === id && d.destination === target.id),
      "Already attempted for this destination. Check the history.",
      409,
    );
    pending.delete(nonce);
    const audit = {
      id,
      destination: target.id,
      at: clock(),
      status: "Unconfirmed",
      ...(target.id === "app" ? { content } : {}),
    };
    store.dispatches.push(audit);
    await persist();
    try {
      await send(target, content, subscription);
      audit.status = target.id === "app" ? "Posted" : "Provider accepted";
    } catch {
      audit.status = "Failed or unknown";
    }
    await persist();
    return audit;
  }
  return { targets, preview, approve };
}
export function mountDelivery({
  app,
  auth,
  admin,
  store,
  persist,
  throttle,
  sendMail,
}) {
  const service = deliveryService({
    store,
    persist,
    env: process.env,
    send: (to, msg, sub) => transport(to, msg, sub, sendMail),
  });
  app.get("/api/notices", auth, (_req, res) =>
    res.json(
      store.dispatches
        .filter((d) => d.status === "Posted" && d.destination === "app")
        .slice(-30)
        .reverse(),
    ),
  );
  app.use("/api/dispatch", auth, (req, res, next) =>
    req.user === admin
      ? next()
      : res.status(403).json({ message: "Administrator required" }),
  );
  app.get("/api/dispatch", (_req, res) =>
    res.json({
      targets: service.targets(),
      history: store.dispatches.slice(-50).reverse(),
      pushKey: process.env.VAPID_PUBLIC_KEY || null,
    }),
  );
  app.post("/api/dispatch/preview", throttle(60), (req, res) => {
    const { id, target, subscription } = req.body || {};
    res.json(service.preview(id, target, req.sessionId, subscription));
  });
  app.post("/api/dispatch/approve", throttle(5), async (req, res) => {
    const { nonce, password, confirmation } = req.body || {};
    const session = req.sessionId,
      version = req.user.version;
    check(
      typeof password === "string" &&
        Buffer.byteLength(password) <= 72 &&
        (await bcrypt.compare(password, admin.password_hash)) &&
        admin.version === version,
      "Re-enter your admin password",
      403,
    );
    res.json(await service.approve(nonce, session, confirmation));
  });
}
