# Learning 02 — Database and data flow

> **Status:** Implemented through Phase 2. Every section references real code. **Last updated:** 2026-12-23

The design this guide explains is in `04-DATABASE-DESIGN.md`.

---

## 1. Source of truth

**What it is.** The one place that is authoritative for a fact. Everything else that shows the fact is a copy or a view.

**Why ORBIT needs it.** An AI product has an extra candidate for "where facts come from": the model. If the assistant says a task is due Friday and the database says Thursday, one of them has to be right by definition. In ORBIT it is always the database.

**How it works in practice.** The model never answers questions about personal data from its own text. It requests a tool, the tool reads rows, and the answer is built from those rows. Interfaces render records fetched from the API, not text the model wrote.

**What can go wrong.** A cache, a denormalised column or a model's paraphrase quietly becoming a second source of truth.

---

## 2. State and history

**What it is.** *State* is how things are now (this task is done). *History* is what happened (this task was created on the 3rd, deferred on the 5th and the 8th, completed on the 10th).

**Why ORBIT needs it.** Questions such as "what have I been putting off?" and "did I do what I planned last week?" cannot be answered from current state. A finished task looks the same whether it was done on time or after six deferrals.

**How it works.** State tables are updated in place. An append-only `activity_events` table receives one row for every meaningful change, written in the same transaction as the change. Nothing in it is ever updated or deleted.

**In ORBIT.** `apps/api/src/modules/activity/activity.service.ts`. Its `record` method takes the caller's transaction, so a change and its history are written together. Look at `complete` in `modules/workspace/tasks.service.ts`: one transaction updates the task, appends `task.completed`, and updates today's plan. The test "a change and its history are written together or not at all" in `test/workspace.e2e-spec.ts` makes the second half fail and checks that the first half did not happen.

The daily plan is a second kind of history. An item's `state` records what became of it on its day, and past days are never changed. That is why finishing yesterday's task today does not improve yesterday's figures.

**Alternatives.** *Event sourcing* makes the history the source of truth and derives state from it. It is powerful and considerably more complex. ORBIT keeps state as the source of truth and history as a record beside it.

**Trade-offs.** Two writes per change. History can be incomplete if a code path forgets to record. The guard is that all changes go through services, which do both.

---

## 3. Derived versus stored values

**What it is.** A derived value is calculated from other data when needed: a project's progress from its milestones. A stored value is saved in a column.

**Why it matters.** A stored percentage must be updated every time anything it depends on changes. Miss one path and the number is wrong forever, silently. A computed value cannot disagree with its inputs.

**In ORBIT.** Progress and statistics are computed on read: `progress` in `modules/workspace/projects.service.ts` counts rows with `GROUP BY`, and a goal adds up its projects. The one deliberate stored counter is `tasks.deferral_count`, kept for cheap filtering, with the history table as the authority.

**Trade-offs.** Computing costs query time. At ORBIT's scale that cost is negligible; if it ever is not, add a cache with a clear invalidation rule.

---

## 4. Instants, dates and times of day

**What it is.** Three different kinds of "time" that are routinely confused:

- An **instant** is a point on the universal timeline: the moment a meeting starts.
- A **calendar date** is a day as written on a calendar: a deadline of 15 January.
- A **time of day** is a wall-clock reading: 07:30.

**Why ORBIT needs it.** A planning product is mostly about time. If a deadline is stored as an instant at midnight UTC, a user west of Greenwich sees it as the previous day. That class of bug is common and destroys trust.

**How it works.**

- Instants are stored as `timestamptz` (PostgreSQL keeps them in UTC) and converted to the user's timezone for display.
- Dates are stored as `date` and never converted.
- Times of day are stored as local times and interpreted in the user's timezone when needed.
- The user's timezone is an IANA name such as `Asia/Kolkata`, not an offset, because offsets change with daylight saving.
- "Today" is calculated on the server: current instant, converted to the user's zone, truncated to a date.

**In ORBIT.** `apps/api/src/platform/time.ts` has `localMoment(instant, timezone)`, the single function that turns an instant into a local date, weekday and time. `apps/api/src/platform/clock.ts` is the injectable clock, and `modules/today/today.service.ts` combines the two. Read `apps/api/test/today.e2e-spec.ts`: it pins the clock to 20:00 UTC on 31 December and shows one user in India on 1 January and another in California still on 31 December, from the same instant. `platform/time.spec.ts` covers a daylight-saving change and the date line. Times of day in settings are stored as `HH:MM` text (`04-DATABASE-DESIGN.md` §5 explains why).

**What can go wrong.** Days that are 23 or 25 hours long at daylight-saving changes. A "daily" job that runs twice or not at all on those days. Trusting the browser's clock. Asking a model to work out a date.

---

