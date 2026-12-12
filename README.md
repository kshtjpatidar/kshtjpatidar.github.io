# Event Ticket Booking System

## 1. Overview

A web application for users to discover events and book or cancel tickets, with an administrator role for managing events and seat inventory.

## 2. Features mapped to the repository requirements

The repository's business rules are recorded in [`.rules`](.rules); no separate assessment rubric is included.

| Requirement | Implementation |
|---|---|
| Register and authenticate users; registration cannot choose a role | Registration creates the `user` role, and login returns a bearer token. |
| Restrict event administration | Admin users can create, update, and delete events and add seats. |
| Browse and search events | Authenticated users can list upcoming events and search using text, venue, category, date, and price filters. |
| Enforce booking rules | Booking requires a positive ticket count within available inventory and rejects events that have started. |
| Preserve booking totals and inventory | Booking saves the price at booking time and decrements seats transactionally. Cancellation is restricted to the owner before the event starts; seats are restored on cancellation. |
| Keep event codes unique without case differences | Codes are trimmed and stored uppercase, with a database uniqueness constraint that is case-insensitive. |

## 3. Tech stack and why it is used here

- **Backend:** Node.js 20+, strict TypeScript, and Express provide the server and HTTP API. Zod validates configuration and request data. SQLite through `better-sqlite3` stores application data in a file-backed database. Vitest and Supertest exercise backend behavior and HTTP routes.
- **Frontend:** React 18 and TypeScript implement the interface; React Router handles navigation. Vite provides the development server and build tooling, and Tailwind CSS supplies styling. Vitest and React Testing Library are used for frontend tests.

## 4. Architecture

### Request flow

```text
HTTP routes -> controllers -> services -> repositories -> SQLite
                   |              |
             validate/map     business rules
                requests       and policies
```

Controllers validate input, call services, and map results to HTTP. Services hold business rules and use injected repositories and a clock. Repositories contain parameterized SQL.

### Folder map

```text
backend/
  src/config/       environment parsing
  src/controllers/  HTTP request handling
  src/db/           SQLite connection, schema, and migration
  src/domain/       domain schemas, policies, errors, and money conversion
  src/middleware/   authentication and error handling
  src/repositories/ SQL persistence
  src/routes/       API route definitions
  src/scripts/      administrative seed script
  src/services/     application business rules
  tests/            backend tests and helpers
frontend/
  src/api/          API client
  src/auth/         authentication state and route protection
  src/components/   shared interface components
  src/features/     authentication, events, bookings, and admin features
  src/lib/          shared UI logic and formatting
  src/pages/        page components
  src/test/         test setup
  src/types/        frontend types
docs/
  API.md            API reference
  TEST_REPORT.md    recorded test and coverage report
  screenshots/      application screenshots
  test-output/      raw test command output
prompts/            prompt history
scripts/            documentation and test-report scripts
```

### Implementation decisions

- **Money:** Stored as integer minor units in SQLite; API values are converted at the application boundary.
- **Seat updates:** Booking and cancellation persistence use database transactions. Booking decrements available seats and records the booking total from the event price in the same transaction.
- **Time:** Services receive an injected clock and use it for time-dependent rules.
- **Event codes:** The schema uses `UNIQUE COLLATE NOCASE`; codes are also trimmed and stored uppercase.
- **403 vs. 404:** The API returns `403 FORBIDDEN` when a caller lacks a required role or does not own a booking. It returns `404` when the requested resource does not exist.

## 5. Prerequisites

- Node.js 20 or newer
- npm

## 6. Backend setup and run

From the repository root:

```sh
cd backend
npm install
```

Create `backend/.env` locally; it is excluded from version control. The backend requires `PORT`, `DATABASE_PATH`, `JWT_SECRET` (at least 32 characters), `JWT_EXPIRES_IN`, `ADMIN_EMAIL` (valid email), `ADMIN_PASSWORD`, and `CORS_ORIGIN` (URL). `BCRYPT_COST` is optional and defaults to `10`.

There is no standalone migration npm script. The backend applies the schema before the server starts, and `seed:admin` also applies it. Create the configured administrator, then start the API:

```sh
npm run seed:admin
npm run dev
```

Run the backend tests in a separate terminal from `backend/`:

```sh
npm test
```

## 7. Frontend setup and run

From the repository root, in a separate terminal:

```sh
cd frontend
npm install
npm run dev
```

Run frontend tests from `frontend/`:

```sh
npm test
```

The Vite development server proxies `/api` to `http://localhost:4000` by default. Set `VITE_API_PROXY_TARGET` to use a different backend URL.

## 8. API summary

The JSON API is under `/api` and includes health, registration and login, event listing/search and administration, booking, cancellation, and the current user's bookings. See the [API reference](docs/API.md) for routes, request and response shapes, and error codes.

## 9. Testing and TDD approach

The project workflow in [`.rules`](.rules) is test-first: write tests before implementation, then make the minimum change needed to pass them. Backend tests use Vitest and Supertest; frontend tests use Vitest and React Testing Library. The recorded results and coverage summaries are in the [test report](docs/TEST_REPORT.md).

## 10. Screenshots

`docs/screenshots/` is currently empty, so there are no screenshots to embed yet.

## 11. Known limitations

The API currently has no event-by-ID read endpoint, refresh tokens, or rate limiting. These limitations are also noted in the [API reference](docs/API.md).

The free Render deployment stores SQLite data on an ephemeral filesystem. Render spins down free web services after 15 minutes without inbound traffic; when the service spins down, restarts, or redeploys, users, events, and bookings are lost. The start command runs migrations and reseeds the configured administrator on every boot, but it cannot preserve application data. Free services can take about a minute to wake and are suitable for demos, not persistent production data.

## My AI Usage

TO BE WRITTEN BY THE AUTHOR
