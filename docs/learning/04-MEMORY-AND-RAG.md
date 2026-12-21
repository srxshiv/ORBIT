# Learning 04 — Memory and RAG

> **Status:** Concept primer written in Phase 0. Nothing is implemented. Extended with ORBIT's real code and retrieval measurements in Phase 5. **Last updated:** 2026-12-21

The design this guide supports is in `07-MEMORY-AND-CONTEXT.md`.

---

## 1. Retrieval-augmented generation (RAG)

**What it is.** Before asking the model, fetch information relevant to the request and include it in the prompt. The model then answers from what it was given instead of from recollection.

**Why ORBIT needs it.** The model knows nothing about the user. Everything personal has to be retrieved.

**How it works.** Three steps: decide what to look for, retrieve it, place it in the request. "RAG" is often used to mean vector search specifically, but retrieval by SQL query is RAG too, and for structured data it is the better kind.

**In ORBIT.** Two forms of retrieval:

- **Exact retrieval** of structured records by SQL: tasks due this week, tomorrow's events. Precise, complete, cheap. Built in Phase 3.
- **Semantic retrieval** of memories by meaning. Needed when the thing being looked for was said in free language. Built in Phase 5.

**The mistake to avoid.** Embedding everything and searching by similarity when a query would give an exact answer. "Tasks due before Friday" is a `WHERE` clause, not a similarity search.

---

## 2. Embeddings

**What it is.** An embedding model converts a piece of text into a list of numbers (a *vector*, typically several hundred to a few thousand numbers) such that texts with similar meaning produce vectors that are close together.

**Why it is useful.** "I can't focus late in the day" and "no deep work after 4pm" share almost no words and mean nearly the same. Their vectors are close, so one can be found by searching with the other.

**How it works.** The embedding model is a neural network trained so that related texts land near each other in a high-dimensional space. Closeness is usually measured by *cosine similarity*: the angle between two vectors, ignoring their length.

**Things to know.**

- Vectors from different embedding models are not comparable. Changing model means re-embedding everything.
- An embedding captures general meaning, and blurs exact details: names, numbers, negation. "Works Sundays" and "never works Sundays" can be uncomfortably close.

---

## 3. Vector search

**What it is.** Finding the stored vectors closest to a query vector.

**How it works.**

- **Exact search** compares the query with every candidate. Always correct; cost grows with the number of candidates.
- **Approximate search** uses an index (HNSW is the common one) to find most of the nearest vectors much faster, at the cost of occasionally missing some.

**In ORBIT (planned, Phase 5).** The `pgvector` extension adds a vector column type and distance operators to PostgreSQL. A search is an ordinary SQL query: filter by user and status, order by distance to the query vector, take the top few. One user has at most a few thousand memories, so exact search is fast and never misses. No approximate index until measurements demand one.

**Alternatives.** Dedicated vector databases. See ADR-003 for why not.

**What can go wrong.** With an approximate index, filtering (by user, by status) interacts badly with the index and can return too few results. Another reason to stay exact while the data is small.

---

## 4. Hybrid retrieval and ranking

**What it is.** Combining semantic similarity with keyword search and other signals.

**Why.** Embeddings are weak on exact terms; keyword search is weak on paraphrase. Together they cover each other.

**In ORBIT (planned).** A score combining vector similarity, PostgreSQL full-text match, importance, recency and whether the memory was stated by the user or inferred. The top results within a token budget are included.

**How to know it works.** A labelled set of "for this request, these memories should be retrieved" cases, and a measure called *recall at k*: of the memories that should have been found, what fraction were in the top k. Without measurement, retrieval quality is a guess.

---

## 5. Long-term memory

**What it is.** Information the application keeps about a user across conversations and supplies to the model when relevant. The model itself remembers nothing (guide 03 §4).

**The four categories ORBIT uses.**

| Category | Meaning | Example |
|---|---|---|
| Semantic | Stable facts | "Is a backend developer." |
| Episodic | Things that happened | "Dropped the newsletter project on 3 December." |
| Procedural | How the user wants things done | "At most five items in a daily plan." |
| Goal-oriented | Commitments and reasons | "Chose the portfolio over the course because of the deadline." |

The categories matter because they behave differently: procedural memories change the assistant's behaviour and should almost always be retrieved for the relevant activity; episodic memories fade; semantic ones persist.

---

## 6. Memory extraction

**What it is.** Turning conversation into stored memories.

**How it works.** After a conversation, a background job asks a model to list durable, specific, useful facts or preferences, as structured output, each with the messages that support it.

**The hard parts.**

- **Selectivity.** Most of what people say is not worth remembering. An extractor that stores everything produces noise that then pollutes retrieval.
- **Stated versus inferred.** "I never work Sundays" is a statement. "Seems to prefer mornings" is the model's guess. ORBIT stores the difference and treats guesses as tentative.
- **Deduplication.** The same fact will be said many times in different words. Each candidate is compared with its nearest existing memories before being stored.
- **Contradiction.** People change. A new statement that conflicts with an old memory must not silently replace it, and must not coexist with it as if both were true. ORBIT marks the old one superseded and keeps it in history.

**What can go wrong.** A wrong inference stored as fact and repeated back for months. A memory planted by text in an email. A deleted memory re-extracted from the same conversation the next day.

---

## 7. Consolidation

**What it is.** Periodic maintenance of the memory store: merging near-duplicates, lowering the weight of memories that are never used, flagging ones due for review.

**Why.** Without it, memory only grows, and retrieval quality declines as volume rises.

---

## 8. User control

Every memory ORBIT holds is visible to the user with its source, and can be corrected or deleted. This is a product requirement and an engineering safeguard: the user is the only reliable judge of whether a memory is true.

---

## 9. Alternatives in the wider field

- **Stuffing the whole history into the context.** Simple; expensive and worse as history grows.
- **Summaries only.** A running summary of past conversations. Cheap, lossy, and errors compound.
- **Model-managed memory files.** The model reads and writes its own notes through a tool. Flexible; harder to audit and to give structured metadata.
- **Knowledge graphs.** Facts as entities and relations. Strong for multi-step questions; costly to build and keep correct. Deferred in ORBIT until evaluations show a need.
