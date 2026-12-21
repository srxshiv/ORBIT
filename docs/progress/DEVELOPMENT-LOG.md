# Development log

Append-only. Newest entry at the bottom. One entry per significant session.

Each entry covers: what was done, why, how it works, important files, database changes, API changes, AI-related decisions, tests, known limitations, outstanding tasks.

---

## 2026-12-21 — Phase 0: discovery, product definition and architecture

**What was done**

- Inspected the repository and the development machine.
- Defined the product scope, the MVP and the explicit non-goals.
- Designed the system architecture, data model, API conventions, AI architecture, memory and context system, agent execution model, security model and interface structure.
- Wrote the roadmap with exit criteria and a task list for Phase 1.
- Created the complete documentation structure, eight ADRs, ten learning guides and the progress files.
- Initialised a Git repository on branch `main`. Nothing was committed.

**Findings**

- The project is greenfield: the folder was empty and was not a Git repository.
- Tooling present: Node 22.20.0, pnpm 10.33.0, Git 2.46.0, PostgreSQL 18.3 running natively, Docker installed but not running.
- Tooling absent: Redis, pgvector, GitHub CLI.
- The machine has 8 GB of RAM, which shaped the local-development decision (ADR-008).
- Current package versions were read from the npm registry and recorded in `03-SYSTEM-ARCHITECTURE.md` §7. Several are recent majors, and Prisma's `latest` is a release candidate.

**Why these decisions**

Each is argued in its ADR. In brief:

| ADR | Decision | Core reason |
|---|---|---|
| 001 | Modular monolith, pnpm monorepo | One developer, no scaling pressure, atomic cross-cutting changes |
| 002 | REST with shared Zod contracts, same origin | One schema serves HTTP validation, client types and assistant tools |
| 003 | PostgreSQL, Prisma, pgvector in the same database | One consistent store; a user's memory set is small |
| 004 | Server-side sessions in the API | Revocable, simple, at the security boundary |
| 005 | Own agent loop behind an LLM port | Persistence, approvals and audit must live in our backend |
| 006 | The model proposes, the backend decides | Correctness and permissions cannot depend on model behaviour |
| 007 | Assistant, then planning, then memory | Memory needs real conversations; the daily loop arrives sooner |
| 008 | Infrastructure on demand; native local services | No unused services; small machine |

**How it works**

Nothing runs yet. The intended behaviour is described in documents 03 to 13.

**Important files**

Everything under `docs/`. Root: `README.md`, `AGENTS.md`, `CLAUDE.md`, `.gitignore`.

**Database changes**

None. The intended schema is in `04-DATABASE-DESIGN.md`.

**API changes**

None. The intended surface is in `05-API-DESIGN.md`.

**AI-related decisions**

- Messages API with a self-written, persisted loop; no agent framework and no hosted agent service (ADR-005).
- Tools wrap domain services; four action classes; backend-enforced approvals (ADR-006).
- Structured responses reference record identifiers and are rendered from the API.
- Context is assembled per run: a small pushed part, the rest pulled through tools; prompt layout arranged for caching.
- Planning is a hybrid: code gathers, scores and validates; the model selects and explains.
- All model roles default to `claude-opus-5-5`; cheaper models are a later cost decision backed by evaluations.
- Phase order changed so the assistant precedes memory (ADR-007).

**Tests**

None; there is no code. Verification in this phase was limited to checking the environment (tool versions, PostgreSQL accepting connections) and package versions on the npm registry.

**Known limitations**

- All designs are untested against real code. Details, especially column lists and endpoint lists, will change during implementation.
- Claude API specifics were taken from reference material, not from running code, and must be re-verified in Phase 3.
- No embeddings provider has been chosen.
- Learning guides 02 to 09 teach concepts and planned design only.

**Outstanding**

- Product owner review of the blueprint and the five decisions in `STATUS.md`.
- First commit, once approved.
- Phase 1, starting with task 1.1.