## 5. Multi-tenancy and isolation

**What it is.** Many users' data in the same tables, with a guarantee that each sees only their own.

**How it works.** Every user-owned table has a `user_id` column. Every query includes it. ORBIT repeats `user_id` on child tables even when it could be reached through a join, so that a single-table query is always safe on its own.

**In ORBIT.** Services receive the user in an explicit context (`platform/context.ts`) and every query uses `ctx.userId` (see `modules/identity/users.service.ts` and `settings.service.ts`). `apps/api/test/me.e2e-spec.ts` has the isolation tests: one user tries to act as another by putting an identifier in the body, the query string and a header, and the test checks that nothing of the other user's changed. It also checks that deleting a user removes every row they owned.

**Alternatives.** *Row-level security*: the database itself refuses rows that do not belong to the current user. A strong second layer, planned for evaluation in Phase 9. A database or schema per user: strong isolation, heavy operations.

**What can go wrong.** One query without the filter. An identifier taken from request input and used without checking ownership.

---

## 6. Soft delete

**What it is.** Marking a row as deleted (a `deleted_at` timestamp) instead of removing it.

**Why ORBIT needs it.** Undo. This matters more when an assistant can delete things on your behalf.

**In ORBIT.** Deleting a project sets `deleted_at` on that one row and leaves its tasks untouched. The `visible` filter in `tasks.service.ts` hides any task whose project is deleted. Restoring the project therefore restores everything exactly, including the fact that some tasks may have been deleted earlier on their own.

**Trade-offs.** Every normal query must exclude deleted rows, which is why the filter lives in one function, and unique constraints need care. Old rows must eventually be purged.

---

## 7. Transactions

**What it is.** A group of database changes that either all happen or none do.

**Why ORBIT needs it.** Completing a task (Phase 2) updates the task and writes a history row. If only one happened, state and history would disagree. Later, the idempotency scheme for assistant actions (guide 07) depends on the change and its "this was done" marker being written together.

---

## 8. Migrations

**What it is.** Versioned, ordered scripts that change the database schema, committed with the code that needs them.

**How it works.** You edit the Prisma schema, generate a migration (a SQL file), review it, and apply it. Every environment applies the same files in the same order.

**In ORBIT.** The schema is `apps/api/prisma/schema.prisma`; migrations are in `apps/api/prisma/migrations/`. `pnpm db:migrate --name describe_the_change` creates and applies a migration to the development database, regenerates the typed client, and applies committed migrations to the test database. The script is `apps/api/scripts/db.mjs`. One thing specific to Prisma 7: the typed client is not regenerated automatically, and code running against a stale client fails at runtime, which is why the script always regenerates it.

**What can go wrong.** Editing a migration after others have applied it. A migration that locks a large table. Code deployed before its migration, or the reverse.

---

## 9. Identifiers

ORBIT uses UUID version 7 (`@default(uuid(7))` in the schema, generated by the Prisma client): globally unique like any UUID, and beginning with a timestamp so that new rows sort after old ones. That keeps indexes compact and makes identifiers roughly chronological, while revealing nothing countable the way sequential integers do.

---

## 10. Two requests at once

**What it is.** A *race condition* is a result that depends on which of two simultaneous operations happens to run first. A user double-clicks; a phone and a laptop change the same task; from Phase 3, the assistant and the user act together.

**Why it matters.** "Read the task, see that it is open, mark it done, write history" is correct for one request. If two run together, both may read "open" before either writes, and the completion is recorded twice.

**How ORBIT prevents it.**

- **Row locks.** `lock` in `tasks.service.ts` runs `SELECT … FOR NO KEY UPDATE`. A second transaction that wants the same row waits until the first has finished, then reads what it left behind. The test completes a task three times at once and finds one history row.
- **Unique constraints.** One plan per user and day is a constraint, not an `if`. Three simultaneous "Plan my day" requests produce one plan, because the database refuses the others and `upsert` turns that into an update.

**What can go wrong: deadlock.** If one transaction holds the task and wants the plan item, while another holds the plan item and wants the task, neither can continue. PostgreSQL notices and cancels one of them. The cure is to take locks in the same order everywhere. ORBIT's order is plan, then task, then plan item (ADR-011 §7).

---

## 11. From wall-clock time to an instant

Section 4 turned an instant into a local time. Creating an event needs the reverse: "16:00 on 24 December" typed by a user in Kolkata. That is harder than it looks, because twice a year in many countries the question has no single answer. When clocks go forward, 01:30 may not exist; when they go back, it happens twice.

`localToInstant` in `apps/api/src/platform/time.ts` tries the offsets in force on either side of the moment, keeps those that give back the requested time, and has a stated rule for the two awkward cases. Read its tests in `time.spec.ts` alongside it.
