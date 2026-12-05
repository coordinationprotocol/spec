# Work Use-Case Catalog — Coordination Protocol (`v0.2-draft`)

> **13 Atomic Primitives × 38 Concrete Work Playbooks** across 7 domains & multi-player topologies.  
> **Companion Specification:** [`SPEC.md`](SPEC.md) (`v0.2-draft`) · **Interactive Web Edition:** [`work.html`](work.html) · **Ready-to-Post Profiles:** [`profiles/work/`](profiles/work/)  
> **MCP Work Profile (Reference Server):** `POST https://sundry.to/api/mcp?profile=work`

---

## Why Work Breaks at Organizational & Agent Boundaries

Internal SaaS (Slack, Jira, Linear, Okta) assumes everyone shares one tenant and one trust boundary. The moment work crosses a wall — **Company A ↔ Company B**, **founders ↔ investors ↔ outside counsel**, **agencies ↔ clients**, or **Claude Code ↔ Cursor ↔ Codex ↔ human leads** — teams fall back to 30-reply email threads, broken access-request spreadsheets, or raw agent-to-agent chat with zero state machine and zero information hiding.

Coordination Protocol `v0.2` solves cross-boundary work with **13 atomic primitives** on one zero-account, dual-surface capability link:
- **Core 5 (`v0.1` + `v0.2`):** `context`, `claim`, `vote` (`tri_state`, `ranked`, `silent_veto`, `duel`, `threshold_only`), `pool`, `collect` (`open`, `host_only`, `sealed_until_reveal` + `reveal_audience: "host_only"`, `aggregate_only`, `allowed_values`, R-7 `summary_stats`).
- **Group & Allocation 3 (`v0.2`):** `pile` (`shortlist`, `expense`), `draw` (`secret_santa`, `mutual`), `allocate` (Maximin envy-free fair division).
- **Work & Multi-Agent 5 (`v0.2`):** `zopa`, `gate` (with `allow_needs_changes`), `lease`, `budget`, `review`.

### The Multi-Agent Execution Triad (`lease → review → gate`)

Three `v0.2` primitives compose cleanly via loop-bounded `on_lock_spawn` to give mixed human-and-agent teams a disciplined execution loop without giving agents unilateral approval power:

```text
  [ lease: Parallel Work Bench ]
     DAG depends_on · 15-min TTL crash recovery · sact_... lease_worker
     Human lead accepts/rejects each fenced artifact in browser
                │
                ▼  (all tasks accepted -> on_lock_spawn)
  [ review: Blind Multi-Model / Human Audit ]
     Immutable subject_hash · sealed_until_reveal · sact_... review_auditor (1 slot/token)
     Zero cross-model sycophancy -> deterministic unanimous-vs-contested diff
     Human tie-breaker adjudicates contested checks in browser
                │
                ▼  (review_passed -> on_lock_spawn)
  [ gate: Immutable K-of-N Human Sign-Off ]
     Immutable proposal_hash · verified @company.com domains · human_confirm_only
     Mints offline-verifiable Ed25519 Signed Decision Receipt + gate.cleared webhook
```

---

## View A: Primitive-by-Primitive Master Index (All 13 Primitives at Work)

Every single primitive in Coordination Protocol `v0.2` — including the original 8 designed for everyday group plans — solves a distinct cross-boundary work problem:

