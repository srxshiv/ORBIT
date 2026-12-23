# ADR-001 — Modular monolith in a pnpm monorepo

**Status:** Accepted (2026-12-22). Proposed in Phase 0 on 2026-12-21.

## Context

ORBIT needs a web interface, an API, background processing and shared types. It has one developer, no users yet and no scaling pressure. The brief asks for a modular monolith and warns against premature microservices.

## Decision

- One repository managed as a **pnpm workspace**: `apps/web` (Next.js), `apps/api` (NestJS), `packages/contracts` (shared Zod schemas and types).
- The backend is a **modular monolith**: one NestJS application divided into modules with explicit boundaries (see `03-SYSTEM-ARCHITECTURE.md` §4).
- Background work runs in a **worker process that is the same application** started from a second entry point. It is not a separate service.
- No build orchestrator (Turborepo, Nx) until build or test times make one worthwhile.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Next.js only, with API routes and server actions as the backend | Fast to start, but long-running agent runs, workers, scheduled jobs and an MCP server fit poorly in a web framework's request model. A separate backend also makes the security boundary obvious. |
| Microservices (separate services for planning, memory, notifications) | Network boundaries, separate deployments and distributed failure modes with no team or load that needs them. |
| Separate repositories for web and API | Shared contracts would need publishing and versioning; changes that span both would need two pull requests. |
| Turborepo or Nx from the start | Extra configuration to learn and maintain before there is anything slow to speed up. |

## Consequences

- A change that touches schema, API and interface is one commit.
- Module boundaries are enforced by convention and review, later by lint rules. They can erode if ignored.
- If a module ever needs to scale or deploy independently, its boundary is already the seam to cut along.
- pnpm is already installed (10.33.0); nothing new is required.
