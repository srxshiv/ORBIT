# Learning 03 — AI and LLM fundamentals

> **Status:** Concept primer written in Phase 0. Nothing is implemented. Extended with ORBIT's real code and measurements in Phase 3. **Last updated:** 2026-12-21

The design this guide supports is in `06-AI-ARCHITECTURE.md` and `07-MEMORY-AND-CONTEXT.md`. Provider details here describe Anthropic's Claude API as documented at the time of writing and should be re-checked when Phase 3 begins.

---

## 1. What a language model does

**What it is.** A large language model (LLM) takes a sequence of text and produces a continuation, one piece at a time. Everything it does, including answering questions, calling tools and producing JSON, is built on that.

**What follows from this.**

- It has no database of facts. What it "knows" is a statistical residue of its training data, and it cannot tell reliably which of its statements are well supported.
- It knows nothing about your user unless the request tells it.
- The same input can produce different outputs.

**Why this matters for ORBIT.** A product about a person's real schedule cannot be built on recollection and plausibility. The model is used for language and judgement; facts are supplied to it.

---

## 2. Tokens

**What it is.** Models read and write *tokens*: pieces of text, roughly three-quarters of an English word on average. Limits and prices are counted in tokens.

**Why ORBIT needs to care.** Every token sent costs money and time. Output tokens cost several times more than input tokens. At the time of writing the default model costs $4 per million input tokens and $20 per million output tokens.

**How to think about it.** A request containing 5,000 tokens of instructions and context and producing 500 tokens of reply costs about 2 cents of input and 1 cent of output at those prices. An assistant turn that makes four model calls costs several times that. Measured numbers replace this estimate in Phase 3.

---

## 3. The context window

**What it is.** The maximum amount of text a model can consider in one request: instructions, tool definitions, the conversation so far, retrieved data and the reply. Current models accept very large windows (up to a million tokens).

**Why a large window does not remove the problem.** Filling it is expensive and slow, and models attend less reliably to a relevant fact buried among a hundred thousand irrelevant tokens. The engineering goal is the smallest context that is sufficient.

**In ORBIT (planned, Phase 3).** The context assembler, `07-MEMORY-AND-CONTEXT.md` §3.

---

## 4. Statelessness

**What it is.** The model keeps nothing between requests. A "conversation" exists because the application sends the whole exchange again each time, plus the new message.

**What follows.** Memory, continuity and "the assistant knows me" are things the application builds: by storing conversations, by choosing what to resend, and by keeping long-term memories it can retrieve.

**In ORBIT.** Conversations and runs are stored in PostgreSQL. Each request to the model is assembled from stored state.

---

## 5. Roles: system, user, assistant

**What it is.** A request is structured as *system* instructions (who the model is and how to behave, written by the developer) and a list of *messages* alternating between `user` and `assistant`.

**Why it matters.** The system instructions are the developer's channel. Text in user messages or tool results is data. Keeping that distinction clear is the first defence against prompt injection (guide 09).

---

## 6. Structured output

**What it is.** Making the model return data that matches a schema, instead of free prose that code would have to parse.

**Why ORBIT needs it.** Code cannot act on "I think you should do the report first, then maybe the email". It can act on `{"taskIds": ["…", "…"]}`.

**How it works.** Two mechanisms:

- **Tool definitions with strict schemas.** When the model requests a tool, its arguments are guaranteed to match the tool's JSON Schema.
- **Schema-constrained responses.** The whole reply is constrained to a JSON Schema.

In both cases the provider restricts what the model can generate, so the result is valid by construction. ORBIT still validates with Zod on arrival, because valid JSON can carry wrong values, such as an identifier that does not exist.

**What can go wrong.** A response cut off by the output limit. A schema that allows nonsense. Trusting the content because the shape is right.

---

## 7. Reasoning and effort

**What it is.** Current models can reason privately before answering. On Claude's current models this is always on, and an *effort* setting controls how much reasoning and token spend the model applies.

**Why ORBIT cares.** Higher effort is slower and costs more, and helps on hard problems. A chat reply and a complex multi-day rescheduling deserve different settings. ORBIT sets effort explicitly for each role.

**A consequence for storage.** The reasoning comes back as special blocks in the response. When the conversation continues, those blocks must be sent back exactly as received. This is why ORBIT stores each model response verbatim and never edits earlier turns (ADR-005).

---

## 8. Prompt caching

**What it is.** The provider can remember the beginning of a request and charge much less, and respond faster, when a later request starts with exactly the same content.

**How it works.** Matching is by exact prefix, in the order: tool definitions, system instructions, messages. If one character early in the request changes, nothing after it can be read from cache.

**Why ORBIT needs it.** Tool definitions and instructions are thousands of tokens, identical across every request. Caching them cuts cost and latency substantially.

**In ORBIT (planned).** Stable content first, changing content last. The current date goes at the end of the request, never in the system instructions. See `07-MEMORY-AND-CONTEXT.md` §4.

**What can go wrong.** A timestamp in the instructions. Tools listed in a different order between requests. Both silently reduce the cache hit rate to zero; the response's usage figures show it.

---

## 9. Streaming

**What it is.** Receiving the model's output as it is generated instead of waiting for the whole reply.

**Why ORBIT needs it.** A person will wait for an answer that is visibly arriving. It also avoids timeouts on long responses.

**In ORBIT (planned).** The API relays a typed event stream to the browser over server-sent events (`05-API-DESIGN.md` §5).

---

## 10. Stop reasons

**What it is.** Each response says why it ended: the model finished, it wants to call tools, it hit the output limit, or it declined the request.

**Why it matters.** Code must check this before using the content. A response that hit the limit may contain half a tool call. A refusal has no usable answer. ORBIT's runtime branches on the stop reason first.

---

## 11. Provider abstraction

**What it is.** A small interface of your own between the application and the model vendor's library.

**Why ORBIT needs it.** Models are replaced often; vendors change APIs. If vendor types appear throughout the codebase, every change is a rewrite.

**How it works.** The application defines a *port* (the operations it needs) and an *adapter* per vendor implements it. Tests use a scripted fake adapter.

**Trade-offs.** An abstraction hides vendor features, and those features matter (caching, reasoning blocks). ORBIT's port is deliberately thin and lets raw provider content pass through for storage and replay.

**What can go wrong.** Believing that an interface makes providers interchangeable. Behaviour differs between models; only running the evaluation suite on a new model shows whether it is a real replacement.
