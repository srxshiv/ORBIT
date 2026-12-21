# Learning 00 — Product overview and how to study this project

> **Status:** Written in Phase 0. ORBIT has no code yet; this guide explains the plan and the reasoning. **Last updated:** 2026-12-21

## Who these guides are for

You know full-stack development: HTTP, a frontend framework, a database, an ORM. You are learning the engineering that makes AI features reliable. These guides teach that in the order ORBIT needs it, and each one is extended with real file references when its phase is built.

Every substantial concept is covered the same way:

1. What it is
2. Why ORBIT needs it
3. How it works
4. How ORBIT implements it
5. Which files implement it
6. What the alternatives are
7. What was traded off
8. What can go wrong

While a concept is only designed, points 4 and 5 say "planned" and name the phase. They are never written as if the code existed.

## Reading order

| Guide | Teaches | Becomes real in |
|---|---|---|
| 00 (this one) | The product and the shape of the whole system | — |
| 01 System fundamentals | Monorepo, modular monolith, request lifecycle, sessions, shared contracts | Phase 1 |
| 02 Database and data flow | Modelling, time, isolation, state versus history | Phases 1–2 |
| 03 AI and LLM fundamentals | Tokens, context windows, statelessness, structured output, caching | Phase 3 |
| 05 Agents and tool calling | The agent loop, tools, action classes, approvals, structured UI | Phase 3 |
| 08 Reliability and evaluation | Hallucination, grounding, evaluations | Phase 3 onward |
| 07 Background jobs and durable workflows | Queues, idempotency, checkpoints | Phases 4, 8 |
| 04 Memory and RAG | Embeddings, vector search, retrieval, memory lifecycle | Phase 5 |
| 06 MCP architecture | The protocol, clients and servers | Phase 7 |
| 09 Security and production | Threats, prompt injection, operations | Throughout, Phase 9 |

The file numbers follow the structure the project was given; the table gives the order in which the project will actually need them.

## What ORBIT is, in engineering terms

Strip away the product language and ORBIT is four things sharing one database:

1. **A CRUD application** for goals, projects, tasks and events. Ordinary full-stack work, done carefully.
2. **A planning engine**: deterministic code that works out what could be done today and how much time there is.
3. **An assistant**: a language model in a loop that can request operations from the backend.
4. **Background processes** that prepare plans, extract memories and decide when to notify.

The interesting engineering is at the joins, and one idea governs all of them.

## The one idea to hold on to

**A language model is a component that is very capable and not reliable.** It will usually do the right thing. It will sometimes state something false with complete confidence, miscount days, or follow an instruction hidden in an email.

Good AI engineering does not try to make the model perfectly reliable. It arranges the system so that the model's mistakes cannot become the system's mistakes:

| The model is good at | So ORBIT uses it for |
|---|---|
| Understanding what a person means | Turning requests into tool calls |
| Choosing among options with judgement | Selecting and ordering tasks from a list the code prepared |
| Writing | Explanations, summaries, questions |

| The model is bad at | So ORBIT uses code for |
|---|---|
| Remembering facts exactly | The database is the source of truth; facts reach the model through tools |
| Arithmetic and dates | Deterministic functions |
| Knowing what it does not know | Tools return explicit "nothing found" results |
| Resisting manipulation | Permissions enforced by the backend |

You will see this pattern in every AI document in this repository, summarised as **the model proposes, the backend decides** (ADR-006).

## A request, end to end

When the user types "what's on tomorrow?", this is what the finished system will do:

1. The browser sends the message to the API.
2. The API saves it and starts a **run**: a database record of this piece of assistant work.
3. The **context assembler** gathers a small amount of relevant information: the user's timezone, the current date, a short summary of today.
4. The **agent runtime** sends that to the model along with a list of available **tools**.
5. The model responds: "call `list_events` for 2026-12-22". It did not answer the question; it asked for data.
6. The runtime checks the request against the tool's schema and the **action policy** (reading is allowed), calls the same service the Calendar screen uses, and saves the result as a **step**.
7. The model is called again with the result. It writes a sentence and asks to show a schedule block.
8. The interface renders the block by loading tomorrow's events itself. The model supplied the date, not the events.

Each term in bold has its own guide. If you understand this sequence, you understand the architecture.

## Why the project is built in phases

Each phase leaves something that works. Phase 2 is a useful application with no AI in it. That is deliberate: AI features built on an unreliable foundation are impossible to debug, because you cannot tell a model error from a data error. It also means that at every point you have a system small enough to understand completely before the next layer arrives.

## How to learn from the code as it is written

- Read the ADR for a decision before the code that implements it.
- For each feature, trace one request through all layers, as in the sequence above.
- Read the tests. The isolation tests and the fake-provider tests show what the system guarantees.
- When something surprises you, check `progress/KNOWN-ISSUES.md` and the development log before assuming it is intended.
