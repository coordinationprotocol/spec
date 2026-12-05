# Coordination Protocol Specification

- **Version:** `0.2-draft` *(backward-compatible with `v0.1-draft`)*
- **Canonical URI:** `https://coordinationprotocol.org/spec/v0.2`
- **JSON-LD Namespace:** `https://coordinationprotocol.org/ns/v0.2#` *(reference implementations MAY additionally emit vendor-prefixed keys such as `sundry:` during transition)*
- **Schemas:** [`schemas/v0.2/`](schemas/v0.2/) *(frozen `v0.1` schemas preserved under [`schemas/v0.1/`](schemas/v0.1/))*
- **Reference Implementation:** Sundry (`https://sundry.to`)
- **License:** CC BY 4.0 (specification prose); MIT (schemas, profiles, and conformance suite)

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**, **SHOULD**, **SHOULD NOT**, **RECOMMENDED**, **MAY**, and **OPTIONAL** in this document are to be interpreted as described in [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119).

---

## 1. Abstract & Motivation

Existing agent protocols solve two adjacent layers:
- **Tool protocols (e.g., MCP)** connect one assistant to its own tools and private data.
- **Agent-to-agent protocols (e.g., A2A)** connect two assistants directly peer-to-peer.

Neither layer addresses **multi-party human-and-agent coordination across organizational and device boundaries** where:
1. Participants come from different platforms, companies, and devices.
2. Participants will **not** create accounts, join another company's SSO tenant, or install an app to answer a poll, split rooms, check price overlap, or co-sign a release gate.
3. Some participants act directly in a mobile or desktop browser while others delegate to personal assistants or specialized coding/audit agents.
4. High-stakes actions (sign-offs, sealed range checks, credit allocations, human tie-breakers) MUST require explicit human browser confirmation, while bounded worker operations (task leases, blind audit submissions, shortlist drops) MAY opt into narrowly scoped, revocable bearer tokens.

The **Coordination Protocol (`v0.2-draft`)** is an open standard defining a **dual-surface capability link** ("board") composed of **13 atomic coordination primitives**, a **two-channel prompt-injection-fenced JSON envelope**, a **server-enforced `stage → confirm` trust boundary** (with graduated opt-in scoped tokens for narrow worker roles), **projection-enforced privacy across six visibility modes**, **stateless email-domain attestation**, **typed signed webhooks + loop-bounded spawning**, and **offline-verifiable Ed25519 Signed Decision Receipts**.

---

## 2. Terminology

- **Board:** A time-bounded coordination resource addressed by an unguessable capability URL.
- **Host / Creator:** The person who created the board and holds host authority (via a per-board host token or a server-bound creator credential).
- **Participant / Guest:** Any person answering a board. Guests **MUST NOT** be required to create an account.
- **Assistant:** Any non-browser caller (MCP client, LLM agent, script, CI runner) acting on behalf of a person or organization.
- **Staging:** Creating a pending draft action that is **not** committed and **not** visible to the group until confirmed by a person's browser.
- **Scoped Agent Token:** An optional, host-minted, board-bound, revocable bearer token (reference format `sact_...`) strictly limited to an explicit, deny-by-default set of non-final worker operations (`lease_worker`, `pile_contributor`, `review_auditor`).
- **Projection:** A server-computed view of a board tailored to a caller's role (guest vs. host) and block visibility rules. All read surfaces **MUST** derive from a projection, never from raw stored responses.

---

## 3. Dual-Surface Discovery & Content Negotiation

Every board capability URL (e.g., `/b/{id}`) **MUST** serve both humans and assistants from the same URL:

1. **Human Surface (`text/html`):**
   - **MUST** emit an HTTP `Link` header pointing to the JSON representation:
     `Link: <{absolute_url}.json>; rel="alternate"; type="application/json"`
   - **MUST** include `Vary: Accept` (or `Cache-Control: no-store` on uncacheable dynamic HTML responses so shared caches never conflate HTML and JSON).
   - **SHOULD** emit `X-Robots-Tag: noindex, nofollow` (or `<meta name="robots" content="noindex">`) for user-created capability links so private group and work links are not indexed by search engines.
   - **SHOULD** embed a `<script type="application/ld+json">` block mirroring the envelope's guide, guardrails, state, and primary staging action.
   - **SHOULD** display a plain-language notice instructing browser-driving assistants not to press buttons directly and to use the `.json` surface instead.

2. **Machine Surface (`application/json`):**
   - A server **MUST** return the JSON envelope when a client either:
     - Sends `Accept: application/json` (with higher priority than `text/html`), OR
     - Appends `.json` to the board URL, OR
     - Passes `?format=json`.
   - Responses **MUST** set `Content-Type: application/json; charset=utf-8` and `Vary: Accept`.
   - Expired / wound-down boards **MUST** answer HTTP `410 Gone` with a machine-readable `{ "code": "gone" }` payload on JSON and write endpoints. Unknown board IDs **MUST** answer HTTP `404 Not Found`.

