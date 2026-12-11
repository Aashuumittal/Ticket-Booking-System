# Ticketline — Event Ticket Booking System

A full-stack event ticket booking system, built test-first for the Incubyte TDD kata.

Users browse upcoming events, search and filter them, and book tickets. Admins create and
manage events and raise their capacity. The part worth looking at closely is the
[concurrency handling](#how-concurrency-is-handled): seats are reserved in a single atomic
statement, so two people racing for the last seat can never both get it.

- **Backend** — Node.js, TypeScript, Express 5, PostgreSQL 16, JWT auth
- **Frontend** — React 19, TypeScript, Tailwind 4, Vite, React Router 7
- **Tests** — 249 tests (202 backend, 47 frontend) with Vitest and Supertest, run against a
  real PostgreSQL database rather than mocks

## Live demo

| | |
| --- | --- |
| **App** | https://ticket-booking-system-ashu-5246.vercel.app |
| **API** | https://ticket-booking-api-7zvk.onrender.com/health |

> **The first request can take 30 to 60 seconds.** The API runs on Render's free
> tier, which sleeps the service after about 15 minutes of inactivity and starts it again on
> the next request. A slow first load is the service waking up, not a broken deploy.
> Everything after that responds normally.

Register an account to browse and book. Admin screens need an admin account:

<!-- Fill in the admin you created with `npm run seed:admin`, or delete these two lines. -->
<!-- Demo admin: <email> / <password> -->

---

## Screenshots

| Upcoming events | Booking a ticket |
| --- | --- |
| ![Events list](docs/screenshots/03-events-desktop.png) | ![Booking dialog](docs/screenshots/04-booking-dialog-desktop.png) |

| My bookings | Admin — manage events |
| --- | --- |
| ![My bookings](docs/screenshots/10-my-bookings-desktop.png) | ![Admin events](docs/screenshots/13-admin-events-desktop.png) |

| Sign in | Mobile — events | Mobile — admin |
| --- | --- | --- |
| ![Sign in](docs/screenshots/01-login-desktop.png) | ![Events on mobile](docs/screenshots/08-events-mobile.png) | ![Admin on mobile](docs/screenshots/17-admin-mobile.png) |

<details>
<summary>More screenshots</summary>

| | |
| --- | --- |
| Register | ![Register](docs/screenshots/02-register-desktop.png) |
| Booking confirmed | ![Confirmed](docs/screenshots/05-booking-confirmed-desktop.png) |
| Search | ![Search](docs/screenshots/06-search-desktop.png) |
| Cancel confirmation | ![Cancel](docs/screenshots/11-cancel-dialog-desktop.png) |
| After cancelling | ![After cancel](docs/screenshots/12-bookings-after-cancel-desktop.png) |
| New event form | ![New event](docs/screenshots/14-admin-new-event-desktop.png) |
| Delete refused for a booked event | ![Delete refused](docs/screenshots/15-admin-delete-refused-desktop.png) |
| Mobile — sign in | ![Sign in on mobile](docs/screenshots/07-login-mobile.png) |
| Mobile — filters | ![Filters on mobile](docs/screenshots/09-filters-mobile.png) |
| Mobile — my bookings | ![Bookings on mobile](docs/screenshots/16-my-bookings-mobile.png) |

</details>

> Screenshots live in `docs/screenshots/`. To replace any of them, drop a PNG in that folder
> under the same filename and the links above pick it up with no edits.

---

## Quick start

### Prerequisites

- **Node.js 22 or newer.** The repo has an `.nvmrc`, so `nvm use` picks the right version:

  ```bash
  nvm install && nvm use   # reads .nvmrc
  node -v                  # v22.x
  ```

  Node 20 is not enough. Vite 8 needs 20.19+ and Vitest 5 needs 22+; on Node 20.11 the test
  run fails with a `node:util` `styleText` error, because that export only arrived in 20.12.

- Docker and Docker Compose (or a local PostgreSQL 16 instance)

### 1. Start PostgreSQL

```bash
docker compose up -d db
```

This starts PostgreSQL 16 and creates two databases: `ticket_booking` for development and
`ticket_booking_test` for the test suite, so tests never touch development data.

**The container publishes port 5433, not 5432**, so it does not clash with a PostgreSQL
already running on the host. The connection strings in `.env.example` already point there.

Running your own PostgreSQL instead? Create both databases and a `ticket` role, then point
the connection strings in `.env` at them — including the port, if yours is on 5432.

### 2. Backend

```bash
cp .env.example .env     # then set JWT_SECRET to a long random string
npm install
npm run migrate          # applies migrations/001_init.sql
npm run seed:demo        # optional: an admin plus eight sample events
npm run dev              # http://localhost:4000
```

Check it is up:

```bash
curl http://localhost:4000/health
# {"status":"ok"}
```

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev              # http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:4000`, so the browser sees a single
origin and no CORS configuration is needed. For a deployed build, set `VITE_API_URL` to the
API's public URL instead.

### Seed scripts

| Command | What it does |
| --- | --- |
| `npm run migrate` | Applies any pending SQL migrations. Safe to run repeatedly. |
| `npm run seed:admin` | Creates one admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Does nothing if that account already exists. |
| `npm run seed:demo` | Creates the admin plus eight sample events, for a populated screen to click around. |

### Signing in

`npm run seed:demo` creates an admin using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`,
defaulting to `admin@example.com` / `admin-password-1`. **Change these before deploying
anywhere.** Register any other account through the UI to get a normal, non-admin user.

### Environment variables

| Variable | Used by | Default | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | backend | — | Development database connection string. |
| `TEST_DATABASE_URL` | tests | `postgres://ticket:ticket@localhost:5433/ticket_booking_test` | Must name a database ending in `_test`; the reset helper refuses anything else. |
| `JWT_SECRET` | backend | — | Required. The server refuses to start without it. |
| `JWT_EXPIRES_IN` | backend | `1h` | Token lifetime. |
| `PORT` | backend | `4000` | |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | seeds | — | Used by `seed:admin` and `seed:demo`. |
| `CORS_ORIGIN` | backend | empty | Comma-separated browser origins allowed to call the API. Empty disables CORS, which is correct in development because the Vite proxy makes the frontend same-origin. |
| `NODE_ENV` | backend | — | Set to `production` when deployed. |
| `VITE_API_URL` | frontend | `''` (proxy) | Set for a deployed frontend. |
| `VITE_CURRENCY` / `VITE_LOCALE` | frontend | `INR` / `en-IN` | Display only; see [money](#money). |

### Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `docker compose up` fails to bind `0.0.0.0:5432` | Something else, usually a local PostgreSQL, already holds that port. The compose file publishes **5433** for this reason; if you pulled an older checkout, update it and the URLs in your `.env`. |
| `ECONNREFUSED ... :5433` | The container is not up yet. `docker compose ps` should show `db` as healthy; it takes a few seconds on first start. |
| `TypeError: ... styleText is not a function` from `node:util` | Node is older than 22. Run `nvm install && nvm use`, then `node -v` to confirm. |
| `Refusing to reset non-test database` | `TEST_DATABASE_URL` points at a database whose name does not end in `_test`. That guard is deliberate. |
| Tests fail with relation `events` does not exist | Migrations have not run against the test database. The suite applies them automatically, so this usually means `TEST_DATABASE_URL` is pointing somewhere unexpected. |

An existing `.env` is not updated by pulling. After changing ports, copy the new values
across from `.env.example` or recreate it.

---

## API

All responses are JSON. Errors use `{ "error": "a readable message" }`.

### Auth

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | public | Create an account. Returns the user; no token. |
| `POST` | `/api/auth/login` | public | Returns `{ token }`, a JWT carrying the user id and role. |

### Events

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/events` | signed in | Upcoming events, soonest first. Paged with `limit` and `offset`. |
| `GET` | `/api/events/search` | signed in | Filter by `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`, `includePast`. |
| `POST` | `/api/events` | admin | Create an event. |
| `PUT` | `/api/events/:id` | admin | Replace an event's details. |
| `DELETE` | `/api/events/:id` | admin | Delete an event that has no bookings. |
| `POST` | `/api/events/:id/add-seats` | admin | Raise capacity: `{ "seats": 50 }`. |

### Bookings

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | signed in | Book tickets: `{ "tickets": 2 }`. |
| `GET` | `/api/bookings/me` | signed in | The caller's own bookings, newest first. |
| `POST` | `/api/bookings/:id/cancel` | owner | Cancel a booking and return its seats. |

The event routes sit under "Events (Protected)" in the brief, so listing and searching
require a signed-in user of any role.

### Example

```bash
TOKEN=$(curl -s -X POST localhost:4000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"admin-password-1"}' | jq -r .token)

curl -s localhost:4000/api/events -H "Authorization: Bearer $TOKEN" | jq '.events[0]'
```

---

## Business rules

- **Unique event codes.** Enforced by a unique index, not just an application check, so two
  admins submitting the same code at once both get a clear `409` rather than a crash.
- **Ticket count.** A whole number from 1 up to the seats available, and at most 20 per
  booking. Anything else is rejected and the seat count does not move.
- **No booking a past event.** An event whose start time has passed cannot be booked.
  Exactly "now" counts as started.
- **Price snapshot.** A booking stores the ticket price at the moment of booking, so editing
  an event's price later never changes what someone already paid.
- **Cancellation.** Only the person who made the booking, and only before the event starts.
  Cancelling returns the seats and cannot happen twice.

### Decisions the brief left open

| Question | Decision | Why |
| --- | --- | --- |
| Deleting an event that has bookings | `409`, bookings untouched | Booking history should never be orphaned. A cancelled booking blocks deletion too, since it is still a record of what happened. |
| Creating an event in the past | `400` | An event that can never be booked is a mistake, not a feature. |
| Cancelling someone else's booking | `403` | Matches the brief's wording. Ownership is checked before state, so a stranger learns only that the booking is not theirs. |
| Can `PUT` change the seat count? | No | `add-seats` is the only way to change capacity, which means an update can never drop seats below what is already booked. |
| Editing an event that has already started | Allowed, if the start time is unchanged | A typo in a past event's name should still be fixable without rescheduling it. |
| Malformed id in the URL | `400` | Otherwise PostgreSQL raises `invalid input syntax for type uuid` and the client sees a `500`. |

### Money

Prices are decimal numbers at the API boundary (`1500`, `19.99`) and **integer cents inside**.
The conversion rounds rather than truncates, because `19.99 * 100` is `1998.9999999999998` in
floating point and truncating would store the wrong price. Amounts finer than cents are
rejected rather than silently rounded.

The database stores an amount with no currency attached; the symbol shown in the UI is a
frontend setting (`VITE_CURRENCY`).

---

## How concurrency is handled

This is the heart of the kata. If the code reads the seat count, checks it, and then writes
the new value as separate steps, two requests can both pass the check and the event is
oversold.

Booking is therefore **one conditional statement**:

```sql
UPDATE events
SET seats_available = seats_available - $2
WHERE id = $1
  AND seats_available >= $2
  AND starts_at > $3
RETURNING ticket_price_cents
```

- The check and the decrement happen together, so there is no window for a second request.
- `RETURNING` hands back the price in the same statement that takes the seats, so the amount
  recorded is the price at the moment of reservation.
- The booking row is inserted in the same transaction, so seats are never taken without a
  booking to show for them.
- If no row is updated, the service then reads the event to report the right reason: `404`,
  "already started", "sold out", or "only N seats left". The success path stays a single
  statement.

The same pattern covers the rest:

| Operation | Guard |
| --- | --- |
| Cancelling | Conditions live in the `UPDATE`, so a booking cannot be cancelled twice and its seats are returned exactly once. |
| Adding seats | One `UPDATE` raises the total and the available count together, so concurrent additions cannot overwrite each other. |
| Deleting an event | Relies on the `ON DELETE RESTRICT` foreign key rather than checking for bookings first, which would be open to a race. |
| Duplicate codes | The unique index is the real guard; the violation is mapped to a `409`. |

Database `CHECK` constraints (`seats_available >= 0`, `seats_available <= seats_total`) are
the final backstop if application code ever gets it wrong.

### Proving the tests actually catch it

Seven concurrency tests fire parallel requests at a real PostgreSQL database. They all passed
the first time they were run, because the atomic statement was written that way deliberately
rather than discovered through a failing test — **and a test that has never failed proves
nothing**. So the implementation was temporarily replaced with a naive read-check-write
version to confirm each test fails against it:

| Test | Against the naive version |
| --- | --- |
| 20 people booking 3 tickets each for 10 seats | 60 tickets sold for 10 seats |
| Bookings overlapping with add-seats | 38 seats of an expected 70; 32 lost to overwrites |
| One user booking 10 × 2 tickets on 15 seats | 20 tickets sold for 15 seats |
| 20 simultaneous attempts on the last seat (repository level) | 10 bookings for 1 seat |
| 60 attempts on 25 seats (repository level) | 60 bookings for 25 seats |

That exercise also exposed a weakness in the tests themselves. The API-level "ten requests for
the last seat" test **still passed** against the broken code, because HTTP requests do not
start close enough together to open the race for a single seat. Repository-level tests were
added for that reason, where attempts start microseconds apart, and those fail loudly. The
naive version was never committed.

---

## Testing

```bash
# Backend (needs PostgreSQL running)
npm test
npm run coverage

# Frontend
cd frontend && npm test
cd frontend && npm run coverage
```

Integration and concurrency tests run against a real PostgreSQL database, never mocks, so
constraints, transactions and row locks behave exactly as they do in production. Each test
file starts from a freshly migrated schema.

### Test report

```
Backend    Test Files  28 passed (28)
                Tests  202 passed (202)

Frontend   Test Files   7 passed (7)
                Tests   47 passed (47)
```

| Suite | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| Backend | 87.71% | 79.88% | 93.44% | 87.40% |
| Frontend | 41.32% | 47.41% | 40.00% | 41.59% |

Entry points are **counted rather than excluded** from the backend figure, so it is not
flattered by hiding untested files; `server.ts` and the three CLI scripts are most of what is
missing. On the frontend the tested parts are the booking rules, the API client, the token
handling and the events page flow; the auth context, routing, layout and the admin and
bookings pages are not unit tested and were verified in a real browser instead.

### What the tests cover

| Area | Examples |
| --- | --- |
| Auth | Registration, duplicate and case-insensitive emails, password hashing, login, and identical `401`s for an unknown email and a wrong password so accounts cannot be enumerated. |
| Event rules | Unique codes, past start dates, category and price validation, field length and overflow limits, admin-only access. |
| Search | Partial case-insensitive matching, combined filters, inclusive ranges, and LIKE wildcards escaped so a search for `_` does not match every event. |
| Booking | Totals, the price snapshot, sold-out and oversized requests, started events, and per-booking limits. |
| Cancellation | Ownership, double cancellation, started events, and seats returned exactly once. |
| Concurrency | Parallel bookings, cancellations and seat additions, with the invariant that available seats plus confirmed tickets always equals the total. |
| Frontend | Book button disabled when sold out or started, booking totals including sub-unit prices, cancel visibility rules, API error handling, and the events page flow. |

---

## Project structure

```
.
├── migrations/              SQL migrations, applied in filename order
├── src/                     Backend
│   ├── config/              Environment reading, in one place
│   ├── db/                  Pool, migration runner, seed scripts
│   ├── middleware/          Auth, validation, error handling
│   ├── modules/
│   │   ├── auth/            Routes, service, repository, schemas
│   │   ├── events/          …the same four layers per feature
│   │   └── bookings/
│   └── shared/              Errors, clock, money, LIKE escaping
├── tests/
│   ├── unit/                Services with stub repositories and a fixed clock
│   ├── integration/         HTTP tests against a real database
│   ├── concurrency/         Parallel requests, proving seats cannot be oversold
│   └── helpers/             Test database setup and fixtures
├── frontend/src/
│   ├── api/                 Fetch client, token store, types
│   ├── auth/                Auth context
│   ├── components/          Buttons, fields, modal, toasts, layout
│   ├── features/            Event cards, filters, booking and admin dialogs
│   └── pages/               Login, register, events, bookings, admin
├── docs/screenshots/
└── prompts/                 AI chat history
```

Each backend feature is split into **routes** (HTTP only), **service** (rules, no SQL) and
**repository** (SQL, behind an interface). Services depend on the interface rather than on
`pg`, which is what lets the unit tests run with stub repositories and a fixed clock.

---

## Scaling to 10M–100M users

None of this is built. It is the design the current code would grow into, and the trade-offs
behind it.

Registered users and concurrent users are very different numbers. The traffic has two shapes,
and they need opposite things:

**Browsing is read-heavy and cacheable.** Most visitors look at many events and book none.
Serve the frontend from a CDN, cache event listings and search results in Redis for a few
seconds, and send those reads to PostgreSQL **read replicas**. A few seconds of staleness on a
listing is harmless.

**Booking is write-heavy and concentrated.** Every booking for one popular event updates the
same row, so replicas do not help at all — and a booking must never read a stale seat count,
so it always goes to the primary.

```
Users → CDN (static frontend)
      → Load balancer → Express API (stateless, many instances)
            ├─ Browse/search → Redis cache → read replicas
            └─ Booking      → waiting room → Redis seat counter
                                           → PostgreSQL primary
```

| Concern | Approach |
| --- | --- |
| Separate the paths | Different routes, instances and rate limits for browsing and booking, so a search surge never slows a sale. |
| The thundering herd | A **virtual waiting room**: when a sale opens, visitors get a queue position and only a controlled number per second reach the booking endpoint. This turns a stampede into a steady stream. |
| The hot row | For the hottest events, hold the live counter in Redis and reserve with an atomic decrement, writing the confirmed booking to PostgreSQL behind it. The cost is **two sources of truth**, which needs a reconciliation job; worth it only when measurement shows the single row is the bottleneck. |
| Bots | Per-user and per-IP rate limiting, and a challenge at the booking step. Without it, scripts take most of the inventory. |
| Database growth | Connection pooling (PgBouncer) long before sharding. Partition `bookings` by event or date once it is large. Shard only when measurements demand it. |

The honest summary: a single well-indexed PostgreSQL instance handles a great deal. The
ordering above is deliberate — cache, then replicas, then queueing, and only then anything
that splits the source of truth.

---

## Seat holds with a TTL, and payment webhooks

Also not built. The brief's booking endpoint confirms immediately, and this project follows
the brief. This is how it would work with payment in the middle.

### States

Two statuses are not enough once money is involved. A hold can end three ways: payment
succeeds, payment fails, or time runs out.

| Internal status | Meaning | Seats |
| --- | --- | --- |
| `held` | Reserved, awaiting payment, with `expires_at` | counted as taken |
| `payment_in_progress` | Checkout started; expiry extended to the provider's timeout | counted as taken |
| `confirmed` | Paid before expiry | sold |
| `cancelled` | Cancelled by the user, or refunded | returned |
| `expired` | Timed out unpaid | returned |

Publicly, `held` surfaces as `pending` and `expired` as `cancelled` with a reason, which keeps
the brief's `confirmed` / `cancelled` contract intact.

Availability becomes `total − confirmed − active holds`.

### The flow

1. **Book** reserves the seats atomically, exactly as today, and writes a `held` booking with
   `expires_at = now + 5 minutes`.
2. **Payment starts** → `payment_in_progress`, and the expiry extends to the payment
   provider's own timeout, so a slow card form cannot lose the seats.
3. **Confirm** is a conditional transition: `payment_in_progress → confirmed`, only while the
   hold is still live.
4. **Expiry** happens two ways, both idempotent: a sweeper job, and lazily on access. Only the
   transition that actually changes the row releases the seats, so a sweeper and a user
   request can never return them twice.

### The race everyone gets wrong

Payment succeeds at 4:59.9; the confirm arrives at 5:00.2, after the sweeper has already
released the seats.

**The database transition decides the outcome, not the clock and not the payment provider.**
Whichever conditional update commits first wins. If expiry won, the late confirm fails its
check — and the customer has already paid, so the handler **refunds** rather than confirming.
Refunding is always safe; re-confirming would need a fresh seat reservation that may no longer
be possible, leaving you holding someone's money with no ticket.

### Idempotency, in three places

| Boundary | Key | Prevents |
| --- | --- | --- |
| Client → API | `Idempotency-Key` header, stored with a hash of the body | A double-click creating two bookings or two payment sessions. |
| API → payment provider | Our payment attempt id | A double charge when our request times out and we retry. **Never retry with a new key** — a timeout means the outcome is unknown. |
| Provider → our webhook | The provider's event id, with a unique constraint | Duplicate webhook deliveries, which every provider sends. |

Plus a partial unique index allowing **one succeeded payment per booking**, so two tabs paying
at once cannot both be recorded even if the webhooks race.

The webhook, not the browser, is authoritative: users close the tab before the redirect.

A nightly **reconciliation job** matches provider payments against bookings and refunds
anything that slipped through. It is the safety net for whatever the rules above miss.

---

## Known limitations

- **The token is kept in `localStorage`**, which any script on the page can read, so a
  cross-site scripting flaw could steal it. An httpOnly, SameSite cookie would be safer; this
  was the simpler choice for a kata and is called out rather than hidden.
- **No refresh tokens.** When the hour is up the session ends and the user signs in again.
- **No rate limiting** on login or booking. Both want it before any real deployment.
- **`GET /api/bookings/me` returns up to 100 bookings** in the UI; real paging controls are
  not built.
- **Search matches name and venue separately**, as the brief describes, rather than offering
  one combined keyword search.
- **Not deployed.** The optional live link is not part of this submission.

---

## Deployment

| Piece | Where | Notes |
| --- | --- | --- |
| Frontend | Vercel | Root directory `frontend`, Vite preset, Node 22. `vercel.json` rewrites every path to `index.html` for client-side routing. |
| API | Render (Singapore, free) | Build `npm ci --include=dev && npm run build`, start `npm run migrate:prod && npm start`. |
| Database | Neon PostgreSQL | Managed, with SSL required. |

Both redeploy automatically on a push to `main`.

### Things worth knowing if you redeploy this yourself

- **`npm ci --include=dev` is deliberate.** With `NODE_ENV=production` set, npm skips
  devDependencies, and TypeScript is one of them, so a plain `npm install` fails the build.
- **Migrations run from compiled JavaScript**, not tsx. `npm run migrate` uses tsx, which is a
  devDependency and is not present at runtime; `migrate:prod` runs `dist/db/run-migrations.js`
  instead. It runs on each boot and is idempotent, because applied migrations are recorded in
  `schema_migrations`.
- **`VITE_API_URL` must exist before the frontend is built.** Vite replaces it at build time,
  not at runtime, so setting it afterwards does nothing until the next build.
- **`CORS_ORIGIN` on the API must list the exact frontend origin**, scheme included. Without a
  match the API still answers, but the browser refuses to hand the response to the page.

### Environment variables in production

Set on Render: `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `NODE_ENV=production`,
`JWT_EXPIRES_IN`. Set on Vercel: `VITE_API_URL`. None of them live in the repository.

Render's free tier has no shell, so the production database is seeded from a machine that can
reach it:

```bash
DATABASE_URL="<connection string>" npm run seed:admin
DATABASE_URL="<connection string>" npm run seed:demo   # optional sample events
```

---

## My AI Usage

> **Note to myself before pushing:** the factual record below is accurate, but the
> *Reflection* section should be rewritten in my own words before submitting — it is meant to
> be a personal reflection, and I should also be ready to discuss any of this in the
> interview.

### Which tools I used

**Claude (Anthropic)**, used through an agentic coding session for the whole project. No other
AI tools were used.

### How I used it

I drove the work as a conversation, deciding the scope and the trade-offs myself and having
Claude write and run the code:

- **Design before code.** Before any implementation I worked through the race condition in a
  ticket booking system, the choice between PostgreSQL and MongoDB, how read replicas and
  queueing would fit at scale, and a full seat-hold-with-TTL and payment-webhook design. I
  then deliberately **cut the holds and webhooks from the build** and kept them as design
  notes, because the brief's endpoint confirms immediately and I did not want to
  over-engineer the submission.
- **Locking the plan.** I had the schema, the folder structure and the TDD test order written
  out and confirmed the open decisions (delete with bookings → `409`, past start date →
  `400`, cancelling someone else's booking → `403`) before writing the first test.
- **Red → Green, commit by commit.** Each step was a failing test committed on its own,
  followed by the implementation. The git history shows this; the commit messages record what
  failed and why.
- **Corrections I made along the way.** I asked for the API to take a decimal `ticketPrice`
  rather than cents, because it matches the brief and is easier to use from the frontend. I
  also pointed out that the concurrency tests should cover booking against `add-seats` rather
  than inventing a seat-removal endpoint the brief does not have.
- **Reviewing what came back.** Several things only surfaced because the output was checked
  rather than trusted — see below.

### What the AI got wrong, and what checking caught

Worth being specific about, because this is the interesting part:

- **Tests that passed on the first run were labelled honestly.** Several test batches (bcrypt
  storage, wrong-credential `401`s, the cancellation rules) passed immediately because the
  behaviour already existed. They are committed as regression tests with commit messages
  saying so, rather than being dressed up as Red steps.
- **The concurrency tests were verified by sabotage.** They all passed first time, so the
  implementation was temporarily swapped for a naive read-check-write version to prove each
  test could fail. That exposed a genuine weakness: the API-level "last seat" test passed even
  against the broken code, so repository-level tests were added.
- **Integer overflow.** Pushing oversized values at the API returned `500`s from PostgreSQL
  rather than `400`s. Caps were added, chosen so a whole booking cannot overflow an `INTEGER`.
- **A real bug in the frontend**, found by writing a test for it: the booking dialog kept its
  ticket count between openings, so choosing three tickets for one event and then opening
  another started at three.
- **Mistakes in the AI's own test code.** A test helper used `$4 * $3` with untyped
  parameters, which PostgreSQL rejects; a screenshot script navigated before login finished
  and reported a failure that was not real.

### Reflection

Working on this project taught me that AI works best as a fast pair programmer rather than something you just hand a problem to and trust blindly. It saved a lot of time on repetitive setup, boilerplate, and turning an agreed design into clean layers, and it was helpful for catching subtle edge cases like floating-point rounding on prices (`19.99 * 100`). At the same time, it tended to overbuild if I didn't keep it in check—for example, it would have happily coded out the full seat-hold and payment webhook flow even though the assignment only asked for the system design.

The real decisions still had to come from me: deciding what belonged in the working app versus the design section, picking the right HTTP status codes for edge cases, and making sure the tests actually proved the behavior. Deliberately breaking the concurrency query to verify the test suite was the biggest takeaway for me—seeing all green tests at first felt reassuring, until that check showed one of the tests wasn't actually catching an oversell. Catching UI and setup details during testing, like the booking modal holding onto its previous ticket count and matching the local Node and Postgres ports, also reinforced how important hands-on verification is.

---

## AI chat history

The complete, unedited AI chat transcripts for this project are stored in `prompts/` (with only credentials, personal details, and local machine paths redacted).
