# 05 — API design

> **Status:** Partial. The Phase 1 and Phase 2 endpoints in §4 exist and are tested. Conventions in §2 and §3 are implemented except idempotency keys and general rate limiting, which arrive with the assistant in Phase 3. **Last updated:** 2026-12-23

## 1. Style

- REST over JSON, versioned under `/api/v1`.
- The browser calls the API on the same origin as the web app (`/api/*` is forwarded to NestJS). No cross-origin requests.
- Request and response shapes are Zod schemas in `packages/contracts`. The server validates every input against them; the client uses the same schemas for types and forms.
- The assistant streams over server-sent events (SSE).

Why REST and not tRPC or GraphQL: REST endpoints map one-to-one onto domain operations, which also become assistant tools and MCP tools. They can be exercised with `curl`, documented with OpenAPI, and consumed by a non-TypeScript client later. See ADR-002.

## 2. Conventions

| Topic | Convention |
|---|---|
| Authentication | Better Auth session cookie `orbit.session_token`: signed, HttpOnly, Secure in production, SameSite=Lax. Authentication endpoints live under `/api/auth` (outside `/api/v1`) and are served by Better Auth inside the API. Every other route is authenticated by a global guard unless explicitly marked public. See ADR-004. |
| CSRF | Better Auth checks `Origin` on its own routes. ORBIT's own state-changing routes are protected by an origin guard: the request must carry an `Origin` equal to the application's and a JSON content type. SameSite=Lax is the first line; the guard is the second. |
| Identifiers | UUIDs in paths. An identifier that belongs to another user returns 404, not 403, so existence is not revealed. |
| Dates | Calendar dates as `YYYY-MM-DD`; instants as ISO 8601 UTC. |
| Lists | Cursor pagination: `?limit=50&cursor=…` returning `{ items, nextCursor }`. |
| Partial update | `PATCH` with only the changed fields. |
| Actions | Verbs that are not plain updates are sub-resources: `POST /tasks/:id/complete`, `POST /tasks/:id/defer`. Each maps to one service method and one activity type. |
| Idempotency | Creation and action endpoints accept an `Idempotency-Key` header. The assistant always sends one. |
| Rate limits | Per session and per IP; stricter on authentication and assistant endpoints. 429 with `Retry-After`. |

## 3. Errors

Errors use the problem-details shape (RFC 9457), content type `application/problem+json`:

```json
{
  "type": "https://orbit.app/problems/validation",
  "title": "Validation failed",
  "status": 422,
  "code": "validation_failed",
  "detail": "due_on must be a date",
  "errors": [{ "path": "due_on", "message": "Invalid date" }],
  "requestId": "…"
}
```

| Status | Used for |
|---|---|
| 400 | Malformed request |
| 401 | No valid session |
| 404 | Not found, or not yours |
| 409 | Conflict (stale update, duplicate) |
| 422 | Validation failed |
| 429 | Rate limited |
| 500 | Unexpected; detail is logged, not returned |

`code` is a stable machine-readable string. The same codes are returned to the assistant when a tool fails, so the model can react sensibly.

## 4. Resources by phase

### Phase 1

| Method and path | Purpose |
|---|---|
| `POST /api/auth/sign-up/email` | Create account and session (Better Auth) |
| `POST /api/auth/sign-in/email` | Create session (Better Auth) |
| `POST /api/auth/sign-out` | Revoke current session (Better Auth) |
| `GET /api/auth/get-session` | Current session, used by the auth client (Better Auth) |
| `GET /api/auth/list-sessions`, `POST /api/auth/revoke-session`, `POST /api/auth/revoke-other-sessions` | Session management (Better Auth) |
| `GET /me` | Current user and settings |
| `PATCH /me` | Update profile (name, timezone) |
| `PATCH /me/settings` | Update settings |
| `GET /health` | Liveness and database check. The only public route. |
| `GET /today` | The server's view of today for the user: local date, weekday, time, part of day. Returns 409 `timezone_required` until a timezone is confirmed. Grows in Phase 2. |

### Phase 2

