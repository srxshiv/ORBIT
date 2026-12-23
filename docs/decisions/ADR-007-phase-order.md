# ADR-007 — Phase order: assistant, then planning, then memory

**Status:** Accepted (2026-12-22). Proposed in Phase 0 on 2026-12-21. The product owner also confirmed that knowledge graphs, multiple agents and Temporal stay deferred until justified.

## Context

The brief orders the AI phases as Memory and Context (3), Assistant and Tools (4), Scheduling and Planning (5), and allows the order to be refined with an explanation.

## Decision

Reorder to **Assistant and Tools (3), Scheduling and Planning (4), Memory and Context (5)**. Persistent conversations and the first version of context assembly move into Phase 3 with the assistant.

## Reasons

1. **Dependency.** Memory extraction takes conversations as input. Before the assistant exists there are none, so the memory engine would be designed and evaluated against invented transcripts.
2. **Most context is structured.** Today's tasks, events and goal state are fetched exactly by SQL. The assistant is useful with those alone. Semantic memory is an additional context source, and the assembler is built so that adding a source is a small change.
3. **Value sooner.** Daily planning is the product's central promise. With this order the daily loop works after Phase 4.
4. **Better memory design.** Real conversations and real plans show which facts are worth remembering (mostly planning preferences), which sets the extraction bar and the retrieval evaluations.
5. **Infrastructure arrives when needed.** Redis and the job queue are introduced for the scheduled check-in in Phase 4 and are then ready for memory extraction in Phase 5. pgvector and an embeddings provider are not needed until Phase 5.

## Alternatives considered

| Order | Assessment |
|---|---|
| Original: memory, assistant, planning | Builds retrieval infrastructure before there is anything real to retrieve or anyone to retrieve it for. |
| Assistant, memory, planning | Sound. Delays the daily loop by one phase; gives the planner memory from its first version. A low-cost swap if preferred. |
| Planning before the assistant | Possible, since rule-based planning exists from Phase 2, but the AI part of planning reuses the assistant's runtime, tools and blocks. |

## Consequences

- Documents and the roadmap use the new numbering.
- Phase 4's planner works from settings and records only; it gains remembered preferences in Phase 5.
- The learning material on embeddings and retrieval is written later than in the original order.
- If the product owner prefers the "assistant, memory, planning" order, swap Phases 4 and 5 in the roadmap and note that Redis is then introduced in the memory phase.
