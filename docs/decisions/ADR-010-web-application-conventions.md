# ADR-010 — Web application conventions

**Status:** Accepted (2026-12-22). Written during Phase 1 to record choices made while building `apps/web`.

## Context

`create-next-app` 16.5.3 scaffolds a project with **Cache Components** and partial prefetching enabled, Tailwind 4 through a Turbopack loader, and ESLint. `shadcn` 4.24.1 initialises with its `base-nova` style, which is built on **Base UI** (not Radix). Several of these differ from what was common a year earlier, so the conventions adopted are written down here.

## Decisions

### 1. Keep the framework's generated defaults, including Cache Components

`cacheComponents: true` stays on. With it, anything that reads the request (cookies, headers) must sit behind a `<Suspense>` boundary; the rest of a page is prerendered as a static shell.

### 2. The session gate is a server component behind Suspense

`apps/web/src/app/(app)/layout.tsx` renders a skeleton immediately and, inside a Suspense boundary, an async component that asks the API who the user is (forwarding only the cookie) and redirects to `/sign-in` or `/onboarding` when needed. This is the pattern in Next.js's own "authentication with Cache Components" guide.

Two properties to understand:

- **It is navigation, not security.** The API authenticates every request itself (ADR-004). If this gate were removed, signed-out visitors would see an empty shell and every data request would fail with 401.
- **A redirect from inside a Suspense boundary is delivered in the streamed response.** A signed-out request for `/today` returns HTTP 200 and the browser is redirected by the streamed payload, not by a 307 status. This is expected with this pattern.

### 3. Server state on the client with TanStack Query

Interactive screens are client components. They read and change data through `src/lib/api.ts` (the only place that calls `fetch` for ORBIT's API) and TanStack Query. The server-loaded user seeds the query cache so there is no loading flash.

### 4. The web server never holds identity or secrets

`src/lib/server/session.ts` forwards the cookie to the API and returns what the API says. It does not parse, verify or trust the cookie itself. There are no secrets in the web application's environment.

### 5. shadcn/ui components are kept as generated

Files in `src/components/ui/` are owned by the shadcn CLI: they are excluded from Prettier and are not hand-edited beyond what a design change requires. ORBIT's look comes from the token values in `src/app/globals.css`, whose names follow shadcn's conventions (`background`, `muted-foreground`, `border`, …) with a few additions (`brand`, `success`, `warning`, `faint`).

### 6. Native controls where they are better

Long lists such as timezones use a styled native `<select>` (`components/patterns/native-select.tsx`): fully accessible, fast with hundreds of options, and good on phones.

### 7. End-to-end tests run on their own stack

Playwright starts the built API against the **test** database on port 4100 and a Next.js dev server on port 3100. They never share ports or data with a running development stack.

## Things that were learned the hard way

- `rewrites()` in `next.config.ts` is evaluated at **build time** for `next build`. `API_INTERNAL_URL` therefore has to be set when building, or (in production) `/api/*` should be routed to the API by the reverse proxy in front of both.
- shadcn's `CommandDialog` does not wrap its children in cmdk's `<Command>` provider; the caller must. Without it the command bar throws when opened. The end-to-end test covers this.
- A component rendered by CSS breakpoint alone can still open its overlay. The assistant uses a media-query hook so that exactly one of the docked panel and the sheet is open.
- Chrome lists some timezones under legacy names (`Asia/Calcutta`, not `Asia/Kolkata`). Both are valid IANA names and the API accepts either; tests must select a name the browser actually offers.
- In development, Next.js validates "instant navigation" and logs an error when a prefetched route redirects (as the session gate does for signed-out users). It is a development-only diagnostic and does not affect behaviour.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Turn Cache Components off | Simpler mental model, but it is the framework's direction and its documentation assumes it. The gate pattern is small. |
| Gate in `proxy.ts` with a backend call per request | Gives real 307 redirects, but adds a backend round trip to every navigation and prefetch, and Next.js's guidance is to keep the proxy to cheap checks. |
| A purely client-side gate | Shows a shell and then redirects after a failed request; worse experience, no benefit. |
| Radix-based shadcn style | The CLI's current default is Base UI; following the default keeps `shadcn add` output consistent. |

## Consequences

- Anyone adding a signed-in page puts it under `app/(app)/` and gets the gate and the shell for free.
- Server components that need the user must be inside a Suspense boundary.
- Changing the visual identity means editing token values, not components.
