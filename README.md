# Gym SMS Campaign Planner & Delivery Tracker

A real-time SMS campaign planning and delivery status tracking system for gym chains across multiple international time zones. Built with **Node.js, TypeScript, Express, PostgreSQL, Prisma ORM (v7), and React**.

> **Branch Note**: The complete, runnable application code lives on the **`dev`** branch (`git checkout dev`). Make sure you are on `dev` before starting or testing the app.

---

## Features

- **Multi-Timezone Scheduling Engine**: Accurately calculates 2-minute cadence slots (09:00–19:58 local time, Mon–Sat) across London (`Europe/London`), Kathmandu (`Asia/Kathmandu`), and Sydney (`Australia/Sydney`), handling Daylight Saving Time transitions (e.g. BST → GMT).
- **Capacity Overflow & Opt-Out Handling**: Automatically handles member opt-outs (`skipped_opt_out`) and campaign slot capacity limits (`not_scheduled`).
- **Atomic Database-Level State Machine**: PostgreSQL atomic conditional queries enforce that statuses never move backwards (`planned -> sent -> final`) and terminal statuses (`delivered`, `undelivered`, `failed`) are immutable, even under 50 parallel requests.
- **High-Concurrency Webhook Simulator**: Fires 50 parallel requests with duplicate events and shuffled delivery status distributions (85% delivered, 10% undelivered, 5% failed).
- **Zero-Lag Real-Time Dashboard**: React frontend powered by Server-Sent Events (SSE) with 100ms batched updates and `@tanstack/react-virtual` for 60 FPS rendering of 5,000 rows.
- **Dual Timezone Formatting**: Displays first and last send windows simultaneously in both the branch's local time and the viewer's browser time.

---

## Quick Start (Docker Compose)

1. **Switch to the `dev` branch**:

   ```bash
   git checkout dev
   ```

2. **Start PostgreSQL, the Express API, and the React web app**:

   ```bash
   docker compose up --build
   ```

3. **Seed the database** (in a new terminal once containers are healthy):

   ```bash
   docker compose exec api npm run seed
   ```

4. **Open the App & Simulate**:
   - **Web Dashboard**: [http://localhost:5173](http://localhost:5173) (or [http://localhost](http://localhost))
   - **Backend API**: [http://localhost:3000](http://localhost:3000)
   - **PostgreSQL**: `localhost:5433` (User: `postgres`, Password: `postgres`, DB: `gym_sms`)

   Click **Plan Sends** in the web dashboard (or `POST /campaigns/1/plan`), then run the simulator to watch live delivery updates stream in:

   ```bash
   docker compose exec api npm run simulate
   ```

---

## Running Locally Without Docker

### 1. Prerequisites

- Node.js v20+
- PostgreSQL running locally on port `5433` (or update `backend/.env`)

### 2. Configure Environment, Database & Seed

```bash
# Switch to dev branch
git checkout dev

# In backend directory
cd backend
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:push
npm run seed
```

### 3. Run Backend API

```bash
npm run dev
# Starts on http://localhost:3000
```

### 4. Run Frontend Dashboard

```bash
# In a second terminal, from repo root
cd frontend
npm install
npm run dev
# Starts on http://localhost:5173
```

---

## Running the Simulation

From the repo root (on `dev`, with PostgreSQL running):

````bash

## Running the Webhook Simulator (Local)

After planning sends (via UI **Plan Sends** button or `POST /campaigns/1/plan`), run the simulator with **50 concurrent parallel requests**:

```bash
# From root
npm run simulate

# Or directly in backend
cd backend
npm run simulate
````

---

## API Endpoints

All timestamps are strictly **ISO-8601 UTC**.

| Method | Endpoint                 | Description                                                                       |
| :----- | :----------------------- | :-------------------------------------------------------------------------------- |
| `POST` | `/campaigns/:id/plan`    | Calculates and saves each send time per branch. Fully idempotent.                 |
| `GET`  | `/campaigns/:id/summary` | Aggregated counts per branch and status, plus min/max send windows.               |
| `GET`  | `/campaigns/:id/sends`   | Keyset-paginated list of sends. Supports `branchId`, `status`, `cursor`, `limit`. |
| `POST` | `/webhooks/provider`     | Receives carrier webhook events: `{ eventId, sendId, status, occurredAt }`.       |
| `GET`  | `/campaigns/:id/stream`  | Server-Sent Events (SSE) live updates stream.                                     |

---

## Architecture & Design Decisions

See `NOTES.md` for key architectural decisions, scaling bottlenecks at 100 branches / 5M members, and production delayed-dispatching patterns.
