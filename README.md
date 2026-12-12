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
- **Dashboard Telemetry:** Editorial live status headline, 40-check `HeartbeatStrip`, `StatusDot` pulse animations, 24h uptime %, average & p95 latency, and relative last-checked time.
- **Incident Timeline & MTTR:** Automatically groups consecutive `down` checks into discrete outage windows (ongoing vs. resolved) and computes Mean Time to Recovery (MTTR) on `/monitors/:id`.
- **Response-Time Charts:** Interactive Recharts area chart of the last 50 checks plus recent check history table on `/monitors/:id`.
- **Public Status Page:** Unauthenticated status page at `/status/:username` showing operational status without exposing target URLs, user emails, or IDs.
- **Validation & Security:** Strict URL protocol checks, SSRF protection blocking loopback/private network targets, ownership enforcement (`403`), and centralized `{ message, status }` JSON error responses.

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
│   │   │   ├── MonitorCard.jsx
│   │   │   ├── Navbar.jsx
│   │   │   └── ResponseChart.jsx
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── MonitorDetail.jsx
│   │   │   ├── Register.jsx
│   │   │   └── StatusPage.jsx
│   │   ├── utils/format.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── eslint.config.js
│   ├── package.json
│   └── vite.config.js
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
git clone <your-public-repo-url>
cd PulseCheck

cd server
npm install

cd ../client
npm install
```

### 2. Configure environment variables

Create `server/.env` from `server/.env.example`:

```bash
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
- **Screenshots:** _Add screenshots of Dashboard, Monitor Detail Chart, and Public Status Page here_

---

## Testing & Code Quality

### Automated Tests (`server/`)

Tests use Jest, Supertest, and `mongodb-memory-server` (no live Atlas DB required to run the test suite):

```bash
cd server
npm test
```

Covered workflows:
- Registration, validation errors (`400`), duplicate email/username (`409`), login, wrong password (`401`), and JWT protection on `/api/auth/me`.
- Monitor creation, invalid/private URL rejection (`400`), pause/resume, cross-user access denial (`403`), and cascade deletion of checks.
- Stats calculation, last-50 checks retrieval, public status endpoint without leaking private fields, and `pingJob` resilience on timeouts and `5xx` responses.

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

*(Document 2–3 real issues you encountered and resolved during manual verification, e.g., handling `4xx/5xx` responses in `axios.get` via `validateStatus: () => true` so HTTP error codes are preserved in `Check` documents instead of discarded in `catch`, preventing overlapping cron cycles with `isCycleRunning`, and blocking private/loopback URLs against SSRF.)*

---

## AI Development Experience with Code0

*(Document 3–5 activities you performed using the **Code0 VS Code Extension (`frigga.code0`)** during development, including screenshots of the Code0 panel, what you independently verified, and the outcome for each activity.)*

1. **Activity 1 — Backend Architecture & Planning**
   - **Code0 feature used:** Plans & Tasks
   - **How it helped:** _Describe prompt and plan output_
   - **Independent verification:** _What you compared and verified_
   - **Outcome:** _Result / screenshot link_
2. **Activity 2 — Schemas, Auth, and Monitor CRUD**
   - **Code0 feature used:** Chat / Agent
   - **How it helped:** _Describe prompt and changes_
   - **Independent verification:** _Postman / Jest checks_
   - **Outcome:** _Result / screenshot link_
3. **Activity 3 — Cron Job & Timeout Handling**
   - **Code0 feature used:** Chat / Feature Mapping
   - **How it helped:** _Describe debugging/refinement_
   - **Independent verification:** _Tested unreachable URL and confirmed `down` check saved without crashing server_
   - **Outcome:** _Result / screenshot link_
4. **Activity 4 — React Dashboard & Chart Flow**
   - **Code0 feature used:** Feature Mapping / Code Graph
   - **How it helped:** _Describe tracing API -> UI state -> chart_
   - **Independent verification:** _Added monitor in UI and verified DB + chart update_
   - **Outcome:** _Result / screenshot link_

---

## Known Limitations & Future Improvements

- **Single probe region:** Checks originate from one backend server location rather than multi-region probes.
- **1-minute granularity:** Checks run once per minute rather than sub-second streaming.
- **Alert notifications:** Email/webhook alerting on downtime transitions is not yet wired up (planned: Nodemailer / Discord webhook).
- **Check retention:** The `checks` collection grows continuously over time (planned: MongoDB TTL index on `checkedAt` to expire old check logs automatically).
