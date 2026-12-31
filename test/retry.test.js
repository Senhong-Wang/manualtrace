import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { editions, manuals } from "../docs/lib/manuals.js";
import { retrieve } from "../docs/lib/retrieve.js";
import { languages } from "../eval/challenge/compare.js";
import { prompts } from "../eval/intent/measure.js";
import { checkReply, withTool } from "../eval/retry/client.js";
import { groups, measure, probes, table } from "../eval/retry/measure.js";
import { causeQuery, replay } from "../eval/retry/policy.js";

const current = manuals.filter(p => p.revision === editions[p.model]);
const refusal = { reason: "weak-match", source: null };

test("probes cover the four remaining camera/code combinations with 12 distinct pairs", () => {
  const dev = new Set(prompts.map(p => p.expected));
  const other = current.filter(p => p.code && !dev.has(p.id));
  assert.equal(other.length, 4);
  assert.deepEqual(probes.map(p => p.expected).sort(), other.map(p => p.id).sort());
  assert.equal(new Set(probes.map(p => p.id)).size, 4);
  const key = text => text.trim().normalize("NFKC").toLowerCase();
  const prior = Object.entries(groups).filter(([name]) => !name.startsWith("Probe "));
  const seen = new Set(prior.flatMap(([, items]) => items.map(i => key(i.question))));
  for (const p of probes) {
    const page = other.find(m => m.id === p.expected);
    assert.ok(p.evidence.trim() && page.text.includes(p.evidence));
    for (const lang of languages) {
      const { cause, contrast, whyRefuse } = p[lang];
      assert.ok(whyRefuse.trim());
      for (const text of [cause, contrast]) {
        assert.ok(key(text) && text.length <= 300 && !seen.has(key(text)), text);
        seen.add(key(text));
      }
    }
  }
});

test("whole-question grammar preserves digits and rejects qualifiers even on weak matches", () => {
  assert.deepEqual(causeQuery("  What causes E–007 on my vx 04? "), {
    model: "VX-04", code: "E007", question: "Why does VX-04 show E007?",
  });
  for (const q of [
    "What causes E17 on VX-7 in rev. 4?", "What causes E17 on VX-7S?",
    "What causes E17S on VX-7?", "What causes E¹7 on VX-7?",
    "What causes E17 on VX-7 after 8 ms?", "Why am I not seeing E17 on my VX-7?",
    "What causes E17?", "What triggers E17 and E24 on VX-7?",
    "How long does VX-7 show E17?", "Wo erscheint die Meldung E17 bei der VX-7?",
    "Warum erscheint E24 bei der VX-7 nur manchmal?", "VX-4 为什么会报 E17 和 E24？",
    "VX-4 和 VX-7 为什么会报 E17？", "VX-4 为什么会报 E17？多久会消失？",
  ]) assert.equal(causeQuery(q), null, q);
});

test("the first call is mandatory and a second refusal exhausts the budget", async () => {
  const q = "Why am I getting E17 on my VX-4?";
  const asked = [];
  const calls = await replay(q, async text => { asked.push(text); return refusal; });
  assert.deepEqual(asked, [q, "Why does VX-4 show E17?"]);
  assert.equal(calls.at(-1).source, null);
  const correct = current.find(p => p.model === "VX-4" && p.code === "E17");
  for (const result of [{ source: correct, reason: null }, { ...refusal, reason: "no-source" },
    { ...refusal, reason: "missing-duration" }, { ...refusal, reason: "partial-match" }]) {
    assert.equal((await replay(q, async () => result)).length, 1);
  }
  for (const id of ["VX-7/r5/2.1", "VX-4/r3/2.2"]) {
    const wrong = { source: current.find(p => p.id === id), reason: null };
    await assert.rejects(replay(q, async text => text === q ? refusal : wrong), /different camera or fault/);
  }
});

test("failed, contradictory, stale or edited tool responses cannot count as evidence", () => {
  const source = current[0];
  const old = manuals.find(p => p.revision !== editions[p.model]);
  const data = { source, status: "cited", message: source.text, reason: null };
  assert.throws(() => checkReply({ isError: true, structuredContent: data }));
  assert.throws(() => checkReply({}));
  for (const patch of [
    { status: "abstained" }, { reason: "weak-match" }, { source: old, message: old.text },
    { message: "edited" }, { source: { ...source, text: "edited" }, message: "edited" },
  ]) assert.throws(() => checkReply({ structuredContent: { ...data, ...patch } }));
});

test("the published table replays through real MCP and each change recovers a missed answer",
  { timeout: 30000 }, async () => {
    let calls = 0;
    const rows = await withTool(lookup => measure(question => {
      calls++;
      return lookup(question);
    }));
    assert.equal(rows.length, 166);
    assert.equal(calls, 181);
    for (const row of rows) {
      const first = row.calls[0];
      const original = retrieve(first.question);
      assert.deepEqual(first.source, original.source);
      assert.equal(first.reason, original.reason);
      if (row.calls.length === 1) continue;
      assert.equal(row.calls.length, 2);
      assert.ok(["Dev rewrite", "Probe cause"].includes(row.group));
      assert.deepEqual([row.first, first.reason, row.last], ["miss", "weak-match", "citation"]);
    }
    const readme = readFileSync(new URL("../eval/retry/README.md", import.meta.url), "utf8");
    assert.ok(readme.replaceAll("\r\n", "\n").includes(table(rows)));
    assert.throws(() => table(rows.slice(1)), /Incomplete replay/);
  });

test("post-run check on VX-4 swaps only E17 and E39 in each language", { timeout: 15000 }, async () => {
  const reference = probes.find(p => p.id === "reference");
  const incompatible = probes.find(p => p.id === "incompatible");
  await withTool(async lookup => {
    for (const lang of languages) {
      const recovered = await replay(reference[lang].cause.replace("17", "39"), lookup);
      assert.equal(recovered.at(-1).source.id, incompatible.expected);
      const missed = await replay(incompatible[lang].cause.replace("39", "17"), lookup);
      assert.equal(missed.length, 1);
      assert.equal(missed[0].reason, "weak-match");
    }
  });
});