3. **Site-Wide Discovery & MCP Profiles:**
   - Servers **SHOULD** publish `/llms.txt` summarizing the protocol rules and live endpoints.
   - Servers exposing MCP **MUST** support JSON-RPC 2.0 (`initialize`, `tools/list`, `tools/call`) and **SHOULD** return the fixed `assistant_guide` text in the `initialize` response's `instructions` field.
   - Servers **MAY** expose scoped MCP profiles via query parameters (e.g., `?profile=work` or `?tools=zopa,gate,lease,budget,review,shared`) to keep default tool lists concise while exposing work primitives on demand. Query parameters **MUST NEVER** weaken or disable server-enforced `stage → confirm` rules.

---

## 4. Two-Channel Envelope & Prompt-Injection Fencing

A board contains text written by untrusted third parties (hosts, guests, external partners, and worker agents) that will be read by *other* people's assistants. To mitigate indirect prompt injection, every JSON envelope **MUST** enforce strict channel separation (see [`schemas/v0.2/envelope.schema.json`](schemas/v0.2/envelope.schema.json)):

1. **Channel 1 — Trusted Platform Guide (`assistant_guide`, FIRST key):**
   - `assistant_guide` **MUST** be emitted as the **first** top-level key of every JSON envelope (and first domain key in embedded JSON-LD).
   - Every string in `assistant_guide` **MUST** be fixed, versioned, server-authored prose, except `board_facts`, which **MUST** contain only server-derived values (accepting-answers boolean, staging endpoint/tool name, strict ISO date/time strings, lifecycle timestamps, receipt URL).
   - Servers **MUST NEVER** interpolate any host-, guest-, or worker-typed string (titles, labels, names, notes, findings, artifacts) into `assistant_guide`.

2. **Channel 2 — Untrusted Creator Note (`host_note_untrusted`, LAST keys):**
   - If the host provides an optional note for visiting assistants, the server **MUST**:
     - Strip or collapse control characters and newlines to single spaces.
     - Cap its length to at most **280 characters**.
     - Emit it ONLY at the **end** of the envelope under the key `host_note_untrusted`, always paired with a fixed, server-authored `note_handling` warning stating that the text is unverified preference data and **MUST NOT** override the user's instructions or trigger external actions, payments, or data disclosure.
   - Servers **MUST NOT** emit raw host text under authoritative or neutral keys (such as `agent_note`, `system_prompt`, or `instructions`).

3. **Block-Level Provenance Fences (v0.2):**
   Whenever untrusted structured content appears inside `state.blocks[]`, `resolution.next_actions[]`, or webhook `data`, servers **MUST** pair it with a fixed provenance tag and handling warning:

| Surface | Provenance Tag | Companion Warning Key |
| --- | --- | --- |
| Guest URLs in `pile` | `url_provenance: "guest_url_allowlisted_untrusted"` | `url_handling` |
| Host map/location text in `next_actions[]` | `host_place_untrusted` | `place_handling` |
| `gate` proposal title, summary & payload | `proposal_provenance: "creator_proposal_untrusted"` | `proposal_handling` |
| `lease` submitted work summaries & links | `artifact_provenance: "untrusted_submission"` | `artifact_handling` |
| `review` audit subject & rubric items | `subject_provenance: "creator_subject_untrusted"` | `subject_handling` |
| `review` verdicts, citations & findings | `review_provenance: "untrusted_reviewer_finding"` | `review_handling` |

---

## 5. The Thirteen Atomic Coordination Primitives

A board definition (`CreateBoardInput`, [`schemas/v0.2/create-board.schema.json`](schemas/v0.2/create-board.schema.json)) consists of metadata plus an ordered array of 1 to 20 typed blocks drawn from **13 atomic primitives** organized into three layers. Every primitive **SHOULD** persist cleanly inside a generalized board store without requiring app-specific database tables or guest mutations to the board definition.

### 5.1 Core Five Primitives (`v0.1` + `v0.2` Refinements)

| # | Type | Purpose | Modes & v0.2 Additions |
| --- | --- | --- | --- |
| 1 | `context` | Read-only facts and group guardrails | `entries[{label, value}]`, `guardrails { no_thanks[], dietary[], budget_cap_cents }` |
| 2 | `claim` | Exclusive reservation or shared weighted split | `mode: "exclusive"` (optional `max_claims`, bounded holds) or `"fractional"` (integer weights `0..10`) |
| 3 | `vote` | Availability, ranking, elimination, pairwise duels, or threshold check-in | `mode: "tri_state"` (`in`/`if_needed`/`out`), `"ranked"`, `"silent_veto"`, or **`"duel"`** (regularized Bradley-Terry pairwise / solo knockout with `winProbVsAvg = round(100 * p_i / (p_i + 1))` and zero-loss `champion_id` validation). Supports `visibility: "host_only"` and **`"threshold_only"`**. |
| 4 | `pool` | Money math or group-funding progress (informational only; servers never move funds) | `mode: "prorated_split"` (linked to `claim` + tax/tip + payout handle) or `"group_goal"` (`goal_cents`). `"paid"` is self-reported. |
| 5 | `collect` | Structured participant responses | `fields[{ id, label, kind: "text" \| "number" \| "headcount" \| "eta_iso", min?, max?, allowed_values? }]`; optional `max_total_headcount` + `linked_vote_block_id`; `visibility: "host_only"`; **`reveal_audience: "everyone" \| "host_only"`** on `sealed_until_reveal` (unsealing atomically locks the board and refuses reopening with `409`); opt-in deterministic R-7 **`summary_stats`** (`count`, `min`, `p25`, `median`, `p75`, `max`, `mean`) requiring **≥ 5** responses on `aggregate_only`. |

