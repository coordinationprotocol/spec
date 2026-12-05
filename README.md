# Coordination Protocol (`coordinationprotocol.org`)

> **An open, accountless protocol (`v0.2-draft`) for the shared surface where people and AI agents coordinate together across 13 atomic primitives.**

- **MCP** connects an agent to *its own tools*.
- **A2A** connects *two agents directly*.
- **Coordination Protocol** defines the **shared, dual-surface capability link** where groups of people and AI agents from different companies and platforms coordinate — with **zero guest accounts**, **server-enforced human approval (`stage → confirm`)**, **opt-in scoped worker tokens (`sact_...`)**, **prompt-injection fencing**, **6 visibility modes**, **stateless email-domain attestation**, and **offline-verifiable Ed25519 Signed Decision Receipts**.

Half the group taps on a phone in five seconds. The other half hands the exact same link to Claude, ChatGPT, Gemini, or Cursor to stage a draft for one-tap approval — or uses `lease → review → gate` to coordinate coding and audit agents with human sign-off.

---

## Use It Today (Reference Implementation: Sundry)

You do not need to run a server to use the protocol. **[Sundry (`https://sundry.to`)](https://sundry.to)** is the live reference implementation — free to call with zero sign-up. Default `/api/mcp` stays focused on everyday group plans, while **`?profile=work`** exposes the dedicated work & multi-agent toolset (`zopa`, `gate`, `lease`, `budget`, `review`, `get_decision_receipt`).

### Connect Any MCP Client

```json
{
  "mcpServers": {
    "sundry": {
      "url": "https://sundry.to/api/mcp"
    },
    "sundry-work": {
      "url": "https://sundry.to/api/mcp?profile=work"
    }
  }
}
```

Ready-to-paste configs for Claude Desktop, Claude Code, Cursor, ChatGPT, and generic Streamable HTTP clients live in [`examples/mcp-configs/`](examples/mcp-configs/).

### Or Call REST Directly (Zero Setup)

```bash
# 1. Inspect any capability link as structured JSON
curl -s -H "Accept: application/json" https://sundry.to/p/friday-ramen-club

# 2. Create a board from any v0.2 consumer or work profile
curl -s -X POST https://sundry.to/api/mcp/create_board \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: deploy-gate-example-001" \
  -d @profiles/work/deploy-gate.json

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

## Work Use-Case Catalog (13 Primitives × 38 Playbooks)

Read **[`WORK_USE_CASES.md`](WORK_USE_CASES.md)** (or the interactive web edition at [`work.html`](work.html)) to see how all **13 primitives** solve **38 concrete cross-company and multi-agent work playbooks** across Engineering & Coding Agents, B2B Sales & Procurement, VC/M&A, Hiring, Product/Agencies, Legal/Security, and Research — including the **`lease → review → gate`** execution triad and 12 ready-to-post JSON profiles in [`profiles/work/`](profiles/work/).

---

## For AI Agents & Coding Tools

| Resource | Purpose |
| --- | --- |
| [`llms.txt`](llms.txt) | Concise routing, live endpoints (incl. `?profile=work`), and mandatory safety rules |
| [`llms-full.txt`](llms-full.txt) | Single-fetch agent handbook: all 13 primitives, 31 profiles, MCP/REST payloads, and safety rules |
| [`WORK_USE_CASES.md`](WORK_USE_CASES.md) & [`work.html`](work.html) | Complete 13-Primitive × 38-Playbook Work Use-Case Catalog |
| [`AGENTS.md`](AGENTS.md) & [`CLAUDE.md`](CLAUDE.md) | Repository guides for coding agents and implementers |
| [`implementations.json`](implementations.json) | Machine-readable server directory with consumer + `work_intent_routing[]` |
| [`server.json`](server.json) | MCP Registry descriptor documenting default and `?profile=work` remotes |
| [`skills/coordination-protocol/SKILL.md`](skills/coordination-protocol/SKILL.md) | Drop-in agent skill for Claude Code, Cursor, Codex, and Antigravity |
| [`examples/mcp-configs/`](examples/mcp-configs/) & [`examples/quickstart.sh`](examples/quickstart.sh) | Copy-paste consumer & `?profile=work` MCP configs and safe read-only `curl` walkthrough |

---

## What `SPEC.md` (`v0.2-draft`) Defines

Read the full RFC-style specification in **[`SPEC.md`](SPEC.md)** (or typeset in [`spec.html`](spec.html); normative Sections 1–12 are strictly vendor-neutral, with a non-normative Appendix A quick start):

1. **Dual-Surface Capability URLs (§3):** Every link serves a human page *and* a structured JSON envelope via `Accept: application/json`, `.json` suffix, HTTP `Link: rel="alternate"`, and embedded JSON-LD.
2. **Two-Channel Prompt-Injection Fencing (§4):** Fixed server-authored `assistant_guide` is always **first**; `host_note_untrusted` + `note_handling` are always **last**; untrusted block data carries fixed provenance fences (`proposal_provenance`, `artifact_provenance`, `subject_provenance`, `review_provenance`, `url_provenance`).
3. **13 Atomic Primitives (§5):**
   - **Core 5:** `context`, `claim`, `vote` (`tri_state`, `ranked`, `silent_veto`, `duel`, `threshold_only`), `pool`, `collect` (`host_only`, `reveal_audience: "host_only"` with auto-lock on unseal, `allowed_values`, deterministic R-7 `summary_stats`).
   - **Group & Allocation 3:** `pile` (`shortlist`, `expense`), `draw` (`secret_santa`, `mutual`), `allocate` (Maximin envy-free fair division + Personal Envy-Free Proof).
   - **Work & Multi-Agent 5:** `zopa` (double-blind range overlap + atomic raw-bound purge), `gate` (immutable `proposal_hash` $K$-of-$N$ sign-off + reversible `needs_changes`), `lease` (TTL work bench + DAG `depends_on`), `budget` (linear & quadratic credit allocation), `review` (blind multi-agent/human rubric verification + unanimous-vs-contested diff).
4. **Trust Boundary & Graduated Authority (§6):** Assistant calls always stage by default (`stage → confirm`); hosts may opt narrow worker blocks (`lease_worker`, shortlist `pile_contributor`, sealed `review_auditor`) into revocable 1-slot `sact_...` tokens while keeping `gate`, `zopa`, `budget`, `lease-review`, and `review-adjudicate` permanently `human_confirm_only` (`403`).
5. **6 Visibility Modes & Stateless Domain Attestation (§7):** `open`, `host_hidden`, `host_only`, `sealed_until_reveal`, `aggregate_only` (≥ 3 single-stat / ≥ 5 `summary_stats`), and `threshold_only` — plus ephemeral 6-digit OTP domain attestation storing zero email addresses.
6. **Typed Signed Webhooks, `on_lock_spawn` & Ed25519 Signed Decision Receipts (§8–§11):** 14 HMAC-signed events, loop-bounded child spawning (max depth 5, zero nesting), guest-safe Ed25519 receipts verifiable offline via `/.well-known/coordination-receipt-keys.json`, and an honest Security & Privacy Threat Model.

---

## Repository Contents

| Path | Description |
| --- | --- |
| [`index.html`](index.html), [`spec.html`](spec.html), [`work.html`](work.html) & [`vercel.json`](vercel.json) | Zero-build static site for `coordinationprotocol.org` |
| [`SPEC.md`](SPEC.md) & [`WORK_USE_CASES.md`](WORK_USE_CASES.md) | Normative `v0.2-draft` specification (RFC 2119) + 13-Primitive × 38-Playbook Work Catalog |
| [`schemas/v0.2/`](schemas/v0.2/) & [`schemas/v0.1/`](schemas/v0.1/) | Draft 2020-12 JSON Schemas (`v0.2` covering all 13 primitives + `decision-receipt.schema.json`; frozen `v0.1` preserved) |
| [`profiles/`](profiles/) & [`profiles/work/`](profiles/work/) | 31 ready-to-post profiles (19 group/everyday + 12 work & multi-agent) + conditional stage example |
| [`examples/`](examples/) | Consumer & `?profile=work` MCP client configs and read-only `quickstart.sh` |
| [`conformance/`](conformance/) | Zero-dependency black-box conformance CLI (`--write`, `--work`, `--local`) |
| [`implementations.json`](implementations.json) & [`server.json`](server.json) | Machine-readable server directory & MCP Registry descriptor |
| [`skills/coordination-protocol/SKILL.md`](skills/coordination-protocol/SKILL.md) | Drop-in agent skill |
| [`llms.txt`](llms.txt), [`llms-full.txt`](llms-full.txt), [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md) | Machine-first guides and full handbook |

---

## Run Conformance Tests

```bash
# Offline validation of all repo schemas, profiles & descriptors:
node conformance/check.mjs --local

# Safe read-only check against the live reference server:
node conformance/check.mjs https://sundry.to

# Full v0.1 + v0.2 work conformance against a local/staging server:
node conformance/check.mjs http://127.0.0.1:3000 --write --work
```

## License

- **Specification prose** (`SPEC.md`, `WORK_USE_CASES.md`, `GOVERNANCE.md`): [CC BY 4.0](LICENSE-SPEC)
- **JSON Schemas, profiles, and conformance suite**: [MIT](LICENSE)
