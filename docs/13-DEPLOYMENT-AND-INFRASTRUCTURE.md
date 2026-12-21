# 13 — Deployment and infrastructure

> **Status:** Design sketch from Phase 0. Nothing is deployed and no infrastructure code exists. Local setup is built in Phase 1, CI in Phase 1, production deployment in Phase 9. **Last updated:** 2026-12-21

## 1. Local development

The development machine has 8 GB of RAM and a native PostgreSQL 18 already running (see `03-SYSTEM-ARCHITECTURE.md` §8). Local development uses native services by default and adds them only when a phase needs them.

| Phase | Needs | How |
|---|---|---|
| 1–3 | PostgreSQL | Already installed and running. Create databases `orbit_dev` and `orbit_test`. |
| 4 | Redis | `brew install redis` and run as a service |
| 5 | pgvector | `brew install pgvector`, then `CREATE EXTENSION vector` in a migration |

A `docker-compose.yml` providing PostgreSQL with pgvector and Redis is kept in the repository as the reproducible alternative for other machines and for CI. Using it is optional locally. See ADR-008.

Planned processes in development:

| Process | Port | From |
|---|---|---|
| Web (Next.js dev server) | 3000 | Phase 1 |
| API (NestJS) | 4000 | Phase 1 |
| Worker (NestJS, worker entry point) | none | Phase 4 |

Exact setup and run commands are written into `progress/HANDOFF.md` and the root `README.md` in Phase 1, once they exist and have been run.

## 2. Configuration

Environment variables, validated at start-up. Planned names:

| Variable | Used by | From |
|---|---|---|
| `DATABASE_URL` | API, worker | Phase 1 |
| `SESSION_SECRET` or equivalent cookie-signing settings | API | Phase 1 |
| `APP_URL`, `API_URL` | Web, API | Phase 1 |
| `ANTHROPIC_API_KEY` (or a signed-in `ant` profile locally) | API, worker | Phase 3 |
| `ORBIT_MODEL_ASSISTANT`, `ORBIT_MODEL_PLANNER`, `ORBIT_MODEL_EXTRACTOR` | API, worker | Phase 3 onward |
| `REDIS_URL` | API, worker | Phase 4 |
| Embedding provider key | API, worker | Phase 5 |
| `CREDENTIALS_ENCRYPTION_KEY` | API, worker | Phase 7 |
| OAuth client identifiers and secrets | API | Phase 7 |

`.env` is untracked. `.env.example` is committed with names and safe placeholders.

## 3. Continuous integration (Phase 1)

GitHub Actions on every push and pull request:

1. Install with a frozen lockfile.
2. Type check and lint.
3. Unit tests.
4. Integration tests against a PostgreSQL service container.
5. Build both applications.
6. End-to-end smoke test.

AI evaluations are a separate, manually triggered workflow because they cost money.

## 4. Production target (Phase 9)

Containers, deployable to any platform that runs them. The reference target is AWS:

| Component | AWS service | Notes |
|---|---|---|
| Web | Container on ECS Fargate | |
| API | Container on ECS Fargate | Same image as the worker |
| Worker | Container on ECS Fargate | Same image, different command |
| Routing | Application Load Balancer | `/api/*` to the API, everything else to the web app |
| PostgreSQL | RDS | pgvector is available as an extension |
| Redis | ElastiCache | |
| Files | S3 | Exports, later attachments |
| Secrets | Secrets Manager, KMS | Including the credential-encryption key |
| Logs and traces | CloudWatch or an OpenTelemetry-compatible backend | |

The same images run on a single virtual machine with Docker Compose, or on a container platform, as a cheaper first deployment. The choice is made in Phase 9 from actual requirements and budget.

Deployment properties to preserve from the start:

- Processes are stateless; all state is in PostgreSQL, Redis and object storage.
- Migrations run as an explicit step before new code starts.
- The API and worker shut down gracefully: stop accepting work, finish or checkpoint what is running.
- Configuration comes only from the environment.

## 5. Observability

| Stage | What |
|---|---|
| Phase 1 | Structured JSON logs with request identifiers; a health endpoint |
| Phase 3 | Agent runs and steps stored in the database as the primary trace of AI behaviour; token usage per run |
| Phase 4 | Job outcomes and durations logged |
| Phase 9 | OpenTelemetry traces and metrics exported to a backend; alerts on error rate, queue depth, model failures and spend |

## 6. Backups and recovery (Phase 9)

Automated database backups with point-in-time recovery, a documented and rehearsed restore, and a statement of how much data loss and downtime are acceptable.