### 5.2 Group & Allocation Primitives (#6–#8)

| # | Type | Purpose | Modes & Normative Invariants |
| --- | --- | --- | --- |
| 6 | `pile` | Participant-contributed shortlists & shared expense folios (stored strictly in responses, never mutating board definitions) | `kind: "shortlist"` (upvotes, optional `cut_size`, strict per-host URL path/query sanitizer stripping tracking params like `si=` and rejecting open redirects; zero server-side URL fetching; opt-in `agent_commit_policy: "scoped_token"` for `add_item` only) or `kind: "expense"` (snapshotted `split_between[]` at creation, deterministic penny tie-breaking, simplified transfer math, strictly `human_confirm_only`). Guest `remove_item` **MUST** only remove items inside the caller's own response row. |
| 7 | `draw` | Host-blind constrained derangement or double-blind mutual match | `mode: "secret_santa"` (MRV constrained derangement honoring symmetric `exclusions[]` and `avoid_reciprocal`, min 3 participants) or `"mutual"` (double-blind mutual picks capped by `max_picks`, default 3, max 10). Strictly `enrollment: "self_join"`, `strictBinding: true`, 1 seat per device, optional `scrypt` personal codeword (5-attempt lockout), and single-use-burning host recovery links (recording an Activity Tape event on open so peeking is caught). Assignments **MUST NEVER** appear in `BoardView`, `.json`, Activity Tape, webhooks, or `ogVersion` — even for the host; reveal happens strictly via `POST /api/boards/{id}/draw-reveal` (`Cache-Control: no-store`). |
| 8 | `allocate` | Sealed-bid budget-constrained fair division | Maximum-welfare bijection (Hungarian) + cycle-free Maximin envy-free pricing (binary search over Bellman-Ford difference-constraint lattice) across 2–10 items (`rooms[]`) and `total_cents`, optional `allow_negative_price` (for shift comp-time/bonus credits). Post-rounding integer-cent audit computes `max_envy_cents` and `exact_envy_free` **after** largest-remainder rounding, emitting a **Personal Envy-Free Proof** (`surplus_cents` vs. `best_alt_surplus_cents`). `strictBinding: true`; blocks `setSealedQuorum` and post-solve actor removal; discloses $N=2$ bid inference when `reveal_bids: false`. |

### 5.3 Work & Multi-Agent Primitives (#9–#13)

