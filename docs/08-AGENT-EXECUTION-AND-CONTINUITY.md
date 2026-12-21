# 08 — Agent execution and continuity

> **Status:** Designed in Phase 0. Nothing here is implemented. The persisted loop and approvals are built in Phase 3, background jobs in Phase 4, automatic recovery and multi-step workflows in Phase 8. **Last updated:** 2026-12-21

Related: `learning/05` (agents and tools), `learning/07` (jobs and durable workflows).

## 1. The requirement

An assistant that keeps its working state only in a chat request loses everything when the request ends, the page reloads or the server restarts. ORBIT's assistant must be able to start multi-step work, pause for approval for minutes or days, resume, survive a restart, retry a failed step and never perform the same action twice.

The design answer: **the database is the agent's memory of its own work.** The loop keeps nothing in process memory that is not already saved.

## 2. Runs and steps

A **run** is one unit of assistant work: answering a message, preparing a daily plan, extracting memories. A run is a sequence of **steps**. There are two kinds of step:

- `model_call` — one request to the model and its complete response, stored verbatim.
- `tool_call` — one tool execution: name, validated input, result, action class.

Tables are in `04-DATABASE-DESIGN.md` §5. The important property: the full model transcript of a run can be rebuilt from its steps, in order, without anything else.

## 3. The loop

```
advance(runId):
  load the run and its steps
  repeat:
    if the last model response requested tools that have no finished step:
      for each requested tool call:
        validate input against the tool's schema
        ask the action policy: run or approve?
        if approve: create an approval, mark the run waiting_approval, stop
        else: save step as started → execute → save result, mark finished
    else if the last model response ended the turn:
      save the assistant message, mark the run completed, stop
    else:
      build the transcript from steps, call the model, save the response as a step
    stop with an error if step, token or time limits are exceeded
```

`advance` is a function of stored state. It does not matter whether it is called by the request that started the run, by an approval decision an hour later, or by a worker after a restart. That is the whole trick, and it is why approvals and recovery are not separate mechanisms.

Limits per run (steps, tokens, wall-clock time) stop runaway loops. Hitting a limit ends the run with a clear message, not silently.

## 4. Streaming

While `advance` runs inside a request, events are written to the SSE response as they happen (`05-API-DESIGN.md` §5). The stream is a view of the run. If the connection drops, the run continues to its next stopping point and the client catches up by reading the run.

## 5. Approvals

1. The policy says a tool call needs approval.
2. The runtime stores the step as `waiting_approval`, creates an `approvals` row describing the action in plain language, sets the run to `waiting_approval` and stops.
3. The interface shows an approval card, in the conversation and in a pending list.
4. The user decides. `POST /approvals/:id/decision` records the decision and calls `advance(runId)`.
5. If approved, the tool input is validated again against current data (records may have changed), then executed. If rejected, a tool result saying "the user declined" is stored and the model continues from there.

Approvals expire. An expired approval is treated as a rejection.

## 6. Exactly-once effects

Networks and processes fail between "do the thing" and "record that it was done". Without care, a retry repeats the action. The defence is **idempotency**: making an operation safe to attempt more than once.

- A `tool_call` step row is inserted with status `started` before execution, with a unique constraint on (`run_id`, `tool_call_id`). A second attempt to start the same call finds the existing row.
- Write operations receive the step identifier as an idempotency key. The domain service stores the key with the activity record it writes, in the same transaction as the change, under a unique constraint.
- On resume, a step found in `started` is resolved by looking for its key: if the activity record exists, the effect happened and the result is reconstructed; if not, it is safe to execute.
- Read tools are simply run again.
- External actions (Phase 7) pass the same key to providers that support idempotency keys. Where a provider does not, the step is marked "outcome unknown" after a crash and the user is asked instead of guessing.

## 7. Where runs execute

| Phase | Execution | Recovery |
|---|---|---|
| 3 | Inside the API process, driven by the chat request | A run left in `running` by a crash is marked `interrupted` on start-up; the user can continue it, which calls `advance` |
| 4 | Scheduled and background runs execute in the worker process through the job queue | Queue retries call `advance`, which is safe by construction |
| 8 | All runs can execute in workers with a lease and heartbeat; interrupted runs resume automatically | Automatic |

The step-loop design does not change across these phases. Only who calls `advance` changes.

## 8. Background jobs (from Phase 4)

**BullMQ on Redis** provides queues, delayed and repeating jobs, retries with backoff and concurrency control. It is introduced in Phase 4 because that is the first phase with scheduled work (the morning check-in). See ADR-008.

Conventions:

- Jobs carry identifiers, not data. The processor loads current state from PostgreSQL.
- Every job is idempotent, because queues deliver at least once.
- Deduplication uses deterministic job identifiers, for example `checkin:{userId}:{date}`.
- A job that changes data and enqueues another job writes an outbox row in the same transaction if losing the follow-up would matter.

**Per-user schedules** use one repeating "tick" job instead of one repeating job per user. Every few minutes the tick finds users whose local check-in time has passed today and who have no plan yet, and enqueues a job for each. A user changing their check-in time or timezone, or a daylight-saving shift, needs no job bookkeeping: the next tick reads the current settings.

**Temporal** is a dedicated durable-workflow engine. It would replace the step loop and the queue with a more powerful model, at the cost of a new server to run and a new programming model to learn. Nothing in the roadmap before Phase 8 needs workflows that wait on many signals, run for weeks or branch heavily. It is reconsidered in Phase 8 with real workflows in hand.

## 9. Multi-step workflows and specialised agents (Phase 8)

The default remains one assistant with groups of tools. A workflow such as "plan my portfolio project" is one run with more steps and possibly several approval points.

A separate agent is justified only when one of these is true:

- the sub-task needs so much reading that it would crowd the main context (for example research across many documents);
- it needs different permissions or a different model;
- it runs on a different schedule from any conversation.

In those cases the main run starts a child run (its own row, its own steps) and receives a compact result. Agents do not converse with each other.

## 10. What can go wrong

| Failure | Guard |
|---|---|
| Crash between executing a tool and recording it | Idempotency keys stored transactionally with the effect |
| The same job delivered twice | Idempotent processors, deterministic job identifiers |
| Approval granted after the data changed | Re-validation at execution time |
| Infinite tool loop | Step, token and time limits |
| A run stuck in `running` forever | Start-up sweep in Phase 3; leases and heartbeats in Phase 8 |
| Transcript edited between calls | Append-only rule; steps store provider content verbatim |
| Model returns a truncated response containing a tool call | Stop reason is checked; tools from incomplete responses are not executed |
