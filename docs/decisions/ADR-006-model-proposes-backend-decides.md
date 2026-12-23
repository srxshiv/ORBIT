# ADR-006 — The model proposes, the backend decides

**Status:** Accepted (2026-12-22). Proposed in Phase 0 on 2026-12-21.

## Context

The brief requires that correctness outrank fluency, that the model never be the source of truth for personal records, and that the backend, not the model, enforce permissions. A model can misremember, miscalculate, or be manipulated by text it reads. The architecture has to stay correct when that happens.

## Decision

Four rules, applied everywhere the model is involved.

1. **Tools wrap domain services.** The model's only way to read or change anything is to request a tool. A tool validates its input with the shared schema and calls the same service the REST API calls. The user comes from the run's context; no tool accepts a user identifier.
2. **Every tool has an action class, and code applies the policy.** `read`, `internal_low`, `internal_reversible`, `consequential`. The backend decides per call whether to run or to pause for approval. Prompts describe the policy; they do not enforce it.
3. **Structured responses reference records; they do not transcribe them.** A response block carries identifiers. The backend verifies them and the interface renders the records from the API.
4. **Code computes; the model selects and explains.** Dates, durations, capacity, counts and conflicts are calculated by deterministic code. Where judgement helps (which tasks today, in what order, why), the model chooses among candidates the code supplied, and code validates the choice.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Let the model write SQL or call a generic data tool | Maximum flexibility, no control. One bad query or injected instruction reaches all data. |
| Enforce permissions through instructions in the prompt | Instructions are followed most of the time. Security controls must hold all of the time. |
| Have the model emit the full content of structured UI (titles, dates, statuses) | Any transcription error becomes a false statement shown as fact. |
| Let the model build the whole daily plan freely | Plausible-looking plans that exceed the day, overlap meetings or include invented tasks. |

## Consequences

- A manipulated or mistaken model can, at worst, request an allowed tool with valid input, which is logged and, if consequential, waits for the user.
- Every new capability needs a designed tool, a schema and an action class. This is slower than a generic tool and is the point.
- Free prose remains unverifiable by code. Factual content is steered into blocks and tool-computed values, and prose groundedness is measured by evaluations (`12-TESTING-AND-EVALUATION.md`).
- The same tools can be exposed through the internal MCP server in Phase 7 without new logic.
