# ORBIT documentation

ORBIT is an AI-native personal operating system: a workspace, an assistant and a background intelligence layer that share one model of a person's goals, tasks, schedule and preferences.

This directory is the project's memory. Conversations with AI coding agents are temporary; these files are what the next session, or the next model, starts from. If something matters, it is written here.

## Start of every development session

Read these, in this order, before touching code:

1. `docs/README.md` (this file)
2. `docs/progress/STATUS.md` — where the project is right now
3. `docs/progress/HANDOFF.md` — what the next session should do and what to watch out for
4. The design document for the current phase (see the map below)
5. The source files you are about to change

Then continue from the "next task" named in HANDOFF.md. Do not assume any earlier conversation is available.

## End of every significant session

1. Update `progress/STATUS.md`.
2. Rewrite `progress/HANDOFF.md` so a different model could continue cold.
3. Append an entry to `progress/DEVELOPMENT-LOG.md`.
4. Update the technical documents that the work changed.
5. Record new architectural decisions as ADRs in `decisions/`.
6. Record unfinished work and defects in `progress/KNOWN-ISSUES.md`.
7. Record the exact commands that run and test the application.
8. Name the next concrete task.

## Honesty rule

Every document carries a status line. The three statuses are:

| Status | Meaning |
|---|---|
| **Designed** | A plan. Nothing in the code implements it yet. |
| **Partial** | Some of it exists; the document says which parts. |
| **Implemented** | Built and tested; the document names the files and the tests. |

Never describe a designed feature as if it exists. When code and documents disagree, fix the document in the same session.

## Document map

Phase numbers refer to `14-DEVELOPMENT-ROADMAP.md`.

| Document | What it answers | Status (2026-12-23) |
|---|---|---|
| `00-PRODUCT-VISION.md` | What ORBIT is and is not | Written |
| `01-PRODUCT-REQUIREMENTS.md` | What must be built, the MVP, and what is out of scope | Written |
| `02-USER-FLOWS.md` | The journeys the product must support | Written |
| `03-SYSTEM-ARCHITECTURE.md` | Components, repository layout, stack, environment | Partial: Phases 1–2 built (§11) |
| `04-DATABASE-DESIGN.md` | Tables, conventions, time handling | Partial: Phase 1–2 tables exist |
| `05-API-DESIGN.md` | HTTP conventions, resources, streaming | Partial: Phase 1–2 endpoints exist |
| `06-AI-ARCHITECTURE.md` | Assistant, tools, structured UI, accuracy controls | Designed (built from Phase 3) |
| `07-MEMORY-AND-CONTEXT.md` | Context assembly and long-term memory | Designed (Phases 3 and 5) |
| `08-AGENT-EXECUTION-AND-CONTINUITY.md` | Persisted runs, approvals, jobs, recovery | Designed (Phases 3, 4, 8) |
| `09-MCP-AND-INTEGRATIONS.md` | MCP, OAuth, external services | Design sketch (Phase 7) |
| `10-SECURITY-AND-PERMISSIONS.md` | Auth, isolation, action classes, prompt injection | Partial: §10 lists what is built |
| `11-UI-AND-DESIGN-SYSTEM.md` | Navigation, screens, tokens, components | Partial: all Phase 1–2 screens built |
| `12-TESTING-AND-EVALUATION.md` | Test strategy and AI evaluations | Partial: tests exist; evaluations from Phase 3 |
| `13-DEPLOYMENT-AND-INFRASTRUCTURE.md` | Local setup, production target, CI | Partial: local setup and CI file exist |
| `14-DEVELOPMENT-ROADMAP.md` | Phases, exit criteria, Phase 1 task list | Written |
| `decisions/ADR-*.md` | Why each significant choice was made | 11 ADRs, all accepted |
| `learning/*.md` | The engineering concepts, taught in order | 00–02 reference real code; 03–09 concept primers |
| `progress/*.md` | Status, handoff, log, known issues | Current |

## Conventions for these documents

- Plain Markdown, diagrams in Mermaid.
- Dates are absolute (`2026-12-21`), never "yesterday".
- A decision that changes an ADR gets a new ADR that supersedes the old one; old ADRs are not edited beyond their status line.
- The `learning/` documents explain concepts for someone who knows full-stack development and is learning AI engineering. They are written when the concept is first needed and extended when it is implemented.
