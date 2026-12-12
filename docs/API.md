# Event Ticket Booking API

Base path: `/api`. Responses use JSON unless a route returns `204 No Content`. Error responses use `{ "error": { "code": "...", "message": "...", "details"?: ... } }`.

Authenticated routes use `Authorization: Bearer <token>`. Registration creates the `user` role; event write and add-seats routes require an `admin` token. The API emits CORS headers only for the configured `CORS_ORIGIN` and applies Helmet security headers. JSON request bodies are limited to 100kb.

## Routes

| Method and path | Authentication | Request | Success |
|---|---|---|---|
| `GET /api/health` | None | No body | `200 { "status": "ok" }` |
| `POST /api/auth/register` | None | `{ "name": string, "email": string, "password": string }` | `201 { "user": { "id", "name", "email", "role" } }` |
| `POST /api/auth/login` | None | `{ "email": string, "password": string }` | `200 { "token": string, "user": { "id", "name", "email", "role" } }` |
| `GET /api/events` | Any authenticated user | No body | `200 { "events": Event[] }` |
| `GET /api/events/search` | Any authenticated user | Query filters below | `200 { "events": Event[] }` |
| `POST /api/events` | Admin | Create-event body below | `201 { "event": Event }` |
| `PUT /api/events/:id` | Admin | Update-event body below | `200 { "event": Event }` |
| `DELETE /api/events/:id` | Admin | No body | `204` |
| `POST /api/events/:id/add-seats` | Admin | `{ "seats": positive safe integer }` | `200 { "event": Event }` |
| `POST /api/events/:id/book` | Any authenticated user | `{ "tickets": positive safe integer }` | `201 { "booking": Booking }` |
| `GET /api/bookings/me` | Any authenticated user | No body | `200 { "bookings": BookingWithEvent[] }` |
| `POST /api/bookings/:id/cancel` | Booking owner | No body | `200 { "booking": Booking }` |

`Event` is `{ id, code, name, venue, category, startsAt, price, seatsAvailable, createdAt, updatedAt }`. `category` is one of `concert`, `conference`, `sports`, or `theatre`; `price` is a non-negative number with at most two decimal places. Event codes are trimmed and stored uppercase. Event start times are ISO-8601 datetimes with an offset and must be in the future for create/update.

The create-event body is `{ "code": string, "name": string, "venue": string, "category": category, "startsAt": ISO-8601 datetime, "price": non-negative number, "seatsAvailable": integer >= 0 }`. The update-event body has the same fields except `seatsAvailable`; update schemas reject extra fields. Names, venue, and code must be non-blank.

Search accepts optional `q`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, and `maxPrice` query parameters. Text filters are trimmed; category uses the four values above; date bounds accept an ISO date or ISO-8601 datetime; price bounds are non-negative and allow at most two decimal places. Date and price ranges must not be inverted.

`Booking` is `{ id, userId, eventId, tickets, totalPrice, bookedAt, status, cancelledAt }`, where status is `confirmed` or `cancelled` and `cancelledAt` is null until cancellation. `BookingWithEvent` adds `canCancel` and `event: { id, code, name, venue, startsAt }`. `canCancel` is computed by the server and is true only for a confirmed booking before the event starts.

Registration requires a non-blank name, a valid email, and a password of at least 8 characters. Email is trimmed and lowercased. Login requires a valid email and a non-empty password. Extra event and booking request fields are rejected by strict schemas; auth schemas currently strip unknown fields.

## Error codes

| Code | HTTP status | Meaning |
|---|---:|---|
| `VALIDATION_ERROR` | 400 | Invalid request fields, malformed JSON, or a domain validation failure. |
| `PAYLOAD_TOO_LARGE` | 413 | JSON body exceeds 100kb. |
| `UNAUTHENTICATED` | 401 | Missing or invalid bearer token. |
| `INVALID_CREDENTIALS` | 401 | Email or password is incorrect. |
| `FORBIDDEN` | 403 | Caller lacks the required role or does not own the booking. |
| `NOT_FOUND` | 404 | No route matches the request. |
| `EVENT_NOT_FOUND` | 404 | Event identifier does not exist. |
| `BOOKING_NOT_FOUND` | 404 | Booking identifier does not exist. |
| `EMAIL_TAKEN` | 409 | Email is already registered. |
| `DUPLICATE_EVENT_CODE` | 409 | Event code is already in use. |
| `EVENT_HAS_BOOKINGS` | 409 | Event cannot be deleted because a booking references it. |
| `INSUFFICIENT_SEATS` | 409 | Requested tickets exceed remaining seats. |
| `EVENT_ALREADY_STARTED` | 409 | Event has started; booking or adding seats is closed. |
| `BOOKING_ALREADY_CANCELLED` | 409 | Booking was already cancelled. |
| `CANCELLATION_CLOSED` | 409 | Event start time has passed for cancellation. |
| `INTERNAL_SERVER_ERROR` | 500 | Unexpected server error; internal error details are not returned. |

Any unmatched route returns `NOT_FOUND`. Unexpected thrown errors return the generic `INTERNAL_SERVER_ERROR` response. The API does not currently implement event-by-id reads, refresh tokens, or rate limiting.
