# PulseCheck

**Developers who deploy small apps have no simple way to know when their site goes down or slows down.**

PulseCheck is a lightweight full-stack uptime monitoring application built with the MERN stack (**MongoDB, Express.js, React.js, Node.js**). Users register, add the URLs of their deployed services (Render, Vercel, APIs, etc.), and PulseCheck's background worker pings active targets every minute, records status codes and response latency, calculates uptime statistics, renders response-time charts, and provides a shareable public status page at `/status/:username`.

---

## Problem Statement

Small teams, students, and freelancers deploy projects on platforms like Render and Vercel. When a service goes down or slows down, they often find out from an end user instead of an automated check. Full-featured observability suites can be heavy to set up for small projects, whereas PulseCheck provides an intuitive, self-contained uptime monitor focused on core DevOps visibility.

---

## Features

- **Authentication:** Register and log in with JWT bearer tokens and `bcryptjs` password hashing.
- **Monitor Management:** Add, edit, pause/resume, delete, and manually trigger checks (`Check Now`) on HTTP/HTTPS URLs.
- **1-Minute Background Monitoring:** `node-cron` worker pings active monitors every minute, records HTTP status code and latency (ms), and marks `200–399` within threshold as `up`, slow responses exceeding `slowThresholdMs` as `degraded`, and errors/timeouts/`4xx+` as `down`.
- **Dashboard Telemetry:** Editorial live status headline, flat status filter & search bar (`All`, `Up`, `Degraded`, `Down`, `Paused` with counts + name/URL search), 40-check `HeartbeatStrip`, `StatusDot` pulse animations, 24h uptime %, average & p95 latency, and relative last-checked time.
- **Incident Timeline & MTTR:** Automatically groups consecutive `down` checks into discrete outage windows (ongoing vs. resolved) and computes Mean Time to Recovery (MTTR) on `/monitors/:id`.
- **Response-Time Charts:** Interactive Recharts area chart (`Latest 50`, `24h`, and `7d` views with a slow-threshold reference line) plus recent check history table on `/monitors/:id`.
- **Public Status Page:** Unauthenticated status page at `/status/:username` showing operational status without exposing target URLs, user emails, or IDs.
- **Validation, Security & Retention:** Strict URL protocol checks, SSRF protection blocking loopback/private network targets (including `::ffff:` IPv4-mapped IPv6 addresses), duplicate URL prevention (`409`), ownership enforcement (`403`), 30-day MongoDB TTL expiration on `checks`, and centralized `{ message, status }` JSON error responses.

---

## User Workflows

1. **Main Monitoring Flow:** Register → Log in → Add a service URL → View live status on Dashboard → Click **Details & Chart** to inspect the last 50 response times → Share `/status/<username>`.
2. **Pause / Resume:** Click **Pause** on any monitor card to skip it during the 1-minute cron cycle; click **Resume** to re-enable.
3. **Manual Check:** Click **Check Now** to trigger an immediate HTTP ping without waiting for the next minute tick.
4. **Delete Monitor:** Click **Delete** to remove a monitor and cascade-delete all of its stored check history.
5. **Public Visitor:** Open `/status/<username>` without logging in to view service health and uptime percentages.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18 (Vite), React Router, Axios, Recharts |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas with Mongoose |
| Authentication | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| Background Jobs | `node-cron`, `axios` |
| Testing | Jest, Supertest, `mongodb-memory-server`, Postman |
| Code Quality | ESLint, Prettier |
| AI Development Tool | Code0 VS Code Extension (`frigga.code0`) |

---

## Application Architecture

```mermaid
flowchart LR
  A[React Client] -->|REST + JWT| B[Express API]
  B --> C[(MongoDB Atlas)]
  D[node-cron pingJob] -->|axios GET| E[Target Websites]
  D -->|save Check & update Monitor| C
```

- **Routes → Controllers → Models:** Thin Express controllers delegate validation to middleware (`validate.js`), auth to `auth.js`, aggregation to `utils/stats.js`, and error formatting to `errorHandler.js`.
- **Background Worker (`pingJob.js`):** Uses an overlap lock (`isCycleRunning`) and bounded concurrency batches so one slow or unreachable target never crashes or stalls the 1-minute schedule.

---

## Folder Structure

