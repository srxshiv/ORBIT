# Learning 01 — System fundamentals

> **Status:** Implemented in Phase 1 except the worker process (§3, Phase 4). File references point at real code. **Last updated:** 2026-12-22

This guide covers the non-AI foundations that the AI parts depend on.

---

## 1. Monorepo and workspaces

**What it is.** One Git repository containing several packages that can depend on each other: here the web application, the API and a shared library. A *workspace* is the package manager feature that links them, so the web app can import the shared library as if it were installed from npm.

**Why ORBIT needs it.** The web app and the API must agree on the shape of every request and response. With a shared package in the same repository, changing a shape is one commit, and the compiler reports every place that must follow.

**How it works.** A `pnpm-workspace.yaml` file lists folders that contain packages. `pnpm install` at the root installs everything and creates links between local packages. A package refers to a sibling with a `workspace:` version.

**In ORBIT.** `apps/web`, `apps/api`, `packages/contracts`. Files: `pnpm-workspace.yaml`, the root `package.json` (scripts that run across packages), and each package's own `package.json`. The web app and the API depend on the contracts package as `"@orbit/contracts": "workspace:*"`. The contracts package is compiled to `dist/` by `tsc`, and `pnpm dev` keeps it compiling in watch mode.

**Alternatives.** Separate repositories; a single Next.js application doing everything.

**Trade-offs.** One repository means one set of tooling to configure and slightly slower installs. In exchange, cross-cutting changes are atomic.

**What can go wrong.** Packages importing each other's internals by relative path, which defeats the boundaries. Build order problems when a shared package must be compiled before its users.

---

## 2. Modular monolith

**What it is.** A single deployable backend whose code is divided into modules with explicit responsibilities and interfaces. "Monolith" refers to deployment (one unit), "modular" to structure.

**Why ORBIT needs it.** The domain has clearly distinct areas: identity, workspace, planning, assistant, memory, notifications, integrations. Keeping them separate makes each understandable and testable. Deploying them separately would add network calls, partial failures and operational work that a one-developer project cannot afford.

**How it works.** In NestJS a module declares what it provides and what it exports. Another module can use only what was exported. Dependency injection wires instances together. The rule ORBIT adds: a module never queries another module's tables; it calls that module's service.

**In ORBIT.** `apps/api/src/app.module.ts` lists the modules. Each lives in `apps/api/src/modules/<name>/` with a `<name>.module.ts` that declares what it exports: for example `identity.module.ts` exports `UsersService` and `SettingsService`, and `today.module.ts` imports `IdentityModule` to use them. Cross-cutting pieces are in `apps/api/src/platform/`.

**Alternatives.** Microservices; an unstructured monolith.

**Trade-offs.** Boundaries are held by discipline and review, not by the network. They can erode without anyone noticing unless checked.

**What can go wrong.** Circular dependencies between modules. A "shared" or "common" module that grows until everything depends on it. Shortcuts across boundaries "just this once".

---

## 3. The worker process

**What it is.** A second running copy of the backend that serves no HTTP requests and instead executes background jobs.

**Why ORBIT needs it.** Preparing a morning plan or extracting memories takes seconds to minutes, happens on a schedule, and must be retried if it fails. A web request is the wrong place for that: the user is not waiting, and the request would die with a restart.

**How it works.** The API process puts a small job description on a queue. The worker takes jobs from the queue and runs the same service code. Because both are the same application, they share modules, types and database access.

**In ORBIT (planned, Phase 4).** A second entry point, `main.worker.ts`. Guide 07 covers queues in depth.

**What can go wrong.** A job runs twice. A job reads stale data it was given instead of loading current state. Both are covered in guide 07.

---

## 4. Request lifecycle and the explicit context

**What it is.** The fixed path every request takes through the backend: authenticate, validate, execute, respond.

**Why ORBIT needs it.** The same business operation will be invoked from three places: an HTTP controller, an assistant tool and a background job. If "who is the user" lives in a hidden per-request global, only the HTTP path works naturally.

**How it works.**

