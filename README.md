# RescueAI

A single-team planning prototype for recording disasters, reviewing incidents, tracking rescue reports and resources, drafting alerts, and exploring AI-assisted estimates. Use synthetic data for exercises. This app cannot contact emergency services or dispatch responders.

## Run locally

Use Node.js 24 and npm from the repository root.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173/register and create a test account. Use a password with at least 10 characters and at most 72 bytes. Without SMTP the six-digit code and password reset links appear in the API terminal. Keep the terminal private. The local server generates a new session secret on restart unless JWT_SECRET is set.

Use **Track a disaster** on Overview to start. For fictional sample events, copy env.example to .env and set DEMO_MODE=true before first launch with a new DATA_FILE. Keep exercise files separate from any other records. The dashboard shows the latest 50 records per category. Reload to refresh. The map loads tiles from OpenStreetMap, which receives the viewed area and your IP.

## Verify

```sh
npm test
npm run build
npm run test:browser
npm audit
```

The browser test needs Chromium at /usr/bin/chromium or CHROMIUM_PATH set to its executable. It uses a temporary database, blocks external HTTPS requests and exercises registration, incident review, rescue status, assignments, drafts, desktop and mobile layouts, and sign-out. Run npm start after building to serve everything from port 4000. For this mode set CLIENT_ORIGIN=http://127.0.0.1:4000 for local reset links.

## Integrations and limits

- Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and optionally SMTP_FROM for verification and password reset. Set SMTP_SECURE=true for implicit TLS. Alerts remain drafts. No SMS, push, email broadcast or web distribution service is connected.
- Optional OPENAI_API_KEY enables analysis and translation. Check the model choice and costs before use. AI requests may send descriptions, locations and uploaded images to OpenAI. Never submit sensitive data. Review outputs independently. Estimates do not verify reports, forecast hazards reliably or confirm road access.
- JPEG, PNG and WebP uploads are limited to 5 MB and checked by signature. The server stores images and JSON records on local disk. All authorized team members share visibility and editing permissions. No per-role access controls, image scanning or automatic retention policy are provided.

## Private staging

Build with docker build -t rescueai . and run behind HTTPS with a writable persistent volume mounted at /storage. Supply environment variables at runtime. Keep the service private, use one instance and back up both data and uploads. Use fresh storage to avoid older demo users and simulated results. Never commit credentials or copy the local example file into the image.

Production mode requires a random JWT_SECRET of at least 32 characters, comma-separated TEAM_EMAILS, an HTTPS CLIENT_ORIGIN, SMTP credentials and DEMO_MODE=false. Set CLIENT_ORIGIN to the external site origin without a trailing slash. Check /api/health after startup and test registration and password recovery with a permitted address. The API rate limits by connection IP. Review proxy settings before sharing a deployment.

Before operational use, arrange a privacy and security review, role-based access, audit history, managed storage with recovery testing, reliable message delivery with receipts, and independent validation by response professionals.

## Optional Google sign-in

Set GOOGLE_CLIENT_ID to your Google web application client ID and add the exact frontend origin to the authorized JavaScript origins in Google Cloud. Restart the server. With no client ID the login and registration screens use email only. No Google client secret belongs in the browser.

The Google flow accepts verified Gmail and Google Workspace accounts and enforces the same production team list. Existing email accounts keep their original sign-in method. Google accounts are identified by their Google subject ID. Credentials and accounts from Base44 are not imported.
