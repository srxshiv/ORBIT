# Known issues

**Last updated:** 2026-12-21

Defects, risks and unfinished work that the next session should know about. Remove an entry when it is resolved and note the resolution in the development log.

## Defects

None. There is no code.

## Open risks carried into Phase 1

| # | Risk | Detail | Action |
|---|---|---|---|
| R1 | Prisma `latest` is a release candidate (8.0.0-rc.45 on 2026-12-21) | A release candidate may have breaking changes before its stable release | In task 1.3, check for a stable release; choose and record a version |
| R2 | TypeScript 7 with NestJS decorators | Compatibility has not been verified on this machine | In task 1.2, confirm the scaffold builds and runs before adding code |
| R3 | Several core tools are on recent major versions | Configuration written from memory may be wrong | Use official CLIs and current documentation |
| R4 | 8 GB of RAM | Two dev servers, an editor and an AI agent together may be tight; Docker makes it worse | Native services; watch memory during Phase 1 and note problems here |
| R5 | Streaming through the development forwarder | A forwarder that buffers would break the assistant stream | Verify at the start of Phase 3; fall back to connecting to the API port directly in development |

## Unresolved design questions

| # | Question | Decide by |
|---|---|---|
| Q1 | Can a task link directly to a goal without a project? | Phase 2 |
| Q2 | Recurring tasks and events | Phase 4 |
| Q3 | Embeddings provider and vector dimension | Phase 5 |
| Q4 | Which external MCP servers to trust, versus direct API integrations | Phase 7 |
| Q5 | Temporal and knowledge graph: needed at all? | Phase 8 |

## Unfinished work

- The repository has no commits.
- Decisions 1 to 5 in `STATUS.md` are awaiting the product owner.
