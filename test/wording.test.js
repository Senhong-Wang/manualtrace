import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { editions, manuals } from "../docs/lib/manuals.js";
import { compareWording, retrieve } from "../docs/lib/retrieve.js";
import { languages } from "../eval/challenge/compare.js";
import { compare, pairs, suites, table } from "../eval/wording/compare.js";

test("the paired probes have distinct questions and current references", () => {
  const seen = new Set();
  for (const { question } of Object.values(suites).flat()) {
    const key = question.trim().normalize("NFKC").toLowerCase();
    assert.ok(key && !seen.has(key), question);
    seen.add(key);
  }
  assert.equal(pairs.length, 9);
  for (const language of languages) {
    assert.equal(pairs.filter(pair => pair.language === language).length, 3);
  }
  for (const { expected, why } of pairs) {
    assert.ok(why.trim());
    assert.ok(manuals.some(page => page.id === expected && page.revision === editions[page.model]));
  }
});

test("each supported probe gets its exact section and its near neighbor gets no citation", () => {
  for (const { supported, unsupported, expected } of pairs) {
    assert.equal(retrieve(supported).source?.id, expected, supported);
    assert.equal(retrieve(unsupported).source, null, unsupported);
  }
});

test("question wording changes leave identifiers, amounts, units, attributes and negation intact", () => {
  for (const [question, words] of [
    ["Wofür steht E-52S bei der VX-7?", ["e52s", "vx7"]],
    ["VX-7S E17", ["vx7s", "e17"]],
    ["VX-7 E17 12 ms", ["e17", "12", "ms"]],
    ["Warum meldet die VX-4 E17 nicht?", ["e17", "nicht"]],
    ["Does VX-7 TIFF export not preserve 16 bits?", ["not", "16", "bit"]],
    ["请问 VX-4 的显示语言不能自动切换吗？", ["不", "自动"]],
    ["VX-4 支持图片导出吗，预览帧率呢？", ["吗", "rate"]],
  ]) {
    const result = retrieve(question);
    for (const word of words) assert.ok(result.terms.includes(word), question + " · " + word);
    assert.equal(result.source, null, question);
  }
});

test("two forms of an unsupported detail fail even when the number exists in the index", () => {
  for (const suffix of ["12 bits", "12-bit pixel values"]) {
    const { normalized, selected } = compareWording("Does VX-7 TIFF export preserve " + suffix + "?");
    assert.equal(normalized.source.id, "VX-7/r5/3.2");
    assert.equal(selected.reason, "partial-match");
    assert.equal(selected.source, null);
  }
});

test("the selected policy preserves earlier correct decisions on the original suites", () => {
  for (const suite of [suites.Regression, suites.Challenge]) {
    const errors = compare(suite).filter(({ original, selected }) =>
      selected === "wrong" || (["refusal", "citation"].includes(original) && original !== selected));
    assert.deepEqual(errors, []);
  }
});

test("the published wording comparison matches a fresh replay", () => {
  const report = readFileSync(new URL("../eval/wording/README.md", import.meta.url), "utf8");
  assert.ok(report.includes(table()), "Run node eval/wording/run.js and review the table");
});