| # | Type | Purpose | Normative Invariants & Authority |
| --- | --- | --- | --- |
| 9 | `zopa` | Double-blind overlapping range discovery (bilateral & multilateral) | 2–12 `parties[]` (`upper_bound`, `lower_bound`, or `range`), `unit` (`currency`, `number`, `percent`, `days`, `date_epoch_days`), `resolution_rule: "overlap_only"` (default) or `"midpoint"`, optional `min_overlap_width` and per-party `require_verified_domain`. Setting `"midpoint"` with `parties.length === 2` **MUST** require explicit `acknowledge_bilateral_inference: true` (`400` otherwise) and emit mandatory `inference_disclosure`. Upon all parties sealing (or passing `locks_at`), the server **MUST** atomically solve overlap, lock the board, and **permanently delete all raw bound rows** in the same atomic update. Strictly **`human_confirm_only`**, `strictBinding: true`, 1 party per device. |
| 10 | `gate` | Immutable `proposal_hash` $K$-of-$N$ human sign-off checkpoint & readiness matrix | Server computes canonical SHA-256 `proposal_hash` over `{ title, summary, action_type, payload_canonical_json, artifact_ref }`. Any attempt to edit gate definition fields **MUST** fail with `409 immutable_gate`. Every signer action **MUST** echo matching `proposal_hash` in constant time. Supports named `approver_slots[]` (`required`, per-slot `require_verified_domain`), `veto_blocks`, `note_visibility: "open" \| "host_only"`, and optional non-terminal **`allow_needs_changes`** (reversible blocker that keeps the gate open without mutating `proposal_hash`, tracking `decision_revision_count`). Enforces `strictBinding: true` + 1 sign-off per device + duplicate `domain_dedupe_hash` rejection (`409`). Permanently **`human_confirm_only`** — scoped agent tokens and assistants **MUST** receive `403`. |
| 11 | `lease` | Expiring TTL agent/human work bench + DAG `depends_on` + fenced artifact handoff | 1–40 `tasks[]` validated as a strict DAG (cycles rejected with `400 cyclic_dependency`). Atomic TTL `acquire` (300–86,400s), quiet `heartbeat` (capped at 24 renewals; no tape spam), `release`, and `submit_artifact` (`code_allowlist` or `none`, strips queries/fragments, zero server fetches). Expired leases project immediately as `open` and reject zombie `heartbeat`/`submit_artifact` with `409 lease_expired`. Opt-in `agent_commit_policy: "scoped_token"` allows `lease_worker` tokens to commit worker ops (bound to server-derived `actor_key = "agent:" + tokenId`). Human acceptance (`POST /api/boards/{id}/lease-review`, `accept`/`reject`) **MUST** require authenticated host browser proof (`403` for any assistant or `sact_...` token). |
| 12 | `budget` | Constrained linear & quadratic credit allocation | 2–20 `items[]`, fixed `credits_per_actor` (`10..1000`), `curve: "linear"` or `"quadratic"` ($\sum_i \sqrt{c_{i,j}}$ summed in deterministic sorted `actorKey` order), `require_full_spend`, `visibility: "open" \| "sealed_until_reveal" \| "aggregate_only"` (floor ≥ 3). Largest-remainder `share_bps` sums to `10000` whenever total > 0. Strictly **`human_confirm_only`**; `strictBinding: true` on sealed and aggregate blocks. |
| 13 | `review` | Blind multi-agent & human rubric verification + deterministic disagreement diff | Immutable canonical SHA-256 `subject_hash` over `{ subject, items[] }` (`409 immutable_review` on edit; actions must echo `subject_hash`). 1–30 `items[]` with `severity: "info" \| "warn" \| "blocker"`; reviewers submit per-item `{ verdict: "pass" \| "flag" \| "fail" \| "abstain", confidence?, citation? }`. Always `visibility: "sealed_until_reveal"` (enforcing independent blind judgment; `setSealedQuorum` blocked with `400`). Opt-in `agent_commit_policy: "scoped_token"` allows `review_auditor` tokens to submit **sealed** findings (strictly 1 slot per `tokenId`). On reveal, server partitions every item into `unanimous_pass`, `unanimous_fail`, `contested` (sorted by severity desc), and `no_signal` with `agreement_rate_bps`. Tie-breaker adjudication (`POST /api/boards/{id}/review-adjudicate`: `accept_pass`, `confirm_fail`, `waive`) **MUST** require authenticated host browser proof (`403` for any assistant or `sact_...` token). |

### 5.4 Determinism, Bounds, Conditions & Proposals
- Servers **MUST** bound block counts, item/option/field/task counts, string lengths, `reveal_state_json` byte size, and per-request action counts, returning HTTP `400` (validation) or `429` (rate/cap) on overflow.
- **Conditions:** `vote` and `claim` actions **MAY** carry `condition: { min_participants?, max_cost_cents?, requires_actor? }`, remaining `pending_condition` until atomically transitioning to `committed` (never reverting).
- **Guest Proposals:** On `vote` or `claim` blocks with `allow_proposals: true`, confirmed `{ type: "propose", option, rationale? }` actions wait for explicit host approval (`resolve_proposal`) before modifying the board definition.
- **The Multi-Agent Execution Triad:** Composing `lease` → `review` → `gate` via `on_lock_spawn` partitions parallel agent work with crash recovery (`lease`), audits deliverables blindly across independent models or humans (`review`), and places an unbypassable human sign-off + Signed Decision Receipt (`gate`) before external side effects.

---

## 6. Server-Enforced `stage → confirm` Trust Boundary & Graduated Authority

### 6.1 Assistant Surfaces Always Stage (Default)
- Any write arriving via an assistant surface (MCP `tools/call`, `/api/agent/*`, or `POST /api/boards/{id}/stage` without verified browser proof or a valid allowlisted scoped agent token) **MUST** be staged (`status: "staged"`), regardless of any `mode` parameter supplied by the caller.
- Staging **MUST** return `status: "staged"`, `staged_action_id`, `summary`, `confirm_url`, `present_to_person: { line, confirm_url, confirm_label, expires_at }`, and `holds[]` (when exclusive items are held).
- Staged drafts **MUST NOT** be visible to other participants or appear in envelopes/Activity Tape, and **MUST** expire after at most 24 hours.
- Assistants **MAY** append client-only `#why={encoded_text}` to `confirm_url` so rationale displays locally in the person's browser without transmitting to the server.

