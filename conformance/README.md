# Coordination Protocol — Conformance Runner

Zero-dependency Node.js (>= 18) black-box conformance checker for `v0.1-draft`.

## Quick Start

### 1. Read-Only Check (Safe for Production Servers)

Verifies `/llms.txt`, MCP `initialize` + `tools/list`, HTTP `Link: rel="alternate"`, `Vary: Accept`, JSON-LD, `Accept: application/json` vs `.json`, two-channel key ordering (`assistant_guide` first, `host_note_untrusted` + `note_handling` last, never raw `agent_note`), and `404` on unknown IDs:

```bash
node check.mjs https://sundry.to
```

### 2. Full Write & Privacy Leak Check (Local or Staging Servers)

Adds board creation, `Idempotency-Key` replay + `422` mismatch enforcement, server-enforced `stage → confirm` (verifying `mode: "commit"` is ignored for assistants and `POST /api/agent/confirm/{id}` returns `403`), and sealed-value leak scans across HTML, `.json`, host `.json`, and Activity Tape:

```bash
node check.mjs http://127.0.0.1:3000 --write
```
