# ADR-005 — Own agent loop on the Messages API behind an LLM port

**Status:** Accepted (2026-12-22). Proposed in Phase 0 on 2026-12-21.

## Context

ORBIT's assistant must call tools that act on ORBIT's own database, pause for approvals enforced by ORBIT's backend, persist its state so that runs survive restarts, log every action with evidence, and work with a replaceable model provider. Several ways exist to get an agent loop.

## Decision

- Define a small **LLM port** in the `llm` module. The rest of the application depends only on it.
- Implement the first adapter with Anthropic's **Messages API** through the official TypeScript SDK.
- Write the **agent loop ourselves** as a persisted step function (`08-AGENT-EXECUTION-AND-CONTINUITY.md`).
- Store each model response verbatim and replay it unchanged; the transcript is append-only.
- **One model for every AI operation initially: `claude-opus-5-5`**, approved by the product owner on 2026-12-22. The identifier lives in one configuration value read only by the `llm` module. No other code names a model. Routing different operations to different models is introduced only when evaluations show a benefit, and then inside the `llm` module.

## Alternatives considered

| Alternative | For | Against |
|---|---|---|
| **Anthropic Managed Agents** (hosted loop and tool sandbox) | No loop to host; sessions, scheduling and tool execution managed by Anthropic | Run state would live outside our database; approvals and permissions must be enforced by our backend against our data; the provider must be replaceable. These are core requirements of the brief. |
| **The SDK's tool-runner helper** | Removes the loop boilerplate | The loop it removes is exactly where we need control: persist before and after each step, policy checks, pausing for approval, idempotency. The SDK documentation itself points to a manual loop for human-in-the-loop approval and custom logging. |
| **Vercel AI SDK** | Provider abstraction, streaming helpers, React hooks | A large abstraction with frequent breaking major versions; its message model would sit between us and provider features (caching, reasoning blocks) that we need to handle exactly. |
| **LangChain / LangGraph** | Many integrations; graph-based orchestration with checkpoints | Heavy abstraction over a simple loop; harder to debug and to learn from; our persistence and policy model would have to fit theirs. |

## Why the recommendation

The loop is short: call the model, execute requested tools, repeat. What makes an assistant reliable is everything around it, and that part is specific to ORBIT. Owning the loop keeps persistence, policy and audit in plain code we can test with a scripted fake provider. The port keeps the provider replaceable without adopting someone else's abstraction.

## Consequences

- More code to write and maintain than a framework would need.
- Provider features must be tracked by us. Facts that already shape the design: forced tool choice is unavailable on current models; reasoning blocks must be replayed unchanged; caching depends on a stable prompt prefix; responses can end in a refusal. These are to be re-verified against current documentation when Phase 3 starts.
- A second provider means writing a second adapter and running the evaluation suite against it. Portability is real only to the extent the evaluations pass.