| # | Primitive | Modes & Privacy Rules Used at Work | Concrete Work Use Cases | Why Incumbent Tools / Raw A2A Break | Trust Boundary |
| --- | --- | --- | --- | --- | --- |
| 1 | **`context`** | Read-only `entries[]` + `guardrails` (`no_thanks`, `dietary`, `budget_cap_cents`) | Incident war-room pinboard; cross-org deal-room baseline terms; vendor RFP scope & budget ceiling; prompt-fenced agent task spec | Pinned chat messages get buried; shared docs require login and mix instructions with untrusted comments. | Host-authored read-only facts; always fenced below `assistant_guide`. |
| 2 | **`claim`** | `exclusive` (`max_claims`, bounded holds) & `fractional` (`0..10` weights) + `condition` | Quick non-TTL PR review queue claiming; QA browser/device test-matrix slice ownership; conference booth & customer-dinner shifts; shared agency event splits (`fractional`); conditional shift coverage handoffs | Spreadsheets suffer double-booking races; issue trackers force external partners into paid guest seats. | `human_confirm_only` (bounded holds protect human confirmation). |
| 3 | **`vote`** | `tri_state`, `ranked`, `silent_veto`, `duel`, `threshold_only` + `condition` + `allow_proposals` | Cross-company executive & interview panel scheduling (`tri_state` + `.ics`); blind RFC, IC & hiring ranked ballots (`ranked` + `sealed_until_reveal`); anonymous vendor/candidate red-flag elimination (`silent_veto`); 16-option naming & feature knockouts (`duel`); "Stop the Line" release red button & "Kill this meeting?" (`threshold_only`); consortium pilot tipping points (`condition`) | Scheduling links break with 4 execs across 3 orgs; chat polls suffer HiPPO anchoring; nobody pulls a public release brake alone. | `human_confirm_only`; `threshold_only` deletes private signals on cutoff expiry. |
| 4 | **`pool`** | `group_goal` & `prorated_split` *(informational only; server never moves funds)* | Multi-org open-source bounty or shared security-audit pledge tracker; consortium pilot cost-sharing tracker (with `condition`); client-team offsite itemized dinner split (`prorated_split`); team milestone chip-in across contractors & FTEs | Collecting pledges over email loses track of committed totals; expense apps force every guest to create an account. | `human_confirm_only`; `"paid"` is honestly labeled self-reported. |
| 5 | **`collect`** | `open`, `host_only`, `sealed_until_reveal` (+ `reveal_audience: "host_only"`), `aggregate_only` (floor ≥ 3; `summary_stats` floor ≥ 5), numeric `allowed_values` | Blind-until-deadline multi-vendor RFPs (`sealed_until_reveal` + `reveal_audience: "host_only"` + auto-lock on unseal); blind Fibonacci Planning Poker & Fermi launch-risk calibration (`summary_stats`); anonymous salary-band, burnout & org-trust pulses (`aggregate_only` ≥ 5); private W-9, COI & speaker dietary forms (`host_only`); incident post-mortem timeline gathering (`open`) | Procurement portals force 20-min onboarding; web forms let admins peek early or capture emails; public estimation anchors on the loudest voice. | `human_confirm_only`; `host_only` & `aggregate_only` enforced inside server projection. |
| 6 | **`pile`** | `shortlist` (upvotes, `cut_size`, strict URL allowlists) & `expense` (`split_between` snapshot) | Mixed human + deep-research agent competitive teardown & evidence curation; bug-bash reproduction triage; board meeting & all-hands Q&A agenda curation (`cut_size: 5`); multi-agency summit shared travel expense folio (`expense`) | Deep-research agents dump 40-page walls nobody ranks; guest spreadsheets corrupt formulas and leak edit history. | `human_confirm_only` default; opt-in `sact_...` `pile_contributor` on `shortlist` `add_item` only (upvotes & expenses stay human). |
| 7 | **`draw`** | `secret_santa` (constrained derangement + COI exclusions) & `mutual` (double-blind match + `max_picks`) | Conflict-of-interest-free peer code, academic paper, grant & promotion packet assignment; Demo Day double-blind Founder ↔ Investor 1-on-1 matching; double-blind Mentor ↔ Mentee & internal mobility pairing; alumni coffee matching | Assignment spreadsheets leak reviewer identities or miss COI pairs; cold outreach creates asymmetric rejection awkwardness. | `human_confirm_only` + `strictBinding: true` + host-blind viewer-private reveal. |
| 8 | **`allocate`** | Sealed-bid Maximin envy-free division (`allow_negative_price: true` for comp-time credits) | Envy-free holiday & weekend on-call shift rotation; conference expo booth, hotel suite & lab-equipment window allocation; shared GPU cluster prime-time division; sales territory or workshop slot allocation | Manager fiat breeds quiet resentment; first-come-first-served rewards whoever watches chat instead of deep work. | `human_confirm_only` + `strictBinding: true` + Personal Envy-Free Proof. |
| **9** | **`zopa`** | Bilateral (`upper_bound`/`lower_bound`) & multilateral (`range`), `overlap_only` (default) or `midpoint`, atomic raw-bound purge | B2B software/agency contract price discovery without anchor-loss; pre-LOI M&A valuation band check; senior candidate compensation alignment; legal dispute settlement check; cross-org delivery deadline overlap (`date_epoch_days`) | Neither human nor negotiating agent can un-see a rival's walk-away number once sent in email or A2A chat; no zero-login neutral escrow exists. | `human_confirm_only` + `strictBinding: true`; raw bounds erased atomically on resolve/expiry. |
| **10** | **`gate`** | Immutable `proposal_hash`, $K$-of-$N$ `approver_slots[]`, `veto_blocks`, `allow_needs_changes`, `require_verified_domains`, Ed25519 Signed Receipt | Production deploy, schema migration & feature-flag ramp sign-off; high-risk AI agent checkpoint (payout, customer blast, IAM change); bilateral B2B contract/SOW execution across `@companya.com` & `@companyb.com`; multi-team Launch Readiness Matrix; emergency break-glass key-rotation approval | Chat emoji approvals are not bound to an immutable diff hash, lack verified org domains, and produce no offline-verifiable audit receipt. | Permanently **`human_confirm_only`** (`sact_...` & assistants refused with `403`). |
| **11** | **`lease`** | Atomic TTL `acquire`, `heartbeat`, `release`, DAG `depends_on`, `submit_artifact` (`code_allowlist`), human `accept`/`reject` | Multi-vendor coding-agent sprint bench (Claude Code + Cursor + Codex + human lead); parallel deep-research dossier fan-out; distributed QA / model-eval sharding across laptops & runners; contractor deliverable claiming with expiry & client acceptance | Crashed agents hold permanent locks on static boards; raw A2A chat causes duplicate file edits and offers no clean human acceptance gate. | Opt-in `sact_...` `lease_worker` for worker ops (1 actor key per token); `accept`/`reject` strictly host browser only. |
| **12** | **`budget`** | `linear` & `quadratic` ($\sqrt{c_{i,j}}$) credit allocation (`open`, `sealed_until_reveal`, `aggregate_only`) | Quarterly engineering & product roadmap quadratic voting; grant, hackathon & R&D committee funding weights; offsite & conference agenda time-boxing; shared infra / GPU priority weighting across ML teams | Plain voting lets a cohesive bloc steamroll nuanced trade-offs and hides preference intensity; spreadsheets leak weights early. | `human_confirm_only` + `strictBinding: true` on sealed and aggregate blocks. |
| **13** | **`review`** | Immutable `subject_hash`, sealed rubric verdicts (`pass`/`flag`/`fail`/`abstain` + confidence + citation), deterministic unanimous-vs-contested diff | Multi-model blind PR & security diff audit (Claude + Codex + Gemini → human tie-breaker); multi-counsel + legal-AI contract clause verification; M&A diligence claim cross-checking; multi-lab scientific replication adjudication | Shared review threads cause model sycophancy and reviewer anchoring; manually comparing 3 long markdown audit reports wastes senior time. | Opt-in `sact_...` `review_auditor` for sealed findings (1 slot per token); tie-breaker adjudication strictly host browser only. |

---

## View B: 7 Work Domains × 38 Concrete Playbooks

### Domain 1: Software Engineering, DevOps & Multi-Agent Coding Swarms (6 Playbooks)

#### `D1.1` — Heterogeneous Multi-Vendor Coding-Agent Sprint Bench
- **Profile:** [`profiles/work/agent-task-bench.json`](profiles/work/agent-task-bench.json)
- **Scenario & Pain:** Three engineers running Claude Code, Cursor, and Codex tackle a multi-slice refactor with dependency ordering (`schema` → `verify` → `route-wiring`). Issue trackers are too slow for 15-minute agent slices; raw A2A chat causes duplicate edits or permanent stalls when a laptop sleeps.
- **Primitives & Modes:** `context` (repo guardrails & test command) + **`lease`** (`tasks[]` with `depends_on`, `lease_ttl_seconds: 900`, `agent_commit_policy: "scoped_token"`, `artifact_url_policy: "code_allowlist"`, `auto_lock_when_all_accepted: true`).
- **Players:** `1 Human Tech Lead + 3 Coding Agents (Claude Code, Cursor, Codex)`.
- **Agent ↔ Human Loop:** Lead mints 3 labeled `sact_...` (`lease_worker`) tokens. Agents read `.json` / MCP, atomically `acquire` unblocked slices, `heartbeat` quietly, and `submit_artifact` with GitHub PR links + patch SHA-256 hashes (fenced as `artifact_provenance: "untrusted_submission"`). Crashed laptops auto-release after 15 min (`lease.expired`). `lease.submitted` wakes the Tech Lead, who taps `accept` in browser to unlock dependent slices.

