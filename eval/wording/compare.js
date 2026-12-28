import { readFileSync } from "node:fs";
import { cases } from "../../docs/lib/cases.js";
import { compareWording } from "../../docs/lib/retrieve.js";
import { languages, outcome, questions, summarize } from "../challenge/compare.js";

export const pairs = JSON.parse(readFileSync(new URL("pairs.json", import.meta.url), "utf8"));

// Written after inspecting the first run. Keep these out of the original pairs.
const followUps = [
  ["Which VX-7 export format can preserve the original timestamps?", null],
  ["Does VX-7 TIFF export preserve 12-bit pixel values?", null],
  ["Can I set a language preference for each VX-7 user?", null],
  ["Which VX-7 export format keeps the original pixel values?", "VX-7/r5/3.2"],
].map(([question, expected]) => ({ language: "en", question, expected }));

export const suites = {
  Regression: cases,
  Challenge: questions.flatMap(item => languages.map(language => ({
    language, question: item[language], expected: item.expected,
  }))),
  Pairs: pairs.flatMap(({ language, supported, expected, unsupported }) => [
    { language, question: supported, expected },
    { language, question: unsupported, expected: null },
  ]),
  "Follow-ups": followUps,
};

const policies = { original: "Original", normalized: "Normalize", full: "Full coverage", selected: "Both" };

export function compare(items) {
  return items.map(({ question, expected, language }) => {
    const results = compareWording(question);
    const row = { language, question, expected };
    for (const key of Object.keys(policies)) {
      row[key] = outcome(expected, results[key].source?.id ?? null);
    }
    return row;
  });
}

export function table() {
  const lines = [
    "| Suite | Policy | Exact citations | Correct refusals | Wrong citations | Missed answers | Passed |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const [suite, items] of Object.entries(suites)) {
    const rows = compare(items);
    const valid = items.filter(item => item.expected !== null).length;
    for (const [key, name] of Object.entries(policies)) {
      const s = summarize(rows, key);
      lines.push("| " + [suite, name, s.citations + "/" + valid, s.refusals + "/" + (items.length - valid),
        s.wrongCitations, s.missedAnswers, s.passed + "/" + items.length].join(" | ") + " |");
    }
  }
  return lines.join("\n");
}
