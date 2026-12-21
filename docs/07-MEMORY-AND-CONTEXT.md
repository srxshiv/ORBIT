# 07 — Memory and context

> **Status:** Designed in Phase 0. Nothing here is implemented. Context assembly is first built in Phase 3; long-term memory in Phase 5. **Last updated:** 2026-12-21

Related: `learning/03` (context windows), `learning/04` (embeddings, retrieval, memory).

## 1. Two different problems

**Context** is what the model is shown for one run. It is rebuilt every time and thrown away afterwards.

**Memory** is what ORBIT keeps about the user between runs that has no other home in the database.

They are often blurred together. In ORBIT most of what the model needs is not "memory" at all: today's tasks, this week's events and the state of a goal are structured records, fetched exactly by SQL. Semantic memory covers the remainder: preferences, facts and past decisions expressed in language.

This ordering is a design decision: **structured first.** If a fact has a column (timezone, working hours, a task's due date), it lives in that column and is never stored as a memory. Memory holds only what the schema cannot.

## 2. Why context must be assembled

A model has a finite context window, is billed per token, slows down as input grows, and reasons worse when relevant facts are buried among irrelevant ones. Sending the whole conversation history and the whole database each time would be expensive, slow and less accurate. The context assembler exists to send the least that is sufficient.

## 3. Push and pull

There are two ways information reaches the model:

- **Push:** the assembler places it in the prompt before the model runs.
- **Pull:** the model asks for it by calling a read tool.

Push is right for small things needed on almost every turn. Pull is right for everything else, because the model fetches only what the request needs.

| Pushed every run | Budget |
|---|---|
| Profile: name, timezone, working hours, a few key settings | Tiny |
| Time frame: current local date and time, weekday, and a table of the next 14 dates with weekdays | Small |
| Today headline: counts of events, checklist items, overdue tasks; plan status | Small |
| Top relevant memories (Phase 5) | Capped |
| Recent conversation turns; older turns as a summary | Capped |

| Pulled by tools | |
|---|---|
| Task lists, task details, events for a range, goals and projects, statistics, memory search | On demand |

The date table is there because models make weekday and date-offset mistakes. With the table in view and a `resolve_date` tool available, the model never has to calculate a date.

## 4. Prompt layout

The provider caches a request by exact prefix, in the order tools → system instructions → messages. A stable prefix is read from cache at a fraction of the price and latency; any changed byte invalidates everything after it.

```
[tools]                         stable for a deployment
[system instructions]           stable for a deployment        ← cache boundary
[conversation so far]           grows by appending only
[this turn's context]           profile, time frame, today headline, memories
[this turn's user message]
```

Consequences:

- The system instructions contain no timestamps, user names or per-user data.
- Per-turn context is attached at the end, next to the newest user message, using the provider's operator-message channel where available so that it is not confusable with user text.
- The tool list is sent in a fixed order.
- History is never rewritten in place. When it grows too long, older turns are replaced by a summary at a defined point and a new cached prefix begins.

## 5. The context manifest

Every run stores a manifest in `agent_runs.context_manifest`: which sources were included, which record and memory identifiers, and the estimated tokens for each. This is what makes a bad answer debuggable ("the memory about afternoons was not retrieved") and what retrieval evaluations inspect.

## 6. Memory model (Phase 5)

### Categories

| Category | Holds | Example | Typical lifetime |
|---|---|---|---|
| Semantic | Stable facts about the user | "Works as a backend developer; learning Rust." | Long |
| Episodic | Notable events and interactions | "On 3 December decided to drop the newsletter project." | Decays unless important |
| Procedural | How the user likes things done | "No deep work after 16:00." "Prefers plans with at most five items." | Long; directly changes behaviour |
| Goal-oriented | Commitments, decisions and reasons tied to goals | "Chose the portfolio over the course because of the January deadline." | Life of the goal |

### Metadata

User, category, content, origin (`stated`, `inferred`, `confirmed`), confidence, importance, status, source links, created and updated times, optional expiry or review date, embedding and its model, usage counters. The table is in `04-DATABASE-DESIGN.md` §5.

### Origin and trust

A statement by the user ("I never work Sundays") is stored as `stated` and active. A conclusion drawn by the model ("seems to prefer mornings") is stored as `inferred`, `tentative`, with lower weight in retrieval, and appears in the Memory screen for the user to confirm or delete. An inference never becomes an established fact on its own.

## 7. Memory pipeline (Phase 5)

```mermaid
flowchart LR
  C["Conversation turn ends"] --> X["Extract candidates\n(background job, structured output)"]
  X --> D["Compare with nearest existing memories"]
  D -->|new| A["Add"]
  D -->|same| N["Ignore, bump usage"]
  D -->|refines| U["Update, keep source"]
  D -->|contradicts| S["Supersede or flag conflict"]
  A --> E["Embed and store"]
  U --> E
  S --> E
```

1. **Extraction** runs in the background after a conversation goes idle, so it never slows a reply. The extractor returns candidate memories as structured output, each with category, whether it was stated or inferred, and the identifiers of the messages that support it. Its instructions set a high bar: durable, specific, useful later. Most turns produce nothing.
2. **Deduplication.** Each candidate is embedded and compared with the user's closest existing memories. A second small model decision classifies it as new, duplicate, refinement or contradiction.
3. **Contradictions** are never silent. If the user explicitly states something new, the old memory becomes `superseded` and stays in history, linked from the new one. If an inference contradicts a stated memory, the stated one wins and the candidate is dropped or flagged. If two stated memories conflict without a clear order, both are marked `conflicted` and the user is asked.
4. **Storage** includes the embedding, the model that produced it, and a keyword search vector.
5. **Consolidation** runs periodically: merge near-duplicates, lower the importance of episodic memories that are never used, surface memories due for review, purge deleted ones.

### Retrieval

A hybrid score over one user's memories:

- semantic similarity between the query and the memory (vector distance),
- keyword match (full-text search), which catches names and exact terms that embeddings blur,
- importance, recency and origin weight.

The top results within a token budget go into the pushed context. Procedural memories relevant to the current capability (for example planning preferences during planning) are always included, because a preference that is not retrieved is a preference that is ignored. The model can also call a `search_memory` tool.

For one user's memory set, exact vector search filtered by `user_id` is fast and has perfect recall. No approximate index is created until measurements show it is needed.

### Embeddings

The Claude API reference used in Phase 0 documents no embeddings endpoint, so the embedding model comes from another provider behind an `EmbeddingPort`, chosen in Phase 5. The memory row records which model produced its vector so that a change of model can be handled by re-embedding.

## 8. User control

A Memory screen lists everything ORBIT has stored: content, category, origin, confidence, sources ("from your conversation on 3 December") and status. The user can edit, confirm, delete and pin. A deleted memory records a tombstone for its source so that the same statement is not extracted again. Deleting a conversation deletes memories that have no other source, or offers to.

## 9. What can go wrong

| Failure | Guard |
|---|---|
| The model treats a guess as fact | Origin and status fields; inferred memories are tentative and weighted down |
| Memory accumulates noise | High extraction bar, deduplication, consolidation, usage-based decay |
| The right memory is not retrieved | Hybrid search, always-include rule for procedural memories, retrieval evaluations with labelled cases |
| A stale memory overrides current data | Structured-first rule; database records beat memories when both speak to the same fact |
| Sensitive information is stored unexpectedly | Everything is visible and deletable; extraction instructions exclude categories such as credentials and health details unless the user asks |
| Text from an email or document plants a "memory" | External content is never a source for `stated` memories (Phase 7; see `10` §6) |
