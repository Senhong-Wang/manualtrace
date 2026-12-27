import assert from "node:assert/strict";
import { test } from "node:test";
import { manuals, editions } from "../docs/lib/manuals.js";
import { retrieve } from "../docs/lib/retrieve.js";
import { evaluate } from "../docs/lib/evaluate.js";
import { cases } from "../docs/lib/cases.js";

test("the manifest, section IDs and labelled references agree", () => {
  const ids = new Set(manuals.map(page => page.id));
  assert.equal(ids.size, manuals.length);
  assert.equal(new Set(cases.map(item => item.question)).size, cases.length);
  for (const { expected } of cases) {
    if (!expected) continue;
    const page = manuals.find(p => p.id === expected);
    assert.ok(page, expected);
    assert.equal(page.revision, editions[page.model]);
  }
});

test("an archived section can score higher than the applicable one", () => {
  const question = "What does E17 mean on VX-7?";
  assert.match(retrieve(question, "bm25").message, /12 ms/);
  const result = retrieve(question);
  assert.equal(result.ranked[0].exclude, "Old revision");
  assert.match(result.message, /8 ms/);
  assert.equal(result.message, result.source.text);
  assert.equal(result.source.id, "VX-7/r5/2.1");
});

test("the same code resolves differently for each model, even with Unicode punctuation", () => {
  assert.equal(retrieve("ＶＸ－４　Ｅ１７").source.title, "Missing reference image");
  assert.equal(retrieve("vx‑7 e-17").source.title, "Trigger clock drift");
  assert.equal(retrieve("VX 7 e17 E-17").source.id, "VX-7/r5/2.1");
});

test("the German and Chinese glossaries retrieve the same section", () => {
  for (const text of ["VX7 event log retention", "VX-7 Ereignisprotokoll", "VX-7 日志保存多久？"]) {
    assert.equal(retrieve(text).source.id, "VX-7/r5/3.1");
  }
});

for (const [question, reason] of [
  ["E17", "missing-model"],
  ["VX-4 and VX-7 E17", "multiple-models"],
  ["VX-70 E17", "unknown-model"],
  ["VX-7A E17", "unknown-model"],
  ["VX-7 E17 and E24", "multiple-codes"],
  ["VX-7 Rev. 4 E17", "unsupported-revision"],
  ["VX-4", "no-topic"],
  ["VX-4 E52", "no-source"],
  ["VX-7 E17a", "no-source"],
  ["VX-7 image export Bluetooth", "weak-match"],
  ["VX-4 preview", "ambiguous"],
  ["  ", "invalid-query"],
  ["x".repeat(301), "invalid-query"],
]) {
  test("abstain for " + reason + " (" + question.slice(0, 32) + ")", () => {
    const result = retrieve(question);
    assert.equal(result.reason, reason);
    assert.equal(result.source, null);
  });
}

test("all known and unknown code/model pairs respect the manifest", () => {
  for (const [model, revision] of Object.entries(editions)) {
    for (let n = 0; n < 100; n++) {
      const code = "E" + String(n).padStart(2, "0");
      const expected = manuals.find(p => p.model === model && p.revision === revision && p.code === code);
      assert.equal(retrieve(model + " " + code).source, expected ?? null);
    }
  }
});

test("scoring separates a wrong citation from a missed answer and a correct refusal", () => {
  const report = evaluate([
    { question: "VX-4 E17", expected: "VX-4/r3/2.1" },
    { question: "VX-7 E17", expected: "VX-4/r3/2.1" },
    { question: "VX-7 E99", expected: null },
    { question: "VX-7 unknown", expected: "VX-7/r5/2.1" },
  ]).find(r => r.strategy === "guarded");
  assert.equal(report.citations, 1);
  assert.equal(report.abstentions, 1);
  assert.equal(report.wrongAnswers, 1);
  assert.equal(report.missedAnswers, 1);
  assert.equal(report.passed, 2);
});
