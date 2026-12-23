# 06 — AI architecture

> **Status:** Designed in Phase 0. Nothing here is implemented. The first implementation is Phase 3. **Last updated:** 2026-12-21

Related: `07-MEMORY-AND-CONTEXT.md` (what the model is shown), `08-AGENT-EXECUTION-AND-CONTINUITY.md` (how runs are persisted and resumed), `learning/03` and `learning/05` (the concepts).

## 1. The position this design takes

A language model is very good at understanding a request, choosing among options and writing. It is unreliable at remembering facts, doing arithmetic on dates, and knowing what it does not know. ORBIT therefore gives the model a narrow job:

- **The model** interprets the request, decides which tools to call, selects and orders among candidates the backend supplies, and writes explanations.
- **The backend** holds the facts, computes dates and numbers, validates every input, enforces permissions, executes every change and records what happened.

The short form used throughout these documents: **the model proposes, the backend decides.**

## 2. Layers

```mermaid
flowchart TB
  U["User message or scheduled trigger"]
  CA["Context assembler\n(what the model sees)"]
  RT["Agent runtime\n(persisted step loop)"]
  LP["LLM port\n(provider adapter)"]
  TR["Tool registry"]
  PE["Action policy\n(class → auto / approve)"]
  DS["Domain services"]
  RB["Response blocks\n(structured UI)"]
  DB[("PostgreSQL")]

  U --> RT
  RT --> CA
  CA --> DB
  RT <--> LP
  RT --> TR
  TR --> PE
  PE --> DS
  DS --> DB
  TR --> RB
  RT --> DB
```

| Layer | Job |
|---|---|
| LLM port | A small interface the rest of the application uses to call a model. One adapter per provider. |
| Tool registry | The list of operations the model may request, each with a schema, an action class and a handler that calls a domain service. |
| Action policy | Decides, per tool call, whether it runs immediately or needs approval. Code, not prompt. |
| Context assembler | Builds the minimal relevant context for a run and records what it included. |
| Agent runtime | Runs the loop: call model, execute requested tools, repeat; saving every step. |
| Response blocks | Typed structured UI in assistant messages, rendered from real records. |

## 3. LLM port

The application never imports a provider SDK outside the `llm` module. The port is deliberately small:

- `generate(request)` — messages, system instructions, tools, output limits → a stream of events (text deltas, tool calls, usage, stop reason).
- `generateStructured(request, schema)` — a single response guaranteed to match a JSON schema, for extraction and selection tasks.
- Usage reporting in a common shape (input, output and cached tokens).

Internally the application uses its own neutral message format. Each stored assistant turn also keeps the provider's raw content exactly as received, and the adapter replays that raw content on later requests. This matters: current Claude models return reasoning blocks that must be sent back unchanged, and a transcript that is edited or re-serialised can be rejected or lose quality. The rule for the runtime is **the model transcript is append-only**.

**First adapter:** Anthropic's Messages API through the official `@anthropic-ai/sdk`.

**Model.** One model serves every AI operation initially: **Claude Opus 5.5 (`claude-opus-5-5`)**, approved by the product owner on 2026-12-22.

- The identifier is a single configuration value (`ORBIT_LLM_MODEL`), read in exactly one place inside the `llm` module. No other file contains a model identifier; a lint or test check enforces this from Phase 3.
- Callers ask the port for an *operation* (`assistant`, `planner`, `extractor`), not a model. Today every operation resolves to the same model. This is the seam where routing can be added later without touching callers.
- Model routing (a different model for some operations) is introduced only after evaluations give evidence that it helps, and is recorded in an ADR.

Reference price per million tokens at the time of writing: $4 input, $20 output. Check current prices before relying on this.

**Provider facts that shape the design** (from the Claude API reference, to be re-checked when Phase 3 starts):