1. A *guard* reads the session cookie, loads the session and rejects the request if it is invalid.
2. A *pipe* validates the body against a schema and rejects it if it does not match.
3. The *controller* calls a *service* method, passing an explicit context `{ userId, actor }` and the validated input.
4. The service applies business rules and reads or writes the database, always filtering by `userId`.
5. An *exception filter* turns any error into the standard error response.

**In ORBIT.** Follow one request, `PATCH /api/v1/me`, through the files:

1. `platform/http/request-id.middleware.ts` gives the request an identifier.
2. The authentication guard (registered by `modules/identity/identity.module.ts`) validates the session cookie and attaches the session to the request, or rejects with 401.
3. `platform/http/origin.guard.ts` rejects a state-changing request that did not come from the application.
4. `platform/http/zod.pipe.ts` validates the body against `updateProfileSchema` from the contracts package.
5. `modules/identity/me.controller.ts` receives `@Ctx() ctx` (built by `modules/identity/ctx.decorator.ts` from the verified session only) and calls `UsersService.updateProfile(ctx, input)`.
6. `modules/identity/users.service.ts` updates the row `where: { id: ctx.userId }` and records an audit entry.
7. Any error on the way is turned into the standard response by `platform/http/problem.filter.ts`.

The context type is `platform/context.ts`. From Phase 3 a tool handler, and from Phase 4 a job processor, will build the same context from a run or a job.

**Alternatives.** Request-scoped injection of the current user; async-local storage. Both hide the dependency.

**Trade-offs.** An extra argument on every method. In return, user isolation is visible in every signature and every caller must think about it.

**What can go wrong.** A method that forgets to use the context in its query. This is what isolation tests exist to catch.

---

## 5. Shared contracts and validation

**What it is.** A *contract* is a precise definition of the data an operation accepts and returns. ORBIT writes contracts as Zod schemas: runtime validators from which TypeScript types are derived.

**Why ORBIT needs it.** TypeScript types vanish at runtime. Data arriving from a browser, a model or a webhook has no type until something checks it. A schema both checks the data and gives it a type. And a model's tool call is exactly this kind of untrusted input.

**How it works.** A schema describes a shape. Parsing unknown data with it either returns typed data or a list of problems. The same schema can be converted to JSON Schema, the format model providers use to describe a tool's input.

**In ORBIT.** `packages/contracts/src/` holds one schema per operation. Example: `updateSettingsSchema` in `settings.ts` is used by the API (`me.controller.ts`, through `ZodPipe`), by the web app for types (`lib/me.tsx`) and response checking (`lib/api.ts` validates every response against a schema), and `signUpSchema` validates the sign-up form before any request (`components/auth-form.tsx`). From Phase 3 the same schemas define assistant tool inputs. One definition, several uses, no drift.

**Alternatives.** Class-based validation on the server only; tRPC; code generation from an OpenAPI file.

**Trade-offs.** Schemas must be designed for all three audiences. A field description written for the model also appears in API documentation.

**What can go wrong.** Validating in the controller but not in the tool path, or the reverse. The rule: validation happens at every edge where data enters.

---

## 6. Sessions and cookies

**What it is.** A way for the server to recognise a signed-in user on each request. With *server-side sessions*, the browser holds a random identifier and the server looks up who it belongs to.

**Why ORBIT needs it.** Every record is private to one user, so every request must be tied to a user reliably.

**How it works.**

1. On sign-in the server checks the password against a stored hash.
2. It generates a long random token, stores a hash of it in a `sessions` table with the user and an expiry, and sends the token to the browser in a cookie.
3. The cookie is `HttpOnly` (page scripts cannot read it), `Secure` (sent only over HTTPS) and `SameSite=Lax` (not sent on most cross-site requests).
4. On each request the server hashes the cookie value, finds the session, checks it has not expired or been revoked, and knows the user.
5. Sign-out marks the session revoked. It stops working immediately.

**Passwords** are never stored. What is stored is the output of a deliberately slow, memory-hard hash function (Argon2id and scrypt are the usual choices), so a stolen database cannot be turned back into passwords cheaply.

**Protecting stored tokens.** If the database leaks, raw tokens could let an attacker impersonate users. Two defences exist: store only a hash of the token, or require the cookie to carry a signature the attacker cannot produce.

**In ORBIT.** ORBIT does not write this machinery itself. It uses the Better Auth library, running inside the API, which implements the steps above with two differences worth understanding:

