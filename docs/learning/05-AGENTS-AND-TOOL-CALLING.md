# Learning 05 — Agents and tool calling

> **Status:** Concept primer written in Phase 0. Nothing is implemented. Extended with ORBIT's real code in Phase 3. **Last updated:** 2026-12-21

The design this guide supports is in `06-AI-ARCHITECTURE.md` and `08-AGENT-EXECUTION-AND-CONTINUITY.md`.

---

## 1. Tool calling

**What it is.** A way for a model to ask the application to do something. The application describes functions it offers; the model, instead of answering in prose, can reply "call this function with these arguments".

**The crucial point.** The model does not execute anything. It produces a structured request. Your code decides whether to carry it out, does so, and sends back the result. Everything ORBIT does for safety hangs on that fact.

**How it works.**

1. The request to the model includes a list of tools, each with a name, a description and a JSON Schema for its arguments.
2. The model's response contains one or more tool-use blocks: tool name, arguments and an identifier.
3. The application validates the arguments, runs the function and sends a new request containing the earlier conversation plus a tool-result block with the same identifier.
4. The model continues, now knowing the result.

**Why ORBIT needs it.** It is how the assistant reads real data ("list tomorrow's events") and how it acts ("create this task"). Without tools a model can only talk.

**What can go wrong.** Arguments that are valid in shape and wrong in content. A tool description vague enough that the model picks the wrong tool. Tool results so large they crowd the context.

---

## 2. The agent loop

**What it is.** An *agent* is a model calling tools in a loop until the task is done:

```
send the conversation and tools to the model
while the model asks for tools:
    run them
    send the results back
return the model's final answer
```

The model decides at each turn what to do next based on what it has learned so far. That is the difference from a fixed pipeline, where code decides the sequence in advance.

**Why ORBIT needs it.** "Help me plan my portfolio by next Friday" cannot be scripted: the assistant must look for an existing project, see what is there, work out the date, and then propose. The number and order of steps depend on what it finds.

**In ORBIT (planned, Phase 3).** The loop is written as a function over stored state: load the run's steps, do the next thing, save it. Guide 07 explains why that shape matters.

**Alternatives.** A *workflow*: code calls the model at fixed points for fixed sub-tasks. More predictable, cheaper, easier to test. ORBIT uses workflows wherever the steps are known in advance (daily planning is one: gather, score, select, validate) and the open loop only for conversation.

**Trade-offs.** An open loop is flexible and less predictable: more model calls, variable cost, more ways to go wrong.

**What can go wrong.** Loops that never finish. The model repeating a failed call. Costs growing with each turn because the whole transcript is resent. Limits on steps, tokens and time are mandatory.

---

## 3. Designing tools

A tool is an interface for a model, and the model has only the name, description and schema to go on.

Principles ORBIT follows:

- **Narrow and specific.** `defer_task(taskId, toDate)` rather than `update(table, id, fields)`. A specific tool can be validated, classified and audited. A generic one is an open door.
- **Describe when to use it and what comes back.** The description is the model's documentation.
- **Compact results with identifiers.** Return what the model needs to decide the next step, and the identifiers needed to refer to records.
- **Explicit emptiness.** "No events found, and no external calendar is connected" is a fact the model can report. An empty list invites a guess.
- **Errors the model can act on.** "Task not found" lets it try a search; a stack trace does not.
- **No identity parameters.** The user comes from the run, never from the model.

---

## 4. Action classes and approvals

**What it is.** Sorting tools by how much damage a wrong call could do, and requiring a human decision for the dangerous ones.

**In ORBIT (planned).**

| Class | Policy |
|---|---|
| Read | Run |
| Low-risk internal | Run and log |
| Reversible internal | Run, log, show an undoable summary |
| Consequential or external | Pause for approval |

**How approval works.** The runtime does not execute the call. It stores the pending step, creates an approval record and stops. When the user decides, the run resumes: approval executes the call, rejection returns "the user declined" to the model as the tool result.

**Why the backend enforces it.** An instruction such as "always ask before deleting" is followed almost always. A code path that cannot execute a delete without an approval record is followed always.

**What can go wrong.** Approval fatigue: asking so often that the user approves without reading. The classes exist so that approvals are rare and meaningful.

---

## 5. Structured UI from the assistant

**What it is.** Assistant replies that contain interface components (a task list, a plan, an approval card) as well as text. Sometimes called generative UI.

**Why ORBIT needs it.** "Here is your plan" as a paragraph cannot be ticked off, reordered or accepted.

**How ORBIT does it (planned).** A reply is a list of typed *blocks*. Structured blocks carry record identifiers; the interface loads the records and renders them with the same components used elsewhere in the application.

**The principle: reference, do not transcribe.** If the model wrote out each task's title and due date, any copying mistake would appear on screen as fact. Because the model only names identifiers, and the backend checks that they exist, belong to the user and were retrieved in this run, the worst a confused model can do is show a real task that is not the most relevant one.

**Alternatives.** Having the model write interface code or markup. Flexible, unsafe and inconsistent.

---

## 6. Orchestration and multiple agents

**What it is.** Dividing work among several model contexts: a lead that delegates to specialists, or a pipeline of roles.

**When it helps.** When a sub-task needs so much reading that it would swamp the main context; when a sub-task needs different tools or permissions; when independent sub-tasks can run in parallel.

**When it hurts.** Each hand-off loses information, since the receiver knows only what it was told. Each agent adds model calls, cost and latency. Errors are harder to trace.

**In ORBIT.** One assistant. "Capabilities" such as planning or memory are groups of tools and instructions loaded when relevant. A separate agent is introduced only against the criteria in `08` §9, with an ADR.

---

## 7. A worked example (planned behaviour)

User: "Push the tax paperwork to Thursday."

| Step | Who | What |
|---|---|---|
| 1 | Runtime | Assembles context: timezone, today's date, date table |
| 2 | Model | Requests `list_tasks` with a search for "tax" |
| 3 | Backend | Validates, runs the query for this user, returns one match with its identifier |
| 4 | Model | Requests `defer_task` with that identifier and Thursday's date from the table |
| 5 | Backend | Validates; class is reversible; runs the service; history row written; returns the result |
| 6 | Model | Writes "Moved to Thursday 24 December" |
| 7 | Backend | Adds an action-summary block with undo; stores the message and marks the run complete |

If step 3 had returned two matches, the right behaviour is a question block, not a guess. The evaluation suite includes that case.