| Resource | Endpoints |
|---|---|
| Goals | `GET/POST /goals`, `GET/PATCH/DELETE /goals/:id`, `POST /goals/:id/restore`, `GET /goals/:id/projects` |
| Projects | `GET/POST /projects`, `GET/PATCH/DELETE /projects/:id`, `POST /projects/:id/restore` |
| Milestones | `GET/POST /projects/:id/milestones`, `PUT /projects/:id/milestones/order`, `PATCH/DELETE /milestones/:id`, `POST /milestones/:id/complete`, `/reopen`, `/restore` |
| Tasks | `GET /tasks?view=inbox\|upcoming\|open\|done&projectId=` (cursor pages), `POST /tasks`, `GET/PATCH/DELETE /tasks/:id`, `POST /tasks/:id/complete`, `/reopen`, `/defer`, `/restore` |
| Calendar | `GET /events?from=&to=` (events, plus open tasks planned or due on those days), `POST /events`, `PATCH/DELETE /events/:id`, `POST /events/:id/restore` |
| Daily plan | `GET /plans/:date`, `POST /plans/:date/generate`, `/accept`, `POST /plans/:date/items` (an existing task or a new title), `DELETE /plans/:date/items/:id`, `PUT /plans/:date/order` |
| Activity | `GET /activity?goalId=&projectId=` (cursor pages) |
| Statistics | `GET /stats/summary?from=&to=` |
| Today | `GET /today` now also returns events, the plan, tasks needing attention that are not on it, and active goals |

Rules worth knowing:

- Deletes are reversible, return `{ id }`, and are undone by the matching `/restore`.
- Orders are sent whole. If the list changed in the meantime the answer is 409 `stale_order`.
- Only today's plan can be changed: any other date is 409 `plan_not_today`. Generating over an accepted plan is 409 `plan_already_accepted`.
- Changing a finished task's status, or deferring it, is 409 `task_closed`; reopen it first.
- Event times are sent and returned as the user's own wall-clock times. The server does the conversion.

### Phase 3

| Method and path | Purpose |
|---|---|
| `GET/POST /conversations`, `GET /conversations/:id` | Conversations and their messages |
| `POST /conversations/:id/messages` | Send a message; the response is an SSE stream of the assistant's run |
| `GET /runs/:id` | Run status and steps (for reconnecting and for the "what I did" view) |
| `POST /runs/:id/cancel` | Stop a run |
| `GET /approvals?status=pending` | Pending approvals |
| `POST /approvals/:id/decision` | Approve or reject; resumes the run |

### Later phases

Phase 4 adds check-in endpoints. Phase 5 adds `/memories` (list, edit, confirm, delete). Phase 6 adds `/notifications` (list, read, snooze, dismiss) and preferences. Phase 7 adds `/integrations` (connect, callback, disconnect, health) and webhook receivers. Phase 9 adds `/me/export` and `DELETE /me`.

## 5. Assistant stream

`POST /conversations/:id/messages` responds with `text/event-stream`. Each event has a type and a JSON payload validated by a contract schema:

| Event | Payload | Meaning |
|---|---|---|
| `run.started` | `runId` | The run exists and is persisted |
| `text.delta` | `text` | A piece of assistant prose |
| `tool.started` | `stepId`, `toolName`, `label` | A tool is running; `label` is a human-readable description |
| `tool.finished` | `stepId`, `ok` | The tool finished |
| `block.added` | `block` | A structured block to render (see `06` §6) |
| `approval.required` | `approvalId`, `summary` | The run is paused |
| `run.completed` | `messageId`, `usage` | The assistant message is stored |
| `run.failed` | `code`, `message` | The run failed; the user sees a clear error |

The stream is a view of a persisted run. If the connection drops, the client calls `GET /runs/:id` to catch up. The run does not depend on the connection staying open.

## 6. Relationship to assistant tools and MCP

Each write endpoint and each assistant tool is a thin adapter over the same service method with the same contract schema:

```
POST /tasks              ─┐
assistant tool create_task ─┼─►  TasksService.create(ctx, input)
MCP tool orbit.create_task ─┘
```

The adapter differs (HTTP status codes versus tool results); validation, permissions and side effects are shared.

## 7. Documentation

An OpenAPI document is generated from the contract schemas once the Phase 2 surface is stable. Until then the contracts package and this file are the reference.
