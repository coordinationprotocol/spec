#!/usr/bin/env node
/**
 * Coordination Protocol (v0.1-draft) — Black-Box Conformance Checker
 *
 * Usage:
 *   node conformance/check.mjs <base-url> [--board <path>] [--write]
 *
 * Examples:
 *   # Safe read-only check against the live Sundry reference server:
 *   node conformance/check.mjs https://sundry.to
 *
 *   # Full write + stage->confirm + sealed/aggregate leak check against a local/test server:
 *   node conformance/check.mjs http://127.0.0.1:3000 --write
 */

const args = process.argv.slice(2);
const baseUrl = (args.find((a) => !a.startsWith("-")) || "https://sundry.to").replace(/\/+$/, "");
const boardFlagIdx = args.indexOf("--board");
const sampleBoardPath = boardFlagIdx >= 0 && args[boardFlagIdx + 1] ? args[boardFlagIdx + 1] : "/p/friday-ramen-club";
const enableWrites = args.includes("--write");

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

async function main() {
  console.log(`\nCoordination Protocol v0.1 Conformance Check`);
  console.log(`Target: ${baseUrl} (${enableWrites ? "read + write + leak checks" : "read-only mode"})\n`);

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
  await check(`HTML surface emits Link alternate header + Vary + JSON-LD (${sampleBoardPath})`, async () => {
    const res = await fetch(`${baseUrl}${sampleBoardPath}`, { headers: { Accept: "text/html" } });
    assert(res.ok, `HTTP ${res.status}`);
    const link = res.headers.get("link") || "";
    const vary = res.headers.get("vary") || "";
    assert(link.includes('rel="alternate"') && link.includes('type="application/json"'), `missing Link alternate: ${link}`);
    assert(vary.toLowerCase().includes("accept"), `missing Vary: Accept (${vary})`);
    const html = await res.text();
    assert(html.includes('type="application/ld+json"'), "missing embedded JSON-LD");
    return "Link + Vary + JSON-LD present";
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

  // Optional write-mode conformance checks (run against local/staging servers)
  if (enableWrites) {
    console.log("\nRunning write-mode checks (--write): create, stage->confirm enforcement, idempotency, privacy no-leak...\n");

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

      // Same key + same body -> replay same board_id
      const r2 = await fetch(`${baseUrl}/api/mcp/create_board`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idemKey },
        body: JSON.stringify(createPayload),
      });
      assert(r2.ok, `idempotent replay HTTP ${r2.status}`);
      const d2 = await r2.json();
      assert(d2.board_id === createdId, "idempotent replay created a second board");

      // Same key + different body -> 422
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

      // Attempting to confirm without browser proof MUST fail with 403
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

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
