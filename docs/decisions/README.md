# Architecture decision records

An ADR records one significant decision: the situation, the choice, the alternatives and the consequences. ADRs exist so that a later developer or model can tell a deliberate choice from an accident.

## Rules

- One decision per file, named `ADR-NNN-short-title.md`.
- Status is one of **Proposed**, **Accepted**, **Superseded by ADR-NNN**, **Rejected**.
- An accepted ADR is not rewritten. To change a decision, write a new ADR and mark the old one superseded.
- Write an ADR when adding infrastructure, a framework, a cross-cutting pattern, or when departing from the brief or an earlier ADR.

## Index

ADRs 001 to 008 were proposed in Phase 0 on 2026-12-21 and **accepted on 2026-12-22**, with ADR-004 rewritten after the Better Auth spike. ADR-009 was added on acceptance ADR-010 during Phase 1, and ADR-011 during Phase 2.

| ADR | Decision |
|---|---|
| [001](ADR-001-modular-monolith-in-a-pnpm-monorepo.md) | Modular monolith in a pnpm monorepo |
| [002](ADR-002-rest-api-with-shared-zod-contracts.md) | Backend-owned REST API with shared Zod contracts, same origin |
| [003](ADR-003-postgresql-prisma-and-pgvector.md) | PostgreSQL with Prisma; vectors in the same database |
| [004](ADR-004-server-side-sessions.md) | Authentication with Better Auth; server-side sessions owned by the API |
| [005](ADR-005-own-agent-loop-behind-an-llm-port.md) | Own agent loop on the Messages API behind an LLM port |
| [006](ADR-006-model-proposes-backend-decides.md) | The model proposes, the backend decides |
| [007](ADR-007-phase-order.md) | Phase order: assistant, then planning, then memory |
| [008](ADR-008-infrastructure-on-demand.md) | Infrastructure on demand; native local services |
| [009](ADR-009-runtime-and-dependency-pinning.md) | Runtime and dependency pinning |
| [010](ADR-010-web-application-conventions.md) | Web application conventions (Cache Components, session gate, shadcn/ui) |
| [011](ADR-011-workspace-and-daily-plan.md) | Workspace records and the daily plan |
