import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { evidence, missingDetail } from "../docs/lib/details.js";
import { editions, manuals } from "../docs/lib/manuals.js";
import { compareWording, retrieve } from "../docs/lib/retrieve.js";
import { languages } from "../eval/challenge/compare.js";
import { baseline, capture, prompts, score, stats, tables, variants } from "../eval/intent/measure.js";
import { suites } from "../eval/wording/compare.js";

const current = new Map(manuals.filter(p => p.revision === editions[p.model]).map(p => [p.id, p]));
const frozen = score(baseline);
const live = score(capture());

test("the 54 prompts are distinct and each positive label has literal current evidence", () => {
  const key = text => text.trim().normalize("NFKC").toLowerCase();
  const seen = new Set(Object.values(suites).flat().map(x => key(x.question)));
  assert.equal(new Set(prompts.map(p => p.id)).size, 6);
  assert.equal(prompts.length, 6);
  for (const p of prompts) {
    assert.ok(p.whyRefuse.trim() && p.evidence.trim());
    assert.ok(current.get(p.expected).text.includes(p.evidence));
    for (const lang of languages) {
      for (const variant of variants) {
        const query = key(p[lang][variant]);
        assert.ok(query && query.length <= 300 && !seen.has(query), query);
        seen.add(query);
      }
    }
  }
});

test("incomplete or contradictory runs cannot silently change the denominator", () => {
  assert.throws(() => score(baseline.slice(1)), /one decision/);
  assert.throws(() => score([...baseline.slice(1), baseline[1]]), /one decision/);
  assert.throws(() => score([{ ...baseline[0], reason: "weak-match" }, ...baseline.slice(1)]), /contradictory/);
  assert.deepEqual(score([...baseline].reverse()), frozen);
});

test("the paired score requires two exact citations and a correct refusal", () => {
  const rows = structuredClone(baseline);
  const [direct, rewrite, contrast] = rows;
  rewrite.source = direct.source;
  rewrite.reason = null;
  assert.equal(stats(score(rows)).both, 1);
  assert.equal(stats(score(rows)).complete, 0);
  contrast.source = null;
  contrast.reason = "missing-location";
  assert.equal(stats(score(rows)).complete, 1);
  rewrite.source = "VX-7/r5/2.2";
  assert.equal(stats(score(rows)).complete, 0);
});

test("all four lost distinctions in the baseline are resolved without changing the positive citations", () => {
  const collisions = frozen.filter(group => group.sameTerms);
  assert.deepEqual(collisions.map(g => g.id), ["queue/en", "log/en", "clock/en", "clock/de"]);
  assert.equal(stats(frozen).falseCitations, 4);
  for (const group of collisions) {
    const now = live.find(g => g.id === group.id);
    assert.equal(group.contrast.source, group.direct.source);
    assert.equal(now.direct.result, "citation");
    assert.equal(now.contrast.reason, "missing-" + group.change);
    assert.equal(now.contrast.source, null);
  }
  assert.equal(stats(live).falseCitations, 0);
});

test("every reviewed phrase is present and an unrelated subject cannot borrow it", () => {
  for (const [kind, entries] of Object.entries(evidence)) {
    const cue = { duration: "how long", location: "where", panel: "where can I export" }[kind];
    const refusal = kind === "duration" ? "missing-duration" : "missing-location";
    for (const [id, [subjects, phrase]] of Object.entries(entries)) {
      const page = current.get(id);
      assert.ok(page.text.includes(phrase), id);
      assert.equal(missingDetail(cue, page, subjects), null);
      assert.equal(missingDetail(cue, page, ["unrelated"]), refusal);
      assert.equal(missingDetail(cue, { ...page, text: "" }, subjects), refusal);
    }
  }
});

test("legitimate menu, diagnostics and retention questions still return a passage", () => {
  for (const [question, id] of [
    ["Where do I change the display language on VX-4?", "VX-4/r3/5.1"],
    ["Where do I choose English on VX-7?", "VX-7/r5/5.1"],
    ["Where can I export individual frames as PNG files on the VX-4?", "VX-4/r3/3.2"],
    ["Where do I select TIFF on VX-7?", "VX-7/r5/3.2"],
    ["Where do I compare the timestamps for VX-7 E17?", "VX-7/r5/2.1"],
    ["Where do I choose a color profile for VX-7 E52?", "VX-7/r5/2.3"],
    ["How long does VX-4 retain logs?", "VX-4/r3/3.1"],
    ["Wie lange bleiben die Protokolle der VX-4 gespeichert?", "VX-4/r3/3.1"],
    ["VX-7 的日志能保存多久？", "VX-7/r5/3.1"],
  ]) assert.equal(retrieve(question).source?.id, id, question);
});

test("a related location, a frame rate or a matching code alone cannot answer the question", () => {
  for (const [question, reason] of [
    ["Where does VX-7 show E24?", "missing-location"],
    ["Where does VX-7 export images?", "missing-location"],
    ["How long does VX-4 show E39?", "missing-duration"],
    ["HOW   LONG does the VX-7 preview last?", "missing-duration"],
    ["Ｗｈｅｒｅ are event logs on the VX-4?", "missing-location"],
  ]) {
    const result = retrieve(question);
    assert.equal(result.reason, reason);
    assert.equal(result.source, null);
  }
});

test("the earlier 88 decisions are unchanged by the detail check", () => {
  for (const { question } of Object.values(suites).flat()) {
    const before = compareWording(question).selected;
    const after = retrieve(question);
    assert.equal(after.source?.id, before.source?.id, question);
    assert.equal(after.reason, before.reason, question);
  }
});

test("published diagnostic tables match the raw baseline and the current retriever", () => {
  const report = readFileSync(new URL("../eval/intent/README.md", import.meta.url), "utf8");
  assert.ok(report.includes(tables(frozen, live)), "Review node eval/intent/run.js and update the report");
});