```text
PulseCheck/
├── client/
│   ├── src/
│   │   ├── api/axios.js
│   │   ├── components/
│   │   │   ├── AddMonitorForm.jsx
│   │   │   ├── HeadlineSentence.jsx
│   │   │   ├── HeartbeatStrip.jsx
│   │   │   ├── MonitorCard.jsx
│   │   │   ├── Navbar.jsx
│   │   │   ├── ResponseChart.jsx
│   │   │   └── StatusDot.jsx
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── MonitorDetail.jsx
│   │   │   ├── Register.jsx
│   │   │   └── StatusPage.jsx
│   │   ├── utils/
│   │   │   ├── format.js
│   │   │   └── headline.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── tests/
│   │   └── headline.test.mjs
│   ├── .env.example
│   ├── eslint.config.js
│   ├── package.json
│   └── vite.config.js
├── docs/
│   └── screenshots/
│       ├── code0-activity-1-graph.jpg
│       ├── code0-activity-1-routes.jpg
│       ├── code0-activity-2-empty-filter.jpg
│       ├── code0-activity-2-filter.jpg
│       ├── code0-activity-3-duplicate-url.jpg
│       ├── code0-activity-3-ipv6-ssrf.jpg
│       └── monitor-detail-chart.jpg
├── server/
│   ├── config/db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── monitorController.js
│   │   └── statusController.js
│   ├── jobs/pingJob.js
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── errorHandler.js
│   │   └── validate.js
│   ├── models/
│   │   ├── Check.js
│   │   ├── Monitor.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── monitorRoutes.js
│   │   └── statusRoutes.js
│   ├── tests/
│   │   ├── auth.test.js
│   │   ├── monitor.test.js
│   │   └── setup.js
│   ├── utils/
│   │   ├── errors.js
│   │   ├── incidents.js
│   │   └── stats.js
│   ├── .env.example
│   ├── app.js
│   ├── eslint.config.js
│   ├── jest.config.js
│   ├── package.json
│   └── server.js
├── postman/
│   └── PulseCheck.postman_collection.json
├── .gitignore
├── .prettierrc
└── README.md
```

---

## Setup & Installation

### Prerequisites

- Node.js 18+ (tested with Node.js 24)
- A MongoDB Atlas cluster connection string (for running the app locally)

### 1. Clone and install dependencies

```bash
git clone https://github.com/nikhitha1188/pulsecheck-app.git
cd pulsecheck-app

cd server
npm install

cd ../client
npm install
```

### 2. Configure environment variables

Create `server/.env` from `server/.env.example`:

```bash
cd ..
cp server/.env.example server/.env
```

Fill in your values in `server/.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_long_random_secret
CLIENT_URL=http://localhost:5173
ALLOW_PRIVATE_MONITOR_URLS=false
```

*(Optional)* Create `client/.env` from `client/.env.example` if your API runs on a custom host/port.

---

## How to Run

### Start the backend (from `server/`)

```bash
npm run dev
# or: npm start
```

The API listens on `http://localhost:5000` and starts the 1-minute `pingJob` scheduler after connecting to MongoDB.

### Start the frontend (from `client/`)

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## API Reference

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API health check |
| `POST` | `/api/auth/register` | Public | Register user and return JWT |
| `POST` | `/api/auth/login` | Public | Log in and return JWT |
| `GET` | `/api/auth/me` | JWT | Get current authenticated user |
| `GET` | `/api/monitors` | JWT | List current user's monitors with uptime & latency stats |
| `POST` | `/api/monitors` | JWT | Create a monitor (validates HTTP/HTTPS URL) |
| `GET` | `/api/monitors/:id` | JWT | Get single monitor details & stats |
| `PUT` | `/api/monitors/:id` | JWT | Update monitor name, URL, or pause/resume (`isActive`) |
| `DELETE` | `/api/monitors/:id` | JWT | Delete monitor and cascade-delete its checks |
| `GET` | `/api/monitors/:id/checks` | JWT | Get last 50 checks for the response-time chart |
| `GET` | `/api/monitors/:id/stats` | JWT | Get uptime %, average latency, and 24h p95 latency |
| `GET` | `/api/monitors/:id/incidents` | JWT | Get auto-grouped outage incidents and MTTR |
| `POST` | `/api/monitors/:id/ping` | JWT | Trigger an immediate HTTP check |
| `GET` | `/api/status/:username` | Public | Public status page data for a username |

All error responses follow a uniform JSON structure: `{ "message": "...", "status": 4xx/5xx }`.

---

## Screenshots & Demo Video

- **Demo Video:** _Add your Loom / unlisted YouTube link here_
- **Application Screenshots:**

### Dashboard — Status Filter & Search Bar
![Dashboard Status Filter and Search](docs/screenshots/code0-activity-2-filter.jpg)

