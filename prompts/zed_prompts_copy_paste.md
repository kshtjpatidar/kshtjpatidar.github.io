# Event Ticket Booking System: Zed AI prompts (copy-paste)

Deadline: Sunday 13 December 2026, 10:00 PM IST. Prompts are unwrapped. Replace anything in [square brackets].

## Files to create first

### `.rules`

```markdown
# Project rules: Event Ticket Booking System (read before every task)

## Stack
- Monorepo: /backend and /frontend.
- Backend: Node 20+, TypeScript strict, Express, better-sqlite3 (file DB), zod, bcryptjs, jsonwebtoken, Vitest + Supertest.
- Frontend: Vite, React 18 + TypeScript, Tailwind CSS, React Router, Vitest + React Testing Library.
- Do NOT add a dependency without asking me first and giving a one-line reason.

## Process (non-negotiable)
1. TDD. When I say "tests only", write ONLY tests and do not touch src/. Never write tests and implementation in the same step.
2. When I say "make it pass", write the MINIMUM code to turn the failing tests green. Nothing speculative.
3. Refactor only when I ask, and only with all tests green.
4. Run the test command yourself and paste the REAL output. Never say tests pass unless you ran them in this step.
5. Before coding: give a plan in 6 bullets or fewer. After coding: list every file you changed.
6. Never edit files I did not mention. Never delete or weaken a test to make it pass; if a test looks wrong, tell me why and wait.
7. Do not run git commit. I commit myself.

## Architecture
- routes -> controllers -> services -> repositories.
- Controllers: validate input (zod), call a service, map the result to HTTP. No business rules.
- Services: all business rules. No Express types. No SQL.
- Repositories: all SQL, parameterised queries only.
- Inject Clock and repositories through constructors. Never call Date.now() or new Date() inside services; use clock.now().
- Money is integer minor units internally. Dates are ISO-8601 UTC strings.

## Code quality
- TypeScript strict. No `any`, no non-null `!` without a comment saying why it is safe.
- No dead code, unused exports, TODO stubs, placeholder data, or console.log.
- Comments explain WHY (a business rule or invariant), never restate the code. Public functions get a one-line doc comment.
- Errors: throw AppError(status, code, message, details?). One error middleware. Response shape: { "error": { "code", "message", "details"? } }.
- Names are domain words (booking, seatsAvailable), not util/helper/manager/data.
- Small functions, one reason to change. Do not invent abstractions that have a single caller.

## Business rules (source of truth)
- Event: id, code (unique, case-insensitive, stored trimmed + uppercase), name, venue, category (concert|conference|sports|theatre), startsAt, price, seatsAvailable.
- Only admins create/update/delete events and add seats. Registration always creates role "user"; the client can never choose a role.
- tickets must be an integer >= 1 and <= seatsAvailable. Invalid input is rejected and seatsAvailable never changes.
- An event with startsAt <= now cannot be booked.
- Booking stores user, event, tickets, totalPrice (price at booking time x tickets), bookedAt, status (confirmed|cancelled).
- Cancel: only the booking owner, only while now < event.startsAt, never twice; cancelling returns the tickets to seatsAvailable.
```

### `.gitmessage`

```
# <type>(<scope>): <subject>   (types: test, feat, refactor, fix, docs, chore)
# In the body, say RED / GREEN / REFACTOR and what the AI did vs what you did.
# DELETE the trailer below on commits where no AI was used.



Co-authored-by: Zed AI (<model you used>) <AI@users.noreply.github.com>
```


---

## Part 0. Repo, rules and Zed workflow (30 min)

**Goal:** A brand-new repository whose first commit is dated after you received the assessment, with the AI rules file, commit template and prompts/ folder in place before any code exists.

- mkdir event-ticket-booking && cd event-ticket-booking && git init -b main
- mkdir backend frontend prompts docs docs/screenshots
- Create .gitignore (node_modules, dist, coverage, .env, *.db, *.sqlite, .DS_Store, backend/data).
- Create .rules from Appendix A and .gitmessage from Appendix B, then: git config commit.template .gitmessage
- git add -A && git commit -m "chore: initialise repository with project rules"   (no AI trailer unless AI wrote part of it)
- Open the folder in Zed (File > Open Folder), open the Agent Panel, select the Write profile and choose your model.
**Commits:**

- `chore: initialise repository with project rules`

---

## Part 1. Backend scaffold, config, DB schema, test harness (45 min)

**Goal:** A running Express + TypeScript app factory, fail-fast config, a real file-based SQLite schema, and a test harness with a controllable clock. No business endpoints yet.


### PROMPT 1.1  Scaffold + health check (test first)

````text
Set up /backend only. No business logic yet. Follow .rules.

Write the health-check test FIRST, show it failing, then implement.

