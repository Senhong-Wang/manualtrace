import { readFileSync } from "node:fs";
import { languages, outcome, summarize } from "../challenge/compare.js";
import { prompts, variants } from "../intent/measure.js";
import { suites } from "../wording/compare.js";
import { replay } from "./policy.js";

export const probes = JSON.parse(readFileSync(new URL("probes.json", import.meta.url), "utf8"));

function byVariant(items, variant) {
  return items.flatMap(item => languages.map(language => ({
    id: item.id + "/" + language + "/" + variant, language,
    question: item[language][variant], expected: variant === "contrast" ? null : item.expected,
  })));
}

export const groups = {
  ...Object.fromEntries(variants.map(v => ["Dev " + v, byVariant(prompts, v)])),
  "Probe cause": byVariant(probes, "cause"),
  "Probe contrast": byVariant(probes, "contrast"),
  ...suites,
};

export async function measure(lookup) {
  const rows = [];
  for (const [group, items] of Object.entries(groups)) {
    for (const { id, language, question, expected } of items) {
      const calls = await replay(question, lookup);
      const score = call => outcome(expected, call.source?.id ?? null);
      rows.push({ group, id, language, expected, calls, first: score(calls[0]), last: score(calls.at(-1)) });
    }
  }
  return rows;
}

function completePairs(rows, key) {
  const marks = new Map(rows.filter(r => r.group.startsWith("Probe ")).map(r => [r.id, r[key]]));
  return groups["Probe cause"].filter(({ id }) =>
    marks.get(id) === "citation" && marks.get(id.replace(/cause$/, "contrast")) === "refusal").length;
}

export function table(rows) {
  const lines = [
    "| Questions | Count | Exact citations | Correct refusals | Misses | Wrong citations | Tool calls |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  const delta = (a, b) => a + " → " + b;
  for (const [name, items] of Object.entries(groups)) {
    const subset = rows.filter(r => r.group === name);
    if (subset.length !== items.length) throw new Error("Incomplete replay for " + name);
    const before = summarize(subset, "first");
    const after = summarize(subset, "last");
    const counts = ["citations", "refusals", "missedAnswers", "wrongCitations"]
      .map(metric => delta(before[metric], after[metric]));
    const calls = subset.reduce((sum, r) => sum + r.calls.length, 0);
    lines.push("| " + [name, subset.length, ...counts, delta(subset.length, calls)].join(" | ") + " |");
  }
  const pairs = delta(completePairs(rows, "first"), completePairs(rows, "last"));
  lines.push("", "**Complete probe pairs** " + pairs + " out of " + groups["Probe cause"].length + ".");
  return lines.join("\n");
}
