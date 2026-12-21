# ADR-004 — Server-side sessions owned by the API

**Status:** Proposed (2026-12-21, Phase 0). **Needs the product owner's confirmation before Phase 1 task 1.5.**

## Context

ORBIT needs authentication from Phase 1. The backend is the security boundary. The product should become multi-user SaaS, and the project is also a learning vehicle. From Phase 7 the application needs OAuth flows anyway, to connect Google and GitHub.

## Decision

- Authentication lives in the NestJS `identity` module.
- **Email and password**, hashed with Argon2id.
- **Opaque server-side sessions**: a random token in an HttpOnly, SameSite=Lax cookie; only its hash in the `sessions` table; rolling expiry; immediate revocation.
- Implemented directly in the application for Phase 1, behind a small interface (`AuthService`, a session guard).
- Sign-in with Google is added in Phase 7 with the OAuth infrastructure. Email verification and password reset wait for an email provider (Phase 9).

## Alternatives considered

| Alternative | For | Against |
|---|---|---|
| **A library such as Better Auth** (1.7.x on npm at the time of writing) | Verification, reset, social sign-in, two-factor and session management already written and maintained | Another abstraction to learn and fit into NestJS; its data model and conventions become ours; less is learned about how sessions work |
| **A hosted service** (Clerk, Auth0) | Least work, strong security features | Cost, external dependency for the core of a personal-data product, user records live elsewhere |
| **JWT access and refresh tokens** | No session lookup per request | Hard to revoke, refresh logic in the browser, easy to get wrong; no benefit at this scale |
| **Auth in Next.js (Auth.js)** | Convenient for the web tier | Places the security boundary in the web application while the API holds the data; tools, jobs and MCP would need a second mechanism |

## Why the recommendation

Opaque sessions are one of the simplest correct designs: a few hundred lines, well understood, easy to test, and revocation is a single update. Writing it teaches the fundamentals the rest of the security model builds on. The features a library would add are not needed until later phases, and the small interface keeps a later move to a library possible.

The honest counter-argument: hand-written authentication is a classic source of vulnerabilities, and a public SaaS will eventually want everything a library offers. If the product owner would rather not carry that responsibility, choosing Better Auth now is a sound decision and changes only tasks 1.3 and 1.5.

## Consequences

- No third-party dependency for sign-in.
- The project owns password hashing parameters, rate limiting, session expiry and enumeration resistance, and must test them.
- Password reset in development is a link written to the server log.
