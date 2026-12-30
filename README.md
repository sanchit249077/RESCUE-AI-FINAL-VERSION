# RescueAI

**Author permission required.** Obtain the author’s express permission before using, copying, modifying, deploying or redistributing RescueAI. [Contact the author through GitHub](https://github.com/sanchit249077). Do not post passwords, email addresses or incident details in public issues.

RescueAI is a disaster monitoring and response planning application focused on northeast India. It combines published hazard reports, airport observations and weather forecasts with a private team workspace.

**Emergency limits**  
RescueAI does not predict earthquakes, issue official warnings, verify road safety or dispatch responders. Outbound alert delivery is locked by default. In an emergency in India, call [112](https://www.mha.gov.in/emergency-response-support-system-erss/) directly. A blank map does not mean an area is safe. Follow local authorities and emergency services.

## Free admin preview

This branch supports a temporary preview with `VITE_PREVIEW=true` at build time and `RESCUE_PREVIEW=true` at runtime. Keep both flags enabled together. Use only test records and images. Local files can disappear on idle shutdown, restart or deployment. The paid Docker template is separate.

The preview disables registration, AI calls and outgoing alerts. The analytics summary counts fresh source reports locally. Field reports, victim status and resource assignments require manual input. Image comparison highlights visual changes only. No emergency department receives these records.

When the server cannot fetch a forecast, the browser can request the eight public city coordinates directly from Open-Meteo. A user-requested outlook can also send the selected coordinates directly to Open-Meteo. These requests expose the browser IP to the provider and omit app credentials and referrer. A direct result is labelled on screen. A missing forecast never counts as zero rainfall.

## Free tools in the preview

- **Dashboard** — Switch to the NASA GIBS NOAA-20 VIIRS layer and choose a UTC date. Images can have gaps or cloud cover and may predate event markers. Device notifications are opt-in for the current session and cover newly seen Northeast reports only while the page is running.
- **Incidents, Victims and Resources** — Select Locate this device to start a local watch. Use coordinates copies a reading to the form and stops the watch. Review the accuracy before submitting. GPS is optional.
- **Predictions** — Experimental seven-neighbour rainfall regression uses 92 completed days of Open-Meteo model history. The 30-day chronological test compares mean absolute error with repeating the previous day. Model values are not ground truth. No disaster prediction or emergency decision should rely on this experiment.
- **Analytics** — Local history keeps up to 30 daily snapshots of rolling seven-day public counts on this browser. Download an encrypted .rescue backup before losing temporary data. Restore into an empty preview using the same JWT_SECRET. Rotating that secret makes archives unreadable. No passwords, tokens or standalone uploads are exported. Use only synthetic team data.
- **Local collection** — With Node 24, run `npm run watch:feeds` on your own computer to check public feeds every five minutes even when the browser is closed. Stop with Ctrl+C. Run `npm run watch:feeds -- --once` for one check. The latest usable daily snapshots are kept in `data/public-history` for 30 days. The computer must be awake and online. This command does not call Render or send alerts.

## Features

| Screen | What you can do |
| --- | --- |
| Dashboard | View the past seven days of source reports on a map, filter by region and hazard, focus a marker, follow its source link and check when each feed was fetched. Review separate team counts and incident records. |
| Monitor | Open the live map and weather panels at `/monitor` after sign-in. Download a JSON snapshot with timestamps, source links, observations and forecasts. The export excludes private team records. |
| Predictions | Compare 24 hourly precipitation forecasts and peak wind gusts for eight northeastern cities. Adjust the example thresholds to highlight forecasts for review. Read airport observations and METAR reports. Check any point for reports within 250 km. Flood, landslide, cyclone and wildfire views show relevant weather factors for two 24-hour periods. Flood also shows seven days of modelled river flow when available. Earthquake mode shows recorded events only. |
| Disaster tracking | Record an event’s location, type, severity, estimated population affected and risk score. Resolve or reopen a team record. The app keeps manual entries separate from external reports. |
| Incidents | Submit a location, description, reporter details and optional image. Review submissions on the map, compare public reports within 100 km, request an AI severity review and checklist and manually mark reports verified or rejected. |
| Victims | Record groups needing help, their location, group size and vulnerability. Optionally sort by AI priority suggestions, check unscored cases separately and update rescue status from pending to in progress or rescued. |
| Resources | Register teams, vehicles, equipment, supplies, shelter, food and water. Compare mapped driving routes by distance, estimated time, roads and endpoint offsets, record assignments, mark resources deployed and release them for reuse. |
| Damage assessment | Compare two aligned images locally. Pixel changes can reflect lighting or viewpoint. Request an optional AI review of visible evidence, limitations and field checks. |
| Alerts | Draft messages by priority, region, intended audience and planned channels. Optional AI translation supports Hindi, Tamil, Telugu, Bengali, Marathi and Malayalam from English. Review Indian emergency contacts and preview a single destination. Admin approval and provider setup are required for delivery. |
| Analytics | Compare fresh source reports by hazard, region and time. Review separate team charts for disaster type, severity, status, resources and reported rescue outcomes. Request an AI summary of aggregate counts and coverage gaps. |
| Access | The administrator approves or revokes individual team addresses. Members cannot change permissions. |
| Account | Use email and password, six-digit email verification, password recovery and sign-out. Optional Google sign-in requires a permitted address. |

The interface supports desktop and mobile browsers. The map uses Leaflet and [OpenStreetMap](https://www.openstreetmap.org/copyright). Loading map tiles shares the requested map area and IP address with the tile provider.

## Emergency contacts and alert approval

The Alerts screen lists [ERSS 112](https://www.mha.gov.in/emergency-response-support-system-erss/), the [NDMA control room](https://sachet.ndma.gov.in/HelpDesk) and [NDRF headquarters](https://www.ndrf.gov.in/en/contact-us.html). These public contacts offer no guaranteed dispatch or acknowledgement. 112 is displayed for manual calls only. Confirm the correct reporting procedure with the receiving agency before enabling any government email. Never test with government addresses or emergency lines.

1. Choose a channel and save a draft. Sign in as administrator, select the draft and exact destination, then select **Preview only**. This stays within the workspace. No team record or attachment is added automatically.
2. Keep both delivery switches false until the owner approves activation. All channels require `ENABLE_ALERT_DELIVERY=true`. Agency email additionally requires `ENABLE_DEPARTMENT_EMAIL=true` and SMTP. No feed, model, timer or saved draft can trigger delivery.
3. When enabled, check the recipient, subject, region, priority and message. Each send requires the admin password and typing `APPROVE SEND` within five minutes in the same session. Each draft allows one attempt per destination. Check the attempt history before taking further action. Provider acceptance cannot confirm receipt or rescue. An unknown outcome is never retried automatically.
4. Team email uses SMTP and `ALERT_EMAIL_TO`. SMS uses a single consenting team number in international format in `ALERT_SMS_TO` with Twilio credentials and sender from [env.example](env.example). Verify sender registration and messaging requirements before use. Browser push requires HTTPS, VAPID credentials, a contact URI and registration of the administrator’s browser. In-app notices are visible to all approved users.

Keep sensitive details out of messages, translations and lock-screen notifications. AI suggestions require human review. Never use a score to delay assistance or treat a nearby event as proof of an incident.

## Author and administrator access

Permission to use the software comes from the author. The administrator controls access to a particular running installation. A public GitHub repository remains readable, and the application login cannot control independent copies of its source code.

1. The author or authorized operator sets the administrator password on the server. The reserved login is `admin@rescueai.local`. It cannot self-register or reset its password by email.
2. Sign in and open **Access**. Enter the approved member’s email and select **Approve**. No invitation is sent automatically.
3. The member selects **Create one** on the login page, registers using the exact approved address and completes email verification. Approval alone does not create an account.
4. Select **Revoke** to block future authenticated requests, invalidate existing sessions and preserve the member’s records. Already downloaded files cannot be recalled.
5. Optional `TEAM_EMAILS` entries are managed by the server operator. Remove these addresses from the environment and restart the server to withdraw that form of approval. Leave this setting empty to manage access solely from the Access page.

All approved members can see and edit shared operational records. Sign-in, registration, password recovery, basic settings and health checks are reachable without a session. The monitor API, team records, uploads and integrations require an authenticated, approved account.

## Local setup for authorized operators

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run setup:admin
npm run dev
```

The setup command prompts twice without displaying your entry. It stores a bcrypt hash in the local, Git-ignored `.env` file. Use a long, unique password. Never commit the password, the hash or the environment file. To rotate the administrator password, rerun setup and restart the API. Each installation needs its own configuration.

Open [the login screen](http://127.0.0.1:5173/login). The development API runs on port 4000. Without SMTP, verification codes and password reset links appear in the private API terminal. Team passwords require at least 10 characters and at most 72 bytes. Without a persistent `JWT_SECRET`, restarting the API ends team sessions. Administrator sessions always end on restart.

Use **Track a disaster** on the dashboard to create team records. New installations contain no fictional disasters. Older sample entries are excluded without deleting the original stored data. Dashboard team totals use the latest 50 records per category. Reload to refresh manual records.

## Sources and coverage

| Provider | Data used | Successful response cache |
| --- | --- | --- |
| [USGS](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) | Magnitude 2.5 and above, by earthquake occurrence time. Preliminary reports can change. | 5 minutes |
| [Global Disaster Awareness and Coordination System](https://www.gdacs.org/) | Recently updated floods, cyclones, wildfires, droughts, volcanoes and other supported hazards when present. GDACS earthquakes are excluded to avoid overlap with USGS. | 6 minutes |
| [NOAA Aviation Weather Center](https://aviationweather.gov/data/api/) | Airport observations up to three hours old for Guwahati, Shillong, Agartala, Imphal, Lengpui, Dimapur and Dibrugarh. Wind is converted from knots to km/h. | 5 minutes |
| [Open-Meteo](https://open-meteo.com/) | Modelled precipitation and gusts for Guwahati, Shillong, Gangtok, Agartala, Imphal, Itanagar, Aizawl and Kohima. | 30 minutes |

Point forecasts send the selected coordinates to [Open-Meteo](https://open-meteo.com/en/docs) and its [GloFAS river model](https://open-meteo.com/en/docs/flood-api). These values cannot establish a local flood stage, slope failure, fire ignition or cyclone track. Missing data is shown as unavailable.

Requesting a route shares both endpoints with the [OSRM](https://project-osrm.org/) demo server by default. Set `ROUTER_URL` to an approved private service before using sensitive locations. The app displays up to three options and rejects endpoints over 1 km from a routable road. Confirm current closures and hazards locally before travel.

Northeast covers 21–30°N and 87–98°E. India region covers 6–38°N and 67–98°E. Both include neighbouring areas. World shows all available reports. A point may lie outside a region even if the hazard affects it. Reports do not measure the number of people affected.

While open, the app checks every five minutes and shows an in-app notice for new regional report IDs after the initial check. It does not monitor in the background after closing. Recent cached events can remain visible for up to an hour after a source fails. They carry a label and are excluded from current counts. Missing forecasts and observations are withheld. Display times use Indian Standard Time. Export timestamps use Unix milliseconds.

## Configuration and storage

See [env.example](env.example) for variable names. Preserve the private administrator setting when editing `.env`.

- **Server** — Set `PORT`, `CLIENT_ORIGIN`, `JWT_SECRET`, `DATA_FILE` and `UPLOAD_DIR` as needed. The server stores JSON records and images on disk. Use one instance and back up both locations.
- **Email** — Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and optionally `SMTP_FROM`. Use `SMTP_SECURE=true` for implicit TLS. Email is used for account verification and recovery.
- **Google** — Set `GOOGLE_CLIENT_ID` and authorize the exact frontend origin in Google Cloud. Verified Gmail and Google Workspace accounts are subject to the same approval rules. Existing email accounts retain their original sign-in method.
- **AI** — Set `OPENAI_API_KEY` and optionally `OPENAI_MODEL` for analysis and translation. Live monitoring works without an AI key. AI requests may transmit text, coordinates or images to OpenAI. Keep personal and sensitive information out of AI requests.
- **Uploads** — JPEG, PNG and WebP images up to 5 MB are checked by file signature. The app does not scan for malware or automatically expire stored images.

## Testing and deployment

```sh
npm test
npm run build
npm run test:browser
npm audit
```

Browser tests require Chromium at `/usr/bin/chromium` or an executable path in `CHROMIUM_PATH`. They use a temporary database and test credentials. Set `LIVE_FEEDS=1` to check real sources and the JSON export. On Node 24, set `NODE_USE_ENV_PROXY=1` if the network requires an environment proxy.

After building, `npm start` serves the UI and API together. Set `CLIENT_ORIGIN=http://127.0.0.1:4000` for local password recovery in this mode.

For private staging, build with `docker build -t rescueai .`. Provide `ADMIN_PASSWORD_HASH` through the server’s private runtime configuration. Production also requires a random `JWT_SECRET` of at least 32 characters, an HTTPS `CLIENT_ORIGIN` and SMTP credentials. Use a writable persistent volume at `/storage`. Keep the service behind HTTPS. Check `/api/health`, test access revocation and verify recovery with an approved address.

[render.yaml](render.yaml) is an optional Render deployment template for this branch. Review paid hosting and disk costs before applying it. Supply the administrator hash, HTTPS origin and SMTP credentials privately in the hosting dashboard. Both delivery switches and automatic deploys start disabled. Check disk write permissions and persistence across restarts before loading any private records.

Browser tests use a local simulated AI server. Delivery tests use simulated transports. Test live providers separately with authorized test accounts only.

Before operational use, review data privacy, access roles, retention, backups, provider licensing and source coverage with the responsible team.