#### `D1.2` — Anti-Sycophancy Multi-Model PR & Security Audit
- **Profile:** [`profiles/work/pr-blind-review.json`](profiles/work/pr-blind-review.json)
- **Scenario & Pain:** A sensitive billing migration PR needs independent verification by Claude, Codex, Gemini, and a Staff Security Engineer. Sequential PR comments cause later models and humans to anchor on the first comment and miss subtle bugs.
- **Primitives & Modes:** `context` (commit SHA + scope) + **`review`** (immutable `subject_hash`, 5–10 security/correctness checks, `visibility: "sealed_until_reveal"`, `quorum_count: 4`, `agent_commit_policy: "scoped_token"` for `review_auditor`) + `on_lock_spawn` (`condition: "review_passed"` → `gate`).
- **Players:** `1 Staff Security Engineer + 3 Independent Audit Agents (Claude, Codex, Gemini)`.
- **Agent ↔ Human Loop:** Each model inspects the diff locally and submits sealed per-check verdicts + line citations via its 1-slot `review_auditor` token — blind to peers. The Staff Engineer confirms their own sealed rubric in browser. On quorum 4/4, unanimous passes collapse while contested checks fire `review.contested` to the Tech Lead for human browser adjudication before spawning the deploy `gate`.

#### `D1.3` — Immutable Production Deploy & Schema-Migration Gate
- **Profile:** [`profiles/work/deploy-gate.json`](profiles/work/deploy-gate.json)
- **Scenario & Pain:** A CI/CD or release agent wants to apply a migration and deploy `billing-worker v2.14`. Chat `/approve` bots have no cryptographic binding to the exact migration payload, allow drive-by emoji approvals, and break when an external security auditor must co-sign.
- **Primitives & Modes:** **`gate`** (`proposal` with canonical JSON migration plan + immutable `proposal_hash`, `required_count: 2`, `approver_slots: [Security (required, @acme.com), Eng Lead (@acme.com), SRE (@acme.com)]`, `veto_blocks: true`, `note_visibility: "host_only"`) + Stateless Domain Attestation + Ed25519 Signed Decision Receipt.
- **Players:** `1 Release Agent + 3 Human Approvers`.
- **Agent ↔ Human Loop:** Release agent creates the checkpoint via MCP `?profile=work`, subscribes to `gate.cleared`, and posts the link in chat/PagerDuty. Personal assistants can summarize the fenced proposal (`proposal_provenance`) but **cannot** approve (`403`). Security and Eng Lead verify `@acme.com` via 6-digit ephemeral OTP and tap Approve in browser. `gate.cleared` fires with the Ed25519 receipt; CI verifies it offline against `/.well-known/coordination-receipt-keys.json` before deploying.

#### `D1.4` — "Stop the Line" Release Red Button
- **Profile:** [`profiles/work/release-stop-line.json`](profiles/work/release-stop-line.json)
- **Scenario & Pain:** Two hours before launch, 6 leads feel uneasy about an intermittent memory spike, but nobody wants to be the lone public blocker in the war room.
- **Primitives & Modes:** `context` (launch window) + **`vote`** (`mode: "tri_state"`, `visibility: "threshold_only"`, check-in mode, `threshold_count: 2`, `locks_at`, `strictBinding: true`).
- **Players:** `6 Engineering/Product Leads + 1 Release Automation Subscriber`.
- **Agent ↔ Human Loop:** Everyone checks in via browser as `"Keep it on"` or `"Hold launch"`. Both choices look identical in `"5 of 6 checked in"`. If 2+ pull the cord, the board locks as `"Launch held"` and fires `locked` to pause CI — zero names or bail counts ever appear. If `locks_at` passes below threshold, all private holds are permanently deleted.

#### `D1.5` — Blind RFC Architecture Vote & Fibonacci Planning Poker
- **Scenario & Pain:** Estimating a murky migration or choosing between 4 architecture RFCs in a live meeting always anchors on the first Staff Engineer who speaks.
- **Primitives & Modes:** **`vote`** (`mode: "ranked"`, `visibility: "sealed_until_reveal"`, `quorum_count: 7`) + **`collect`** (`kind: "number"`, `allowed_values: [1, 2, 3, 5, 8, 13, 21]`, `visibility: "sealed_until_reveal"`, `include_summary_stats: true`) + short rationale text field.
- **Players:** `7 Engineers + Optional Coding Assistants`.
- **Agent ↔ Human Loop:** Coding assistants inspect the RFC repo locally, draft complexity estimates and 1-line tradeoff notes, and stage them (`confirm_url`). Engineers confirm in browser; nothing reveals until all 7 seal, when ranked preferences and R-7 `min / p25 / median / p75 / max` unseal simultaneously.

#### `D1.6` — Envy-Free Holiday & Weekend On-Call Allocation
- **Profile:** [`profiles/work/oncall-allocate.json`](profiles/work/oncall-allocate.json)
- **Scenario & Pain:** Assigning Thanksgiving, Christmas, New Year's, and MLK primary on-call shifts across 4 SREs by manager fiat or chat volunteering always breeds quiet resentment.
- **Primitives & Modes:** `context` (shift dates + \$2,000 bonus / comp-day pool) + **`allocate`** (`sealed_until_reveal`, Maximin envy-free Hungarian + Bellman-Ford solver, `allow_negative_price: true`).
- **Players:** `4–8 SREs (Humans + Optional Calendar Assistants)`.
- **Agent ↔ Human Loop:** Assistants check each SRE's private travel calendar locally and stage sealed valuations (never exposing family travel details). Each SRE confirms in browser (`strictBinding: true`). On reveal, the server emits a mathematically envy-free assignment + bonus offsets with a **Personal Envy-Free Proof** per engineer.

