# Instructions for AI coding agents

This file is the entry point for any AI model working in this repository. It is short on purpose; the detail is in `docs/`.

## Before you do anything

You have no memory of earlier sessions. The repository is the only source of truth. Read, in order:

1. `docs/README.md`
2. `docs/progress/STATUS.md`
3. `docs/progress/HANDOFF.md`
4. The design document for the current phase
5. The source files you intend to change

Then continue from the next task named in `HANDOFF.md`.

## Rules

1. **One phase at a time.** Do not start a later phase, and do not start a phase whose review decisions are still open in `STATUS.md`.
2. **Small, complete steps.** Each step leaves the application runnable and tested.
3. **Understand before editing.** Read the code you are changing. Do not overwrite working functionality.
4. **Be honest.** Do not say something works unless you ran it. Do not describe designed features as implemented.
5. **Follow the architecture.** The rules that matter most:
   - Only `apps/api` touches the database.
   - All data changes go through domain services that take an explicit `{ userId, actor }` context.
   - Inputs are validated with the shared schemas in `packages/contracts`.
   - Every query on user data filters by `user_id`; every new resource gets an isolation test.
   - The model can only request tools. The backend validates, applies the action policy and executes.
6. **No new infrastructure, framework or cross-cutting pattern without an ADR** in `docs/decisions/`.
7. **Do not write configuration from memory** for tools that may be newer than your training data. Use official CLIs and current documentation.
8. **Security:** no secrets in the repository, the browser bundle, logs or model context.
9. **Explain significant decisions.** The product owner is learning from this project; update the relevant learning guide when a concept is implemented.

## Before you finish a session

Follow "End of every significant session" in `docs/README.md`: update `STATUS.md`, rewrite `HANDOFF.md`, append to `DEVELOPMENT-LOG.md`, update the technical documents you affected, record decisions and known issues, record the exact run and test commands, and name the next task.

## Git

Commit only when the product owner asks. Do not push or create remotes unless asked.
