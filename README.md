# PulseCheck

**Developers need a simple way to know when their websites are down or running slowly.**

Frigga Cloud's tagline is "Fixing Cloud, Fixing DevOps." My project, PulseCheck, connects to this idea by helping developers check whether their websites and APIs are working properly. It helps them find downtime and slow response times.

PulseCheck is a full-stack website monitoring application built using the MERN stack (MongoDB, Express.js, React.js, and Node.js).

Users can register, log in, and add their website or API URLs, such as Render and Vercel applications. PulseCheck checks these URLs every minute and records their status and response time. It also displays uptime statistics, response-time charts, and a public status page that users can share using `/status/:username`.

---

## Problem Statement

Small teams, students, and freelancers often deploy their projects on platforms like Render and Vercel. Sometimes these websites go down or become slow, and they may not know about the problem until someone reports it. Most monitoring tools can be difficult to set up for small projects. PulseCheck provides a simple way to monitor websites, check their status, and identify performance issues.

---

## Features

- **Login and Register:** Users can create an account and log in. Passwords are hashed with `bcryptjs`, and login uses JWT.
- **Manage Monitors:** You can add, edit, pause, resume and delete website or API URLs.
- **Automatic Checks:** Every minute, the app checks each active URL and saves the status code and response time.
  - **Up:** the site responds normally (status 200–399).
  - **Degraded:** the site responds, but slower than the limit you set.
  - **Down:** the request fails, times out or returns a 4xx/5xx error.
- **Dashboard:** Shows the status of all monitors, with uptime for the last 24 hours, average and p95 response time, and the last 40 checks. You can search by name or URL and filter by status.
- **Incidents:** Back-to-back failed checks are grouped into one incident. The app also shows the average time taken to recover (MTTR).
- **Charts:** Response times can be viewed for the latest 50 checks, or for the 24 hour and 7 day ranges (currently up to the newest 200 checks).
- **Public Status Page:** Anyone can view `/status/:username` without logging in. It does not show your URLs or email.
- **Security:** Localhost and private network URLs are blocked, the same URL cannot be added twice, and users can only access their own monitors.
- **Data Cleanup:** Check records are deleted automatically after 30 days.

---

## How to Use

1. Register and log in.
2. Add the URL of a website or API you want to monitor.
3. See its status on the dashboard.
4. Click **Details & Chart** to view its response times and incidents.
5. Use **Check Now** to test it immediately, or **Pause** to stop checking it for a while.
6. Share your status page using `/status/<username>`.

Deleting a monitor also deletes its check history.

---

## Tech Stack

| Area | What I used |
| --- | --- |
| Frontend | React 18 (Vite), React Router, Axios, Recharts |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Login and Security | JWT (`jsonwebtoken`), `bcryptjs` |
| Scheduled Checks | `node-cron`, `axios` |
| Testing | Jest, Supertest, `mongodb-memory-server`, Postman |
| Code Quality | ESLint, Prettier |
| AI Tool | Code0 VS Code Extension |

---

## How It Works

```mermaid
flowchart LR
  A[React Client] -->|REST + JWT| B[Express API]
  B --> C[(MongoDB Atlas)]
  D[node-cron pingJob] -->|axios GET| E[Target Websites]
  D -->|save Check & update Monitor| C
```

The React app talks to the Express API, and the API stores data in MongoDB.

The backend is organised into routes, controllers and models. Input validation, login checks, statistics and error handling are kept in separate files.

A background job (`pingJob.js`) checks the websites every minute. It checks them in small batches, so one slow site does not hold up all the others. It also does not start a new round while the previous one is still running.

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

## Setup

### You need

- Node.js 18 or later (I tested with Node.js 24)
- A MongoDB Atlas connection string

### 1. Clone and install

```bash
git clone https://github.com/nikhitha1188/pulsecheck-app.git
cd pulsecheck-app

cd server
npm install

cd ../client
npm install
```

### 2. Add environment variables

```bash
cd ..
cp server/.env.example server/.env
```

Then fill in `server/.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_long_random_secret
CLIENT_URL=http://localhost:5173
ALLOW_PRIVATE_MONITOR_URLS=false
```

If your API runs on a different address, also create `client/.env` from `client/.env.example`.

---

## How to Run

Start the backend from the `server` folder:

```bash
npm run dev
```

It runs on `http://localhost:5000`. The website checks start once MongoDB is connected.

In a second terminal, start the frontend from the `client` folder:

```bash
npm run dev
```

Then open `http://localhost:5173`.

---

## API Endpoints

