# Learning 07 — Background jobs and durable workflows

> **Status:** Concept primer written in Phase 0. Nothing is implemented. Extended with ORBIT's real code in Phases 3, 4 and 8. **Last updated:** 2026-12-21

The design this guide supports is in `08-AGENT-EXECUTION-AND-CONTINUITY.md`.

---

## 1. Why work leaves the request

A web request should finish quickly and exists only while the connection does. Some work does not fit:

- It takes too long (extracting memories from a conversation).
- Nobody is waiting (preparing tomorrow's plan at 07:00).
- It must be retried if it fails (syncing a calendar).
- It must survive a restart (an assistant run waiting for approval).

That work is handed to something that will run it later and keep trying.

---

## 2. Job queues

**What it is.** A list of work items. One part of the system adds *jobs*; *workers* take them off and execute them.

**How it works (BullMQ).** Jobs are stored in Redis. A worker process asks for the next job, runs a function, and reports success or failure. On failure the job is retried after a delay that grows each time. Jobs can be delayed to a future time or repeated on a schedule. Several workers can share a queue.

**In ORBIT (planned, Phase 4).** BullMQ with Redis; the worker is the backend application started from a second entry point (guide 01 §3).

**Alternatives.** A queue stored in PostgreSQL (pg-boss): no Redis, and a job can be added in the same transaction as a data change. Managed cloud queues. A dedicated workflow engine (§7).

**What can go wrong.** See the next three sections. They are the heart of this subject.

---

## 3. At-least-once delivery

**What it is.** A queue guarantees a job will be run. It cannot guarantee it will be run only once.

**Why.** Suppose a worker finishes a job and crashes before telling the queue. The queue sees an unfinished job and gives it to another worker. From the queue's side this is correct: it cannot distinguish "crashed before the work" from "crashed after the work, before reporting".

**The consequence.** Every job must be written so that running it twice is harmless.

---

## 4. Idempotency

**What it is.** An operation is idempotent if doing it several times has the same effect as doing it once. "Set the task's date to Thursday" is idempotent. "Move the task one day later" is not.

**How to make things idempotent.**

- **Prefer absolute operations** ("set to X") over relative ones ("add 1").
- **Check before acting.** "If no plan exists for this user and date, create one", backed by a unique constraint so that two simultaneous attempts cannot both succeed.
- **Idempotency keys.** Give each intended action a unique key. Store the key in the same transaction as the effect, under a unique constraint. A repeat with the same key finds the record and does nothing.

**In ORBIT (planned).** Each assistant tool call has a step identifier that serves as its key. The domain service writes the key with the history row for the change. After a crash, the runtime looks for the key: found means the effect happened, not found means it is safe to run.

**What can go wrong.** Storing the key in a separate transaction from the effect, which reopens the gap. External services that offer no idempotency: after a crash you cannot know whether the email was sent. ORBIT's answer there is to mark the outcome unknown and ask the user.

---

## 5. Jobs carry identifiers, not data

A job waits in a queue for seconds or hours. Data copied into it may be stale by the time it runs. ORBIT's jobs carry identifiers ("prepare the plan for user U on date D"), and the processor reads current state from the database.

---

## 6. Scheduling per user

**The problem.** Each user wants their check-in at their own local time.

**The obvious approach.** One repeating job per user. Then every change of check-in time or timezone, every new or deleted user, and every daylight-saving shift requires keeping those jobs in step with the settings.

**ORBIT's approach (planned).** One repeating *tick* every few minutes: find users whose local check-in time has passed today and who have no plan yet, and add a job for each with a deterministic identifier such as `checkin:{user}:{date}`. Settings are read fresh every tick, and the identifier prevents duplicates.

---

## 7. Durable execution

**What it is.** The ability of a multi-step process to survive crashes and restarts and continue from where it stopped, without repeating completed steps.

**Why an agent needs it.** An assistant run is a multi-step process. It may wait hours for an approval. The server may be redeployed in the middle. In-memory state does not survive any of that.

**How it works: checkpoints.** After each step, save enough to continue: what was done and what came back. To resume, load the saved steps and carry on from the first unfinished one.

**In ORBIT (planned, Phase 3).** A run's steps are rows in `agent_steps`. The loop is a function of those rows:

```
advance(run): load steps → do the next thing → save it → repeat or stop
```

Because the function reads everything from the database and saves after each action, it can be called by a web request, by an approval arriving the next day, or by a worker after a restart, and behaves the same. Pausing for approval is not a special mechanism; it is the function stopping and being called again later.

**Workflow engines (Temporal).** These provide durable execution as a platform: you write a workflow as ordinary code and the engine records every step and replays the code after a failure. They add timers lasting months, signals, versioning and visibility. The cost is a server to operate and rules your code must follow so that replay works. ORBIT's workflows are short and simple enough for hand-rolled checkpoints; Temporal is reconsidered in Phase 8 (ADR-008).

**Trade-offs.** Hand-rolled durability is simple to understand and limited. If workflows become long, branching and timer-heavy, the home-grown version turns into a poor imitation of an engine. That is the signal to switch.

---

## 8. What else can go wrong

| Problem | Meaning | Guard |
|---|---|---|
| Poison job | A job that fails every time and retries forever | Retry limit, then a failed-jobs list that someone looks at |
| Lost follow-up | Data was changed, the process died before enqueueing the next job | An *outbox*: write the intent to a table in the same transaction; a separate process enqueues from the table |
| Stuck run | A run marked "running" whose process is gone | A sweep at start-up; later, leases with heartbeats |
| Thundering herd | Everyone's 07:00 check-in at once | Concurrency limits and rate limits on the worker |
| Shutdown mid-job | A deploy kills a worker | Graceful shutdown: stop taking jobs, finish or checkpoint the current one |
