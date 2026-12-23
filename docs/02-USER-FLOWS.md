# 02 — User flows

> **Status:** Flows 1, 2 and 3 are implemented, and flow 4 with rules; each has browser tests in `apps/web/e2e/`. In flow 4 the plan is prepared when the user asks for it: the scheduled morning draft and the check-in questions arrive in Phase 4. The rest are targets. **Last updated:** 2026-12-23

Each flow lists the steps, what the system must do, and the failure cases that must be handled.

## Flow 1 — First run (Phase 1)

1. The user signs up with email and password.
2. ORBIT detects the browser timezone and asks the user to confirm it.
3. The user lands on the Today screen with a greeting, the date and empty states that say what to do next.

System behaviour: the account, default settings and session are created in one transaction. The timezone is stored on the user and used for every "today" calculation.

Failure cases: email already registered (same response time and wording as success, to avoid revealing accounts); weak password; timezone not detected (ask, do not guess).

## Flow 2 — Capture (Phase 2)

1. From anywhere, the user opens the command bar and types a task.
2. The task is created in the inbox with no project, due date or estimate.
3. Later the user files it under a project, or schedules it.

System behaviour: creation is optimistic in the UI and confirmed by the server. An activity record is written.

Failure cases: server rejects the task (the optimistic item is removed with a visible error); offline (the action fails clearly; no offline queue in the MVP).

## Flow 3 — Goal to tasks (Phase 2)

1. The user creates a goal ("Ship my portfolio by 15 January").
2. Adds a project under it, then milestones and tasks.
3. As tasks are completed, milestone and project progress change.
4. The goal page shows milestone completion and the date of last activity.

System behaviour: progress is computed when read, from task and milestone rows. The page states what the number means ("4 of 9 milestones complete").

Failure cases: deleting a project with tasks (soft delete, tasks keep their history, undo offered).

## Flow 4 — The daily loop (Phase 2 with rules, Phase 4 with AI)

Morning:

1. At the user's check-in time a background job prepares a draft plan for the day.
2. The user opens ORBIT. Today shows "Your plan for today is ready to review".
3. The plan lists the day's events, a short ordered checklist, and for each item why it is there (due today, carried over, next step of an active project).
4. If something material is unknown (for example three tasks have no estimate and the day is tight), ORBIT asks one or two questions.
5. The user removes an item, adds another, and accepts the plan.

During the day:

6. The user ticks items off. Progress on related milestones updates.
7. The user defers an item to Thursday. Its scheduled date changes and its deferral count increases.

Evening and next day:

8. Unfinished items stay unfinished. The next morning's draft lists them as carried over, and items deferred several times are called out.

System behaviour: candidates, capacity and conflicts are computed by code. The plan is stored as a proposal; task dates change only on acceptance. The accepted plan is kept so that "planned versus completed" can be measured later.

Failure cases: no working hours configured (use a stated default and say so); more work than capacity (say what was left out and why); model unavailable (fall back to the rule-based plan, labelled as such); the user never opens the app (the draft expires quietly, nothing is rescheduled automatically).

## Flow 5 — Ask a question (Phase 3)

1. The user opens the assistant panel and asks "What commitments do I have tomorrow?"
2. The assistant calls a read tool for tomorrow's events and due tasks.
3. It answers with a short sentence and a schedule block rendered from those records.

System behaviour: "tomorrow" is resolved by the server from the user's timezone. The schedule block contains record identifiers; the interface fetches and renders the records.

Failure cases: no events (the answer says there are none in ORBIT, and that external calendars are not connected); tool error (the assistant reports the failure and does not answer from memory).

## Flow 6 — Tell ORBIT to do something (Phase 3)

1. The user says "I need to finish my portfolio by next Friday. Help me plan it."
2. The assistant checks for an existing portfolio goal or project.
3. It proposes a project with milestones and tasks as a structured proposal.
4. The user edits and accepts; the records are created.
5. The assistant shows a summary of what was created, with undo.

System behaviour: creating several records is a reversible operation presented as a proposal. Every write goes through the same services the interface uses, with the user taken from the session.

Failure cases: an existing project matches (the assistant asks whether to extend it); "next Friday" is ambiguous near a week boundary (the resolved date is shown in the proposal for confirmation).

## Flow 7 — Consequential action with approval (Phase 3; external actions in Phase 7)

1. The user says "Delete all my cancelled tasks."
2. The assistant finds them and requests the delete operation.
3. The backend classifies it as consequential and pauses the run.
4. The interface shows an approval card: what will be deleted, how many, and Approve / Reject.
5. On approval the run resumes and performs the delete; on rejection the assistant acknowledges and stops.

System behaviour: the pause is stored in the database. The approval survives a page reload or server restart. The operation runs at most once.

Failure cases: approval expires; the records changed between request and approval (re-check before executing).

## Flow 8 — Review and correct memory (Phase 5)

1. During a conversation the user says "I never schedule deep work after 4pm."
2. ORBIT stores a procedural memory, marked as stated by the user, linked to that message.
3. Next morning's plan respects it and can say so.
4. In the Memory screen the user sees the memory, its source and its confidence, and can edit or delete it.

Failure cases: a later statement contradicts it (the old memory is superseded and kept in history); an inference is wrong (the user deletes it and it is not re-created from the same source).

## Flow 9 — A notification worth getting (Phase 6)

1. A task due tomorrow has been deferred four times.
2. A rule creates one notification, outside quiet hours, with a link to the task.
3. The user snoozes it until the evening or dismisses it.
4. The same notification is not created again within the cooldown.

Failure cases: many rules fire at once (prioritise, group, respect the daily limit).

## Flow 10 — Connect a calendar (Phase 7)

1. In Settings → Integrations the user connects Google Calendar and grants read access.
2. Events sync into ORBIT and appear in the schedule and in planning.
3. The user can disconnect, which revokes the token and removes synced events.

Failure cases: token revoked externally (the integration shows as unhealthy and the user is told); sync conflict (external calendar wins for external events).

## Conversational examples and what they require

| Request | Needs |
|---|---|
| "Plan my day." | Planning engine (Phase 4) |
| "What are my top priorities this week?" | Read tools, priority and due-date ranking (Phase 3) |
| "What have I been procrastinating on?" | Deferral counts and activity history (Phases 2–3) |
| "Move my unfinished tasks to appropriate days." | Bulk reschedule proposal, capacity per day (Phase 4) |
| "How has my progress been over the last month?" | Deterministic statistics tools; the answer states what was measured (Phase 3) |
| "What commitments do I have tomorrow?" | Events and due tasks (Phase 3) |
