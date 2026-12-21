# Project status

**Last updated:** 2026-12-21

## Current state

| | |
|---|---|
| Current phase | **Phase 0 — Discovery and architecture: complete, awaiting the product owner's review** |
| Next phase | Phase 1 — Application foundation (not started; blocked on the decisions below) |
| Application code | None. The repository contains documentation only. |
| Tests | None |
| Deployed | Nothing |

## Phase progress

| Phase | Name | State |
|---|---|---|
| 0 | Discovery and architecture | Complete, in review |
| 1 | Application foundation | Not started |
| 2 | Personal workspace and domain model | Not started |
| 3 | AI assistant and tool execution | Not started |
| 4 | Intelligent scheduling and daily planning | Not started |
| 5 | Memory and context engine | Not started |
| 6 | Reminders and proactive intelligence | Not started |
| 7 | MCP and external integrations | Not started |
| 8 | Agent continuity and advanced intelligence | Not started |
| 9 | Production hardening | Not started |

The order of Phases 3 to 5 differs from the original brief and is a proposal (ADR-007).

## What exists

- The full documentation structure under `docs/`: product vision, requirements, user flows, architecture, database, API, AI, memory, agent execution, integrations, security, design system, testing, deployment and roadmap.
- Eight architecture decision records, all with status "Proposed".
- Ten learning guides: 00 and 01 complete for Phase 0; 02 to 09 are concept primers to be extended when each topic is implemented.
- Root files: `README.md`, `AGENTS.md`, `CLAUDE.md`, `.gitignore`.
- A Git repository initialised on branch `main`, with nothing committed.

## Decisions waiting for review

Phase 1 should not start until these are answered. Each has a recommendation.

| # | Decision | Recommendation | Where it is argued |
|---|---|---|---|
| 1 | Phase order: assistant (3), planning (4), memory (5), instead of memory, assistant, planning | Accept the reorder | ADR-007 |
| 2 | Authentication: hand-written server-side sessions in NestJS, or a library such as Better Auth | Hand-written sessions | ADR-004 |
| 3 | Local development on native PostgreSQL (already running) with Docker Compose as an optional alternative | Native | ADR-008 |
| 4 | Model for each AI role: all default to `claude-opus-5-5`; cheaper models for background work are a cost choice | Keep the default until Phase 3 evaluations give data | `06-AI-ARCHITECTURE.md` §3 |
| 5 | Make the first Git commit of the Phase 0 documentation | Yes | — |

Not blocking Phase 1, needed later:

- Anthropic API credentials on the development machine (Phase 3).
- An embeddings provider (Phase 5).
- Whether a task may link directly to a goal without a project (Phase 2).
- Whether recurring tasks and events enter scope (Phase 4).

## Next concrete task

After review: Phase 1, task 1.1 in `14-DEVELOPMENT-ROADMAP.md` §4 (initialise the workspace and tooling).