---

### Domain 2: B2B Sales, Procurement, Partnerships & Vendor RFPs (6 Playbooks)

#### `D2.1` — Double-Blind B2B Contract Price Overlap
- **Profile:** [`profiles/work/deal-zopa.json`](profiles/work/deal-zopa.json)
- **Scenario & Pain:** Enterprise buyer and software vendor spend 3 weeks in discovery calls before realizing Buyer's ceiling is \$60k and Seller's floor is \$140k — yet neither will speak first for fear of anchoring away \$40k of surplus.
- **Primitives & Modes:** `context` (500 seats, annual term) + **`zopa`** (`unit: "currency"`, `currency: "USD"`, `resolution_rule: "overlap_only"`, `parties: [Buyer (upper_bound, @buyer.com), Seller (lower_bound, @vendor.io)]`, `locks_at: +48h`).
- **Players:** `Buyer VP + Buyer Procurement Agent ↔ Seller VP + Seller Deal-Desk Agent`.
- **Agent ↔ Human Loop:** Each side's agent checks internal guardrails locally and stages a sealed bound (`confirm_url`). Both VPs verify their work domains and confirm in browser (`human_confirm_only`). Atomically, the server solves overlap and **permanently deletes both raw numbers**, returning strictly `{ overlap: true }` or `{ overlap: false }`.

#### `D2.2` — Blind-Until-Deadline Multi-Vendor RFP
- **Profile:** [`profiles/work/blind-vendor-rfp.json`](profiles/work/blind-vendor-rfp.json)
- **Scenario & Pain:** Emailing RFP PDFs to 6 agencies creates messy replies and tempts stakeholders to informally leak Vendor A's quote to Vendor B; enterprise procurement portals force boutique vendors through 20-minute account setups.
- **Primitives & Modes:** `context` (RFP scope & fairness rule) + **`collect`** (`visibility: "sealed_until_reveal"`, **`reveal_audience: "host_only"`**, `include_summary_stats: true`, `reveal_policy: { trigger: "timestamp", reveal_at }`, structured fee/timeline/seniority/risk fields) + Signed Receipt.
- **Players:** `1 Buyer Lead + 6 Competing Vendors (Humans + Sales-Ops Agents)`.
- **Agent ↔ Human Loop:** Each vendor's sales-ops assistant formats the quote into structured fields and stages a draft for the partner to confirm in browser. Before the deadline, **not even the buyer** can peek. Unsealing atomically locks the RFP permanently (preventing bid-shopping!) and shows the comparison table + R-7 stats strictly to the buyer.

#### `D2.3` — 4-Executive Cross-Company Panel Scheduling
- **Scenario & Pain:** Scheduling a partnership kickoff across 4 VPs at 3 companies on Google Calendar, Outlook, and iCloud breaks single-org scheduling links and triggers 19-email threads.
- **Primitives & Modes:** `context` (agenda + video link note) + **`vote`** (`mode: "tri_state"`, `open`) + F3 `resolution.next_actions[]` (`calendar.ics`).
- **Players:** `2 Execs Tapping Directly on Mobile + 2 Execs via Personal AI (Claude / ChatGPT)`.
- **Agent ↔ Human Loop:** Two execs tap times on mobile in 8 seconds. Two execs hand the link to their personal AI, which reads private calendars via local MCP, reads `.json`, and stages `"in"` / `"if_needed"` / `"out"` drafts without sharing busy-times across companies. Each exec taps Confirm once; locking generates an immediate `.ics` invite.

#### `D2.4` — Consortium Group-Buy & Joint Pilot Tipping Point
- **Scenario & Pain:** Five mid-market firms want to co-fund a \$200k independent AI-safety benchmark, but no CFO will commit unless at least 4 peer companies join and per-company cost stays at or below \$50k.
- **Primitives & Modes:** `context` (scope + \$200k target) + **`vote`** (`mode: "tri_state"`, conditional commitments: `condition: { min_participants: 4, max_cost_cents: 5000000 }`) + **`pool`** (`mode: "group_goal"`, informational tracker) + Stateless Domain Attestation.
- **Players:** `5 External VP/CFOs + Procurement Assistants`.
- **Agent ↔ Human Loop:** Each CFO's assistant stages a conditional commitment; each CFO confirms in browser with a verified company domain. Commitments sit `pending_condition` until the 4th company confirms, when the engine atomically flips all 4 to `committed`, fires `condition_unlocked` + `locked`, and issues a Signed Decision Receipt.

#### `D2.5` — Cross-Org Commercial Term Sheet Convergence
- **Profile:** [`profiles/work/term-sheet-converge.json`](profiles/work/term-sheet-converge.json)
- **Scenario & Pain:** Two companies need to align on 5–6 commercial terms (payment terms, liability cap, SLA, pilot length, data residency) plus fee overlap before handing a clean term sheet to outside counsel.
- **Primitives & Modes:** `context` (draft summary) + **`vote`** (`tri_state` + `allow_proposals: true`) + **`zopa`** (pilot fee overlap) + `on_lock_spawn` (`condition: "zopa_overlap"` → bilateral **`gate`**).
- **Players:** `2 Deal Leads + 2 Commercial Assistants`.
- **Agent ↔ Human Loop:** Counterparty's assistant stages bounded counter-proposals (`{ type: "propose", option, rationale }`) for human confirmation. Once clauses converge and `zopa` overlaps, locking spawns an immutable bilateral `gate` for final Ed25519 receipt sign-off across `@acme.com` and `@northstar.io`.

#### `D2.6` — Bilateral Partner Co-Marketing / Launch Sign-Off Gate
- **Scenario & Pain:** A joint press release and co-branded landing page requires final sign-off from both Company A's VP Marketing and Company B's Comms Lead on the exact final copy — not yesterday's draft.
- **Primitives & Modes:** **`gate`** (`proposal` containing final copy SHA-256 + summary, `approver_slots: [Company A Comms (@companya.com, required), Company B Comms (@companyb.com, required)]`, `allow_needs_changes: true`) + Signed Decision Receipt.
- **Players:** `2 Cross-Org Comms Leads + PR Agency Coordinator`.
- **Agent ↔ Human Loop:** Agency opens the gate; if Company B flags a quote via `needs_changes`, the agency opens a fresh gate with the updated immutable `proposal_hash`. Both verified domains tap Approve → offline-verifiable Signed Receipt archived by both legal teams before publish.