### Dashboard — Empty Filter State
![Dashboard Empty Filter State](docs/screenshots/code0-activity-2-empty-filter.jpg)

### Monitor Detail — Response Time Chart (`Latest 50 / 24h / 7d` + Slow Threshold)
![Monitor Detail Response Time Chart](docs/screenshots/monitor-detail-chart.jpg)

---

## Testing & Code Quality

### Automated Tests (`server/`)

Tests use Jest, Supertest, and `mongodb-memory-server` (no live Atlas DB required to run the test suite):

```bash
cd server
npm test
```

All 19 backend tests pass.

Covered workflows:
- Registration, validation errors (`400`), whitespace-only password rejection without mutating valid passwords, duplicate email/username (`409`), login, wrong password (`401`), and JWT protection on `/api/auth/me`.
- Monitor creation, invalid/private URL & IPv4-mapped IPv6 (`::ffff:`) SSRF rejection (`400`), duplicate normalized URL rejection (`409`), pause/resume, cross-user access denial (`403`), and cascade deletion of checks.
- Stats calculation, ranged check history (`latest`, `24h`, `7d`, capped at 200), 30-day TTL check index, public status endpoint without leaking private fields, and `pingJob` resilience on timeouts and `5xx` responses.

### Automated Tests (`client/`)

```bash
cd client
npm test
```

Covers `buildHeadline` edge cases (`client/tests/headline.test.mjs`).

### Linting & Build Checks

```bash
# Backend lint
cd server && npm run lint

# Frontend lint & production build
cd client && npm run lint && npm run build
```

### Postman Collection

Import [PulseCheck.postman_collection.json](postman/PulseCheck.postman_collection.json) into Postman to test every API endpoint manually.

---

## Bugs Found & Fixed

1. **Whitespace-only password bypass during registration (`server/middleware/validate.js`):** `validateRegister` originally checked `password.length < 6`, allowing six spaces (`"      "`) to register. Updated to check `password.trim().length < 6` without mutating the user's password so intentional spaces in valid passwords still log in cleanly.
2. **IPv4-mapped IPv6 SSRF bypass (`server/middleware/validate.js`):** `isPrivateOrLoopbackHost` originally rejected plain `localhost` and IPv4 private ranges, but IPv4-mapped IPv6 hosts such as `::ffff:127.0.0.1` or `::ffff:10.0.0.1` bypassed the IPv4 check. Added `::ffff:` unwrapping (supporting both dotted-quad and hex-pair forms) before running IPv4 private-range validation.
3. **Duplicate monitor URLs per user (`server/controllers/monitorController.js`):** `createMonitor` and `updateMonitor` allowed the same user to create multiple monitors pointing to the exact same normalized URL. Added `ensureUniqueMonitorUrl` to check for an existing monitor with the same `user` and `url` (excluding the current monitor on `PUT`) and return HTTP `409` (`"You already monitor this URL"`).
4. **HTTP error status preservation & cron overlap lock (`server/jobs/pingJob.js`):** Configured `axios.get` with `validateStatus: () => true` so `4xx/5xx` responses are recorded with their status code in `Check` documents instead of falling into `catch`, and guarded `runPingCycle` with `isCycleRunning` to prevent overlapping 1-minute runs.

---

## AI Development Experience with Code0

