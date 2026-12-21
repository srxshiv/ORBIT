# Handoff

**Written:** 2026-12-21, at the end of Phase 0.
**For:** whoever continues this project next, including an AI model with no access to earlier conversations.

## 1. Where the project is

ORBIT is a planned AI-native personal operating system. **Phase 0 (discovery and architecture) is finished and waiting for the product owner's review. No application code has been written.** The repository contains only documentation.

Do not start Phase 1 until the product owner has answered the decisions listed in `STATUS.md`. If they have, the answers should be recorded there and in the affected ADRs (change "Proposed" to "Accepted", or write a superseding ADR).

## 2. What to read first

1. `docs/README.md` — how the documentation works and the session protocol.
2. `docs/progress/STATUS.md` — current state and open decisions.
3. `docs/14-DEVELOPMENT-ROADMAP.md` — phases and the Phase 1 task list.
4. `docs/03-SYSTEM-ARCHITECTURE.md` — the shape of the system.
5. `docs/decisions/` — why the main choices were made.

For Phase 1 work also read `04-DATABASE-DESIGN.md` (Phase 1 tables), `05-API-DESIGN.md` (conventions and Phase 1 endpoints), `10-SECURITY-AND-PERMISSIONS.md` (§2–4) and `11-UI-AND-DESIGN-SYSTEM.md`.

## 3. The architecture in one paragraph

A pnpm monorepo with a Next.js web application (`apps/web`, interface only), a NestJS API (`apps/api`, the only thing that touches the database), and shared Zod schemas (`packages/contracts`). PostgreSQL holds everything. Domain services take an explicit `{ userId, actor }` context and are the only way to change data; REST controllers, assistant tools, background jobs and the later MCP server all call them. The assistant is a self-written, database-persisted agent loop behind a provider port; the model can only request tools, and the backend validates, applies an action policy and executes. Redis, BullMQ, pgvector and containers are added in the phase that first needs them.

## 4. What is complete

- All documents listed in `docs/README.md`.
- ADR-001 to ADR-008 (status: Proposed).
- Learning guides 00 to 09 (02 to 09 are concept primers, clearly marked).

## 5. What is partially done or not done

- Nothing is implemented. Every design document says "Designed" in its status line.
- The repository is initialised (`git init`, branch `main`) but **has no commits**. The product owner has not yet asked for a commit.
- There is no `package.json`, no workspace file, no CI.

## 6. Environment (checked 2026-12-21)

| Item | State |
|---|---|
| Machine | macOS, Apple Silicon, 8 GB RAM |
| Project path | `/Users/shiv/ORBIT` (the filesystem is case-insensitive; `/Users/shiv/orbit` is the same folder) |
| Node.js | 22.20.0 |
| pnpm | 10.33.0 |
| PostgreSQL | 18.3 (Homebrew), running as a service, default socket and port |
| pgvector | Not installed (Phase 5) |
| Redis | Not installed (Phase 4) |
| Docker | Installed; daemon not running; not required for Phases 1–3 |
| GitHub CLI | Not installed; no remote configured |

## 7. Commands

There is nothing to run or test yet. Useful checks:

```sh
pg_isready                      # PostgreSQL is accepting connections
node --version && pnpm --version
git -C /Users/shiv/ORBIT status
```

Phase 1 must record the real setup, run and test commands here and in the root `README.md` once they exist and have been executed.

## 8. Next recommended task

**Phase 1, task 1.1** (`14-DEVELOPMENT-ROADMAP.md` §4): create the pnpm workspace, root TypeScript, lint and format configuration, `.env.example` and the optional `docker-compose.yml`. Then 1.2 onward in order.

## 9. Warnings

1. **New major versions.** On 2026-12-21 the npm registry showed Next.js 16, NestJS 12, Tailwind 4, Zod 4, TypeScript 7 and a Prisma 8 release candidate as `latest`. These may be newer than your training data. Scaffold with each tool's official CLI, read what it generates and the current documentation, and do not write configuration from memory. Record installed versions in `03-SYSTEM-ARCHITECTURE.md` §7.
2. **Prisma's `latest` tag is a release candidate.** Choose a version deliberately and write down why.
3. **TypeScript 7 and NestJS decorators.** Confirm that the NestJS scaffold builds and runs with the TypeScript version it selects before adding anything else.
4. **Do not add infrastructure early.** No Redis, queue, vector extension or Docker requirement before the phase that needs it (ADR-008).
5. **Do not document designs as built.** Update each document's status line as work lands.
6. **Claude API details in `06-AI-ARCHITECTURE.md` were taken from reference material in December 2026.** Re-verify model names, parameters and SDK usage against current documentation at the start of Phase 3.
7. **The existing local PostgreSQL belongs to the user's machine**, and may hold other databases. Create `orbit_dev` and `orbit_test`; do not drop or alter anything else.

## 10. How the product owner wants to work

- Incrementally, one phase at a time, with a review at the end of each phase.
- With explanations: the project is also a way to learn full-stack and AI engineering, so significant choices are explained in ADRs and the learning guides.
- With challenge where a requirement is weak, and without long lists of questions: make a sensible assumption, record it, and ask only when a decision blocks progress or changes the product.