- Dev deps: vitest, supertest, @vitest/coverage-v8, typescript, tsx, eslint + typescript-eslint, @types/*. Runtime deps: express, better-sqlite3, zod, bcryptjs, jsonwebtoken, cors, helmet, dotenv. Nothing else.
- Folders: src/{config,db,domain,repositories,services,controllers,routes,middleware,utils}, tests/{unit,integration,helpers}.
- src/app.ts exports createApp(deps) where deps = { db, clock, config }. src/server.ts is the ONLY file that calls listen().
- src/utils/clock.ts: interface Clock { now(): Date }, class SystemClock. FakeClock (set(date), advance(ms)) lives in tests/helpers.
- src/config/env.ts: parse process.env with zod and fail fast with a readable message. Vars: PORT, DATABASE_PATH, JWT_SECRET (min 32 chars), JWT_EXPIRES_IN, BCRYPT_COST (default 10), ADMIN_EMAIL, ADMIN_PASSWORD, CORS_ORIGIN. Provide .env.example with NO real secrets.
- npm scripts: dev, build, start, test, test:coverage, lint, typecheck.
- One route: GET /api/health -> { "status": "ok" }.

Give me the plan first. Afterwards list changed files and paste the real output of npm run typecheck and npm test.
````


### PROMPT 1.2  RED: schema + test context

````text
Tests only (RED). Do not create anything under src/db yet.

Create tests/helpers/testContext.ts and tests/integration/schema.test.ts.

createTestContext() must: create a fresh SQLite FILE inside os.tmpdir() (never :memory:), call migrate(db), build a FakeClock starting at 2026-12-14T10:00:00.000Z, build app = createApp({db, clock, config}), and return { db, clock, app, cleanup() } where cleanup closes and deletes the file.

schema.test.ts asserts: tables users, events, bookings exist; users.email is unique and case-insensitive; events.code is unique and case-insensitive; PRAGMA foreign_keys is ON; bookings.status rejects anything except 'confirmed' or 'cancelled'; events.seats_available cannot be set below 0 (CHECK constraint); bookings.tickets cannot be < 1.

Run the suite and paste the output. It must fail because src/db/migrate is missing, not because of a typo in the test.
````


### PROMPT 1.3  GREEN: schema + migrate

````text
Make the failing schema tests pass with the minimum code.

Create src/db/schema.sql EXACTLY as below, src/db/connection.ts (opens the file, sets PRAGMA foreign_keys = ON and journal_mode = WAL) and src/db/migrate.ts (idempotent: running it twice is safe; add a test for that).

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  venue TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('concert','conference','sports','theatre')),
  starts_at TEXT NOT NULL,
  price_minor INTEGER NOT NULL CHECK (price_minor >= 0),
  seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  tickets INTEGER NOT NULL CHECK (tickets >= 1),
  total_price_minor INTEGER NOT NULL CHECK (total_price_minor >= 0),
  booked_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled')),
  cancelled_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_events_starts_at ON events(starts_at);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);

Make server.ts run migrate() at start-up. Do not add ORM code. Show the real test output.
````

**Commits:**

- `test(health): red - health endpoint responds ok`
- `chore(backend): scaffold express app, config and tooling   (green)`
- `test(db): red - schema constraints and test context`
- `feat(db): green - sqlite schema and idempotent migrate`

---

## Part 2. Authentication: register, login, JWT, roles (60 min)

**Goal:** Register/login with hashed passwords, JWT issuance and verification, authenticate + requireAdmin middleware, and an admin seed script. Role can never be self-assigned.


### PROMPT 2.1  RED: auth tests

````text
Tests only (RED). Do not touch src/. Create tests/integration/auth.test.ts and tests/unit/authMiddleware.test.ts using createTestContext().

POST /api/auth/register
- 201 and { user: { id, name, email, role: "user" } } for valid { name, email, password }
- the password is stored hashed: read the row from the db, hash != plaintext, bcrypt.compare is true
- the response never contains password or passwordHash
- a body containing { role: "admin" } is ignored; the stored role is "user"
- 400 VALIDATION_ERROR (with details naming the fields) for: missing name, invalid email, password shorter than 8 chars
- 409 EMAIL_TAKEN for an existing email, case-insensitive (A@x.com vs a@x.com)

POST /api/auth/login
- 200 { token, user } for correct credentials; the token is a JWT whose sub is the user id and which carries the role
- 401 INVALID_CREDENTIALS with the IDENTICAL message for a wrong password and for an unknown email
- 400 for missing fields

authenticate middleware (mount it on a tiny test-only route)
- 401 UNAUTHENTICATED for: no header, wrong scheme, garbage token, token signed with a different secret, expired token (advance FakeClock beyond the expiry)
- valid token -> req.user = { id, role }
requireAdmin: 403 FORBIDDEN for role user; passes for admin.

Run the suite and paste the failing output.
````


### PROMPT 2.2  GREEN: implement auth

````text
Make the failing auth tests pass with the minimum code. Follow the layering in .rules: AuthController -> AuthService -> UserRepository (SQL only).

- Hash with bcryptjs using config.BCRYPT_COST (the test context sets it to 4 to keep tests fast).
- JWT via jsonwebtoken: sign with sub, role and iat taken from clock.now(); verify with the clockTimestamp option set from clock.now() so the expiry test works with FakeClock. Reject the "none" algorithm: pass algorithms: ["HS256"] explicitly.
- Validate bodies with zod schemas in src/domain/authSchemas.ts. Normalise email with trim + lowercase.
- Add the central error middleware and AppError class now (shape in .rules) if they do not exist.
- The user's role must come from the database, never from the request body.

List files changed and paste real test output.
````


### PROMPT 2.3  Admin seed (test first) + refactor

````text
Part A, tests only: add tests/integration/seedAdmin.test.ts for a seedAdmin(db, config, hash) function: creates an admin from ADMIN_EMAIL / ADMIN_PASSWORD; running it twice creates exactly one row; it never downgrades or duplicates an existing user with that email. Show it failing.

Part B, make it pass, then wire `npm run seed:admin` (src/scripts/seedAdmin.ts).

Part C, refactor with tests green: remove duplication between the register and login services, make sure no file other than the auth service touches bcrypt or jsonwebtoken, and confirm error codes are constants in one file (src/domain/errorCodes.ts). Do not change behaviour. Paste test output before and after the refactor.
````

**Commits:**

- `test(auth): red - register, login and token verification`
- `feat(auth): green - register, login, jwt and role middleware`
- `test(auth): red - admin seed is idempotent`
- `feat(auth): green - seed admin script`
- `refactor(auth): centralise error codes and crypto access`

---

## Part 3. Events: create, update, delete (admin) (75 min)

**Goal:** Admin-only event writes, unique event code (case-insensitive, clear 409), money handled in integer minor units, and a clean EventRepository.


### PROMPT 3.1  RED: event write tests

````text
Tests only (RED). Do not touch src/. Create tests/helpers/factories.ts (registerUser, loginAs('user'|'admin') returning a token, buildEventPayload(overrides) with startsAt = clock.now() + 7 days), tests/unit/money.test.ts and tests/integration/events.write.test.ts.

Event JSON: { id, code, name, venue, category, startsAt (ISO UTC), price (number, e.g. 499.5), seatsAvailable, createdAt, updatedAt }. Money is stored as integer minor units; conversion lives ONLY in src/domain/money.ts.

money unit tests: toMinor(499.99) = 49999; toMinor(0.1 + 0.2) = 30 (no float drift); more than 2 decimals rejected; negative rejected; NaN/Infinity rejected; fromMinor(49999) = 499.99.

POST /api/events (admin only)
- 201 returns the event; the code is stored trimmed and UPPERCASED
- 401 without a token; 403 for role user
- 400 for: blank name, venue or code; category outside concert|conference|sports|theatre; startsAt not ISO-8601 or not in the future (per FakeClock); price negative / NaN / > 2 decimals; seatsAvailable not an integer >= 0
- 409 DUPLICATE_EVENT_CODE if the code already exists in ANY case ("rock-01" vs "ROCK-01"); the message names the code; no row is created

PUT /api/events/:id (admin only) updates code, name, venue, category, startsAt, price. A seatsAvailable field in the body is rejected with 400 (seats only change through booking, cancelling and add-seats).
- 404 unknown id; 409 DUPLICATE_EVENT_CODE if the new code belongs to ANOTHER event; keeping its own code is fine; same validation rules as create
- updatedAt changes, createdAt does not

DELETE /api/events/:id (admin only)
- 204; 404 unknown; 409 EVENT_HAS_BOOKINGS if any booking row exists (insert one directly through db in the test)

Run the suite and paste the failing output.
````


### PROMPT 3.2  GREEN: implement events write path

````text
Make the failing tests pass with the minimum code. EventController -> EventService -> EventRepository (interface) + SqliteEventRepository.

- zod schemas in src/domain/eventSchemas.ts; category is a single exported const array reused by the schema and the types.
- startsAt must be strictly after clock.now(); the service decides, using the injected Clock.
- Map the SQLite UNIQUE constraint error to DUPLICATE_EVENT_CODE inside the repository (catch only that specific error, rethrow everything else). Do not pre-check with a SELECT and then insert; the constraint is the source of truth.
- All SQL parameterised. No string concatenation.

List files changed; paste real output.
````


### PROMPT 3.3  REFACTOR (tests stay green)

````text
Refactor only, no behaviour change. Review the diff of Part 3 and: remove duplication between create and update validation (share one base schema), make sure no SQL exists outside repositories, make sure no service imports express, and confirm every public function has a one-line doc comment that explains a rule, not the syntax. Delete anything unused. Paste test output before and after. Summarise in 5 bullets what you changed.
````

**Commits:**

- `test(money): red - integer minor unit conversion`
- `feat(money): green - toMinor and fromMinor`
- `test(events): red - admin create, update, delete and unique code`
- `feat(events): green - event write endpoints`
- `refactor(events): share validation schema, tidy repository`

---

## Part 4. Events: upcoming list and search (45 min)

**Goal:** GET /api/events (upcoming only) and GET /api/events/search (name, venue, category, date range, price range), safe against SQL injection and LIKE wildcards.


### PROMPT 4.1  RED: read and search tests

````text
Tests only (RED). Create tests/integration/events.read.test.ts. Do not touch src/.

GET /api/events (any authenticated user; 401 otherwise)
- returns only events with startsAt > clock.now(), ordered by startsAt ascending
- sold-out events ARE included (seatsAvailable: 0) so the UI can show "Sold out"
- an event whose startsAt equals now is excluded; advance FakeClock and show an event disappear

GET /api/events/search (all params optional, combined with AND)
- q: case-insensitive substring on name. venue: case-insensitive substring on venue
- category: exact match; invalid category -> 400
- dateFrom / dateTo: ISO date or datetime, inclusive; dateFrom > dateTo -> 400; unparsable -> 400
- minPrice / maxPrice: numbers >= 0, inclusive; min > max -> 400
- results remain upcoming-only and sorted by startsAt
- q="%" matches only a literal percent sign (escape LIKE wildcards % _ and the escape char)
- q="'; DROP TABLE events;--" returns an empty list and the events table still exists
- /api/events/search is not captured by a parameter route (assert 200)
Use a table-driven test (it.each) for filter combinations, including all five filters at once.

Paste the failing output.
````


### PROMPT 4.2  GREEN: implement

````text
Make the failing tests pass with the minimum code. Build the WHERE clause from a list of fragments plus a parallel array of bound parameters inside the repository (no user text in the SQL string). Escape LIKE wildcards with an ESCAPE clause. Register /search before any /:id route. Convert prices with src/domain/money.ts. Parse and validate the query string with one zod schema (coerce numbers, reject NaN). Paste real output.
````

**Commits:**

- `test(events): red - upcoming list and search filters`
- `feat(events): green - list and search endpoints`

---

## Part 5. Booking: the core business rules (60 min)

**Goal:** POST /api/events/:id/book with strict ticket validation, past-event rejection, price snapshot, and atomic seat decrement. This is the part reviewers will read most closely.


### PROMPT 5.1  RED: booking tests

````text
Tests only (RED). Create tests/integration/bookings.create.test.ts and tests/unit/bookingPolicy.test.ts. Do not touch src/.

POST /api/events/:id/book { "tickets": n } (any authenticated user, admins included)
Happy path
- 201 { booking: { id, eventId, userId, tickets, totalPrice, bookedAt, status: "confirmed" } }; bookedAt equals FakeClock.now(); the event's seatsAvailable dropped by exactly `tickets` (verify through the db)
- totalPrice = ticket price at booking time x tickets, computed in integer minor units (499.99 x 3 = 1499.97)
- after an admin changes the event price, the stored totals of existing bookings do not change
Validation (in EVERY case assert seatsAvailable is unchanged and no booking row exists)
- 400 VALIDATION_ERROR for tickets: missing, 0, -1, 1.5, "2", null, NaN, Infinity, 1e21, true, []
- 409 INSUFFICIENT_SEATS when tickets > seatsAvailable; message includes how many seats remain
- booking exactly the remaining seats succeeds -> seatsAvailable 0; the next booking -> 409
- 409 EVENT_ALREADY_STARTED when startsAt <= now (test now == startsAt and now > startsAt)
- 404 unknown event; 401 unauthenticated; 400 for a non-integer :id
Atomicity and concurrency
- if inserting the booking row fails (stub the repository), the seat decrement is rolled back
- 50 sequential booking requests of 1-3 tickets against 20 seats never oversell: sum of confirmed tickets <= 20 and seatsAvailable >= 0
bookingPolicy unit tests: validateTicketCount(tickets, seatsAvailable) and assertEventBookable(event, now) as pure functions.

Paste the failing output.
````


### PROMPT 5.2  GREEN: implement booking

````text
Make the failing tests pass with the minimum code.

- Pure functions in src/domain/bookingPolicy.ts: validateTicketCount, assertEventBookable. They know nothing about Express or SQL.
- BookingService.book(userId, eventId, tickets) takes Clock + repositories through its constructor. Order of checks: event exists -> event not started -> ticket count valid -> seats.
- In BookingRepository run ONE better-sqlite3 transaction: UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ? ; if changes !== 1, throw INSUFFICIENT_SEATS and write nothing; otherwise INSERT the booking (total_price_minor = price_minor * tickets, booked_at from the clock). Read the price inside the same transaction so the snapshot is consistent.
- Do not read seats in JS, subtract, and write back.

List files changed; paste real output.
````

**Commits:**

- `test(bookings): red - booking rules, snapshot price, atomicity`
- `feat(bookings): green - book tickets transactionally`
- `refactor(bookings): extract booking policy functions`

---

## Part 6. Cancel, my bookings, add seats (60 min)

**Goal:** Owner-only cancellation before the event, seat return, no double cancel, GET /api/bookings/me with embedded event info, and admin add-seats.


### PROMPT 6.1  RED: cancel, me, add-seats tests

````text
Tests only (RED). Create tests/integration/bookings.cancel.test.ts, bookings.me.test.ts and events.addSeats.test.ts. Do not touch src/.

POST /api/bookings/:id/cancel
- 200 { booking } with status "cancelled" and cancelledAt = clock.now(); the event's seatsAvailable increases by exactly booking.tickets
- 403 FORBIDDEN if another user cancels it, ADMINS INCLUDED; seats unchanged
- 404 unknown id; 401 unauthenticated; 400 non-integer id
- 409 BOOKING_ALREADY_CANCELLED on the second call; seats are NOT returned twice
- 409 CANCELLATION_CLOSED when clock.now() >= event.startsAt (test at exactly startsAt and after); booking stays confirmed, seats unchanged
- cancel then re-book works and seat totals stay consistent
- if the seat-return UPDATE fails (stub), the status change is rolled back

GET /api/bookings/me
- only the caller's bookings, newest first; includes cancelled ones; [] for a new user
- each item: { id, eventId, tickets, totalPrice, bookedAt, status, cancelledAt, canCancel, event: { id, code, name, venue, startsAt } }
- canCancel is computed on the server from the clock: true only when status is confirmed and now < startsAt
- another user's bookings never appear

POST /api/events/:id/add-seats { "seats": n } (admin only)
- 200 returns the event with seatsAvailable increased by n
- 400 for seats: 0, -5, 1.5, "10", null; 403 role user; 404 unknown; 401
- adding seats to a sold-out event makes it bookable again
- 409 EVENT_ALREADY_STARTED when the event has started

Paste the failing output.
````


### PROMPT 6.2  GREEN: implement

````text
Make the failing tests pass with the minimum code. Reuse the BookingService and repositories from Part 5; do not duplicate the transaction helper. Cancellation = one transaction: UPDATE bookings SET status='cancelled', cancelled_at=? WHERE id=? AND status='confirmed' (check changes === 1), then UPDATE events SET seats_available = seats_available + ?. Ownership check happens in the service before any write. add-seats uses a guarded UPDATE too. Compute canCancel in one function (BookingPolicy.canCancel(booking, event, now)) and reuse it inside cancel() so the flag and the rule cannot disagree. Paste real output.
````


### PROMPT 6.3  REFACTOR

````text
Refactor only, tests stay green. Remove duplication across Parts 3 to 6, make sure every status code and message comes from the shared AppError codes, and check controllers contain no business logic. Then list the 5 largest functions in the backend by line count and tell me if any should be split (do not split without telling me why). Paste test output before and after.
````

**Commits:**

- `test(bookings): red - cancel, my bookings, add seats`
- `feat(bookings): green - cancel, list mine, add seats`
- `refactor(bookings): share cancellation policy`

---

## Part 7. Backend hardening, coverage, API docs (30 min)

**Goal:** Consistent error handling, safe defaults, meaningful coverage, and a short API contract the frontend will be built against.


### PROMPT 7.1  RED then GREEN: error handling and security basics

````text
Part A, tests only (tests/integration/errors.test.ts): unknown route -> 404 JSON { error: { code: "NOT_FOUND" } }; malformed JSON body -> 400; body larger than 100kb -> 413; non-integer :id -> 400; an unexpected thrown Error -> 500 with a generic message and NO stack trace or SQL text in the body; responses carry helmet headers; CORS allows only config.CORS_ORIGIN. Show them failing (some may already pass; say which).
Part B, minimum changes to pass. Do not add rate limiting or logging libraries.
````


### PROMPT 7.2  Coverage and API doc (no invented numbers)

````text
Run `npm run test:coverage` and paste the REAL summary table. Do not estimate or round numbers. List every file under src/services and src/domain below 90% line coverage and write the missing tests for meaningful branches only (no tests that just call a function to bump the number). Then generate docs/API.md from the actual routes and zod schemas: method, path, auth, request body, success response, and every error code with its status. If something in the docs is not implemented, say so instead of documenting it.
````

**Commits:**

- `test(errors): red - consistent error responses`
- `feat(errors): green - error handling hardening`
- `docs(api): add API contract`

---

## Part 8. Frontend scaffold, auth state, login and register (75 min)

**Goal:** Vite + React + TypeScript + Tailwind, a typed API client, auth context with route guards, and working register/login screens with a distinctive visual identity.


### PROMPT 8.1  Scaffold + design tokens

````text
Set up /frontend with Vite + React 18 + TypeScript. Install Tailwind CSS by following the CURRENT official Vite installation guide for the version that npm resolves. Do NOT mix Tailwind v3 and v4 config styles. Tell me which version you installed and which doc you followed. Add react-router-dom, vitest, jsdom, @testing-library/react, @testing-library/user-event, @testing-library/jest-dom. Nothing else: no UI kits, no Redux, no axios, no React Query.

Structure: src/{api,auth,components,features,pages,lib,types}. Vite dev proxy: /api -> http://localhost:4000 (value from env). .env.example.

Design direction "midnight stage" (define as Tailwind theme tokens, never scatter hex codes in components):
- ink #0E1116 (page), surface #171B22, line #262C36, text #E8E6E1, muted #8B93A1
- accent gold #F5B544 (primary buttons, focus ring), danger coral #FF6B5B, success #4CC38A
- category tints: concert coral, conference sky #6CB6FF, sports green, theatre soft violet #B692F6
- fonts via <link>: Fraunces (headings) and DM Sans (body). Check text contrast >= 4.5:1.
Avoid: purple-blue gradients, glassmorphism everywhere, emoji as icons, centered hero with three feature cards.

Scripts: dev, build, preview, test, test:coverage, lint, typecheck. Render a placeholder page only. Paste the real output of npm run build and npm test.
````


### PROMPT 8.2  RED: client, auth, guards, forms

````text
Tests only (RED), React Testing Library + Vitest. Do not touch src/ except types.

src/types/api.ts: hand-write types from docs/API.md (Event, Booking, User, ApiErrorBody). 
Tests to write:
- api/client: adds `Authorization: Bearer <token>` when a token exists; turns { error: { code, message, details } } into a typed ApiError; calls onUnauthorized exactly once on a 401; never sends a body on GET
- AuthProvider: login stores token and user, logout clears both, state is restored after a reload (localStorage), a corrupt stored value is ignored
- ProtectedRoute: redirects to /login and remembers the intended path; AdminRoute shows a Forbidden page for role user
- LoginForm: shows field errors for empty/invalid email and empty password, shows the server message on 401, disables submit while pending
- RegisterForm: name required, valid email, password >= 8 shown inline; on success logs in automatically and navigates to /events; shows EMAIL_TAKEN under the email field

Paste the failing output.
````


### PROMPT 8.3  GREEN: implement

````text
Make the failing tests pass with the minimum code, then build the pages with the design tokens. Layout: sticky top nav (logo, Events, My Bookings, Admin link only for admins, user menu with Logout). Login/Register: a split layout on desktop (brand panel + form), single column on mobile. Labels on every input, error text linked with aria-describedby, visible focus rings, autofocus the first field. The token goes in localStorage; add a one-line comment in auth code that states this trade-off (XSS exposure vs simplicity) so I can discuss it. Paste real test and build output.
````

**Commits:**

- `chore(frontend): scaffold vite, react, tailwind and tokens`
- `test(auth-ui): red - api client, auth context, guards, forms`
- `feat(auth-ui): green - login, register, route guards`

---

## Part 9. Events dashboard, search/filter, booking dialog (90 min)

**Goal:** The homepage: upcoming events grid, filters, and a Book flow with quantity chooser. Button states match the brief exactly: disabled when sold out or already started.


### PROMPT 9.1  RED: status logic, filters, card, dialog

````text
Tests only (RED). Do not touch src/.

- lib/eventStatus.test.ts: eventStatus(event, now) returns 'started' when startsAt <= now (checked FIRST), 'sold_out' when seatsAvailable === 0, else 'available'; table-driven including startsAt === now and sold-out + started.
- lib/format.test.ts: formatPrice(number) uses Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'}); formatDateTime renders in the user's local timezone and includes the date, time and timezone; no hand-rolled date maths.
- FilterBar: typing in the search box is debounced 300ms (vi.useFakeTimers); category chips toggle; date range and min/max price inputs; a "Clear all" button; invalid ranges (min > max, from > to) show an inline error and do NOT fire onChange; emits a filters object.
- EventCard: shows name, venue, category tint, date, price, seats left; a "Few left" hint at <= 10 seats; button text "Book" and enabled when available; "Sold out" and disabled; "Started" and disabled.
- BookDialog: opens with 1 ticket; +/- stepper clamped to [1, seatsAvailable]; typing 0, 1.5, empty or > seatsAvailable shows an inline error and disables Confirm; shows live total (price x tickets); Confirm calls the API with { tickets }; on success calls onBooked and closes; on a 409 shows the server message inline and stays open; Escape closes; focus moves into the dialog and returns to the Book button on close.

Paste the failing output.
````


### PROMPT 9.2  GREEN: implement the dashboard

````text
Make the failing tests pass with the minimum code, then build EventsPage.

- useEvents(filters): hand-written hook with loading / error / empty / data states; cancels stale requests with AbortController; no extra libraries. Uses GET /api/events when no filter is set, otherwise /api/events/search.
- Filters are mirrored in the URL query string so a filtered view is linkable and survives refresh.
- Grid: 1 column on mobile, 2 on tablet, 3 on desktop. Cards look like ticket stubs (a perforated divider between event info and the price/seats/Book area), using the tokens, not new colours.
- Loading skeletons, a friendly empty state ("No events match these filters" with a Clear button), an error state with Retry.
- After a successful booking: show a toast, refetch the list so seats update, and keep the filters.
- Compute 'started' from a `now` that refreshes every 30s so a page left open does not show a stale Book button (the backend still enforces the rule).
Paste real test, lint and build output.
````

**Commits:**

- `test(events-ui): red - status, formatting, filters, card, dialog`
- `feat(events-ui): green - dashboard, filters and booking flow`

---

## Part 10. My Bookings and the admin console (105 min)

**Goal:** A bookings page with working Cancel, and admin UI to add, update, delete events and add seats. Both driven by the real API contract.


### PROMPT 10.1  RED: bookings and admin tests

````text
Tests only (RED). Do not touch src/.

MyBookingsPage
- lists the user's bookings newest first with event name, venue, start time, tickets, total, booked-at, and a status badge (confirmed / cancelled)
- "Cancel" shows ONLY when booking.canCancel is true; never for cancelled bookings or events that have started
- clicking Cancel opens a confirmation dialog stating the event and that tickets return to the pool; Confirm calls POST /api/bookings/:id/cancel, then updates that row to cancelled without a full page reload and shows a toast
- 409 errors (already cancelled, window closed) show the server message and refresh the row
- empty state with a link to Events; loading and error states

Admin (AdminRoute only)
- EventForm validates: code, name, venue required; category from the 4 values; startsAt in the future; price >= 0 with at most 2 decimals; seats integer >= 0 (create only)
- on submit calls POST or PUT; a 409 DUPLICATE_EVENT_CODE is shown under the Code field specifically
- the events table has Edit, Delete and Add seats per row; Delete asks for confirmation; EVENT_HAS_BOOKINGS 409 message is shown
- AddSeatsDialog accepts a positive integer only; success updates the row's seats

Paste the failing output.
````


### PROMPT 10.2  GREEN: implement

````text
Make the failing tests pass with the minimum code, then build the pages with the design tokens. Bookings: card list on mobile, table on desktop. Admin: table with an inline "New event" drawer or page; keep form logic in one EventForm component used for both create and edit. Reuse the shared Dialog, Toast, Badge and Button components (create them once, in src/components, if they do not exist). No duplicate fetch logic: extend the existing api client. Paste real test, lint and build output.
````

**Commits:**

- `test(bookings-ui): red - my bookings and cancel`
- `feat(bookings-ui): green - my bookings page`
- `test(admin-ui): red - event form, delete, add seats`
- `feat(admin-ui): green - admin console`

---

## Part 11. Design polish, responsiveness, accessibility, slop sweep (60 min)

**Goal:** Make it look intentional rather than generated: consistent spacing, real empty/loading/error states, keyboard and screen-reader support, and a clean lint/type/build.


### PROMPT 11.1  Polish pass (UI, scoped)

````text
Polish pass on the existing UI. Do not add features or dependencies. Check each page at 360px, 768px and 1280px widths and fix: horizontal scrolling, tap targets under 40px, text truncation without a tooltip, inconsistent spacing (use the Tailwind spacing scale only), inconsistent button styles (one Button component), missing focus styles, modals without focus trap / Escape / aria-modal / labelled title, toasts without aria-live, images or icons without accessible names. Add page <title>s per route and a favicon. Keep the 'midnight stage' look: no new colours outside the tokens. Show me a before/after list of what you changed, per file.
````


### PROMPT 11.2  Slop sweep (both apps)

````text
Audit pass, report first, then fix only what I approve. In /backend and /frontend: (1) run lint, typecheck, tests and build and paste real output; (2) list unused files, exports and dependencies (use `tsc --noUnusedLocals --noUnusedParameters` and `npm ls`; do not guess); (3) list comments that restate the code and propose deleting them; (4) list functions over 40 lines and components over 150 lines; (5) grep for console.log, TODO, FIXME, `any`, `as unknown as`, `@ts-ignore`, eslint-disable; (6) list every place the frontend duplicates a business rule that the backend already enforces and confirm the backend ALSO enforces it. Do not change anything yet.
````

**Commits:**

- `style(ui): responsive and accessibility polish`
- `refactor: remove unused code and redundant comments`
- `test(ui): fill coverage gaps in critical flows`

---

## Part 12. README, test report, screenshots, prompts/ folder (75 min)

**Goal:** Every documentation deliverable in the brief, written from REAL output. The My AI Usage section must be your own honest reflection.

- Export every Zed thread (Appendix C) into prompts/ with names like 00-setup.md, 01-backend-scaffold.md. Do not edit them. Redaction is allowed only for credentials, personal info and local file paths.
- If you used any other AI (including a chat like the one that produced this playbook), export or share-link it and add it to prompts/ too. Every session counts.
- Take screenshots with a real running app (seeded data): login, register, events dashboard, filters applied, booking dialog, My Bookings, admin console, a mobile view, an error state. Save as PNG in docs/screenshots.

### PROMPT 12.1  Test report from real output

````text
Create scripts/test-report.sh (bash) that runs backend and frontend tests with coverage, saves the raw console output to docs/test-output/backend.txt and docs/test-output/frontend.txt, and writes docs/TEST_REPORT.md containing: the date, Node version, the exact commands, total tests passed/failed per suite, and the coverage summary tables copied verbatim from the raw output. The script must not contain or invent any numbers; everything comes from the captured output. Then run it and show me the generated report.
````


### PROMPT 12.2  README skeleton (facts only)

````text
Write README.md as a skeleton using ONLY facts that exist in this repository. Sections in order: 1 Overview (what it is, who it is for); 2 Features mapped to the assessment requirements; 3 Tech stack and why; 4 Architecture (a short layered diagram in text, folder map, key decisions: integer money, transactional seats, injected clock, UNIQUE constraint for event codes, 403 vs 404 choice); 5 Prerequisites; 6 Backend setup and run (install, .env from .env.example, migrate, seed:admin, dev, test); 7 Frontend setup and run; 8 API summary linking docs/API.md; 9 Testing and TDD approach with a link to docs/TEST_REPORT.md; 10 Screenshots (embed files in docs/screenshots); 11 Known limitations; 12 'My AI Usage' containing only a heading and the text: 'TO BE WRITTEN BY THE AUTHOR'. Do not claim any feature, test count or percentage you cannot see in the repo. No emojis, no marketing language. Verify every command by running it and tell me which ones you could not run.
````

**Commits:**

- `docs: add test report script and generated report`
- `docs: add screenshots`
- `docs: add README`
- `docs(ai): add AI usage section and prompt history`

---

## Part 13. Optional: deployment (brownie points) (60 min, only if ahead)

**Goal:** A live URL. Skip this entirely if Gate 3 slipped; a polished, correct repository beats a half-working deployment.

- Frontend: Vercel or Netlify, build command `npm run build`, output `dist`, env var for the API base URL (add an SPA fallback rewrite to index.html).
- Backend: a host that gives you a persistent disk for the SQLite file (for example Render or Fly.io). Free tiers often have ephemeral disks, so check the platform's CURRENT docs; if it is ephemeral, run migrate + seed:admin on every boot and say so in the README.
- Set JWT_SECRET (random, 32+ chars), ADMIN_EMAIL, ADMIN_PASSWORD, CORS_ORIGIN (your frontend URL) as platform secrets. Never commit them.
- Smoke test on the live URL: register, login, book, cancel, admin add event.

### PROMPT 13.1  Deployment files

````text
Add only the deployment config needed for [PLATFORM], following that platform's current official docs (tell me which page you used). Do not change application code except reading the API base URL from VITE_API_URL in the frontend. List every file changed and every environment variable I must set in the dashboard.
````

**Commits:**

- `chore(deploy): add deployment configuration`
- `docs: add live URLs`

---

## Part 14. Final audit and submission (45 min)

**Goal:** Prove from a clean clone that everything in the brief is satisfied, then submit with at least 90 minutes of buffer.

- Clone into a new folder and follow ONLY your README: install, env, migrate, seed:admin, run tests, start both apps. Fix the README, not your memory.
- Run the trailer check, first-commit check and secrets check from Section 8.
- GitHub: set the repository to public and open it in a private window to confirm. Or bundle: git bundle create <your-full-name>.bundle --all, then git bundle verify <your-full-name>.bundle and upload at the link in the brief.
- Walk Section 8's final checklist line by line. Submit by Sun 13 Dec, 8:30 PM IST at the latest.

### PROMPT 14.1  Interview-prep read-through (for you, not for the repo)

````text
I will be interviewed on this codebase. Without changing any file, walk through (1) how a booking request flows from route to database, including the transaction; (2) every place the clock is used and why it is injected; (3) every business rule from the assessment and the test file that proves it; (4) three design decisions I could be challenged on, each with the strongest objection and my best answer; (5) five places in the code where a reviewer might suspect AI-generated slop and what evidence in the repo shows I reviewed it. Ask me one question at a time afterwards and grade my answers.
````

**Commits:**

- `docs: final README touches`
- `chore: final cleanup before submission`

---

## Standard prompts

### S1  Plan only

````text
Do not write code yet. Read [@files]. In 6 bullets or fewer, tell me your plan for [task], the files you will create or change, the tests that will prove it, and any assumption you are making that is not in .rules. Then stop.
````

### S2  Failing test triage

````text
This test fails: [paste output]. Do not modify any test. First explain the root cause in 3 sentences, pointing to the exact line in the source. Then propose the smallest fix. If you believe the test itself contradicts the business rules in .rules, quote the rule and stop so I can decide.
````

### S3  Requirement-to-evidence check

````text
For each requirement below, give the file and line that implements it and the test name that proves it. If either is missing, write MISSING. Do not infer or assume. Requirements: [paste the relevant rows of Section 2].
````

### S4  Slop review of a diff

````text
Review `git diff` as a skeptical senior engineer. Report, without editing: tests that cannot fail, duplicated logic, any rule enforced only in the UI, anything not covered by .rules, new dependencies, comments that restate code, dead code, functions over 40 lines, and places where behaviour is not tested. Quote file and line for each finding. If you find nothing in a category, say so.
````

### S5  Explain for interview (Ask profile)

````text
Explain [@file] as if I must defend it in an interview. Cover what it does, why this design over the obvious alternative, which test proves each rule, and the weakest point a reviewer could attack.
````

### S6  Context reset after a tangle

````text
New thread. Read .rules and [@failing test] and [@source file]. Ignore any previous attempt. Make only the failing test pass; do not change other files.
````
