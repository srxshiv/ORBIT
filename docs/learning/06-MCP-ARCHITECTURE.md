# Learning 06 — MCP architecture

> **Status:** Concept primer written in Phase 0. Nothing is implemented. Extended with ORBIT's real code in Phase 7, after re-reading the current protocol documentation. **Last updated:** 2026-12-21

The design this guide supports is in `09-MCP-AND-INTEGRATIONS.md`.

---

## 1. The problem MCP solves

Guide 05 showed that a model acts through tools the application defines. Suppose you want the assistant to use GitHub, Gmail and Notion. Without a standard, you write a custom integration for each service, and every other AI application writes its own as well.

The **Model Context Protocol (MCP)** is an open standard for this connection. A service is wrapped once as an *MCP server*. Any application that speaks MCP can then discover and use what that server offers.

A common comparison: it does for AI tools what a standard plug does for appliances.

---

## 2. The parts

| Term | Meaning |
|---|---|
| **Host** | The AI application the user interacts with. For ORBIT's assistant, ORBIT is the host. |
| **Client** | The component inside the host that holds a connection to one server. |
| **Server** | A program that offers capabilities over the protocol. |

What a server can offer:

- **Tools:** functions the model may ask to call, with a name, description and input schema. The same idea as guide 05, with a standard way to list and invoke them.
- **Resources:** data the application can read, such as files or records.
- **Prompts:** reusable prompt templates.

Tools are what ORBIT cares about first.

---

## 3. How it works

1. The client connects to a server. *Transport* is either standard input and output of a local process, or HTTP for a remote server.
2. They exchange capabilities.
3. The client asks for the list of tools and receives names, descriptions and schemas.
4. The host adds those tools to the list it gives the model.
5. When the model requests one, the host sends a call to the server through the client and returns the result to the model.

Remote servers that act for a user require authorisation, normally OAuth: the user grants access, and the client presents a token with each call.

The protocol evolves. The implementation in Phase 7 starts from the current specification and SDK documentation, not from this summary.

---

## 4. ORBIT as an MCP client

**What it means.** ORBIT connects to external MCP servers and lets its assistant use their tools.

**How (planned, Phase 7).** Tools discovered from a server are added to ORBIT's tool registry under a namespace. From there they are ordinary tools: validated, classified, subject to the action policy, logged.

**The important caution.** An external server is someone else's code describing itself. Its tool descriptions are text that reaches the model, and its results are untrusted content. ORBIT therefore:

- treats external tools as consequential unless ORBIT's own configuration marks them read-only;
- treats results as untrusted data (guide 09);
- lets the user set each tool to automatic, ask or deny.

---

## 5. ORBIT as an MCP server

**What it means.** ORBIT offers its own operations over MCP, so that other MCP-capable applications can, with the user's authorisation, read and act on the user's ORBIT data.

**How (planned).** A thin adapter exposes a chosen subset of the tool registry. It calls the same domain services as the REST API and the assistant.

**The architectural rule.** Business logic never depends on MCP. If the MCP layer were deleted, ORBIT would work exactly as before. MCP is a doorway into the application, not the way the application talks to itself.

---

## 6. Tool integration versus sync integration

MCP is a way for a model to call tools on request. It is not a way to keep a copy of someone's calendar up to date.

ORBIT's dashboard and planning engine must read calendar events from its own database, on every page load, with no model involved. That requires a *sync integration*: ORBIT calls the calendar provider's API directly, copies events into its tables and keeps them current.

So Google Calendar is integrated directly, and services the assistant consults on demand (email search, pull requests) are candidates for MCP. Knowing which kind you need is most of the design.

---

## 7. Alternatives and trade-offs

| Approach | For | Against |
|---|---|---|
| Use an existing MCP server | No integration code to write; standard | You trust its code, its descriptions and its maintenance |
| Call the provider's API directly | Full control; exact scopes; deterministic | More code; you maintain it |
| The model provider's hosted MCP connector | The provider connects to the server for you | The calls bypass your backend's policy and logging |

ORBIT's requirement that its backend enforce permissions and log every action means tool calls go through ORBIT's own registry.

---

## 8. What can go wrong

- **Tool poisoning.** A server's tool description contains instructions aimed at the model.
- **Injection through results.** An issue title or email body contains instructions.
- **Over-broad scopes.** Granting write access when read would do.
- **Name collisions and confusion.** Two servers offering similarly named tools. Namespacing addresses this.
- **Too many tools.** Hundreds of definitions crowd the context and confuse selection. Load only the groups a run needs.
- **Silent changes.** A server changes a tool's behaviour or description after you approved it. Pin versions and re-review.