| Method | Route | Login needed | What it does |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Checks that the API is running |
| `POST` | `/api/auth/register` | No | Creates an account |
| `POST` | `/api/auth/login` | No | Logs in |
| `GET` | `/api/auth/me` | Yes | Gets the logged-in user |
| `GET` | `/api/monitors` | Yes | Lists your monitors with their stats |
| `POST` | `/api/monitors` | Yes | Adds a monitor |
| `GET` | `/api/monitors/:id` | Yes | Gets one monitor |
| `PUT` | `/api/monitors/:id` | Yes | Edits, pauses or resumes a monitor |
| `DELETE` | `/api/monitors/:id` | Yes | Deletes a monitor and its history |
| `GET` | `/api/monitors/:id/checks` | Yes | Gets check history (latest, 24h or 7d) |
| `GET` | `/api/monitors/:id/stats` | Yes | Gets uptime and response time stats |
| `GET` | `/api/monitors/:id/incidents` | Yes | Gets incidents and MTTR |
| `POST` | `/api/monitors/:id/ping` | Yes | Checks the URL right away |
| `GET` | `/api/status/:username` | No | Gets the public status page |

Errors are returned in the same format: `{ "message": "...", "status": 400 }`.

---

## Demo Video 

https://github.com/user-attachments/assets/3fe76612-fa48-47bb-81db-f685bdefa561

## Screenshots

### Dashboard with filters and search
![Dashboard filters](docs/screenshots/code0-activity-2-filter.jpg)

### Dashboard when no monitor matches
![Empty filter state](docs/screenshots/code0-activity-2-empty-filter.jpg)

### Response time chart
![Monitor detail chart](docs/screenshots/monitor-detail-chart.jpg)

---

## Testing

### Backend

```bash
cd server
npm test
```

All 19 backend tests pass. They use an in-memory MongoDB, so no Atlas database is needed. On Windows, this needs the Microsoft Visual C++ Redistributable.

The tests cover:

- Register, login, wrong password and duplicate accounts
- Adding monitors, and blocking invalid, private and duplicate URLs
- Pause and resume, access by other users, and deleting a monitor with its history
- Stats, check history ranges, the 30-day cleanup and the public status page
- Timeouts and server errors in the background job

### Frontend

```bash
cd client
npm test
```

These test the headline text shown on the dashboard.

### Lint and build

Run from the main project folder:

```bash
npm --prefix server run lint
npm --prefix client run lint
npm --prefix client run build
```

I also added a [Postman collection](postman/PulseCheck.postman_collection.json) to try the API manually.

---

## Bugs I Found and Fixed

1. **Password with only spaces:** Six spaces were accepted as a password. Spaces at the start and end are now ignored when checking the length, but the password itself is not changed.
2. **Private address bypass:** Addresses like `::ffff:127.0.0.1` got past the private network check. The app now reads the IPv4 address inside them and blocks it.
3. **Duplicate URLs:** The same user could add one URL twice. It now returns a `409` error.
4. **Background checks:** I made sure 4xx and 5xx status codes are saved, and that a new round does not start while the last one is still running.

---

## How I Used Code0

### 1. Understanding the project
**Used:** Code Graph and Chat

I used the graph (14 nodes, 25 edges) to see how the files connect and how each route reaches its controller. I then opened the route files and confirmed the 9 monitor endpoints and the status endpoint. This gave me a clear picture of the backend.

![Code Graph](docs/screenshots/code0-activity-1-graph.jpg)
![Route check](docs/screenshots/code0-activity-1-routes.jpg)

### 2. Dashboard search and filters
**Used:** Tasks and Chat

I added search by name or URL, status filters with counts, and a "Clear filters" button. I reviewed the code changes, ran lint, tests and build, and tried the filters in the browser.

![Filters](docs/screenshots/code0-activity-2-filter.jpg)
![No results](docs/screenshots/code0-activity-2-empty-filter.jpg)

### 3. Fixing validation and security issues
**Used:** Functions and Chat

I fixed the spaces-only password, private address and duplicate URL problems. I added tests for them, ran lint, and tried the blocked and duplicate URLs on the dashboard.

![Private address blocked](docs/screenshots/code0-activity-3-ipv6-ssrf.jpg)
![Duplicate URL blocked](docs/screenshots/code0-activity-3-duplicate-url.jpg)

### 4. Charts and check history
**Used:** Chat

I added the latest, 24h and 7d chart options, a slow-response line, and automatic removal of records after 30 days, along with tests. I ran lint, frontend tests and build, and checked the chart in the browser.

![Chart](docs/screenshots/monitor-detail-chart.jpg)

---

## Limitations and Future Improvements

- **One location:** All checks run from a single server.
- **Once a minute:** A very short outage between two checks can be missed.
- **No alerts yet:** I plan to add email or Discord notifications.
- **Chart history:** The 24h and 7d charts show only the newest 200 checks, about 3 hours at one check per minute.
- **Incident history:** Incidents and MTTR use only the latest 500 checks.