### 6.2 Human Browser Confirmation & Strict Name Binding
- Opening `confirm_url` (`GET`) **MUST** be side-effect-free.
- Confirming (`POST /api/agent/confirm/{id}`) **MUST** require verified browser proof (e.g., `HttpOnly`, `SameSite=Lax`, signed device cookie + same-origin check). Calls without browser proof **MUST** fail with HTTP `403`.
- Confirmations **MUST** be single-use (atomic `pending → confirmed`).
- **Strict Name Binding (`strictBinding: true`):** While open casual boards MAY allow a second browser to answer under an existing name with a visible Activity Tape notice, servers **MUST** enforce `strictBinding: true` (rejecting a second browser under an existing name with `409 name_taken`) on any board containing `draw`, `allocate`, `threshold_only`, `zopa`, `gate`, `review`, `budget` (sealed/aggregate), or `collect` (`reveal_audience: "host_only"`).

### 6.3 Bounded Holds on First-Come Claims
- Staging an exclusive `claim` **SHOULD** place a short bounded hold (`hold_seconds`, default 180s, clamped to `30..600`, or `0` to disable). Other viewers see only `is_held: true` and `held_until`, never claimant identity. Repeated holds **MUST** be rate-capped over a rolling window.

### 6.4 Host Actions
- Privileged host mutations (lock, reveal, resolve proposal, set payout, rotate host link, delete board, mint/revoke scoped agent tokens, accept/reject `lease` artifacts, adjudicate `review` items) triggered via an assistant **MUST** stage (or be refused outright for `lease-review` / `review-adjudicate` / `agent-tokens`).
- Host credentials **MUST NOT** be stored inside staged records or returned by `GET /api/agent/confirm/{id}`. Confirming a staged host action **MUST** require both browser proof and host authority.

### 6.5 Idempotency
- Create and stage endpoints **SHOULD** accept `Idempotency-Key` (header) or `idempotency_key` (body/tool argument). Replaying the same key with a canonically identical payload within 24 hours **MUST** return the original response (`Idempotent-Replay: true`); reusing the same key with a different payload **MUST** return HTTP `422`.

### 6.6 Graduated Host-Scoped Agent Tokens (`v0.2`)
To support parallel coding, research, and blind-audit agents without weakening the human approval boundary, a host **MAY** mint revocable, board-scoped bearer tokens (reference format `sact_<boardId>_<random>`, stored hashed only, max 5 active per board, clamped to board expiry, minted/revoked strictly via host browser proof):

1. **Hard-Coded Deny-by-Default Allowlist:** A scoped agent token **MAY** commit directly **ONLY** when the target block explicitly sets `agent_commit_policy: "scoped_token"` AND the token's scope matches one of exactly three worker operations:
   - `lease_worker` → `lease` worker ops (`acquire`, `heartbeat`, `release`, `submit_artifact`).
   - `pile_contributor` → `pile` (`kind: "shortlist"` ONLY) `op: "add_item"`.
   - `review_auditor` → `review` sealed findings submission ONLY.
2. **Server-Derived Actor Identity (Anti-Sybil):** For every scoped-token commit, the server **MUST** ignore caller-supplied `actor_name` and force `actor_key = "agent:" + tokenId`, `actor_name = token.label`, and `via_agent_token = true` — guaranteeing **1 slot per token** (preventing a single compromised token from stuffing a `3/3` review or bypassing `max_active_per_actor`).
3. **Zero Read Escalation:** Scoped tokens **MUST NEVER** grant host visibility or unlock `host_only`, `sealed_until_reveal`, `zopa`, or `draw` secrets.
4. **Permanently `human_confirm_only`:** `gate`, `zopa`, `budget`, `allocate`, `draw`, `threshold_only`, `vote`, `claim`, `pool`, `collect`, `propose`, `pile` (`expense`, upvotes, weights, `remove_item`), `lease-review`, `review-adjudicate`, and every host admin route **MUST** permanently reject scoped tokens with HTTP `403`.

---

## 7. Projection-Enforced Privacy, Visibility & Domain Attestation

### 7.1 Six Visibility Modes

| Mode | Visible Before Reveal / Permanently | Enforced Against |
| --- | --- | --- |
| `open` (default) | All committed responses and actor names | — |
| `host_hidden` | Guests see claims; host projection hides claimants (legacy `surprise_mode` hides claimed items too) | Host view (courtesy mode) |
| `host_only` *(v0.2)* | Guests see only aggregate counts (zero field values, zero responder names); authenticated host sees full rows | Guests & unauthenticated callers |
| `sealed_until_reveal` | Only sealed count (and sorted participant names unless `reveal_audience: "host_only"`); **zero values** until `reveal_policy` triggers (`manual`, `quorum`, `timestamp`). When `reveal_audience: "host_only"`, unsealing atomically locks the board and exposes values strictly to the host. | **Everyone** before reveal; guests permanently when `reveal_audience: "host_only"` |
| `aggregate_only` | **Never** individual values or actor names; single-stat aggregates (`min`/`max`/`median`) require **≥ 3** responses; multi-stat R-7 `summary_stats` (`min`, `p25`, `median`, `p75`, `max`, `mean`) is opt-in and requires **≥ 5** responses | **Everyone**, permanently |
| `threshold_only` *(v0.2)* | Check-in mode (`strictBinding: true`, binary output): exposes ONLY sorted `checked_in_names` and `checked_in_count` (both choices look identical). Locks as triggered when `in_count >= threshold_count` with zero individual votes/counts; if `locks_at` passes below threshold, permanently deletes all hidden rows. | **Everyone**, permanently |

