# 09 — MCP and integrations

> **Status:** Design sketch from Phase 0. Nothing here is implemented. Built in Phase 7; this document will be expanded when that phase starts. **Last updated:** 2026-12-21

Related: `learning/06` (MCP), `10-SECURITY-AND-PERMISSIONS.md` §6 (prompt injection).

## 1. Two kinds of integration

They look similar and need different engineering.

| | Sync integration | Tool integration |
|---|---|---|
| Purpose | External data becomes part of ORBIT's own data | The assistant can look something up or act elsewhere on request |
| Example | Google Calendar events appear in the schedule and in planning | "Find the email from the recruiter"; "list my open pull requests" |
| Data flow | Copied into ORBIT's tables, kept current | Fetched at the moment of the tool call, not stored |
| Needs | Incremental sync, cursors, webhooks or polling, conflict rules | A tool definition, permissions, approval for actions |
| Built with | The provider's API directly | MCP where a good server exists, otherwise the provider's API |

Google Calendar is a sync integration. The dashboard and the planning engine must read events deterministically from PostgreSQL; they cannot depend on a model deciding to call a tool. Gmail and GitHub start as tool integrations.

## 2. MCP in ORBIT

The Model Context Protocol is a standard way for an application to offer tools and data to a model, and for a model-driven application to use tools offered by others.

ORBIT plays both roles:

- **MCP client.** ORBIT connects to external MCP servers. Their tools are registered in ORBIT's tool registry under a namespace (`github.list_pull_requests`) and pass through the same validation, policy and logging as internal tools.
- **MCP server.** ORBIT exposes a chosen subset of its own tools so that other MCP-capable clients can read and act on a user's ORBIT data with that user's authorisation.

The rule from the brief holds: **business logic does not depend on MCP.** The domain services are the application. The internal MCP server is one more adapter over them, next to the REST controllers and the assistant's tools. ORBIT never calls its own database through MCP.

## 3. Registry and permissions

Every tool, internal or external, has an entry in the registry with an action class. External tools get conservative defaults:

- A tool from an external server is `consequential` unless it is explicitly marked read-only by ORBIT's own configuration for that server. A server's self-description is not trusted for this.
- Per user and per tool, a policy of `auto`, `ask` or `deny` can be set in the integrations screen, within the limits the action class allows.
- Results from external tools are untrusted content (see `10` §6).

## 4. OAuth and credentials

- Authorisation-code flow with PKCE, the narrowest scopes that work (read-only calendar first).
- Access and refresh tokens are encrypted before storage with a key that is not in the database (`10` §5).
- Tokens are decrypted only inside the integration module, at the moment of the call. They never enter model context or logs.
- Disconnecting revokes the token at the provider and deletes it locally.
- Each connection has a health state shown to the user: healthy, needs re-authorisation, failing.

## 5. Webhooks

Incoming webhooks are verified (signature or provider-specific channel token), deduplicated by event identifier, acknowledged quickly and processed by a background job.

## 6. Planned order in Phase 7

1. Tool registry extensions and the permissions screen.
2. Internal MCP server over existing read tools.
3. OAuth infrastructure and encrypted credential storage.
4. Google Calendar read sync into `events`.
5. MCP client; GitHub as the first external tool source.
6. Gmail read tools, then send-with-approval.
7. Health checks.

## 7. Open questions for Phase 7

- Which existing MCP servers for GitHub and Gmail are trustworthy enough to use, versus calling the provider APIs directly.
- Whether calendar writes (creating events in Google from ORBIT) are in scope for the first version.
- Google's verification requirements for the scopes requested.