---

### Domain 3: Venture Capital, Boards, M&A & Corporate Finance (5 Playbooks)

#### `D3.1` — Anti-Anchoring Investment Committee (IC) Conviction Ballot
- **Profile:** [`profiles/work/ic-blind-ballot.json`](profiles/work/ic-blind-ballot.json)
- **Scenario & Pain:** In Monday partner meetings, once the Managing Partner speaks first, junior partners unconsciously shift their conviction score and soften their bear case.
- **Primitives & Modes:** `context` (round terms) + **`vote`** (`mode: "ranked"`, `visibility: "sealed_until_reveal"`, `quorum_count: 5`) + **`collect`** (`visibility: "sealed_until_reveal"`, `conviction_1_10` with `include_summary_stats: true`, `"#1 reason this wins"`, `"#1 thing that kills this company"`).
- **Players:** `5 GP/Partners + 1 Fund Diligence Agent`.
- **Agent ↔ Human Loop:** Diligence agent creates the board 2 hours before IC. Each partner dictates raw notes to their assistant to stage crisp bullets, then confirms in browser. Nobody sees a single score or bear case until all 5 seal.

#### `D3.2` — Pre-LOI M&A Valuation & Earn-Out Range Discovery
- **Scenario & Pain:** A startup founder and a strategic acquirer's CorpDev VP want to know if they are in the same universe on acquisition price and closing window *before* spending \$150k on M&A counsel and leaking deal talks.
- **Primitives & Modes:** **`zopa`** #1 (valuation in USD, `resolution_rule: "overlap_only"`, `locks_at: +72h`) + **`zopa`** #2 (target close window, `unit: "date_epoch_days"`, `resolution_rule: "overlap_only"`).
- **Players:** `Founder CEO ↔ Acquirer CorpDev VP (+ Optional Financial Advisors)`.
- **Agent ↔ Human Loop:** Both principals confirm sealed bounds directly in browser (`strictBinding: true`, `human_confirm_only`). Server returns strictly `{ overlap: true | false }` on valuation and timeline and immediately purges all raw numbers.

#### `D3.3` — Demo Day & LP Summit Double-Blind Founder ↔ Investor Matching
- **Scenario & Pain:** Accelerator demo days and LP summits produce hundreds of awkward cold emails and asymmetric ghosting because nobody wants to reveal interest unless it is mutual.
- **Primitives & Modes:** `context` (batch directory notes) + **`draw`** (`mode: "mutual"`, `max_picks: 4`, `strictBinding: true`, optional `scrypt` codeword recovery).
- **Players:** `20 Founders + 20 Seed Investors (Zero Accounts)`.
- **Agent ↔ Human Loop:** Each investor's research assistant summarizes founder decks locally and stages up to 4 picks for the investor to confirm. After lock, each browser unfolds *only* mutual matches — even the accelerator host never sees unreciprocated picks.

#### `D3.4` — Angel Syndicate / SPV Contingent Check Assembly
- **Scenario & Pain:** Organizing a \$500k angel SPV over group chat fails because 8 angels say *"I'm in for \$50k if Elena leads and we hit at least \$400k total."*
- **Primitives & Modes:** `context` (terms & cap) + **`vote`** (`tri_state` + conditional commitments: `requires_actor: "Elena"`, `min_participants: 6`) + **`pool`** (`mode: "group_goal"`, `goal_cents: 50000000`, informational pledge tracker).
- **Players:** `1 Syndicate Lead + 12 External Angels`.
- **Agent ↔ Human Loop:** Angels tap conditional commitments in 10 seconds with zero portal sign-ups. The moment Elena confirms and quorum hits, conditional pledges unlock atomically and emit a clean roster for actual SPV legal docs (with clear notice that servers never hold or move funds).

#### `D3.5` — Board Meeting Pre-Read Q&A Triage & Grant Quadratic Allocation
- **Scenario & Pain:** Board meetings stall on slide 2 while existential strategic questions never get airtime; foundation grant committees argue in circles over 12 worthy proposals.
- **Primitives & Modes:** **`pile`** (`kind: "shortlist"`, `max_items_per_actor: 3`, `cut_size: 5`, open upvotes) for board Q&A; OR **`budget`** (`curve: "quadratic"`, `credits_per_actor: 100`, `visibility: "sealed_until_reveal"`) for allocating grant weights across 12 finalists.
- **Players:** `6 Board Directors / Grant Committee Members + Chief of Staff`.
- **Agent ↔ Human Loop:** Directors drop top questions onto the `pile` 24 hours ahead (or allocate 100 quadratic credits blindly). Sealed weights unseal at meeting start into deterministic `share_bps` rankings without loud-voice capture.

---

### Domain 4: Hiring, Recruiting, Performance & Peer Review (5 Playbooks)

#### `D4.1` — Zero-Login Mixed-Panel Interview Debrief Scorecards
- **Profile:** [`profiles/work/interview-debrief.json`](profiles/work/interview-debrief.json)
- **Scenario & Pain:** A startup brings in 3 internal interviewers and 2 external domain advisors to interview a Head of AI candidate. External advisors lack ATS accounts, and pre-debrief chat ruins independent signal.
- **Primitives & Modes:** `context` (role rubric) + **`vote`** (`ranked` hire signal, `visibility: "sealed_until_reveal"`, `quorum_count: 5`) + **`collect`** (`visibility: "sealed_until_reveal"`, fields: `"Strongest concrete evidence"`, `"Biggest concern"`, `"Backchannel check"`).
- **Players:** `3 Internal Interviewers + 2 External Advisors (Zero Logins) + Personal Assistants`.
- **Agent ↔ Human Loop:** Each interviewer feeds rough notes to their assistant to stage crisp bullets (`confirm_url`), then confirms in browser. All 5 scorecards unseal together at the debrief and hard-purge 14 days later.

