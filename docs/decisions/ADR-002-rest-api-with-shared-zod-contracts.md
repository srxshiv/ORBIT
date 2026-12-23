# ADR-002 — Backend-owned REST API with shared Zod contracts, same origin

**Status:** Accepted (2026-12-22). Proposed in Phase 0 on 2026-12-21.

## Context

The web application needs to read and change data. The same operations must later be callable by the assistant as tools, by background jobs and through an MCP server. Types should not be written twice, and every input must be validated on the server.

## Decision

1. **The NestJS API is the only component with database access.** The Next.js application is a client of it.
2. **REST over JSON**, versioned at `/api/v1`, with server-sent events for assistant streaming.
3. **One Zod schema per operation**, in `packages/contracts`. The server validates with it; the client derives types and form validation from it; from Phase 3 the same schema defines the matching assistant tool's input.
4. **Same origin.** The browser calls `/api/*` on the web application's origin. Next.js forwards those requests to NestJS in development; a reverse proxy does in production.
5. **Services take an explicit context** (`{ userId, actor }`) so that controllers, tools and jobs can all call them.

## Alternatives considered

| Alternative | Why not |
|---|---|
| tRPC | Excellent type inference between a TypeScript client and server, but ties the API to TypeScript callers and to its own conventions. ORBIT's operations also need to be tools and MCP tools described by JSON Schema; a Zod-first REST design gives that directly. |
| GraphQL | Flexible reads, at the cost of a schema layer, resolver complexity and harder permission reasoning. ORBIT's screens have predictable data needs. |
| Next.js server actions calling the database | Puts business logic and database access in the web tier and creates a second path beside the one tools and jobs use. |
| Separate origins with CORS | Works, but adds cross-site cookie and preflight handling for no benefit. |
| Class-validator DTOs (the NestJS default) | Server-only; cannot be shared with the client or turned into tool schemas as easily. |

## Consequences

- Validation, types and tool schemas cannot drift apart, because they are one definition.
- A little more ceremony than tRPC for each endpoint.
- Streaming through the development forwarder must be verified early in Phase 3; if it buffers, the assistant stream connects to the API port directly in development.
- An OpenAPI document can be generated from the schemas when the surface stabilises.