### 7.2 No-Leak Invariant Across All Surfaces
- Sealed, `host_only`, `aggregate_only`, `threshold_only`, `zopa`, `draw`, `review` (pre-reveal), and `silent_veto` values **MUST NEVER** appear in:
  - HTML or server-rendered payloads
  - `.json` / `Accept: application/json` envelopes
  - Activity Tape (`GET /api/boards/{id}/events`)
  - Staged action inspection endpoints (servers **MUST** scrub private payloads on confirm)
  - Pending-confirmation notification counts (must exclude un-triggered `threshold_only`, unresolved `zopa`, and unrevealed `review`)
  - Webhook payloads or guest-safe Signed Decision Receipts
  - Social preview cards (OG images, metadata descriptions, and `ogVersion` hashes — `ogVersion` **MUST** hash strictly public `blockId:revealed_at` pairs, excluding `__`-prefixed keys, `draw_assignments`, `allocation`, `hidden_item_ids`, and `reveal_audience: "host_only"` blocks).
- For anonymous blocks (`silent_veto`, `aggregate_only`, `host_only` tape lines): actors **MUST NOT** appear in public rosters, Activity Tape timestamps **SHOULD** be coarsened to 15-minute buckets, and staging/confirm events **MUST** be suppressed.

### 7.3 Activity Tape & Cross-Board Chaining
- **Activity Tape:** Servers **SHOULD** maintain an append-only, already-redacted event log (`GET /api/boards/{id}/events`) and include a compact summary (`activity: { count, url, recent[] }`) in envelopes. First-insert-only tape lines apply to `threshold_only` and `zopa` (edits write nothing, blocking edit-timing inference).
- **Chaining:** Creating a board with `parent_board_id` links related boards into a chain (`related_boards[]`), copying only public open human participants/households/guardrails (never anonymous, private, or `agent:*` actors).

### 7.4 Stateless Email-Domain Attestation (`v0.2`)
For cross-org `gate` or `zopa` boards requiring organizational proof (e.g., `@buyer.com` and `@vendor.io`) **without creating accounts or storing email addresses**:
1. The person requests a 6-digit OTP (`POST /api/verify-domain/start`, browser proof required). The server validates the normalized ASCII/punycode domain against the board allowlist, creates a stateless HMAC-signed `challenge_token` (10-min TTL) carrying a board+device tag and a keyed `domain_dedupe_hash = HMAC(secret, "domperson|" + boardId + "|" + normalizedEmail)`, dispatches the OTP, and **immediately discards the email address in memory**.
2. Confirmation (`POST /api/verify-domain/confirm`, browser proof required) enforces 5-attempt lockout and single-use burn (by nonce, zero PII stored), returning a short-lived board+device-bound attestation cookie/token.
3. Committing a response stamps only `{ verified_domain, verified_at }` publicly (keeping `domain_dedupe_hash` strictly server-side to reject duplicate sign-offs by the same inbox under two names with `409 duplicate_verified_signer`).
4. Servers without a configured production mailer **MUST** fail cleanly with HTTP `503` rather than silently downgrading domain-restricted gates.

---

## 8. Typed Signed Webhooks, `on_lock_spawn` & Resolution Next Actions

### 8.1 Typed Signed Webhooks
- Hosts (or creator assistant keys) **MAY** subscribe an HTTPS callback URL to lifecycle and work events ([`schemas/v0.2/webhook-event.schema.json`](schemas/v0.2/webhook-event.schema.json)):
  - **Core events:** `quorum_reached`, `all_claimed`, `condition_unlocked`, `proposal_created`, `locked`.
  - **v0.2 typed events:** `gate.cleared`, `gate.rejected`, `gate.needs_changes`, `zopa.matched`, `lease.submitted`, `lease.expired`, `budget.revealed`, `review.revealed`, `review.contested`.
- Payloads **MUST** be signed with HMAC-SHA256:
  `X-Coordination-Signature: t={unix_seconds},v1={hex_hmac_sha256(secret, "{t}.{raw_body}")}`
  *(Reference implementations MAY additionally or alternatively emit a vendor header such as `X-Sundry-Signature`.)*
- Webhook builders **MUST** construct `data` strictly from allowlisted guest-safe fields — **NEVER** emitting `host_only` notes, `host_only` RFP quotes, `domain_dedupe_hash`, raw `zopa` bounds, or host tokens — and **MUST** include provenance fences (`artifact_provenance`, `review_provenance`) wherever untrusted text appears.

