# ADR-011 — Workspace records and the daily plan

**Status:** Accepted (2026-12-23). Written while building Phase 2, to record choices that depart from or complete the Phase 0 design.

## Context

Phase 0 designed the workspace tables and a rule-based daily plan on paper. Building them raised questions the design had left open, and showed a few parts of it to be wrong or unnecessary.

## Decisions

### 1. An event is either dates or instants, never both

The Phase 0 design stored every event as two instants plus an `all_day` flag. An all-day event stored that way moves to another day when the user changes timezone. Events now have two shapes: all-day events are calendar dates (`starts_on`, `ends_on`) and timed events are instants (`starts_at`, `ends_at`). A check constraint makes a mixture impossible.

Users enter wall-clock times. The server converts them with `localToInstant` (`platform/time.ts`), which states what happens at clock changes: a time that occurs twice means the first, and a time that does not exist moves later by the gap.

### 2. Deleting a parent hides its children; it does not touch them

Deleting a project sets `deleted_at` on that one row. Queries for tasks and milestones require the project not to be deleted. Restoring the project therefore brings back exactly what was there, without having to remember which children had been deleted separately. The same holds for goals, except that a deleted goal's projects stay visible, without a goal.

### 3. One definition of postponement

Moving `scheduled_on` later counts as a deferral whether it was done through `POST /tasks/:id/defer` or by editing the task. Carrying an unfinished task into today by accepting a plan is recorded as `task.carried_over` and does **not** count: the user did not decide to postpone it.

### 4. The plan follows tasks through an observer

Completing or moving a task anywhere must update today's plan. Planning depends on the workspace, so the workspace cannot call planning. The workspace exposes `TaskObservers`; planning registers itself, and is called inside the same transaction as the change. There is one observer, so this is a small class and not an event bus.

### 5. Past plans are a record

Only today's plan can change, and "today" is the server's answer. An item's state (`planned`, `completed`, `deferred`, `removed`) says what happened on that day. Finishing yesterday's task today does not rewrite yesterday. This is what "planned versus completed" is measured from.

### 6. The rules never overfill a day, and never drop anything silently

`modules/planning/rules.ts` is pure functions. Tasks are taken in order of urgency, priority and deadline while they fit in the available time; what does not fit is listed with the reason. On a day with no working hours only what the user tied to that day is proposed.

### 7. Locks, in one order

Changes to a task lock its row, so that two at once take turns. Changes to a plan lock the plan. The order is always plan, task, plan item; a different order in two places is how deadlocks happen. The test "completing and removing the same item at once" covers it.

### 8. On the client, one change marks the whole workspace stale

Every workspace query is cached under one key, and every change invalidates it. Finishing a task can affect the plan, project, goal, calendar and statistics; listing those dependencies per operation is easy to get wrong. A checkbox shows the intended state until the refreshed data has arrived, so it feels immediate and never flickers.

### 9. No chart library yet

The only chart answers "did I do what I planned?" with one column per day. It is plain markup with a tooltip and a table view. Recharts, listed in the original stack, is added when a chart needs scales or lines.

## Left out of the Phase 0 design, on purpose

| Designed | Why it was not built |
|---|---|
| `goals.progress_mode`, `manual_progress` | A hand-set percentage is exactly the kind of number the vision says not to show |
| Plan statuses `draft` and `expired` | Nothing distinguished them: a proposal whose day has passed is simply in the past |
| `tasks.source`, `events.source`, `external_id`, `activity_events.agent_run_id`, `idempotency_key` | Each needs a later phase to mean anything (3 or 7), and adding a nullable column then is trivial |
| `events.status` | No behaviour depends on "tentative" yet |

## Alternatives considered

| Alternative | Why not |
|---|---|
| Copy `deleted_at` onto children | Restoring needs to know which children were already deleted |
| Derive item outcomes from the activity history | Possible, but every reader would have to replay completions, reopenings and moves for that day |
| `@nestjs/event-emitter` for task changes | Handlers would run outside the transaction, so a plan could disagree with its tasks |
| Precise cache invalidation per operation | More code and subtle staleness bugs, to save a few small requests |

## Consequences

- Phase 3's assistant tools call the same services, and get deferral counting, history, plan updates and isolation without extra work.
- Phase 4 replaces only the selection step of planning; capacity, validation, storage and the interface stay.
- Refetching the workspace after each change is fine for one person's data. If it becomes slow, narrow the invalidation first.
