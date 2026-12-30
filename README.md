# RescueAI

A single-team planning prototype for recording disasters, reviewing incidents, tracking rescue reports and resources, drafting alerts, and exploring AI-assisted estimates. Use synthetic data for exercises. This app cannot contact emergency services or dispatch responders.

## Open the disaster monitor

Run the local commands below, then visit [the public monitor](http://127.0.0.1:5173/monitor). It needs internet access, no sign-in and no AI key. The signed-in dashboard also shows the monitor above your separate team records. Only public feed data is returned by GET /api/monitor.

- [USGS](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) supplies M2.5+ earthquake reports by occurrence time. Preliminary reports can change. The app does not forecast earthquakes.
- [Global Disaster Awareness and Coordination System (GDACS)](https://www.gdacs.org/) supplies other hazard reports by modification time, including floods, tropical cyclones, wildfires, droughts and volcanoes when present. The latest source list can be incomplete. The app excludes GDACS earthquakes to avoid double counting. Records are deduplicated by source, type and event ID.
- [NOAA Aviation Weather Center](https://aviationweather.gov/data/api/) supplies METAR observations from airports serving Guwahati, Shillong, Agartala, Imphal, Lengpui, Dimapur and Dibrugarh. Only reports no older than three hours are shown. A station may be missing. Open its row to see the original observation. Wind speed is converted from knots to km/h.
- [Open-Meteo](https://open-meteo.com/) supplies the 24 hourly precipitation amounts and wind gusts used for the city comparisons. The sum and maximum are model forecasts. The editable comparison values are illustrative, not operational thresholds. Review the provider's license and usage limits before deployment.

The monitor looks back seven days. The default rectangle spans 21–30°N and 87–98°E around northeast India. The India region spans 6–38°N and 67–98°E. Both include neighbouring areas. These filters use points, so they can miss a storm or flood extending across a boundary. Select World to expand coverage. Select a report to focus its marker or follow its source link.

While the page is open it requests updates every five minutes. Newly appearing regional IDs trigger an in-app notice after the initial baseline. No background worker, text messages or emergency calls run when it is closed. USGS and METAR responses are cached for five minutes, GDACS for six and forecasts for thirty. A failed source retries on the next request after one minute. Cached event reports appear with a label for at most one hour after the last successful fetch. Failed forecasts are hidden. A recent fetch does not guarantee a complete or current upstream catalog.

In a proxy environment with Node 24, set NODE_USE_ENV_PROXY=1 if required. For a live integration check set LIVE_FEEDS=1 when running npm run test:browser after building. The standard browser test uses simulated feed responses so it works offline.

Select **Download public data (JSON)** below the map for a snapshot of all regions, feed status, source links, weather observations and forecasts. Times are Unix milliseconds. This export excludes private team records. Analytics counts fresh reports only and shows team metrics separately. Population, incident, victim and deployment totals come from team submissions.

## Run locally

Use Node.js 24 and npm from the repository root.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173/register and create a test account. Use a password with at least 10 characters and at most 72 bytes. Without SMTP the six-digit code and password reset links appear in the API terminal. Keep the terminal private. The local server generates a new session secret on restart unless JWT_SECRET is set.

Use **Track a disaster** under Team records on the Dashboard to start. New stores contain no sample disasters. The three original seed entries are excluded from disaster queries without deleting stored data. Existing manual entries are still team-reported and need independent verification. The dashboard shows the latest 50 records per category. Reload to refresh. The map loads tiles from OpenStreetMap, which receives the viewed area and your IP.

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

Production mode requires a random JWT_SECRET of at least 32 characters, comma-separated TEAM_EMAILS, an HTTPS CLIENT_ORIGIN, and SMTP credentials. Set CLIENT_ORIGIN to the external site origin without a trailing slash. Check /api/health after startup and test registration and password recovery with a permitted address. The API rate limits by connection IP. Review proxy settings before sharing a deployment.

Before operational use, arrange a privacy and security review, role-based access, audit history, managed storage with recovery testing, reliable message delivery with receipts, and independent validation by response professionals.

## Optional Google sign-in

Set GOOGLE_CLIENT_ID to your Google web application client ID and add the exact frontend origin to the authorized JavaScript origins in Google Cloud. Restart the server. With no client ID the login and registration screens use email only. No Google client secret belongs in the browser.

The Google flow accepts verified Gmail and Google Workspace accounts and enforces the same production team list. Existing email accounts keep their original sign-in method. Google accounts are identified by their Google subject ID. Credentials and accounts from Base44 are not imported.