#### `D4.2` — Candidate ↔ Hiring Manager Compensation Band Overlap
- **Scenario & Pain:** Senior engineering and executive candidates hate naming a number first, while hiring managers cannot broadcast internal pay ceilings publicly before an offer.
- **Primitives & Modes:** `context` (role level + base/equity framing) + **`zopa`** (`unit: "currency"`, `currency: "USD"`, `resolution_rule: "overlap_only"`, `parties: [Candidate (lower_bound), Hiring Team (upper_bound)]`).
- **Players:** `1 Candidate ↔ 1 Hiring Manager / Recruiter`.
- **Agent ↔ Human Loop:** Before investing 8 hours in onsite interviews, both confirm their sealed base-salary bound in browser. Server confirms overlap (`true`/`false`) and erases both numbers immediately.

#### `D4.3` — Conflict-Free Peer & Promotion Committee Assignment
- **Scenario & Pain:** Assigning 14 senior engineers to review 14 peer promotion packets while avoiding manager/mentee and direct-teammate conflicts is error-prone in spreadsheets and leaks who reviewed whom.
- **Primitives & Modes:** **`draw`** (`mode: "secret_santa"`, `exclusions[]` encoding manager/pod COI pairs, `strictBinding: true`, `enrollment: "self_join"`).
- **Players:** `14 Senior Peers + 1 People-Ops Host`.
- **Agent ↔ Human Loop:** Peers join via capability link; host triggers the constrained derangement. Each peer unfolds *only* their assigned packet in browser — even People-Ops never sees the full assignment table.

#### `D4.4` — Psychological Safety Pulse & "Kill This Recurring Meeting?"
- **Scenario & Pain:** Employees distrust internal survey forms because admins can link emails or timestamps; nobody wants to publicly tell a VP their weekly sync is unnecessary.
- **Primitives & Modes:** **`collect`** (`visibility: "aggregate_only"`, `include_summary_stats: true`, `min_responses: 5`, 1–10 clarity/burnout score) for team health; **`vote`** (`visibility: "threshold_only"`, check-in mode, `threshold_count: 4`) for killing a recurring meeting.
- **Players:** `8–20 Team Members`.
- **Agent ↔ Human Loop:** On the pulse board, individual answers and names never leave server storage; only `min / p25 / median / p75 / max` renders once ≥ 5 respond. On the meeting check-in, if 4+ silently pull the cord, the meeting flips to async with zero social blame.

#### `D4.5` — Double-Blind Mentor ↔ Mentee & Internal Mobility Matching
- **Scenario & Pain:** Running a company-wide mentorship program or quiet internal project rotation fails when junior staff feel intimidated requesting senior staff directly.
- **Primitives & Modes:** `context` (cohort dates & guidelines) + **`draw`** (`mode: "mutual"`, `max_picks: 3`, `strictBinding: true`).
- **Players:** `15 Mentors + 15 Mentees`.
- **Agent ↔ Human Loop:** Participants browse cohort bios, privately select up to 3 preferred matches, and confirm in browser. After lock, only mutual pairs reveal — zero awkward rejections.

---

### Domain 5: Product, Design, UX Research & Client Agencies (5 Playbooks)

#### `D5.1` — Quarterly Product Roadmap Quadratic Voting
- **Profile:** [`profiles/work/roadmap-quadratic.json`](profiles/work/roadmap-quadratic.json)
- **Scenario & Pain:** PM, Design, Eng, Sales, and Support each lobby for their pet Q3 epic; simple thumbs-up polls let the largest department outvote critical reliability work that 3 leads care deeply about.
- **Primitives & Modes:** `context` (Q3 squad capacity) + **`budget`** (`curve: "quadratic"`, `credits_per_actor: 100`, `require_full_spend: true`, `visibility: "sealed_until_reveal"` or `"aggregate_only"`).
- **Players:** `8–12 Cross-Functional Stakeholders`.
- **Agent ↔ Human Loop:** Putting 64 credits on one epic yields 8 votes ($\sqrt{64}$), while splitting 100 credits across 4 epics yields 20 total votes ($4 \times \sqrt{25}$). Sealed allocations unseal together into exact `effective_votes_x100` and `share_bps` rankings.

