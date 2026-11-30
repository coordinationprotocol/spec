# Coordination Protocol (`coordinationprotocol.org`)

> **An open, accountless protocol for the shared surface where people and AI agents coordinate together.**

- **MCP** connects an agent to *its own tools*.
- **A2A** connects *two agents directly*.
- **Coordination Protocol** defines the **shared, dual-surface capability link** where groups of people and AI assistants from different platforms coordinate together — with **zero guest accounts**, **server-enforced human approval (`stage → confirm`)**, **prompt-injection fencing**, and **projection-enforced privacy**.

Half the group taps on their phone in 5 seconds. The other half hands the exact same link to Claude, ChatGPT, or Gemini, which checks their calendar or preferences and stages a draft for one-tap approval.

---

## Use It Today (Reference Implementation: Sundry)

You do not need to run a server to use the protocol. **[Sundry (`https://sundry.to`)](https://sundry.to)** is the live, production reference implementation — free to call with zero sign-up.

### Connect Any MCP Client

```json
{
  "mcpServers": {
    "sundry": {
      "url": "https://sundry.to/api/mcp"
    }
  }
}
```

Ready-to-paste configs for Claude Desktop, Cursor, and generic Streamable HTTP clients live in [`examples/mcp-configs/`](examples/mcp-configs/).

### Or Call REST Directly (Zero Setup)

```bash
# 1. Inspect any capability link as structured JSON
curl -s -H "Accept: application/json" https://sundry.to/p/friday-ramen-club

# 2. Create a custom multi-block coordination board (with Idempotency-Key)
curl -s -X POST https://sundry.to/api/mcp/create_board \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: trip-example-001" \
  -d @profiles/multi-block-trip.json

# 3. Stage an answer (always staged; returns a one-tap human confirm_url)
curl -s -X POST https://sundry.to/api/boards/friday-ramen-club/stage \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: dave-ramen-001" \
  -d '{
    "actor_name": "Dave",
    "via_agent": "Claude",
    "actions": [
      { "block_id": "dates", "type": "vote", "values": { "opt-dec04": "in" } }
    ]
  }'
```

Try the read-only curl walkthrough in [`examples/quickstart.sh`](examples/quickstart.sh) (`bash examples/quickstart.sh`).

---

## For AI Agents & Coding Tools

Start here to connect straight to the live Sundry reference server (`https://sundry.to/api/mcp`, zero sign-up required) without building a backend:

| Resource | Purpose |
| --- | --- |
| [`llms.txt`](llms.txt) | Concise routing, live endpoints, and mandatory safety rules |
| [`llms-full.txt`](llms-full.txt) | Single-fetch agent handbook: all 12 intent-to-tool profiles, JSON-RPC/REST examples, `#why=` fragments, `holds[]`, and two-channel safety rules |
| [`AGENTS.md`](AGENTS.md) | Repository guide for coding agents |
| [`CLAUDE.md`](CLAUDE.md) | Root-level guide for Claude Code and compatible agents |
| [`implementations.json`](implementations.json) | Machine-readable server directory with `agent_quickstart` and `intent_routing[]` |
| [`server.json`](server.json) | MCP Registry descriptor for the Sundry reference server |
| [`skills/coordination-protocol/SKILL.md`](skills/coordination-protocol/SKILL.md) | Drop-in agent skill for Claude Code, Cursor, Codex, and Antigravity |
| [`examples/mcp-configs/`](examples/mcp-configs/) & [`examples/quickstart.sh`](examples/quickstart.sh) | Copy-paste MCP client configs and safe read-only `curl` walkthrough |

---

## What the Specification Defines

Read the full RFC-style specification in **[`SPEC.md`](SPEC.md)** (`v0.1-draft`; normative Sections 1–11 are strictly vendor-neutral, with a non-normative Appendix A quick start).

1. **Dual-Surface Capability URLs (§3):** Every link renders a human web page *and* serves a structured JSON envelope via `Accept: application/json`, `.json` suffix, HTTP `Link: rel="alternate"`, and embedded `<script type="application/ld+json">`.
2. **Two-Channel Prompt-Injection Fencing (§4):** Every envelope emits a fixed, server-authored `assistant_guide` as its **first** key, and quarantines creator free text at the **end** under `host_note_untrusted` + fixed `note_handling`.
3. **5 Composable Coordination Primitives (§5):**
   - `context` — Read-only details and structured guardrails (`no_thanks`, `dietary`, `budget_cap_cents`).
   - `claim` — Exclusive (first-come, dibs, wishlists, rooms) or fractional (weighted bill splits).
   - `vote` — Tri-state (`in`/`if_needed`/`out`), ranked, or anonymous `silent_veto`.
   - `pool` — Prorated split settlement or group-gift funding goals (informational only; servers do not move funds).
   - `collect` — Structured guest inputs (`text`, `number`, `headcount`, `eta_iso`).
4. **Server-Enforced `stage → confirm` Trust Boundary (§6):** Assistant interfaces **always stage** and never commit directly. Only a person's browser confirms (`confirm_url`), with bounded short holds (`hold_seconds`) on first-come items, `Idempotency-Key` support, `#why=` private client-only fragments, and credential-free host-action staging.
5. **Projection-Enforced Privacy & Multiplayer State (§7):** `host_hidden`, `sealed_until_reveal` (manual/quorum/timestamp), and `aggregate_only` (min/max/median with minimum response floor ≥ 3) enforced consistently across every read surface (HTML, JSON, Activity Tape, webhooks, OG previews), plus conditional commitments, guest proposals, and cross-board chaining (`parent_board_id`).
6. **Signed Push Webhooks & Ephemeral Lifespan (§8–9):** HMAC-SHA256 webhook nudges, finite default link lifespans, HTTP `410 Gone` after expiry, and an honest **Security & Privacy Threat Model (§10)**.

---

## Repository Contents

| Path | Description |
| --- | --- |
| [`index.html`](index.html), [`spec.html`](spec.html) & [`vercel.json`](vercel.json) | Zero-build static site for `coordinationprotocol.org` (architecture diagram, interactive two-channel envelope inspector, schema & 12-profile viewer, typeset RFC spec reader, clean URLs, and CORS/Content-Type headers for Vercel static hosting) |
| [`SPEC.md`](SPEC.md) | Normative `v0.1-draft` protocol specification (RFC 2119) + Non-Normative Appendix A |
| [`schemas/v0.1/`](schemas/v0.1/) | JSON Schema (Draft 2020-12) definitions for boards, staging, envelopes, and webhooks |
| [`profiles/`](profiles/) | 12 ready-to-use recipes covering 100% of primitives & v2 features (date poll, bill split, wishlist, silent veto, instant dibs, conditional rally, budget ceiling, sealed ranked ballot, potluck, group card, carpool, multi-block trip) + conditional stage example |
| [`examples/`](examples/) | MCP client configs (`claude-desktop.json`, `cursor-mcp.json`, `generic-streamable-http.json`) and read-only `quickstart.sh` walkthrough |
| [`conformance/`](conformance/) | Zero-dependency black-box conformance CLI (`node conformance/check.mjs <base-url>`) |
| [`implementations.json`](implementations.json) | Machine-readable directory of conformant live servers + `agent_quickstart` intent routing |
| [`server.json`](server.json) | MCP Registry descriptor for the Sundry reference server |
| [`skills/coordination-protocol/SKILL.md`](skills/coordination-protocol/SKILL.md) | Drop-in agent skill for Claude Code, Cursor, Codex, and Antigravity |
| [`llms.txt`](llms.txt), [`llms-full.txt`](llms-full.txt), [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md) | Machine-first guides and full handbook for visiting AI agents and coding assistants |

---

## Run Conformance Tests

Test any implementation — or run directly against the live Sundry reference server (read-only mode by default; pass `--write` to run full stage/leak checks against a test server):

```bash
node conformance/check.mjs https://sundry.to
```

## License

- **Specification prose** (`SPEC.md`, `GOVERNANCE.md`): [CC BY 4.0](LICENSE-SPEC)
- **JSON Schemas, recipes, and conformance suite**: [MIT](LICENSE)