1. **Activity 1 — Application Understanding (`CodeZero: Graph` & `CodeZero: Chat`)**
   - **Code0 feature used:** Code Graph & Chat
   - **How it helped:** Mapped the full `server/` (`routes`, `controllers`, `models`, `middleware`, `jobs`, `utils`, `config`) and `client/` (`src`, `pages`, `components`, `context`, `api`, `utils`) module dependency graph (`14 nodes · 25 edges`) and traced how every route in `monitorRoutes.js` and `statusRoutes.js` connects to controllers, models, and utilities.
   - **Independent verification:** Opened `server/app.js`, `server/routes/monitorRoutes.js`, `server/routes/statusRoutes.js`, and `README.md` to confirm all 9 monitor endpoints (`GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `GET /:id/checks`, `GET /:id/stats`, `GET /:id/incidents`, `POST /:id/ping`) and `GET /:username` in `statusRoutes.js` exist and map cleanly to `monitorController.js` and `statusController.js`.
   - **Outcome:** Confirmed clean separation across routes, controllers, models, and client API calls.
   - ![Activity 1 — CodeZero Code Graph](docs/screenshots/code0-activity-1-graph.jpg)
   - ![Activity 1 — CodeZero Route Verification](docs/screenshots/code0-activity-1-routes.jpg)

2. **Activity 2 — Frontend Component Development (`CodeZero: Tasks` + `CodeZero: Chat`)**
   - **Code0 feature used:** Tasks & Chat
   - **How it helped:** Built a flat, minimal Status Filter & Search Bar above the monitor grid in `client/src/pages/Dashboard.jsx` and `client/src/index.css` using only existing CSS variables—supporting name/URL search, status filter pills (`All`, `Up`, `Degraded`, `Down`, `Paused`) with live counts, and an empty-filter card (`"No monitors match your filter."` with a `"Clear filters"` button).
   - **Independent verification:** Reviewed the diff in `Dashboard.jsx` and `index.css`, ran `npm --prefix client run lint`, `npm --prefix client test` (5/5 passing), and `npm --prefix client run build` (built cleanly), and verified live in the browser at `http://localhost:5173` that filtering by status (`Down`, `Degraded`) and clearing filters works while preserving 30-second polling and empty-account state.
   - **Outcome:** Filter bar, live counts, and empty-filter reset work without breaking polling or existing styling.
   - ![Activity 2 — Dashboard Status Filter & Search](docs/screenshots/code0-activity-2-filter.jpg)
   - ![Activity 2 — Dashboard Empty Filter State](docs/screenshots/code0-activity-2-empty-filter.jpg)

3. **Activity 3 — Debugging & Fixing Real Edge Cases (`CodeZero: Functions` + `CodeZero: Chat`)**
   - **Code0 feature used:** Functions & Chat
   - **How it helped:** Audited `server/middleware/validate.js` and `server/controllers/monitorController.js` to fix three edge cases: rejecting whitespace-only passwords (`password.trim().length < 6`), stripping `::ffff:` on IPv4-mapped IPv6 hosts in `isPrivateOrLoopbackHost`, and enforcing unique normalized monitor URLs per user (`409` `"You already monitor this URL"`).
   - **Independent verification:** Added Supertest regression cases in `server/tests/auth.test.js` and `server/tests/monitor.test.js`, ran `npm --prefix server run lint` (passed), and manually tested both rejections in the live Dashboard (`http://[::ffff:127.0.0.1]:5000` blocked as private/localhost, and duplicate `https://vaakpragna.onrender.com/` blocked with `"You already monitor this URL"`).
   - **Outcome:** Closed validation, SSRF, and duplicate-monitor gaps across both API and UI.
   - ![Activity 3 — IPv4-mapped IPv6 SSRF Rejection](docs/screenshots/code0-activity-3-ipv6-ssrf.jpg)
   - ![Activity 3 — Duplicate Monitor URL Rejection](docs/screenshots/code0-activity-3-duplicate-url.jpg)

4. **Activity 4 — Chart Range, TTL Retention & Regression Tests (`CodeZero: Chat`)**
   - **Code0 feature used:** Chat
   - **How it helped:** Added check-history range filtering (`latest`, `24h`, `7d`) in `monitorController.js`, range controls and a `slowThresholdMs` reference line in `MonitorDetail.jsx` / `ResponseChart.jsx`, a 30-day TTL index on `Check.js` (`expireAfterSeconds: 2592000`), and Supertest coverage for check ranges, 200-record capping, and TTL index verification in `server/tests/monitor.test.js`.
   - **Independent verification:** Ran `npm --prefix server run lint` (passed), `npm --prefix client run lint`, `npm --prefix client test` (5/5 passing), and `npm --prefix client run build`, and verified the `Latest 50 | 24h | 7d` chart and slow-threshold marker live on `/monitors/:id` (note: local `mongodb-memory-server` Jest execution requires Microsoft Visual C++ Redistributable on Windows).
   - **Outcome:** Extended Monitor Detail diagnostics and automated API regression tests.
   - ![Activity 4 — Monitor Detail Range & Threshold Chart](docs/screenshots/monitor-detail-chart.jpg)

---

## Known Limitations & Future Improvements

- **Single probe region:** Checks originate from one backend server location rather than multi-region probes.
- **1-minute granularity:** Checks run once per minute rather than sub-second streaming.
- **Alert notifications:** Email/webhook alerting on downtime transitions is not yet wired up (planned: Nodemailer / Discord webhook).
- **Check retention:** Check logs automatically expire after 30 days via a MongoDB TTL index on `checkedAt` (`expireAfterSeconds: 2592000` in `server/models/Check.js`).
