Build a small app that plans SMS sends for a gym chain in three time zones and shows each message's delivery status live.

Background

We build AI agents that message and call gym members for gym chains.

A campaign sends one SMS to many members, across branches in different countries.

The SMS provider reports what happened to each message through webhooks.

AT A GLANCE

Stack: Node.js, TypeScript, Express, PostgreSQL, React + TypeScript. Any libraries are fine, including BullMQ and Redis.

Submit: a link to your Git repo, as a reply to this email.

SEED DATA Write a seed script that creates:

Branch 1, London Central (Europe/London): 2,200 members, 100 opted out of SMS

Branch 2, Kathmandu Durbar (Asia/Kathmandu): 1,400 members, 70 opted out

Branch 3, Sydney Harbour (Australia/Sydney): 1,400 members, 70 opted out

Each member has: id, branch_id, name, phone, sms_opt_out

Campaign 1, "Win-back October": all three branches, Fri 23 Oct to Thu 29 Oct 2026, in each branch's local dates

PART 1 – PLAN THE SENDS POST /campaigns/:id/plan creates one send per member. It only calculates and saves each send time. Nothing is sent and nothing runs on a timer.

Send only Monday to Saturday, 09:00–20:00 in the branch's local time

Each branch sends one message every 2 minutes: 09:00, 09:02 ... 19:58

Fill each branch's slots in member id order, earliest slot first

Opted-out member: status "skipped_opt_out"

No free slot before the campaign ends: status "not_scheduled"

Everyone else: status "planned", with a scheduledAt time

Calling plan twice must not create duplicates

PART 2 – DELIVERY WEBHOOKS POST /webhooks/provider receives one event per request:

{ "eventId": "evt_123", "sendId": 42, "status": "delivered", "occurredAt": "2026-10-23T08:02:11Z" }

Assume every "planned" send has already gone to the provider

status is one of: sent, delivered, undelivered, failed

The same event can arrive more than once, with the same eventId

Events can arrive out of order, and many at the same time

A status never moves backwards: planned -> sent -> final

delivered, undelivered and failed are final and never change

Store every raw event you receive

Simulator: write "npm run simulate". For every planned send it should:

Create one "sent" event and one final event: 85% delivered, 10% undelivered, 5% failed

Send each event 1–3 times, all shuffled together

Fire them at your API, 50 requests in parallel

PART 3 – CAMPAIGN PAGE (React + TypeScript) One page that shows:

Per branch: counts per status, plus the first and last send time in the branch's local time AND the viewer's local time

Sends table: all 5,000 sends, with filters by branch and status

Live status: rows update while the simulator runs, with no lag at about 50 changes per second

Live updates: your choice of SSE, WebSocket or polling. Explain why in NOTES.md

API Keep these endpoints so our test script can run. All timestamps are ISO-8601 UTC.

POST /campaigns/:id/plan – plans the sends

GET /campaigns/:id/summary – counts per branch and per status

GET /campaigns/:id/sends?branchId=&status=&cursor=&limit= – lists sends, one page at a time

POST /webhooks/provider – receives provider events

WHAT TO SUBMIT

A Git repo where "docker compose up" starts Postgres, the API and the web app

README.md: how to run the app, the tests and the simulator

Tests for the parts you think matter most

NOTES.md (one page at most):

Your key decisions and why

What you skipped

What breaks first at 100 branches and 5 million members

How you would send each message at its planned time in production, without two workers sending it twice

REVIEW

We run our own test script. It checks only the rules in this task

Every rule holds, even with duplicate and parallel requests

The database guarantees correctness, not only the application code

Clean code we would be happy to maintain

A clear UI that stays smooth with 5,000 live rows

In the follow-up call, you walk us through your solution and then make one change live

If anything is unclear, make a reasonable assumption and write it down in NOTES.md.
