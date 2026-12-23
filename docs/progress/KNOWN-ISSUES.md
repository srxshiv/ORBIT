# Known issues

**Last updated:** 2026-12-22

Defects, risks and unfinished work that the next session should know about. Remove an entry when it is resolved and note the resolution in the development log.

## Defects

None known.

## Limitations of what is built

| # | Limitation | Detail | When to address |
|---|---|---|---|
| L1 | No content security policy | Baseline security headers are set; a CSP needs per-request nonces for Next.js's inline scripts | Phase 9, or earlier if external content is rendered |
| L2 | CI has never run | `.github/workflows/ci.yml` is written and its steps pass locally, but there is no GitHub remote | When a remote is added |
| L3 | Sign-up reveals whether an email is registered | Better Auth returns a distinct "user already exists" response. Sign-in does not leak. | Re-check when email verification is enabled (Phase 9) |
| L4 | Rate limiting is untested and in-memory | Better Auth's limiter is enabled only in production and keeps counts in process memory, so it resets on restart and is per-process | Phase 9; move to shared storage when Redis exists |
| L5 | No general API rate limiting | Only authentication routes are limited | Phase 3, with the assistant endpoints |
| L6 | Signed-out requests for app pages return HTTP 200 | The redirect is delivered in the streamed response, a consequence of the Suspense-based session gate (ADR-010). Browsers redirect correctly. | Accept; revisit only if a crawler or monitor needs a real 307 |
| L7 | Development-only console errors about "instant" validation | Next.js logs them when a prefetched route redirects a signed-out user | Accept; development only |
| L8 | Browser-reported timezone names can be legacy aliases | Chrome reports and lists `Asia/Calcutta` instead of `Asia/Kolkata`. Both are valid and stored as given. | Normalise to canonical names if it ever matters for display |
| L9 | Email cannot be changed; no email verification; no password reset | All need an email provider | Phase 9 |
| L10 | Session list shows a coarse device description | Derived from the user-agent string | Fine for now |
| L11 | Planning and quiet-hours settings have no effect yet | Stored and validated; consumed in Phases 4 and 6 | By design |
| L12 | No offline behaviour | A failed request shows an error | Not planned for the MVP |
| L13 | Setup not verified from a fresh clone on a second machine | Every command in the README was run here, on a machine that already had the tools | First time another machine is used |

## Open risks

| # | Risk | Detail | Action |
|---|---|---|---|
| R1 | Community-maintained authentication adapter | `@thallesp/nestjs-better-auth` is not an official Better Auth package | Version pinned; wrapped in the `identity` module; fallback documented in ADR-004 |
| R2 | The session secret is as sensitive as the database | Session tokens are stored unhashed; the cookie signature is what protects them | Keep `BETTER_AUTH_SECRET` in a secret manager when deployed; plan rotation in Phase 9 |
| R3 | Recent major versions everywhere | NestJS 12, Next.js 16, Prisma 7, Tailwind 4, Zod 4 | Exact pins; read bundled documentation; upgrade deliberately |
| R4 | 8 GB of RAM | Two dev servers, a browser, an editor and an AI agent ran together without trouble in Phase 1; Docker would make it tight | Native services; watch as Redis is added in Phase 4 |
| R5 | Streaming through the development forwarder | Not yet tested with server-sent events | Verify at the start of Phase 3 |
| R6 | Prisma `latest` is an 8.0 release candidate | ORBIT is on 7.10.1 because Better Auth's adapter requires 7 | Do not move to 8 until the adapter supports it |
| R7 | NestJS 12 has first-party AI, MCP, workflow and queue packages unknown when the architecture was designed | They may be better or worse fits than the designs in documents 06, 08 and 09 | Evaluate at the start of Phases 3, 4, 7 and 8, with an ADR either way |

## Unresolved design questions

| # | Question | Decide by |
|---|---|---|
| Q1 | Can a task link directly to a goal without a project? | Phase 2 |
| Q2 | Recurring tasks and events | Phase 4 |
| Q3 | Embeddings provider and vector dimension | Phase 5 |
| Q4 | Which external MCP servers to trust, versus direct API integrations | Phase 7 |
| Q5 | Temporal and knowledge graph: needed at all? | Phase 8 |

## Unfinished work

- The Phase 0 review amendments and all of Phase 1 are uncommitted (see `HANDOFF.md` §8).
- No GitHub remote.