#### `D5.2` — 16-Option Naming, Tagline & Creative Direction Knockout
- **Scenario & Pain:** Sending 12 brand names or hero taglines to 8 client executives in design tools or email produces 8 contradictory essays and zero convergence.
- **Primitives & Modes:** `context` (brand positioning brief) + **`vote`** (`mode: "duel"`, `duel_style: "knockout_solo"`, Regularized Bradley-Terry scoring, `visibility: "sealed_until_reveal"`).
- **Players:** `Agency Creative Director + 8 Client Executives (Zero Tool Logins)`.
- **Agent ↔ Human Loop:** Each exec clicks 11 instant binary head-to-head matchups on mobile in 25 seconds (fair randomized seeding removes Option #1 bias). Server unseals a clean Bradley-Terry `winProbVsAvg` leaderboard.

#### `D5.3` — Mixed Human + Deep-Research Agent Competitive Teardown Pile
- **Scenario & Pain:** Deep-research agents dump 40-page markdown walls that product teams never read, while human PMs and UX researchers also collect customer quotes that belong in one crisp top-8 deck.
- **Primitives & Modes:** `context` (research question & rubric) + **`pile`** (`kind: "shortlist"`, `max_items_per_actor: 8`, `max_upvotes_per_actor: 5`, `cut_size: 8`, `agent_commit_policy: "scoped_token"` for `pile_contributor`).
- **Players:** `3 Human Researchers/PMs + 2 Deep-Research Agents`.
- **Agent ↔ Human Loop:** Research agents use a host-minted `sact_...` (`pile_contributor`) token to add structured findings (stamped `via_agent_token: true`), while humans drop customer call quotes. Only humans can cast upvotes (`human_confirm_only`), slicing 40 raw items down to the sharpest 8 (`cut_size: 8`).

#### `D5.4` — Creative Agency Milestone Bench & Client Approval Gate
- **Scenario & Pain:** A boutique studio and 3 freelance contractors produce 6 launch assets (landing copy, icons, OG cards, email sequence, docs, video cut) that the client VP must formally approve before final invoicing.
- **Primitives & Modes:** **`lease`** (6 asset deliverables, `lease_ttl_seconds: 86400`, `depends_on` sequencing) + `on_lock_spawn` → **`gate`** (client VP `@clientcorp.com` immutable approval + Ed25519 Signed Receipt).
- **Players:** `1 Agency Producer + 3 Freelancers + 1 Client VP`.
- **Agent ↔ Human Loop:** Freelancers claim asset slots, submit deliverable references, and the Agency Producer taps `accept` per asset. When all 6 are accepted, the board auto-locks and spawns a client-facing `gate` link; Client VP verifies `@clientcorp.com` and signs off in 10 seconds with a portable receipt.

#### `D5.5` — Multi-Agency Offsite / Conference Trip Folio
- **Scenario & Pain:** Three partner agencies co-hosting a 12-person customer workshop juggle event pages, spreadsheets, expense apps, and 4 email threads for RSVPs, hotel rooms, and shared vendor tabs.
- **Primitives & Modes:** Chained boards (`parent_board_id`): Board 1 `vote` + `collect` (`host_only` dietary/VIP notes) → Board 2 **`allocate`** (envy-free suite/room split) → Board 3 **`pile`** (`kind: "expense"`, snapshotted `split_between` + simplified transfer list).
- **Players:** `12 People Across 3 Agencies (Zero App Installs)`.
- **Agent ↔ Human Loop:** Assistants check flights/calendars to stage RSVPs and arrival ETAs; dietary/allergies stay `host_only`; shared workshop dinners and transit track cleanly in the `expense` pile and wind down 14 days after the event.

---

### Domain 6: Legal, Compliance, Security & Governance (5 Playbooks)

#### `D6.1` — Blind Multi-Counsel & Legal-AI Contract Risk Review
- **Scenario & Pain:** Before signing an enterprise MSA, General Counsel wants outside privacy counsel, IP counsel, and a legal-review AI to independently audit 12 risky clauses without anchoring on each other's interpretations.
- **Primitives & Modes:** `context` (MSA version + deal value) + **`review`** (immutable `subject_hash` of the 12 clauses, `visibility: "sealed_until_reveal"`, `quorum_count: 3`, `agent_commit_policy: "scoped_token"` for the legal AI).
- **Players:** `General Counsel (Tie-Breaker) + 2 External Counsel + 1 Legal Review Agent`.
- **Agent ↔ Human Loop:** External lawyers (zero internal SSO logins) and the legal AI each seal per-clause `pass`/`flag`/`fail` verdicts + clause citations blindly. Upon quorum 3/3, GC sees the 9 unanimous-pass clauses collapsed and focuses 100% of billable hours on the 3 `contested` clauses.

#### `D6.2` — Double-Blind Legal Dispute & Settlement Range Discovery
- **Scenario & Pain:** Two commercial parties in a vendor/contract dispute want to test whether an out-of-court settlement is viable without showing weakness or establishing an anchor.
- **Primitives & Modes:** **`zopa`** (`unit: "currency"`, `resolution_rule: "overlap_only"` or disclosed `"midpoint"`, `parties: [Claimant (lower_bound), Respondent (upper_bound)]`, `locks_at: +7d`) + Stateless Domain Attestation (`@lawfirma.com`, `@lawfirmb.com`).
- **Players:** `2 Opposing Counsel / Principals`.
- **Agent ↔ Human Loop:** Both counsel verify their firm domains and confirm sealed bounds directly in browser. If ranges overlap, they move directly to drafting settlement paperwork; if not, raw walk-away numbers vanish atomically.

#### `D6.3` — Private Conflict-of-Interest, Whistleblower & Compliance Disclosures
- **Scenario & Pain:** Collecting annual outside-advisor conflict disclosures or anonymous compliance concern pulses from contractors and board observers without storing sensitive data indefinitely in a third-party SaaS database.
- **Primitives & Modes:** **`collect`** (`visibility: "host_only"` for named COI disclosures; `visibility: "aggregate_only"` with `include_summary_stats: true` and `min_responses: 5` for anonymous compliance temperature checks) + 14-day auto-purge + Signed Receipt.
- **Players:** `Compliance Officer (Host) + 15 External Advisors / Contractors`.
- **Agent ↔ Human Loop:** External advisors submit private disclosures in 15 seconds with zero account creation; only the authenticated Compliance Officer views `host_only` rows, exports records to internal archive, and lets the ephemeral board hard-purge cleanly.

#### `D6.4` — High-Privilege Break-Glass & Key-Rotation Governance Gate
- **Scenario & Pain:** Rotating root signing keys, granting emergency production DB access, or authorizing an ops agent to trigger a >\$25k vendor payout requires strict $K$-of-$N$ multi-party human approval with an unforgeable audit artifact.
- **Primitives & Modes:** **`gate`** (`required_count: 3`, `approver_slots: [CISO (required), VP Eng (required), CFO/Legal]`, `require_verified_domains: ["acme.com"]`, `note_visibility: "host_only"`, `locks_at: +1h`) + Ed25519 Signed Decision Receipt.
- **Players:** `1 Ops/Security Agent + 3 Executives`.
- **Agent ↔ Human Loop:** Ops agent opens the time-boxed gate with canonical JSON of the exact IAM/key action. Executives confirm via verified `@acme.com` browser session. Rejection notes stay `host_only` (never leaked in webhooks or public receipts). Cleared Ed25519 receipt unlocks the break-glass script and satisfies SOC-2 auditors offline.

#### `D6.5` — Cross-Org Security Incident War Room & Severity Calibration
- **Scenario & Pain:** A shared API vulnerability spans a SaaS vendor and 2 design-partner security teams who cannot join each other's internal chat or issue tracker.
- **Primitives & Modes:** `context` (affected endpoints + mitigation status) + **`collect`** (`open`, structured timeline/IOC submissions + `sealed_until_reveal` CVSS severity calibration with `include_summary_stats: true`) + **`claim`** (remediation & customer-comms task ownership).
- **Players:** `Vendor Security Lead + 2 Customer Security Engineers + 1 Triage Agent`.
- **Agent ↔ Human Loop:** Triage agent stages timeline entries from log alerts (`confirm_url`); engineers across all 3 companies confirm timelines, independently calibrate severity without anchoring, and claim remediation actions on one zero-login war-room link.

---

### Domain 7: Operations, Events, Field Teams & Academic/Scientific Research (6 Playbooks)

#### `D7.1` — Conflict-Free Academic Paper, Grant & Benchmark Peer Review
- **Scenario & Pain:** A workshop chair or open-source standards group needs to assign 24 submitted papers across 24 volunteer reviewers at 18 universities while honoring co-author/institution COI exclusions — without spinning up heavy review software.
- **Primitives & Modes:** **`draw`** (`mode: "secret_santa"`, `exclusions[]` for co-author & institution conflicts, `strictBinding: true`) + chained **`review`** (sealed multi-reviewer rubric per paper).
- **Players:** `Workshop Chair + 24 Volunteer Reviewers Across 18 Institutions`.
- **Agent ↔ Human Loop:** Reviewers join without accounts, draw conflict-free assignments blindly, and submit sealed structured rubric evaluations (`review`) so Reviewer 2 never anchors on Reviewer 1 before the program committee meeting.

#### `D7.2` — Multi-Lab Scientific Claim & Experiment Replication Audit
- **Scenario & Pain:** Three independent labs (or 2 human labs + 1 automated literature/code verification agent) attempt to replicate 8 benchmark claims from a preprint; publishing results sequentially biases later labs' parameter choices.
- **Primitives & Modes:** `context` (pre-registered protocol hash + dataset pointers) + **`review`** (8 claims, `subject_hash`, `visibility: "sealed_until_reveal"`, `quorum_count: 3`, verdicts `pass`/`flag`/`fail`/`abstain` + quantitative citations) + Signed Receipt.
- **Players:** `3 Independent Research Teams / Verification Agents`.
- **Agent ↔ Human Loop:** Each lab seals its replication verdicts and effect-size citations independently. On quorum 3/3, the board unseals exact replicated vs. contested claims and produces a tamper-evident Ed25519 Signed Receipt citable in the meta-analysis.

#### `D7.3` — Conference Booth, Lab Equipment & Shared Hardware Allocation
- **Scenario & Pain:** Six university labs sharing 6 prime overnight GPU-cluster or microscope slots (or 6 sponsor teams choosing expo booth locations) fight over the best slots every quarter.
- **Primitives & Modes:** `context` (slot specs + rules) + **`allocate`** (`sealed_until_reveal`, Maximin envy-free solver against a shared credit budget).
- **Players:** `6 Lab PIs / Sponsor Leads`.
- **Agent ↔ Human Loop:** Each lead seals their relative value for each slot; server returns a mathematically envy-free assignment + credit offsets, eliminating chair mediation.

#### `D7.4` — Multi-Team Cross-Org Product / Event Launch Readiness Matrix
- **Profile:** [`profiles/work/launch-readiness-matrix.json`](profiles/work/launch-readiness-matrix.json)
- **Scenario & Pain:** Launching a joint hardware/software release or 500-person industry summit requires explicit readiness checks from Eng, Security, Legal, GTM, and an external Partner Corp — each needing to signal `ready` or `needs_changes` with a concrete blocker note.
- **Primitives & Modes:** `context` (launch date + run-of-show) + **`gate`** (`approver_slots: [Eng, Security, Legal, GTM, Partner (@partner.io)]`, all `required: true`, `required_count: 5`, `allow_needs_changes: true`, `veto_blocks: false`).
- **Players:** `5 Functional / Cross-Org Leads`.
- **Agent ↔ Human Loop:** Leads check in directly on mobile or have their ops assistant summarize open blockers from `.json`. Security flags `"needs_changes: CSP header pending"`; once fixed, Security flips to `"approve"`. At 5/5 `approve`, the launch gate clears cleanly and mints the Signed Readiness Receipt.

#### `D7.5` — Cross-Timezone Support & Field-Ops Shift Handoff
- **Scenario & Pain:** A distributed support or field-ops crew needs an engineer in EMEA to trade a Saturday slot with someone in APAC *only if* a certified teammate accepts the handoff.
- **Primitives & Modes:** **`claim`** (`exclusive`, shift roster) + conditional commitments (`condition: { requires_actor }` or `min_participants`) + **`collect`** (`open`, handoff notes & escalation contact).
- **Players:** `8 Distributed Support / Field Engineers`.
- **Agent ↔ Human Loop:** On-call engineer posts a conditional handoff; once a qualified peer confirms taking the slot, both shifts update atomically and the Activity Tape logs the exact handoff timestamp.

#### `D7.6` — Multi-Vendor Summit Logistics & Shared Field Expense Tab
- **Scenario & Pain:** Four independent event producers, AV contractors, and caterers coordinating a pop-up summit need one zero-login link for run-of-show gear claims, arrival ETAs, and shared last-minute supply expenses.
- **Primitives & Modes:** `context` (venue address + load-in rules) + **`claim`** (AV/signage/check-in gear ownership) + **`collect`** (`eta_iso` vendor load-in times) + **`pile`** (`kind: "expense"`, snapshotted `split_between` across the 4 co-hosts).
- **Players:** `4 Co-Host Producers + 6 External Vendors`.
- **Agent ↔ Human Loop:** Vendors tap load-in ETAs and claim gear slots from their phones on site; co-hosts log shared last-minute supply receipts into the `expense` pile (informational math only — simplified transfer list at wrap-up) and let the link wind down cleanly two weeks post-event.

---

## Connect MCP Work Profile (`?profile=work`)

On the Sundry reference server, default `https://sundry.to/api/mcp` remains consumer-focused while **`https://sundry.to/api/mcp?profile=work`** exposes the dedicated work & multi-agent toolset (`zopa`, `gate`, `lease`, `budget`, `review`, `get_decision_receipt`, plus shared board inspect/stage/subscribe tools):

```json
{
  "mcpServers": {
    "sundry-work": {
      "url": "https://sundry.to/api/mcp?profile=work"
    }
  }
}
```

Copy-paste client configs live in [`examples/mcp-configs/`](examples/mcp-configs/) (`claude-code-work.json`, `cursor-work.json`, `chatgpt-work.json`, `generic-work-streamable-http.json`).
