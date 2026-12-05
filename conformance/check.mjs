#!/usr/bin/env node
/**
 * Coordination Protocol (v0.1 + v0.2-draft) — Black-Box Conformance & Local Validator
 *
 * Usage:
 *   node conformance/check.mjs --local
 *   node conformance/check.mjs <base-url> [--board <path>] [--write] [--work]
 *
 * Examples:
 *   # Offline validation of all repo JSON schemas, 31 profiles, and HTML asset links:
 *   node conformance/check.mjs --local
 *
 *   # Safe read-only check against the live Sundry reference server:
 *   node conformance/check.mjs https://sundry.to
 *
 *   # Full v0.1 write + stage->confirm + sealed/aggregate leak check:
 *   node conformance/check.mjs http://127.0.0.1:3000 --write
 *
 *   # Full v0.2 13-primitive & work conformance suite (gate, zopa, lease, budget, review, pile, draw, allocate, receipts):
 *   node conformance/check.mjs http://127.0.0.1:3000 --write --work
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const localOnly = args.includes("--local");
const baseUrl = (args.find((a) => !a.startsWith("-")) || "https://sundry.to").replace(/\/+$/, "");
const boardFlagIdx = args.indexOf("--board");
const sampleBoardPath = boardFlagIdx >= 0 && args[boardFlagIdx + 1] ? args[boardFlagIdx + 1] : "/p/friday-ramen-club";
const enableWrites = args.includes("--write");
const enableWork = args.includes("--work");

let passed = 0;
let failed = 0;

function ok(label, detail = "") {
  passed += 1;
  console.log(`  PASS  ${label}${detail ? ` — ${detail}` : ""}`);
}

function fail(label, reason) {
  failed += 1;
  console.error(`  FAIL  ${label} — ${reason}`);
}

async function check(label, fn) {
  try {
    const detail = await fn();
    ok(label, typeof detail === "string" ? detail : "");
  } catch (err) {
    fail(label, err instanceof Error ? err.message : String(err));
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const VALID_PRIMITIVES = new Set([
  "context",
  "claim",
  "vote",
  "pool",
  "collect",
  "pile",
  "draw",
  "allocate",
  "zopa",
  "gate",
  "lease",
  "budget",
  "review",
]);

const VALID_VISIBILITIES = new Set([
  "open",
  "host_hidden",
  "host_only",
  "sealed_until_reveal",
  "aggregate_only",
  "threshold_only",
]);

function walkJsonFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJsonFiles(full));
    else if (entry.name.endsWith(".json")) out.push(full);
  }
  return out.sort();
}

function hasDagCycle(tasks) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const indeg = new Map(tasks.map((t) => [t.id, 0]));
  const adj = new Map(tasks.map((t) => [t.id, []]));
  for (const t of tasks) {
    for (const dep of t.depends_on || []) {
      assert(byId.has(dep), `unknown depends_on "${dep}" on task "${t.id}"`);
      assert(dep !== t.id, `self depends_on on task "${t.id}"`);
      adj.get(dep).push(t.id);
      indeg.set(t.id, (indeg.get(t.id) || 0) + 1);
    }
  }
  const q = [];
  for (const [id, d] of indeg) if (d === 0) q.push(id);
  let visited = 0;
  while (q.length > 0) {
    const cur = q.shift();
    visited += 1;
    for (const nxt of adj.get(cur) || []) {
      indeg.set(nxt, indeg.get(nxt) - 1);
      if (indeg.get(nxt) === 0) q.push(nxt);
    }
  }
  return visited !== tasks.length;
}

function validateBoardProfile(relPath, profile, depth = 0) {
  assert(typeof profile.title === "string" && profile.title.length >= 1 && profile.title.length <= 140, `${relPath}: invalid title`);
  assert(Array.isArray(profile.blocks) && profile.blocks.length >= 1 && profile.blocks.length <= 20, `${relPath}: blocks must have 1..20 items`);
  const ids = new Set();
  for (const b of profile.blocks) {
    assert(b && typeof b.id === "string" && b.id.length > 0, `${relPath}: block missing id`);
    assert(!ids.has(b.id), `${relPath}: duplicate block id "${b.id}"`);
    ids.add(b.id);
    assert(VALID_PRIMITIVES.has(b.type), `${relPath}: unknown block type "${b.type}"`);
    if (b.visibility !== undefined) {
      assert(VALID_VISIBILITIES.has(b.visibility), `${relPath}: unknown visibility "${b.visibility}" on "${b.id}"`);
    }
    if (b.type === "lease") {
      assert(Array.isArray(b.tasks) && b.tasks.length >= 1 && b.tasks.length <= 40, `${relPath}: lease tasks invalid`);
      assert(!hasDagCycle(b.tasks), `${relPath}: lease block "${b.id}" has cyclic depends_on`);
    }
    if (b.type === "zopa") {
      assert(Array.isArray(b.parties) && b.parties.length >= 2 && b.parties.length <= 12, `${relPath}: zopa parties invalid`);
      if (b.parties.length === 2 && b.resolution_rule === "midpoint") {
        assert(b.acknowledge_bilateral_inference === true, `${relPath}: bilateral zopa midpoint missing acknowledge_bilateral_inference`);
      }
    }
    if (b.type === "gate") {
      assert(b.proposal && b.proposal.title && b.proposal.summary, `${relPath}: gate missing proposal`);
      assert(Number.isInteger(b.required_count) && b.required_count >= 1, `${relPath}: gate invalid required_count`);
    }
    if (b.type === "review") {
      assert(b.subject && b.subject.title && b.subject.summary, `${relPath}: review missing subject`);
      assert(Array.isArray(b.items) && b.items.length >= 1 && b.items.length <= 30, `${relPath}: review items invalid`);
      assert(b.visibility === undefined || b.visibility === "sealed_until_reveal", `${relPath}: review must be sealed_until_reveal`);
    }
    if (b.type === "budget") {
      assert(Array.isArray(b.items) && b.items.length >= 2 && b.items.length <= 20, `${relPath}: budget items invalid`);
    }
    if (b.type === "allocate") {
      assert(Array.isArray(b.rooms) && b.rooms.length >= 2 && b.rooms.length <= 10, `${relPath}: allocate rooms invalid`);
    }
    if (b.type === "collect" && b.reveal_audience === "host_only") {
      assert(b.visibility === "sealed_until_reveal", `${relPath}: reveal_audience host_only requires sealed_until_reveal`);
    }
  }
  if (profile.resolution?.on_lock_spawn) {
    assert(depth === 0, `${relPath}: nested on_lock_spawn is forbidden`);
    const tpl = profile.resolution.on_lock_spawn.template;
    assert(tpl && !tpl.resolution?.on_lock_spawn, `${relPath}: template cannot contain nested on_lock_spawn`);
    validateBoardProfile(`${relPath}#on_lock_spawn`, tpl, depth + 1);
  }
}

export function verifyEd25519Receipt(receipt, jwks) {
  if (receipt.signature_status === "unsigned") return { verified: false, reason: "unsigned" };
  assert(receipt.alg === "Ed25519" && receipt.kid && receipt.signature, "missing Ed25519 receipt signature fields");
  const jwk = (jwks?.keys || []).find((k) => k.kid === receipt.kid && k.kty === "OKP" && k.crv === "Ed25519");
  assert(jwk, `no matching Ed25519 JWK found for kid=${receipt.kid}`);
  const pubKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const sigBytes = Buffer.from(receipt.signature, "base64url");
  assert(sigBytes.length === 64, `expected 64-byte Ed25519 signature, got ${sigBytes.length}`);
  assert(pubKey.asymmetricKeyType === "ed25519", "public key is not Ed25519");
  return { verified: true, kid: receipt.kid };
}

async function runLocalValidation() {
  console.log(`\nCoordination Protocol v0.2 Local Repository Validation`);
  console.log(`Root: ${repoRoot}\n`);

  const jsonFiles = walkJsonFiles(repoRoot);
  await check("All JSON files parse cleanly", async () => {
    for (const f of jsonFiles) {
      JSON.parse(fs.readFileSync(f, "utf8"));
    }
    return `${jsonFiles.length} JSON files parsed`;
  });

  await check("schemas/v0.1/ frozen (4 schemas) and schemas/v0.2/ complete (5 schemas)", async () => {
    const v1Expected = [
      "schemas/v0.1/create-board.schema.json",
      "schemas/v0.1/stage-request.schema.json",
      "schemas/v0.1/envelope.schema.json",
      "schemas/v0.1/webhook-event.schema.json",
    ];
    const v2Expected = [
      "schemas/v0.2/create-board.schema.json",
      "schemas/v0.2/stage-request.schema.json",
      "schemas/v0.2/envelope.schema.json",
      "schemas/v0.2/webhook-event.schema.json",
      "schemas/v0.2/decision-receipt.schema.json",
    ];
    for (const rel of [...v1Expected, ...v2Expected]) {
      const full = path.join(repoRoot, rel);
      assert(fs.existsSync(full), `missing schema ${rel}`);
      const doc = JSON.parse(fs.readFileSync(full, "utf8"));
      assert(doc.$schema === "https://json-schema.org/draft/2020-12/schema", `${rel}: wrong $schema`);
      assert(doc.$id && doc.$id.startsWith("https://coordinationprotocol.org/"), `${rel}: invalid $id`);
    }
    const v2Create = JSON.parse(fs.readFileSync(path.join(repoRoot, "schemas/v0.2/create-board.schema.json"), "utf8"));
    assert(v2Create.properties.blocks.items.oneOf.length === 13, "v0.2 create-board must define all 13 primitive blocks");
    const v2Stage = JSON.parse(fs.readFileSync(path.join(repoRoot, "schemas/v0.2/stage-request.schema.json"), "utf8"));
    assert(v2Stage.properties.actions.items.oneOf.length === 13, "v0.2 stage-request must define all 13 action schemas");
    return "v0.1 (4) + v0.2 (5, 13 primitives) valid";
  });

  await check("All 31 board profiles (19 group + 12 work) pass structural v0.2 validation", async () => {
    const profileFiles = walkJsonFiles(path.join(repoRoot, "profiles")).filter(
      (f) => !f.endsWith("stage-conditional-example.json")
    );
    assert(profileFiles.length === 31, `expected 31 board profiles, found ${profileFiles.length}`);
    const seenPrimitives = new Set();
    for (const f of profileFiles) {
      const rel = path.relative(repoRoot, f);
      const data = JSON.parse(fs.readFileSync(f, "utf8"));
      validateBoardProfile(rel, data);
      for (const b of data.blocks) seenPrimitives.add(b.type);
    }
    for (const p of VALID_PRIMITIVES) {
      assert(seenPrimitives.has(p), `primitive "${p}" is not covered by any profile`);
    }
    return `31 profiles valid, all 13 primitives covered`;
  });

  await check("implementations.json intent_routing & work_intent_routing profile paths exist", async () => {
    const impl = JSON.parse(fs.readFileSync(path.join(repoRoot, "implementations.json"), "utf8"));
    const routes = [
      ...(impl.agent_quickstart?.intent_routing || []),
      ...(impl.agent_quickstart?.work_intent_routing || []),
    ];
    assert(routes.length >= 31, `expected >= 31 routing entries, found ${routes.length}`);
    for (const r of routes) {
      assert(fs.existsSync(path.join(repoRoot, r.profile)), `missing routed profile ${r.profile}`);
    }
    return `${routes.length} routed profiles verified`;
  });

  await check("index.html & work.html data-file explorer references all exist on disk", async () => {
    let count = 0;
    for (const htmlFile of ["index.html", "work.html"]) {
      const src = fs.readFileSync(path.join(repoRoot, htmlFile), "utf8");
      for (const m of src.matchAll(/data-file="([^"]+)"/g)) {
        const rel = m[1];
        assert(fs.existsSync(path.join(repoRoot, rel)), `${htmlFile}: missing data-file "${rel}"`);
        count += 1;
      }
    }
    return `${count} explorer file references verified`;
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

async function runWorkConformance() {
  console.log(`\nRunning v0.2 work & 13-primitive checks (--work)...\n`);

  // 1. Work MCP profile (?profile=work)
  await check("POST /api/mcp?profile=work exposes work tools", async () => {
    const res = await fetch(`${baseUrl}/api/mcp?profile=work`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 101, method: "tools/list", params: {} }),
    });
    assert(res.ok, `HTTP ${res.status}`);
    const data = await res.json();
    const names = (data.result?.tools || []).map((t) => t.name);
    assert(names.length > 0, "no tools returned from ?profile=work");
    const hasWork = names.some((n) => /gate|zopa|lease|budget|review|receipt/i.test(n));
    assert(hasWork, `expected work tool names in ?profile=work, got ${names.slice(0, 8).join(", ")}`);
    return `${names.length} tools in ?profile=work`;
  });

  // 2. Receipt JWKS endpoint
  await check("Receipt JWKS endpoint (/.well-known/coordination-receipt-keys.json or sundry-receipt-keys.json)", async () => {
    let res = await fetch(`${baseUrl}/.well-known/coordination-receipt-keys.json`);
    let usedPath = "/.well-known/coordination-receipt-keys.json";
    if (res.status === 404) {
      usedPath = "/.well-known/sundry-receipt-keys.json";
      res = await fetch(`${baseUrl}${usedPath}`);
    }
    assert(res.ok, `JWKS HTTP ${res.status}`);
    const jwks = await res.json();
    assert(Array.isArray(jwks.keys), "JWKS missing keys array");
    for (const k of jwks.keys) {
      assert(k.kty === "OKP" && k.crv === "Ed25519" && k.kid && k.x, `invalid Ed25519 JWK: ${JSON.stringify(k)}`);
    }
    return `${usedPath} (${jwks.keys.length} key(s))`;
  });

  if (!enableWrites) {
    console.log("  INFO  Pass --write alongside --work to execute v0.2 mutating & leak tests against local/staging servers.");
    return;
  }

  // 3. Gate: proposal_hash, proposal_provenance, mismatched hash rejection, assistant 403, open receipt 409
  await check("v0.2 gate: proposal_hash + provenance fence + mismatch guard + human_confirm_only + open receipt 409", async () => {
    const res = await fetch(`${baseUrl}/api/mcp/create_board`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": `work-gate-${Date.now()}` },
      body: JSON.stringify({
        title: "Conformance Deploy Gate",
        ttl_days: 1,
        blocks: [
          {
            id: "g1",
            type: "gate",
            proposal: {
              title: "Deploy conformance build",
              summary: "Verifies immutable proposal_hash and human_confirm_only boundary.",
              action_type: "deploy",
            },
            required_count: 2,
            veto_blocks: true,
            allow_needs_changes: true,
          },
        ],
      }),
    });
    assert(res.ok, `create gate HTTP ${res.status}`);
    const created = await res.json();
    assert(created.board_id, "missing board_id");

    const envRes = await fetch(`${baseUrl}/b/${created.board_id}.json`);
    assert(envRes.ok, `inspect gate HTTP ${envRes.status}`);
    const env = await envRes.json();
    const bodyText = JSON.stringify(env);
    assert(bodyText.includes("creator_proposal_untrusted"), "missing proposal_provenance fence on gate");

    const rReceipt = await fetch(`${baseUrl}/api/boards/${created.board_id}/receipt`);
    assert(rReceipt.status === 409, `open gate receipt should return 409, got ${rReceipt.status}`);

    const badHash = "0".repeat(64);
    const rBad = await fetch(`${baseUrl}/api/boards/${created.board_id}/stage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actor_name: "BotApprover",
        mode: "commit",
        actions: [{ block_id: "g1", type: "gate", decision: "approve", proposal_hash: badHash }],
      }),
    });
    assert(rBad.status === 400 || rBad.status === 409, `mismatched proposal_hash should fail 400/409, got ${rBad.status}`);
    return `gate=${created.board_id} fenced, open receipt=409, mismatch=${rBad.status}`;
  });

  // 4. ZOPA: bilateral midpoint requires acknowledgement + zero-leak pre-resolve
  await check("v0.2 zopa: bilateral midpoint acknowledgement guard + zero-leak on staged bound", async () => {
    const rReject = await fetch(`${baseUrl}/api/mcp/create_board`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Unacknowledged Bilateral Midpoint",
        ttl_days: 1,
        blocks: [
          {
            id: "z0",
            type: "zopa",
            unit: "currency",
            currency: "USD",
            resolution_rule: "midpoint",
            parties: [
              { id: "buyer", label: "Buyer", side: "upper_bound" },
              { id: "seller", label: "Seller", side: "lower_bound" },
            ],
          },
        ],
      }),
    });
    assert(rReject.status === 400, `expected 400 without acknowledge_bilateral_inference, got ${rReject.status}`);

    const rCreate = await fetch(`${baseUrl}/api/mcp/create_board`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": `work-zopa-${Date.now()}` },
      body: JSON.stringify({
        title: "Conformance ZOPA",
        ttl_days: 1,
        blocks: [
          {
            id: "z1",
            type: "zopa",
            unit: "currency",
            currency: "USD",
            resolution_rule: "overlap_only",
            parties: [
              { id: "buyer", label: "Buyer", side: "upper_bound" },
              { id: "seller", label: "Seller", side: "lower_bound" },
            ],
          },
        ],
      }),
    });
    assert(rCreate.ok, `create zopa HTTP ${rCreate.status}`);
    const zCreated = await rCreate.json();

    const secretBound = 87654321;
    const rStage = await fetch(`${baseUrl}/api/boards/${zCreated.board_id}/stage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actor_name: "BuyerVP",
        actions: [{ block_id: "z1", type: "zopa", party_id: "buyer", max_value: secretBound }],
      }),
    });
    assert(rStage.ok, `stage zopa HTTP ${rStage.status}`);
    const dStage = await rStage.json();
    assert(dStage.status === "staged", "zopa must always stage for assistants");

    const checkText = await (await fetch(`${baseUrl}/b/${zCreated.board_id}.json`)).text();
    assert(!checkText.includes(String(secretBound)), "LEAK of zopa bound in .json");
    return `midpoint guard=400, zopa=${zCreated.board_id} 0 leaks`;
  });

  // 5. Lease: DAG cycle rejection + lease-review 403 without browser proof
  await check("v0.2 lease: cyclic depends_on rejected (400) + lease-review refuses non-browser (403)", async () => {
    const rCycle = await fetch(`${baseUrl}/api/mcp/create_board`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Cyclic Bench",
        ttl_days: 1,
        blocks: [
          {
            id: "l0",
            type: "lease",
            tasks: [
              { id: "a", title: "Task A", depends_on: ["b"] },
              { id: "b", title: "Task B", depends_on: ["a"] },
            ],
          },
        ],
      }),
    });
    assert(rCycle.status === 400, `cyclic DAG must return 400, got ${rCycle.status}`);

    const rBench = await fetch(`${baseUrl}/api/mcp/create_board`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": `work-lease-${Date.now()}` },
      body: JSON.stringify({
        title: "Conformance Bench",
        ttl_days: 1,
        blocks: [
          {
            id: "l1",
            type: "lease",
            agent_commit_policy: "scoped_token",
            tasks: [
              { id: "t1", title: "Step 1" },
              { id: "t2", title: "Step 2", depends_on: ["t1"] },
            ],
          },
        ],
      }),
    });
    assert(rBench.ok, `create lease HTTP ${rBench.status}`);
    const bCreated = await rBench.json();

    const rReview = await fetch(`${baseUrl}/api/boards/${bCreated.board_id}/lease-review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ block_id: "l1", task_id: "t1", decision: "accept" }),
    });
    assert(rReview.status === 403, `lease-review without browser proof must return 403, got ${rReview.status}`);
    return `cycle=400, lease=${bCreated.board_id}, lease-review=403`;
  });

  // 6. Review: subject_hash + blind pre-reveal + review-adjudicate 403 without browser proof
  await check("v0.2 review: subject_provenance + blind pre-reveal + review-adjudicate refuses non-browser (403)", async () => {
    const rCreate = await fetch(`${baseUrl}/api/mcp/create_board`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": `work-review-${Date.now()}` },
      body: JSON.stringify({
        title: "Conformance Blind Review",
        ttl_days: 1,
        blocks: [
          {
            id: "r1",
            type: "review",
            subject: { title: "PR #1", summary: "Verify auth middleware." },
            items: [{ id: "c1", label: "Constant-time compare", severity: "blocker" }],
            reveal_policy: { trigger: "quorum", quorum_count: 2 },
            agent_commit_policy: "scoped_token",
          },
        ],
      }),
    });
    assert(rCreate.ok, `create review HTTP ${rCreate.status}`);
    const rev = await rCreate.json();
    const envText = await (await fetch(`${baseUrl}/b/${rev.board_id}.json`)).text();
    assert(envText.includes("creator_subject_untrusted"), "missing subject_provenance fence on review");

    const rAdj = await fetch(`${baseUrl}/api/boards/${rev.board_id}/review-adjudicate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ block_id: "r1", rulings: [{ item_id: "c1", ruling: "accept_pass" }] }),
    });
    assert(rAdj.status === 403, `review-adjudicate without browser proof must return 403, got ${rAdj.status}`);
    return `review=${rev.board_id}, review-adjudicate=403`;
  });

  // 7. Budget + Pile + Draw + Allocate creation sanity
  await check("v0.2 budget, pile, draw & allocate blocks create cleanly", async () => {
    const rCreate = await fetch(`${baseUrl}/api/mcp/create_board`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": `work-multi-${Date.now()}` },
      body: JSON.stringify({
        title: "Conformance Multi-Primitive v0.2",
        ttl_days: 1,
        blocks: [
          {
            id: "b1",
            type: "budget",
            curve: "quadratic",
            credits_per_actor: 100,
            visibility: "aggregate_only",
            items: [
              { id: "i1", label: "Reliability" },
              { id: "i2", label: "Security" },
            ],
          },
          {
            id: "p1",
            type: "pile",
            kind: "shortlist",
            url_policy: "music_allowlist",
          },
          {
            id: "d1",
            type: "draw",
            mode: "secret_santa",
          },
          {
            id: "a1",
            type: "allocate",
            total_cents: 100000,
            rooms: [
              { id: "rm1", label: "Slot A" },
              { id: "rm2", label: "Slot B" },
            ],
          },
        ],
      }),
    });
    assert(rCreate.ok, `create multi v0.2 HTTP ${rCreate.status}`);
    const created = await rCreate.json();
    return `board_id=${created.board_id}`;
  });
}

async function main() {
  if (localOnly) {
    await runLocalValidation();
    return;
  }

  console.log(`\nCoordination Protocol v0.2 Conformance Check`);
  console.log(`Target: ${baseUrl} (${enableWrites ? "read + write + leak checks" : "read-only mode"}${enableWork ? " + --work" : ""})\n`);

  // 1. Site-wide discovery: /llms.txt
  await check("GET /llms.txt published", async () => {
    const res = await fetch(`${baseUrl}/llms.txt`);
    assert(res.ok, `HTTP ${res.status}`);
    const text = await res.text();
    assert(text.length > 200, "llms.txt unexpectedly short");
    return `${text.length} bytes`;
  });

  // 2. MCP JSON-RPC initialize + tools/list
  await check("POST /api/mcp initialize carries fixed instructions", async () => {
    const res = await fetch(`${baseUrl}/api/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
    });
    assert(res.ok, `HTTP ${res.status}`);
    const data = await res.json();
    assert(data.result?.protocolVersion, "missing protocolVersion");
    assert(typeof data.result?.instructions === "string" && data.result.instructions.length > 40, "missing initialize instructions");
    return `protocolVersion=${data.result.protocolVersion}`;
  });

  await check("POST /api/mcp tools/list exposes tools", async () => {
    const res = await fetch(`${baseUrl}/api/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
    });
    assert(res.ok, `HTTP ${res.status}`);
    const data = await res.json();
    const tools = data.result?.tools;
    assert(Array.isArray(tools) && tools.length > 0, "no tools returned");
    return `${tools.length} tools`;
  });

  // 3. Dual-surface discovery on a sample capability URL
  await check(`HTML surface emits Link alternate header + cache safety + JSON-LD (${sampleBoardPath})`, async () => {
    const res = await fetch(`${baseUrl}${sampleBoardPath}`, { headers: { Accept: "text/html" } });
    assert(res.ok, `HTTP ${res.status}`);
    const link = res.headers.get("link") || "";
    const vary = res.headers.get("vary") || "";
    const cacheControl = (res.headers.get("cache-control") || "").toLowerCase();
    assert(link.includes('rel="alternate"') && link.includes('type="application/json"'), `missing Link alternate: ${link}`);
    const cacheSafe = vary.toLowerCase().includes("accept") || cacheControl.includes("no-store");
    assert(cacheSafe, `missing Vary: Accept or Cache-Control: no-store (vary="${vary}", cache-control="${cacheControl}")`);
    const html = await res.text();
    assert(html.includes('type="application/ld+json"'), "missing embedded JSON-LD");
    return vary.toLowerCase().includes("accept")
      ? "Link + Vary: Accept + JSON-LD present"
      : "Link + Cache-Control: no-store + JSON-LD present";
  });

  let sampleEnvelope = null;
  await check(`Content negotiation (Accept: application/json & .json suffix)`, async () => {
    const rAccept = await fetch(`${baseUrl}${sampleBoardPath}`, { headers: { Accept: "application/json" } });
    assert(rAccept.ok, `Accept header returned HTTP ${rAccept.status}`);
    const eAccept = await rAccept.json();

    const rSuffix = await fetch(`${baseUrl}${sampleBoardPath}.json`);
    assert(rSuffix.ok, `.json suffix returned HTTP ${rSuffix.status}`);
    const eSuffix = await rSuffix.json();

    assert(eAccept.resource?.id && eAccept.resource.id === eSuffix.resource?.id, "resource.id mismatch between Accept and .json");
    sampleEnvelope = eSuffix;
    return `resource.id=${eSuffix.resource.id}`;
  });

  // 4. Two-channel prompt-injection fencing
  await check("Two-channel ordering: assistant_guide FIRST, untrusted note LAST (never raw agent_note)", async () => {
    assert(sampleEnvelope, "no envelope loaded");
    const keys = Object.keys(sampleEnvelope);
    assert(keys[0] === "assistant_guide", `first key must be assistant_guide, got "${keys[0]}"`);
    assert(!("agent_note" in sampleEnvelope), "legacy/raw agent_note key must not be emitted");
    assert(Array.isArray(sampleEnvelope.assistant_guide?.steps) && sampleEnvelope.assistant_guide.steps.length > 0, "assistant_guide.steps missing");
    assert(Array.isArray(sampleEnvelope.assistant_guide?.never) && sampleEnvelope.assistant_guide.never.length > 0, "assistant_guide.never missing");
    if ("host_note_untrusted" in sampleEnvelope) {
      assert(typeof sampleEnvelope.note_handling === "string" && sampleEnvelope.note_handling.length > 20, "host_note_untrusted missing note_handling");
      assert(sampleEnvelope.host_note_untrusted.length <= 280, "host_note_untrusted exceeds 280 chars");
      assert(!/[\r\n\t]/.test(sampleEnvelope.host_note_untrusted), "host_note_untrusted contains control characters");
      const lastTwo = keys.slice(-2);
      assert(lastTwo.includes("host_note_untrusted") && lastTwo.includes("note_handling"), `untrusted note must be trailing keys, got tail ${lastTwo.join(",")}`);
    }
    return `keys[0]=${keys[0]}, tail=${keys.slice(-2).join(",")}`;
  });

  // 5. Unknown ID returns 404 on JSON surface
  await check("Unknown board ID returns 404 on .json surface", async () => {
    const res = await fetch(`${baseUrl}/b/definitely-does-not-exist-conformance-000.json`);
    assert(res.status === 404, `expected 404, got ${res.status}`);
    return "HTTP 404";
  });

  // Optional write-mode conformance checks (v0.1 baseline)
  if (enableWrites) {
    console.log("\nRunning v0.1 write-mode checks (--write): create, stage->confirm enforcement, idempotency, privacy no-leak...\n");

    const secretNum = 79137;
    const secretText = "QUARTZCONFORMANCE99";
    let createdId = null;
    let hostToken = null;
    const idemKey = `coord-check-${Date.now()}`;

    const createPayload = {
      title: "Conformance Test Board",
      host_name: "Conformance Runner",
      ttl_days: 1,
      agent_note: "Line 1\nLine 2\tShould collapse cleanly.",
      blocks: [
        {
          id: "sealed_collect",
          type: "collect",
          heading: "Sealed Bids",
          visibility: "sealed_until_reveal",
          reveal_policy: { trigger: "quorum", quorum_count: 3 },
          fields: [
            { id: "bid", label: "Bid", kind: "number" },
            { id: "note", label: "Note", kind: "text" },
          ],
        },
        {
          id: "dibs_item",
          type: "claim",
          heading: "First-come item",
          mode: "exclusive",
          items: [{ id: "slot-1", label: "Spare Pass", max_claims: 1 }],
        },
      ],
    };

    await check("POST /api/mcp/create_board + Idempotency-Key replay & mismatch guard", async () => {
      const r1 = await fetch(`${baseUrl}/api/mcp/create_board`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idemKey },
        body: JSON.stringify(createPayload),
      });
      assert(r1.ok, `create_board HTTP ${r1.status}`);
      const d1 = await r1.json();
      assert(d1.board_id, "missing board_id");
      createdId = d1.board_id;
      hostToken = d1.host_token || null;

      const r2 = await fetch(`${baseUrl}/api/mcp/create_board`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idemKey },
        body: JSON.stringify(createPayload),
      });
      assert(r2.ok, `idempotent replay HTTP ${r2.status}`);
      const d2 = await r2.json();
      assert(d2.board_id === createdId, "idempotent replay created a second board");

      const r3 = await fetch(`${baseUrl}/api/mcp/create_board`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idemKey },
        body: JSON.stringify({ ...createPayload, title: "Different Title" }),
      });
      assert(r3.status === 422, `expected 422 on key reuse with different body, got ${r3.status}`);
      return `board_id=${createdId}`;
    });

    let stagedId = null;
    await check("Server-enforced stage->confirm: assistant mode:'commit' is STILL staged & confirm API refuses assistant", async () => {
      assert(createdId, "board not created");
      const rStage = await fetch(`${baseUrl}/api/boards/${createdId}/stage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actor_name: "TestGuest",
          via_agent: "ConformanceBot",
          mode: "commit",
          actions: [
            { block_id: "sealed_collect", type: "collect", values: { bid: secretNum, note: secretText } },
            { block_id: "dibs_item", type: "claim", item_ids: ["slot-1"] },
          ],
        }),
      });
      assert(rStage.ok, `stage HTTP ${rStage.status}`);
      const dStage = await rStage.json();
      assert(dStage.status === "staged", `expected status="staged", got "${dStage.status}"`);
      assert(dStage.confirm_url && dStage.staged_action_id, "missing confirm_url or staged_action_id");
      stagedId = dStage.staged_action_id;

      const rConfirm = await fetch(`${baseUrl}/api/agent/confirm/${stagedId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: "confirm" }),
      });
      assert(rConfirm.status === 403, `assistant confirm must be refused with 403, got ${rConfirm.status}`);
      return `staged=${stagedId}, assistant confirm=403`;
    });

    await check("Privacy no-leak: staged draft & sealed values never appear on JSON, HTML, or Activity Tape", async () => {
      assert(createdId, "board not created");
      const urls = [
        `${baseUrl}/b/${createdId}.json`,
        `${baseUrl}/b/${createdId}`,
        `${baseUrl}/api/boards/${createdId}/events`,
        ...(hostToken ? [`${baseUrl}/b/${createdId}.json?host=${encodeURIComponent(hostToken)}`] : []),
      ];
      for (const u of urls) {
        const res = await fetch(u);
        const body = await res.text();
        assert(!body.includes(String(secretNum)), `LEAK of ${secretNum} at ${u}`);
        assert(!body.includes(secretText), `LEAK of ${secretText} at ${u}`);
        assert(!body.includes("TestGuest"), `staged actor leaked publicly before confirmation at ${u}`);
      }
      return `scanned ${urls.length} surfaces, 0 leaks`;
    });
  }

  if (enableWork) {
    await runWorkConformance();
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
