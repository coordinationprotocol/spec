# Coordination Protocol — Conformance Runner

Zero-dependency Node.js (>= 18) black-box conformance checker and local repository validator for `v0.1-draft` and `v0.2-draft` (13 primitives).

## Quick Start

### 1. Local Repository Validation (Offline, Zero Network)

Validates that every JSON file parses cleanly, `schemas/v0.1/` (4 frozen) and `schemas/v0.2/` (5 schemas covering all 13 primitives) are well-formed Draft 2020-12 schemas, all 31 profiles (`19` group + `12` work) pass structural `v0.2` checks (DAG acyclicity, bilateral `zopa` disclosure, `on_lock_spawn` non-nesting), and every path referenced by `implementations.json`, `index.html`, and `work.html` exists:

```bash
node check.mjs --local
```

### 2. Read-Only Check (Safe for Production Servers)

Verifies `/llms.txt`, MCP `initialize` + `tools/list`, HTTP `Link: rel="alternate"`, `Vary: Accept`, JSON-LD, `Accept: application/json` vs `.json`, two-channel key ordering (`assistant_guide` first, `host_note_untrusted` + `note_handling` last, never raw `agent_note`), and `404` on unknown IDs:

```bash
node check.mjs https://sundry.to
```

### 3. Full Write & Privacy Leak Check (Local or Staging Servers)

Adds board creation, `Idempotency-Key` replay + `422` mismatch enforcement, server-enforced `stage → confirm` (`mode: "commit"` ignored for assistants and `POST /api/agent/confirm/{id}` returns `403`), and sealed-value leak scans across HTML, `.json`, host `.json`, and Activity Tape:

```bash
node check.mjs http://127.0.0.1:3000 --write
```

### 4. `v0.2` Work & 13-Primitive Conformance (`--work`)

Verifies `?profile=work` MCP discovery, Ed25519 receipt JWKS (`/.well-known/coordination-receipt-keys.json` or `/.well-known/sundry-receipt-keys.json`), `gate` (`proposal_hash` mismatch guard, `proposal_provenance`, open receipt `409`), `zopa` (bilateral midpoint acknowledgement `400` + zero-leak), `lease` (DAG cycle `400` + `lease-review` `403`), `review` (`subject_provenance` + `review-adjudicate` `403`), plus `budget`, `pile`, `draw`, and `allocate`:

```bash
node check.mjs http://127.0.0.1:3000 --write --work
```