- Passwords are hashed with scrypt, another deliberately slow, memory-hard function.
- The session token is stored as issued, and the cookie carries the token plus a *signature* computed with a server secret. The server rejects any cookie whose signature does not match. A copied database therefore does not give an attacker working cookies, as long as the secret is not copied too.

What ORBIT adds: a guard that runs on every route, a request context built only from the verified session, and an origin check on its own routes. See `10-SECURITY-AND-PERMISSIONS.md` §2 and ADR-004, which records the spike that verified this behaviour.

**Alternatives.** Writing sessions by hand (simple, but you own every security detail). JSON Web Tokens: signed tokens the server can verify without a database lookup. They cannot be revoked before they expire without adding a lookup back, which is why they need short lifetimes and a refresh mechanism. Hosted identity services.

**Trade-offs.** One database read per request, in exchange for instant revocation and simplicity.

**What can go wrong.** Cross-site request forgery: another site causing the browser to send a request with the cookie attached. `SameSite=Lax` and an origin check defend against it. Account enumeration: different responses for "no such email" and "wrong password" tell an attacker which emails are registered.

---

## 7. Same-origin API

**What it is.** The browser treats two URLs as the same *origin* when scheme, host and port all match. Requests to a different origin are restricted and need cross-origin resource sharing (CORS) configuration.

**Why ORBIT needs it.** The web app and the API are separate processes on different ports. Without care, the browser sees two origins.

**How it works.** The browser only ever talks to the web app's origin. Requests whose path starts with `/api` are passed through to the API server-side. In development the Next.js server does the forwarding; in production a reverse proxy routes by path.

**In ORBIT.** `apps/web/next.config.ts` (`rewrites`) forwards `/api/:path*` to the API. ADR-002 has the reasoning; ADR-010 records that the destination is fixed when the web app is built.

**Trade-offs.** One more hop in development. No CORS, no cross-site cookies.

**What can go wrong.** A forwarder that buffers responses breaks streaming. This is checked early in Phase 3.

---

## 8. Client-side server state

**What it is.** Data that lives on the server but is displayed and edited in the browser. A library such as TanStack Query caches it, refetches it when it may be stale, and supports *optimistic updates*: changing the screen immediately and correcting it if the server disagrees.

**Why ORBIT needs it.** Ticking a checklist item must feel instant. Waiting for a round trip on every tick makes the product feel slow.

**How it works.** Each piece of server data has a cache key. A mutation updates the cached value at once, sends the request, and on failure restores the previous value and shows an error. On success it marks related keys stale so they refetch.

**In ORBIT.** `apps/web/src/app/providers.tsx` creates the query client; `apps/web/src/lib/me.tsx` shows the pattern: `useMe()` reads the current user from the cache (seeded by the server so there is no loading flash), and `useUpdateSettings()` writes the server's answer back into the cache. Optimistic updates for checklist actions arrive with tasks in Phase 2.

**What can go wrong.** Forgetting to invalidate related data (the task is ticked but the project's progress is stale). Optimistic state that hides a real failure.

---

## 9. Server rendering and the session gate

**What it is.** Next.js renders pages on the server. With *Cache Components* (on by default in the version ORBIT uses), a page is split in two: a static shell that can be prepared ahead of time, and parts that depend on the current request, which must sit inside a `<Suspense>` boundary and are streamed in when ready.

**Why ORBIT needs to know this.** Whether someone is signed in depends on a cookie, which is request data. So the check cannot be part of the static shell.

**How it works in ORBIT.** `apps/web/src/app/(app)/layout.tsx` returns a skeleton at once and, inside a Suspense boundary, an async component that calls `getMe()` from `apps/web/src/lib/server/session.ts`. That function forwards the browser's cookie to the API and returns what the API says. If there is no session, the component redirects to sign-in; if there is no timezone yet, to onboarding; otherwise it renders the shell with the user's data.

**The point that matters most.** This gate decides where to send the browser. It does not protect anything. The API checks the session on every request on its own, so a person who bypassed the web application entirely would still get nothing. Security lives in one place, and it is the backend.

**Alternatives and what can go wrong.** See ADR-010, including the surprises met while building it.
