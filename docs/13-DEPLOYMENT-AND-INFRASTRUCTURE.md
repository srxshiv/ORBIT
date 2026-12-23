# 13 — Deployment and infrastructure

> **Status:** Partial. Local setup, database scripts, `docker-compose.yml` and the CI workflow file exist. The CI workflow has not run on GitHub yet (there is no remote). Nothing is deployed; production is Phase 9. **Last updated:** 2026-12-22

## 1. Local development

The development machine has 8 GB of RAM and a native PostgreSQL 18 already running (see `03-SYSTEM-ARCHITECTURE.md` §8). Local development uses native services by default and adds them only when a phase needs them.

| Phase | Needs | How |
|---|---|---|
| 1–3 | PostgreSQL | Already installed and running. Create databases `orbit_dev` and `orbit_test`. |
| 4 | Redis | `brew install redis` and run as a service |
| 5 | pgvector | `brew install pgvector`, then `CREATE EXTENSION vector` in a migration |

A `docker-compose.yml` providing PostgreSQL is kept in the repository as the reproducible alternative for other machines and for CI; Redis and pgvector are added to it in their phases. Using it is optional locally. See ADR-008.

The runtime is Node.js 24 LTS, pinned in `.nvmrc` (ADR-009).

Database scripts, run from the repository root:

| Script | Does |
|---|---|
| `pnpm db:setup` | Creates the `orbit_dev` and `orbit_test` databases if they do not exist |
| `pnpm db:migrate` | Applies migrations to the development database and regenerates the Prisma client |
| `pnpm db:seed` | Loads development seed data |
| `pnpm db:reset` | Drops and recreates the ORBIT development database, then migrates and seeds. Touches only ORBIT's databases. |

Planned processes in development:

| Process | Port | From |
|---|---|---|
| Web (Next.js dev server) | 3000 | Phase 1 |
| API (NestJS) | 4000 | Phase 1 |
| Worker (NestJS, worker entry point) | none | Phase 4 |

Setup and run commands are in the root `README.md`; they were executed on this machine on 2026-12-22.

`API_INTERNAL_URL` is fixed into the web application when it is **built** (Next.js evaluates `rewrites()` at build time; verified on 2026-12-22). Set it when building, or route `/api/*` to the API in the reverse proxy.

## 2. Configuration

Environment variables, validated at start-up. Planned names:

| Variable | Used by | From |
|---|---|---|
| `DATABASE_URL` | API, worker | Phase 1 |
| `BETTER_AUTH_SECRET` (signs session cookies; at least 32 characters) | API | Phase 1 |
| `APP_URL` (the web origin the browser uses; also the trusted origin) | API | Phase 1 |
| `API_INTERNAL_URL` (where the web server reaches the API) | Web | Phase 1 |
| `ANTHROPIC_API_KEY` (or a signed-in `ant` profile locally) | API, worker | Phase 3 |
| `ORBIT_LLM_MODEL` (one model for all AI operations; default `claude-opus-5-5`) | API, worker | Phase 3 |
| `REDIS_URL` | API, worker | Phase 4 |
| Embedding provider key | API, worker | Phase 5 |
| `CREDENTIALS_ENCRYPTION_KEY` | API, worker | Phase 7 |
| OAuth client identifiers and secrets | API | Phase 7 |

`.env` is untracked. `.env.example` is committed with names and safe placeholders.

## 3. Continuous integration (Phase 1)

The workflow is `.github/workflows/ci.yml`. **It has been written but has never run**, because the repository has no GitHub remote yet; expect to fix small things on its first run. Every step it performs was run successfully on the development machine.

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
