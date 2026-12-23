# ADR-009 — Runtime and dependency pinning

**Status:** Accepted (2026-12-22)

## Context

On 2026-12-21 the npm registry's `latest` tags included several very recent major versions (TypeScript 7, a Prisma 8 release candidate). The product owner directed: Node 24 LTS (24.15 or later), TypeScript 6 with NestJS 12, stable compatible versions pinned, lockfile committed, and no blind installation of the latest version of every dependency.

## Decision

1. **Node.js 24 LTS.** The repository pins `24.24.0` in `.nvmrc` and requires `>=24.15 <25` in `package.json` `engines`. The development machine keeps its other Node versions; `nvm use` selects the pinned one.
2. **pnpm 10.33.0**, pinned through the `packageManager` field and activated with Corepack.
3. **TypeScript 6.0.x** across the repository. NestJS 12's CLI and schematics require TypeScript 6 (`@nestjs/cli` depends on `typescript ~6.0.2`; `@nestjs/schematics` peers on `^6.0.0`). TypeScript 7 is not adopted until NestJS supports it.
4. **Prisma 7.10.x**, the current stable line. Prisma 8 is a release candidate and is not supported by Better Auth's adapter.
5. **Exact versions** in every `package.json` (`save-exact`), with `pnpm-lock.yaml` committed. CI installs with a frozen lockfile.
6. **A version is chosen, not inherited.** For each dependency: take the latest stable release whose peer requirements are satisfied by the versions already pinned; prefer what the framework's own scaffold selects; never a pre-release without an ADR.
7. **Upgrades are deliberate.** One dependency group per change, with the test suite as the gate, noted in the development log.

## Selected versions

| Component | Version | Why this one |
|---|---|---|
| Node.js | 24.24.0 | Latest 24 LTS at the time; product owner's floor is 24.15 |
| pnpm | 10.33.0 | Already in use on the machine |
| TypeScript | 6.0.3 | Latest 6.0.x; required by NestJS 12 tooling |
| NestJS | 12.x as scaffolded by `@nestjs/cli` 12.0.15 | Current stable major |
| Prisma | 7.10.1 | Latest stable; required by the Better Auth adapter |
| Better Auth | 1.7.31 | Latest stable |
| `@thallesp/nestjs-better-auth` | 2.8.1 | Latest stable; supports NestJS 12 and TypeScript 6 |
| Next.js | 16.5.3 | Latest stable |
| React | 19.3.1 | Latest stable; satisfies Next.js 16 |

The versions actually installed, including transitive tooling chosen by the scaffolds, are recorded in `03-SYSTEM-ARCHITECTURE.md` §7 as Phase 1 proceeds.

## Observation recorded for accuracy

The npm metadata for `@nestjs/cli` 12.0.15 declares `engines.node` as `>= 20.11`, and `@nestjs/core` as `>= 20`. The 24.15 floor is the product owner's requirement for this project, not a constraint found in the packages.

## Consequences

- Reproducible installs on any machine and in CI.
- Security and bug fixes do not arrive automatically; someone must upgrade on purpose.
- A model working on the project must not "fix" a problem by upgrading a dependency without recording it.
