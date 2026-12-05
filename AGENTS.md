# AGENTS.md — Coordination Protocol Repository

This repository defines the **Coordination Protocol (`v0.2-draft`)** — an open standard for accountless human-agent coordination across **13 atomic primitives** — along with its Draft 2020-12 JSON Schemas (`schemas/v0.2/` + frozen `schemas/v0.1/`), 31 ready-to-post profiles (`profiles/` + `profiles/work/`), the 38-playbook Work Use-Case Catalog (`WORK_USE_CASES.md` / `work.html`), and black-box conformance runner (`conformance/check.mjs`).

## If You Are an Agent Looking to Use the Protocol Today

Do not build a backend unless the user explicitly asked to implement a new server. Use the live reference implementation listed in [`implementations.json`](implementations.json):

- **Reference Server:** Sundry (`https://sundry.to`) — zero sign-up or server setup required
- **Consumer MCP Endpoint (default):** `POST https://sundry.to/api/mcp`
- **Work & Multi-Agent MCP Profile (`v0.2`):** `POST https://sundry.to/api/mcp?profile=work`
- **REST Create:** `POST https://sundry.to/api/mcp/create_board`
- **Live Server Guide:** `https://sundry.to/llms.txt`
- **Work Use-Case Catalog (13 Primitives × 38 Playbooks):** [`WORK_USE_CASES.md`](WORK_USE_CASES.md) / [`work.html`](work.html)
- **Single-Fetch Agent Handbook:** [`llms-full.txt`](llms-full.txt) (concise version in [`llms.txt`](llms.txt))
- **MCP Client Configs & Quickstart:** [`examples/mcp-configs/`](examples/mcp-configs/) and [`examples/quickstart.sh`](examples/quickstart.sh)
- **Drop-in Agent Skill:** [`skills/coordination-protocol/SKILL.md`](skills/coordination-protocol/SKILL.md)
- **Claude Code Mirror:** [`CLAUDE.md`](CLAUDE.md)

## If You Are Editing or Implementing the Specification

1. **Keep `SPEC.md` Sections 1–12 vendor-neutral:** Normative rules MUST NOT depend on any single provider or paid tier. Reference Sundry as an example/reference implementation only in non-normative notes (such as Appendix A), `implementations.json`, `server.json`, `README.md`, `examples/`, and `skills/`.
2. **Preserve the core invariants:**
   - Zero accounts for guests (and zero stored emails for Stateless Domain Attestation).
   - Server-enforced `stage → confirm` (default for all assistants; opt-in `sact_...` tokens strictly allowlisted to `lease_worker`, shortlist `pile_contributor`, and sealed `review_auditor` with server-derived `actor_key = "agent:" + tokenId`; `gate`, `zopa`, `budget`, `lease-review`, and `review-adjudicate` permanently `human_confirm_only`).
   - Two-channel envelope (`assistant_guide` first; `host_note_untrusted` + `note_handling` last; never raw `agent_note`; block-level provenance fences on untrusted proposals, artifacts, subjects, findings, and guest URLs).
   - Projection-enforced privacy across all 6 visibility modes (`open`, `host_hidden`, `host_only`, `sealed_until_reveal`, `aggregate_only`, `threshold_only`) and guest-safe Ed25519 Signed Decision Receipts.
3. **Keep `schemas/v0.1/` frozen and keep `schemas/v0.2/` + conformance tests in sync:** Any change to `SPEC.md` MUST update `schemas/v0.2/`, `spec.html`, and `conformance/check.mjs`.
4. **Verify before committing:**
   ```bash
   node conformance/check.mjs --local
   node conformance/check.mjs https://sundry.to
   ```
