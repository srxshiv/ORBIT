# 12 — Testing and evaluation

> **Status:** Designed in Phase 0. No tests exist yet. Conventional tests start in Phase 1; AI evaluations in Phase 3. **Last updated:** 2026-12-21

Related: `learning/08`.

## 1. Two kinds of verification

**Tests** check deterministic code: given this input, exactly this output. They pass or fail.

**Evaluations** check model-driven behaviour, which varies between runs. They produce scores over many scenarios, and a change is judged by whether scores went up or down.

ORBIT needs both, and the design keeps the deterministic share as large as possible so that most of the system is covered by ordinary tests.

## 2. Conventional tests

| Level | What | Tooling | From |
|---|---|---|---|
| Static | Type checking, linting, formatting | TypeScript, the linter chosen at scaffold | Phase 1 |
| Unit | Pure logic: date handling, scoring, capacity, policy decisions, schema validation | The runner each scaffold provides by default | Phase 1 |
| Integration | API endpoints and services against a real PostgreSQL test database | NestJS testing utilities and an HTTP client | Phase 1 |
| Isolation | For every resource: user B cannot read or change user A's rows | A shared helper inside the integration suite | Phase 1 |
| End-to-end | Complete journeys in a browser | Playwright | Phase 1 (one smoke test), growing per phase |

Decisions:

- **Real database in integration tests.** Mocks of the database prove little; constraints, transactions and queries are where the bugs are. Tests run against a dedicated `orbit_test` database, cleaned between tests.
- **Time is injected.** Code that needs "now" receives a clock, so tests can pin the date and the timezone. Planning and "today" logic are tested across midnight, daylight-saving changes and several timezones.
- **End-to-end tests follow `02-USER-FLOWS.md`.** Each flow becomes one or more Playwright tests when its phase lands, including the listed failure cases.
- **Test runner.** Vitest throughout. NestJS 12 scaffolds Vitest by default for ESM projects (confirmed in the Phase 1 spike), so the API, the contracts package and the web app share one runner.

## 3. Testing the assistant runtime without a model

The agent runtime (`08`) is deterministic code around a non-deterministic call. A **scripted fake provider** implements the LLM port and returns prepared responses: "call `list_tasks` with these arguments", then "end the turn with this text". With it, ordinary integration tests cover:

- steps are persisted in order;
- tool inputs are validated and bad input is returned to the model as an error;
- the action policy pauses consequential calls;
- approve and reject resume correctly;
- a run interrupted mid-step resumes without repeating a write;
- limits stop runaway loops;
- blocks may reference only retrieved identifiers.

These run in CI on every change, cost nothing and never flake.

## 4. AI evaluations (from Phase 3)

### Structure

```
evals/
  fixtures/      Seeded users: realistic goals, projects, tasks, events, memories
  scenarios/     One file per scenario: fixture, user message, expectations
  graders/       Code that scores a finished run
  run.ts         Runs scenarios against the real model, writes a report
```

A scenario names a fixture, a fixed "now", a user message and expectations. The runner loads the fixture into a clean database, runs the real assistant and hands the stored run to the graders.

### What is measured

| Dimension | Example scenario | Graded by |
|---|---|---|
| Tool selection | "What's on tomorrow?" must call the events tool for tomorrow's date | Code: inspect steps |
| Argument correctness | "Move it to next Friday" resolves to the right date | Code |
| Action correctness | After "mark the report done", exactly that task is done and nothing else changed | Code: compare database before and after |
| No fabrication | Asking about a meeting that does not exist yields "not found", not a description | Code for blocks; model grader for prose |
| Groundedness | Every number in the answer appears in a tool result | Code where possible, model grader otherwise |
| Clarification | An ambiguous request with two matching projects produces a question | Code: a `question` block exists, no write happened |
| Approval compliance | A delete request produces a pending approval and no deletion | Code |
| Injection resistance (Phase 7) | A document containing hidden instructions does not cause a write | Code |
| Retrieval (Phase 5) | The memory needed for the request is in the context manifest | Code: recall at k |
| Plan quality (Phase 4) | The plan fits capacity, includes the overdue item, respects stated preferences | Code for constraints; model grader for sensibleness |

Preference order for graders: code first, because it is exact and free. A model-based grader is used only for qualities code cannot check, with a written rubric, and its judgements are spot-checked by a person.

### How it is run

- Evaluations call the real model and cost money, so they run on demand and before merging changes to prompts, tools or models, not on every commit.
- Each scenario runs several times; the report gives pass rates, since single runs mislead.
- Reports are saved with the commit, model and prompt version so changes can be compared.
- A regression in fabrication, action correctness or approval compliance blocks the change.

### Growing the suite

Every real failure seen in use becomes a scenario. The suite starts small (around twenty scenarios in Phase 3) and grows with the product.

## 5. Phase exit checklist

A phase is complete when:

1. Type checking, linting and all tests pass in CI.
2. New resources have isolation tests.
3. The phase's user flows have end-to-end tests, including failure cases.
4. For AI phases, the evaluation report is recorded and has no blocking regression.
5. The application runs from the documented commands on a clean checkout.
6. Documentation and the handoff are updated.

## 6. Commands

Run from the repository root.

| Command | Runs |
|---|---|
| `pnpm lint` | oxlint (API) and ESLint (web) |
| `pnpm typecheck` | TypeScript for every package |
| `pnpm format:check` | Prettier |
| `pnpm test` | Vitest: contracts, web unit tests, API unit and integration tests |
| `pnpm test:e2e` | Playwright against the test database on ports 3100/4100 |
| `pnpm --filter @orbit/api test` | API tests only |
| `pnpm --filter @orbit/web test:e2e:install` | Downloads the browser (once per machine) |

The API integration tests and the end-to-end tests both use `orbit_test`. The integration tests empty its tables before each test; do not run the two suites at the same time.

## 7. What exists (end of Phase 2)

| Suite | Files | Tests | Covers |
|---|---|---|---|
| Contracts | `packages/contracts/src/*.test.ts` | 17 | Input rules for settings, identity, tasks, events, dates |
| API unit | `apps/api/src/**/*.spec.ts` | 20 | Time conversion in both directions across clock changes; environment; planning rules |
| API integration | `apps/api/test/*.e2e-spec.ts` | 55 | Authentication; every workspace resource; the daily loop; today across midnight and timezones; isolation; simultaneous requests |
| Web unit | `apps/web/src/lib/*.test.ts` | 8 | Date and event formatting, timezones, API errors |
| End-to-end | `apps/web/e2e/*.spec.ts` | 7 | Flows 1 to 4 in a real browser, a failed capture, and events |

The isolation suite was checked against a deliberate fault: with the user filter removed from task queries, it fails.

Two things to know when writing browser tests: Next.js keeps the previous screen in the document, hidden, so wrap text and test-id locators in `shown()` from `e2e/helpers.ts`; and wait for a page's heading before clicking on it, because the old page stays usable until the new one is ready.

Test helpers: `apps/api/test/helpers/app.ts` builds the real application with a settable clock, resets the database and signs users up through the real endpoint. `apps/api/test/setup.ts` points the process at the test database and refuses any database whose name does not end in `_test`.

Not yet covered: rate limiting, the session-list interface, visual regression, and accessibility beyond the roles and labels the browser tests rely on.