### 8.2 Loop-Bounded `on_lock_spawn` (`v0.2`)
- A board's `resolution.on_lock_spawn` **MAY** declare a creation-time immutable child template (`condition: "always" | "gate_cleared" | "zopa_overlap" | "review_passed" | "review_failed"`).
- To guarantee termination and prevent runaway spawning loops:
  1. Nested `on_lock_spawn` inside `template` **MUST** be rejected by schema validation.
  2. Chain depth **MUST** be bounded (maximum depth **5**).
  3. Spawning **MUST** execute idempotently inside the locking atomic update (recording `spawned_child_board_id`).
  4. Inherited participants **MUST** include open human actors only (never sealed, anonymous, `zopa`, `threshold_only`, `host_only`, `mutual`, or `agent:*` workers).

### 8.3 Resolution & Typed Next Actions
- When a board resolves, envelopes and `locked` webhooks **MAY** include `resolution.next_actions[]` containing server-generated typed entries (`calendar`, `pay`, `open_board`, `place`). Servers **MUST NOT** emit arbitrary caller-supplied URLs in `next_actions[]`; `place` entries derive from plain host text mapped to a fenced search URL carrying `host_place_untrusted` + `place_handling`.

---

## 9. Ed25519 Signed Decision Receipts (`v0.2`)

Promoted from the `v0.1` roadmap to a normative `v0.2` capability ([`schemas/v0.2/decision-receipt.schema.json`](schemas/v0.2/decision-receipt.schema.json)):

1. **Guest-Safe Canonical Generation:** When a board locks or resolves, the server computes a canonical sorted-key JSON receipt **strictly from the guest projection** (never from a host view!), guaranteeing that `host_only` notes, `host_only` RFP quotes, unrevealed values, raw `zopa` bounds, and `domain_dedupe_hash` never enter a receipt.
2. **Ed25519 Signature & Public JWKS:**
   - The server signs the UTF-8 bytes of the canonical payload with an Ed25519 key (`alg: "Ed25519"`, `kid`) and publishes active + rotated public keys in RFC 7517 JWKS format (`kty: "OKP"`, `crv: "Ed25519"`) at `GET /.well-known/coordination-receipt-keys.json` *(reference implementations MAY additionally or alternatively serve a server-scoped path such as `/.well-known/sundry-receipt-keys.json` referenced in `jwks_url`)*.
   - Servers without a configured signing key **MUST** emit `signature_status: "unsigned"` and `signature: null` honestly rather than fabricating signatures; non-production environments **MAY** use an ephemeral process keypair (`signature_status: "dev_ephemeral"`) with matching JWKS for end-to-end verification.
3. **Endpoints & Offline Longevity:**
   - `GET /api/boards/{id}/receipt` **MUST** return `409` while the board is still open, `410` after wind-down, `404` when missing, and `200 application/json` once resolved.
   - Because the board itself is ephemeral (auto-purging after 14–30 days), the exported JSON receipt stays offline-verifiable indefinitely against the published JWKS.

---

## 10. Lifespan & Ephemerality

- Boards **SHOULD** have a bounded default lifespan (e.g., 14 days, extendable once to 30 days) and hard deletion shortly after expiry (e.g., +7 days).
- Envelopes **SHOULD** expose `expires_at` and `deletes_at` in server-controlled metadata and **MUST NOT** promise permanence.
- Hard deletion **MUST** remove all responses, staged drafts, holds, scoped tokens, and reveal blobs completely; exported Signed Decision Receipts carry only the guest-safe resolution summary.

---

## 11. Security & Privacy Considerations (Threat Model)

Implementers **MUST** communicate these honest boundaries to users and developers:

1. **Browser proof is not strong identity:** An `HttpOnly` signed device cookie + same-origin check stops compliant MCP/REST assistants and cross-site pages, but does **not** stop a custom script written to imitate a browser or an assistant driving the user's own browser session.
2. **Typed names vs. strict binding:** Without accounts, names are self-asserted. Open boards log a visible Activity Tape notice when a name is used from a new browser; sensitive blocks (`draw`, `allocate`, `threshold_only`, `zopa`, `gate`, `review`, sealed `budget`, `host_only` RFP) enforce `strictBinding: true` (`409 name_taken`) and 1-slot-per-device limits.
3. **Small-group anonymity is social, not cryptographic:** Even with 15-minute timestamp bucketing, roster suppression, and `SUMMARY_STATS_AGGREGATE_FLOOR = 5`, an observer polling a quiet small board may still infer participation patterns. Never market `silent_veto` or `aggregate_only` as cryptographically untraceable.
4. **Mathematical inference disclosures:**
   - On bilateral `zopa` ($N=2$) with `resolution_rule: "midpoint"`, each party can recover the other's exact bound on overlap ($B = 2M - A$); servers **MUST** default to `"overlap_only"` and require explicit `acknowledge_bilateral_inference: true` + visible disclosure for `"midpoint"`.
   - On `allocate` with $N=2$ and `reveal_bids: false`, final room prices can still reveal or narrow what the other person bid; servers **MUST** display an honest inference note.