- Forcing the model to call a specific tool is not supported on current models. The design never depends on it; when exactly one JSON object is needed, `generateStructured` uses structured outputs.
- Tool definitions are declared `strict` so tool inputs always match their schema. Inputs are still validated by Zod on arrival.
- Reasoning is always on for the default model and is controlled by an effort setting, which is set explicitly per role. Sampling parameters such as temperature are not available.
- A response can stop with a refusal or because it hit the output limit. The runtime checks the stop reason before using any content and never executes tools from an incomplete response.
- Prompt caching matches on an exact prefix (tools, then system instructions, then messages). Anything that changes per request, such as the current time, must come after the stable part. See `07` §4.
- Requests are streamed.

**Why not a hosted agent service or an agent framework.** Anthropic's Managed Agents would run the loop and tool sandbox for us, and frameworks such as the Vercel AI SDK or LangChain would supply a loop and provider abstraction. ORBIT's requirements point the other way: run state must live in our database, approvals and permissions must be enforced by our backend, tools execute against our own services, and the provider must be replaceable. The loop itself is small. See ADR-005.

## 4. Tools

A tool is the only way the model affects anything. Each is declared once:

| Field | Purpose |
|---|---|
| `name`, `description` | What the model sees. Descriptions say when to use the tool and what it returns. |
| `input` | A Zod schema from `packages/contracts`, converted to JSON Schema for the provider. |
| `actionClass` | `read`, `internal_low`, `internal_reversible`, `consequential` (see §5). |
| `handler(ctx, input)` | Calls a domain service. `ctx` carries the user from the run; **no tool has a user identifier parameter**. |
| `result` | A compact, structured result including record identifiers, plus an optional response block. |

Planned first tool set (Phase 3):

