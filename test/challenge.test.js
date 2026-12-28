import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { cases } from "../docs/lib/cases.js";
import { retrieve } from "../docs/lib/retrieve.js";
import { manuals, editions } from "../docs/lib/manuals.js";
import { baseline, compare, inspectRanking, languages, outcome, questions, summarize } from "../eval/challenge/compare.js";
import { rankingStats, renderReport } from "../eval/challenge/report.js";

test("each challenge intent has three distinct new phrasings and a documented label", () => {
  const seen = new Set(cases.map(item => item.question.normalize("NFKC").toLowerCase()));
  const current = new Set(manuals.filter(p => p.revision === editions[p.model]).map(p => p.id));
  const ids = questions.map(item => item.id);
  assert.equal(new Set(ids).size, 10);
  assert.equal(ids.length, 10);
  assert.deepEqual(baseline.rows.map(item => item.id), ids);
  for (const [i, item] of questions.entries()) {
    assert.ok(item.expected === null || current.has(item.expected));
    assert.ok(item.why.trim());
    for (const language of languages) {
      const question = item[language].trim().normalize("NFKC").toLowerCase();
      assert.ok(question && !seen.has(question), question);
      seen.add(question);
      const frozen = baseline.rows[i][language];
      assert.ok(current.has(frozen) || ["unknown-model", "weak-match", "ambiguous"].includes(frozen));
    }
  }
});

test("wrong evidence counts as an error even when it answers part of a request", () => {
  assert.equal(outcome(null, "VX-7/r5/3.2"), "wrong");
  assert.equal(outcome("VX-7/r5/2.1", "VX-7/r4/2.1"), "wrong");
  assert.equal(outcome(null, null), "refusal");
  assert.equal(outcome("VX-7/r5/3.2", null), "miss");
  assert.equal(outcome("VX-7/r5/3.2", "VX-7/r5/3.2"), "citation");
});

test("split a compound request when a separate current heading covers the missing feature", () => {
  const prompt = questions.find(item => item.id === "two-topics");
  for (const q of [...languages.map(lang => prompt[lang]), "VX-4 preview frame rate and recipe capacity"]) {
    const result = retrieve(q);
    assert.equal(result.reason, "multiple-topics", q);
    assert.equal(result.source, null);
  }
});

test("a conjunction alone cannot block a single supported topic", () => {
  assert.equal(retrieve("VX-7 image export PNG and TIFF").source.id, "VX-7/r5/3.2");
  assert.equal(retrieve("VX-7 log and retention").source.id, "VX-7/r5/3.1");
});

test("challenge comparisons protect correct decisions while allowing known errors to improve", () => {
  const rows = compare();
  assert.deepEqual(summarize(rows, "previous"), {
    questions: 30, citations: 7, refusals: 14, wrongCitations: 1, missedAnswers: 8, passed: 21,
  });
  const regressions = rows.filter(row =>
    (["citation", "refusal"].includes(row.previous) && row.current !== row.previous) ||
    (row.previous !== "wrong" && row.current === "wrong"));
  assert.deepEqual(regressions, []);
});

test("ranking preserves scope while vocabulary checks include the entire index", () => {
  const trace = {
    models: ["VX-7"], terms: ["vx7", "export", "image", "old", "newword"],
    ranked: [
      { page: { id: "archive" }, matched: ["old"], score: 9, exclude: "Old revision" },
      { page: { id: "unrelated" }, matched: ["vx7"], score: 8 },
      { page: { id: "other" }, matched: ["image"], score: 7, exclude: "Other model" },
      { page: { id: "wrong" }, matched: ["vx7", "export"], score: 6 },
      { page: { id: "target" }, matched: ["image"], score: 5 },
    ],
  };
  assert.deepEqual(inspectRanking(trace, "target"), {
    first: "wrong", rank: 2, matched: 1, terms: 4, unknown: ["newword"],
  });
  assert.equal(inspectRanking(trace, "archive").rank, null);
});

test("model-only matches cannot turn a refusal into a citation", () => {
  const ranking = inspectRanking(retrieve("VX-7 warranty"), "VX-7/r5/3.1");
  assert.equal(ranking.first, null);
  assert.equal(ranking.rank, null);
});

test("rank cutoffs distinguish blocked, lower and absent targets and exclude unsupported queries", () => {
  const data = [1, 2, 3, 4, null].map(rank => ({
    expected: "target", current: "miss", ranking: { rank },
  }));
  data.push({ expected: null, current: "refusal", ranking: { rank: null } });
  data.push({ expected: "target", current: "citation", ranking: { rank: 1 } });
  assert.deepEqual(rankingStats(data), {
    answerable: 6, top1: 2, top3: 4, cited: 1, blockedFirst: 1, rankedLower: 3, absent: 1,
  });
});

test("the published ranking report matches a fresh replay", () => {
  const file = new URL("../eval/challenge/ranking.md", import.meta.url);
  assert.equal(readFileSync(file, "utf8"), renderReport(compare()),
    "Review the changed rankings with node eval/challenge/run.js --write-report");
});
