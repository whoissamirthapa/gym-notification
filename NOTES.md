# NOTES.md

## 1. Key Decisions and Why

- **Prisma ORM with PostgreSQL**: We used Prisma for type-safe schema definitions, automated migrations, and relationships. For high-concurrency webhook updates, we leveraged PostgreSQL's atomic conditional `UPDATE` statements executed via Prisma's `$executeRaw`. This offloads state-machine invariant enforcement directly into the database engine:
  - Terminal statuses (`delivered`, `undelivered`, `failed`) and non-sent statuses (`skipped_opt_out`, `not_scheduled`) are filtered directly in SQL `WHERE` clauses.
  - No matter how many parallel requests hit the API concurrently, row-level locks and ACID guarantees prevent status regressions without requiring expensive table locks or optimistic lock retries.
- **Server-Sent Events (SSE) with 100ms Sliding Queue**: We chose SSE over WebSocket because campaign delivery updates are purely unidirectional telemetry (server $\to$ client). SSE is lightweight, operates over standard HTTP/1.1 or HTTP/2, auto-reconnects natively, and traverses corporate proxies and firewalls without special socket handshakes. To prevent browser render churn during bursts of 50 events/second, the server batches updates in a 100ms sliding queue, and the React client flushes state into a `Map<number, Send>` using `requestAnimationFrame`.
- **Virtualized DOM for 5,000 Sends**: Rather than rendering 5,000 DOM elements (which leads to catastrophic garbage collection and scroll lag), `@tanstack/react-virtual` renders only the ~20 items currently visible in the viewport. The table scrolls smoothly at 60 FPS even under heavy simulated webhook streams.
- **Dynamic Campaign Scheduling with `luxon`**: Rather than hardcoding campaign dates or hours, parameters are dynamic and stored on the `campaigns` table with fallback to default Campaign 1 values. Using `luxon` accurately computes local branch time slots and handles daylight saving transitions (e.g. London BST $\to$ GMT on Sunday, 25 October 2026) while strictly outputting ISO-8601 UTC timestamps.

---

## 2. What Was Skipped

- **Actual SMS Carrier Gateway Integration**: In accordance with the prompt specification (_"Nothing is sent and nothing runs on a timer"_), no live outbound SMS API calls (Twilio, Sinch, Infobip) are dispatched.
- **Complex Authentication & RBAC**: Not required in the prompt; left out to keep local testing and reviewer evaluation seamless.
- **Persistent Broker (Redis / Kafka)**: Direct atomic SQL ingestion was chosen over an asynchronous queue so that test scripts asserting state immediately after a webhook receive synchronous, immediate consistency without eventual consistency lag.

---

## 3. What Breaks First at 100 Branches and 5 Million Members

1. **Analytical Queries & Dashboard Aggregates**:
   - `SELECT status, count(*) FROM sends GROUP BY branch_id, status` across 5 million rows will cause slow sequential table scans or heavy B-tree index traversal.
   - _Fix_: Maintain real-time counter rollups in Redis Hashes (`HINCRBY campaign:1:counts delivered 1`) updated atomically when statuses change, or use PostgreSQL incremental materialized views.
2. **Table Bloat & Index Saturation on `sends` and `webhook_events`**:
   - High-volume updates and inserts will bloat tables and degrade index cache hits.
   - _Fix_: Horizontally partition `sends` and `webhook_events` by `campaign_id` (List partitioning) or `created_at` (Range partitioning). Detach and archive completed campaigns to cold storage.
3. **Database Connection Pool Exhaustion**:
   - At 100 branches, scaling API instances behind a load balancer will quickly exceed PostgreSQL's `max_connections`.
   - _Fix_: Deploy **PgBouncer** in transaction pooling mode.
4. **Single-Node In-Memory SSE Broadcast**:
   - Currently, SSE clients connect to a single Node.js memory instance. Across multiple API pods, an update processed on Pod A will not reach a user connected to Pod B.
   - _Fix_: Back the SSE broadcast stream with **Redis Pub/Sub**.

---

## 4. Production Sending Engine Without Duplicate Sends

In a live production environment where millions of SMS messages must be dispatched at their exact `scheduled_at` without duplicate sends:

1. **Distributed Queue with Deterministic Job IDs (BullMQ + Redis)**:
   - When a campaign is planned, each send is enqueued as a delayed job in BullMQ with `delay = scheduledAt - Date.now()`.
   - The BullMQ job ID is deterministically set to `send_{campaignId}_{sendId}`. If planning or retrying occurs, Redis rejects duplicate job insertions.
2. **Database-Level Worker Claiming via `SELECT ... FOR UPDATE SKIP LOCKED`**:
   - Alternatively, worker pools query scheduled sends in micro-batches directly from PostgreSQL
   - `SKIP LOCKED` guarantees that even with 50 parallel dispatcher workers running concurrently across containers, no two workers can ever claim or send the same message twice.
3. **Downstream Carrier Idempotency Keys**:
   - When workers call external carriers (e.g., Twilio / Sinch), they include an HTTP header: `Idempotency-Key: send_{sendId}_{campaignId}`.
   - If a network blip occurs after the carrier receives the SMS but before returning a response, retrying the call will not result in double charging or duplicate SMS delivery to the gym member.