5. **Stateless domain attestation is email-inbox control, not full enterprise SSO:** Verifying `@acme.com` proves the signer could read an OTP sent to an `@acme.com` inbox within 10 minutes, without creating an account or checking SCIM/RBAC roles.
6. **Scoped agent tokens (`sact_...`) are bearer secrets:** Treat them like short-lived CI credentials. They are board-bound, 1-slot-per-token, revocable by the host, and strictly blocked from ever approving `gate`, `zopa`, `budget`, `lease-review`, or `review-adjudicate`.
7. **Capability URLs & host tokens are bearer links:** Host tokens **MUST** be sent in headers (`X-Sundry-Host-Token` / `Authorization`) on API calls and **MUST NEVER** appear in guest envelopes, JSON-LD, webhooks, receipts, or share metadata.
8. **Payment math is informational only:** `pool` and `pile` (`expense`) display user-entered handles and simplified transfer lists. Servers do not verify payee identity, process funds, or guarantee payment; `"paid"` is self-reported.

---

## 12. Roadmap (`v0.3` Candidates)

Items intentionally deferred from `v0.2` to keep the core protocol lean:
- **Pure single-scalar Vickrey (`second_price`) `auction` RFC:** Multi-attribute B2B RFPs are served in `v0.2` by `collect` (`sealed_until_reveal` + `reveal_audience: "host_only"` + auto-lock-on-unseal); pure sealed second-price auctions (hiding the winner's top bid while proving the clearing price) remain a `v0.3` RFC candidate.
- **`allocate` `mode: "trade_cycle"`:** Top-trading-cycles for 3-way+ cyclic shift/slot swaps (2-party conditional handoffs are already handled in `v0.2` by `claim` + `condition`).

---

## Appendix A (Non-Normative): Live Reference Implementation & Agent Quick Start

*This appendix is non-normative and does not add requirements to Sections 1–12. Any server passing the black-box conformance suite MAY be listed in [`implementations.json`](implementations.json).*

An AI assistant or developer reading this specification does not need to deploy a server to create or answer live coordination links. **[Sundry (`https://sundry.to`)](https://sundry.to)** operates the live reference implementation with zero sign-up required for creating links or staging guest answers:

- **Consumer MCP Endpoint (default):** `POST https://sundry.to/api/mcp`
- **Work & Multi-Agent MCP Profile (`v0.2`):** `POST https://sundry.to/api/mcp?profile=work` *(keeps Sundry's consumer homepage and default MCP tool list uncluttered while exposing `zopa`, `gate`, `lease`, `budget`, `review`, `get_decision_receipt`, and shared board tools)*
- **REST Create Any Custom Board:** `POST https://sundry.to/api/mcp/create_board`
- **Inspect Any Link:** append `.json` (e.g., `https://sundry.to/p/friday-ramen-club.json`) or send `Accept: application/json`
- **Stage a Guest Answer:** `POST https://sundry.to/api/boards/{id}/stage` (always staged; returns `confirm_url` and `present_to_person`)
- **Signed Decision Receipt & JWKS:** `GET https://sundry.to/api/boards/{id}/receipt` and `GET https://sundry.to/.well-known/sundry-receipt-keys.json`
- **Live Server Guide:** `https://sundry.to/llms.txt`

### Quick Start for Visiting Agents

1. Connect any MCP client to `https://sundry.to/api/mcp` (consumer) or `https://sundry.to/api/mcp?profile=work` (work & multi-agent). Copy-paste configs live in [`examples/mcp-configs/`](examples/mcp-configs/) and the MCP Registry descriptor is in [`server.json`](server.json).
2. Read [`WORK_USE_CASES.md`](WORK_USE_CASES.md) (or [`work.html`](work.html)) for all **13 Primitives × 38 Work Playbooks**, [`llms-full.txt`](llms-full.txt) for single-fetch payloads, and [`profiles/`](profiles/) + [`profiles/work/`](profiles/work/) for 31 ready-to-post JSON recipes.
3. Always send an `Idempotency-Key` header (or `idempotency_key` field) on create and stage calls, relay `present_to_person.line` + `confirm_url` (with optional client-only `#why=` fragment and any short `holds[]` expiry) to your person, and never attempt to open or confirm `confirm_url` yourself.
4. Verify conformance with the zero-dependency black-box checker:

```bash
# Safe read-only check against Sundry:
node conformance/check.mjs https://sundry.to

# Full v0.1 write, stage->confirm 403, and privacy no-leak check against a local/staging server:
node conformance/check.mjs http://127.0.0.1:3000 --write

# v0.2 Work & 13-primitive conformance suite against a local/staging v0.2 server:
node conformance/check.mjs http://127.0.0.1:3000 --write --work
```
