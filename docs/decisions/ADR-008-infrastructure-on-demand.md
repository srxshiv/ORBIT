# ADR-008 — Infrastructure on demand; native local services

**Status:** Accepted (2026-12-22). Proposed in Phase 0 on 2026-12-21.

## Context

The target stack includes Redis, BullMQ, pgvector, Docker, object storage and OpenTelemetry. The brief also says not to adopt technology because it is listed and to avoid infrastructure for hypothetical needs. The development machine has 8 GB of RAM, PostgreSQL 18 running natively, Docker installed but not running, and no Redis.

## Decision

1. **Each piece of infrastructure is introduced in the first phase that uses it**, with a note in the development log:

| Component | Introduced | First use |
|---|---|---|
| PostgreSQL | Phase 1 | Everything |
| Redis and BullMQ, worker process | Phase 4 | Scheduled morning check-in |
| pgvector, embeddings provider | Phase 5 | Memory retrieval |
| Encrypted credential storage, OAuth | Phase 7 | Integrations |
| Object storage | Phase 9, or earlier if attachments are needed | Exports |
| OpenTelemetry export | Phase 9 | Production observability |

2. **BullMQ, not Temporal**, for background processing. Run state is kept in PostgreSQL (`08-AGENT-EXECUTION-AND-CONTINUITY.md`); the queue only decides when code runs. Temporal is reconsidered in Phase 8.

3. **Local development uses native services.** PostgreSQL is already running; Redis and pgvector are installed with Homebrew when their phases arrive. A `docker-compose.yml` is kept for CI and for other machines.

4. **Database scripts.** The repository provides scripts to set up the local databases, apply migrations, seed development data and reset, so that the native setup is as repeatable as the container one (added on acceptance, 2026-12-22).

## Alternatives considered

| Alternative | Why not |
|---|---|
| Set up the full stack in Phase 1 | Weeks of running and maintaining services nothing uses; more to break; more memory on a small machine. |
| Docker Compose as the only local setup | Reproducible, but Docker Desktop's virtual machine takes a large share of 8 GB alongside two dev servers and an editor. Kept as an option, not a requirement. |
| pg-boss (a job queue stored in PostgreSQL) | Removes Redis entirely and allows enqueueing inside a database transaction. A serious option. BullMQ was chosen because it is the brief's stated direction, has first-class NestJS support and mature tooling, and Redis will also serve rate limiting and stream fan-out later. Revisit if Redis proves to be a burden. |
| Temporal from the start | A separate server and a new programming model for workflows that do not exist yet. |

## Consequences

- Phases 1 to 3 need only Node, pnpm and the PostgreSQL already present.
- Native and container setups can drift; CI runs against containers, which catches differences in extension and server versions.
- Local PostgreSQL is version 18; production must match the major version or the difference must be tested.
- Adding infrastructure later is a deliberate, documented step, which is the intent.