| Group | Tools |
|---|---|
| Read | `get_today`, `list_tasks` (filters), `get_task`, `list_events` (date range), `list_goals`, `get_project`, `get_stats` (computed counts for a period), `resolve_date` (turns "next Friday" into a calendar date using the user's timezone) |
| Write | `create_task`, `update_task`, `complete_task`, `defer_task`, `create_event`, `update_event`, `create_project_plan` (proposal), `delete_items` (consequential) |
| Present | `show_tasks`, `show_schedule`, `show_goal_progress` (see §6) |

Tool results are kept small: identifiers, titles, the fields the model needs. Large lists are paginated or summarised by code, because everything a tool returns occupies context for the rest of the run.

Capabilities such as planning, memory or research are **groups of tools plus instructions** loaded into the single assistant when relevant. They are not separate agents. A second agent is introduced only when one context demonstrably cannot do the job (see `08` §9).

## 5. Action classes and policy

| Class | Examples | Default policy |
|---|---|---|
| `read` | List tasks, compute statistics | Run |
| `internal_low` | Tick a checklist item, record a note | Run, log |
| `internal_reversible` | Create or reschedule tasks and events, edit a goal | Run, log, show an undoable summary. Above a size threshold (many records at once), present as a proposal first. |
| `consequential` | Delete records, bulk irreversible changes, anything outside ORBIT (send email, modify an external calendar) | Pause and require explicit approval |

The policy is evaluated by the backend for every tool call, using the tool's class, the size of the change, the user's preferences (a user may tighten any class to "ask") and whether the run has read untrusted external content (Phase 7; see `10` §6). The model is told the policy so that it can explain it, but the model's cooperation is not what enforces it.

## 6. Structured responses

Assistant messages are lists of typed blocks. Text is one block type; the others are structured.

| Block | Payload | Rendered as |
|---|---|---|
| `text` | Markdown | Prose |
| `task_list` | Task identifiers, heading | Interactive task rows |
| `schedule` | Date | Timeline of that day's events |
| `daily_plan` | Plan identifier | The proposed plan with accept / edit |
| `goal_progress` | Goal identifier | Progress with its definition |
| `proposal` | Proposed changes not yet applied | Editable preview with accept / reject |
| `action_summary` | What changed, undo reference | "Done" card with undo |
| `approval` | Approval identifier | Approve / reject card |
| `question` | Prompt, options | Quick-reply choices |

The rule that makes these trustworthy: **blocks reference records; they do not transcribe them.** A `task_list` block contains task identifiers. The backend checks that each identifier belongs to the user and was retrieved during this run, and the interface loads and renders the tasks from the API. The model cannot make a task appear in the interface that does not exist, misstate its due date, or show stale data, because the model never writes those fields.

Blocks are produced by tool calls, never parsed out of prose. A presentation tool such as `show_tasks` adds a block; an action tool adds its own summary or proposal block.

## 7. Accuracy controls

| Principle from the brief | Mechanism |
|---|---|
| The model is not the source of truth | All personal facts reach the model through tool results or assembled context built from database rows. |
| Retrieve before claiming | Instructions require a read tool before any statement about schedule, tasks or progress; evaluations test for it. |
| Structured outputs | Strict tool schemas and schema-constrained responses, validated again by Zod. |
| Deterministic calculations | Dates, durations, capacity, counts, percentages and conflicts are computed by code and returned by tools. |
| Evidence for claims | Each run records the identifiers it retrieved. Blocks may reference only those. Statistics in prose must come from `get_stats`. |
| Known, inferred, suggested | Tool results and memories carry their origin; instructions and block types keep suggestions visibly distinct from facts. |
| No fabrication | Empty results are returned explicitly ("no events found; no external calendar connected") so that absence is a fact the model can state. |
| No silent overwrites | Updates that contradict existing data are proposals or memory conflicts, not overwrites. |
| Clarify when it matters | The `question` block; instructions define "material" as "changes which records are written or which day they land on". |
| Logs | `agent_runs`, `agent_steps` and `audit_log` hold context, calls, inputs, outputs and decisions. |

What this does not guarantee: free prose can still be wrong in ways code cannot check (a mis-summarised note, an overconfident sentence). The defences there are keeping factual content in blocks and tool-computed numbers, and measuring prose groundedness in evaluations. This limit is stated here so nobody assumes otherwise.

## 8. Daily planning as the model example (Phase 4)

1. **Gather (code).** Today's events; candidate tasks: overdue, due today, scheduled today, carried over, and next actions of active projects.
2. **Capacity (code).** Working hours minus events minus slack.
3. **Score (code).** Urgency, priority, goal linkage, deferral count.
4. **Select and explain (model).** Given candidates with identifiers, scores, estimates and the capacity, return chosen identifiers in order, optional time blocks, a reason per item, and questions if something material is missing. The response is schema-constrained.
5. **Validate (code).** Every identifier is in the candidate set; the total fits capacity; blocks do not overlap events. A violation is repaired by code or the rule-based plan is used.
6. **Present.** A `daily_plan` block for a stored proposal. Nothing changes until the user accepts.

If the model is unavailable, steps 1–3 plus a greedy selection still produce a usable plan. That fallback is the Phase 2 implementation.

## 9. Evaluation and tracing

Covered in `12-TESTING-AND-EVALUATION.md`. In short: every run is fully recorded, a scripted fake provider makes the runtime testable without model calls, and a scenario suite measures tool selection, action correctness, fabrication resistance and approval compliance against a seeded user.

## 10. Cost and latency

- Token usage is stored per step and per run from the first day.
- The stable prefix (instructions and tools) is cached.
- Context is assembled to a budget, not dumped.
- Read tools return compact results.
- Per-user daily budgets are enforced before any public use (Phase 9).

Rough order of magnitude for one assistant turn on the default model, with a few tool calls: a few cents. This is an estimate from list prices and will be replaced by measured numbers in Phase 3.

## 11. Credentials

From Phase 3 the API process needs Anthropic credentials. On the development machine: `ant auth login` (browser sign-in to the Claude Console), or an `ANTHROPIC_API_KEY` in the untracked `.env`. Deployed environments use a key from a secret manager. Keys never appear in the web application.
