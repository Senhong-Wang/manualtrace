import { readFileSync } from "node:fs";
import { retrieve } from "../../docs/lib/retrieve.js";

function fixture(name) {
  return JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
}

export const questions = fixture("questions.json");
export const baseline = fixture("baseline.json");
export const languages = ["en", "de", "zh"];

export function outcome(expected, actual) {
  if (actual === null) return expected === null ? "refusal" : "miss";
  return actual === expected ? "citation" : "wrong";
}

export function compare(lookup = retrieve) {
  const prior = new Map(baseline.rows.map(item => [item.id, item]));
  return questions.flatMap(item => languages.map(language => {
    const { id, expected } = item;
    // The frozen run records a section path or a refusal reason, never free text.
    const before = prior.get(id)[language];
    const previous = outcome(expected, before.includes("/") ? before : null);
    const { source, reason } = lookup(item[language], baseline.strategy);
    const current = outcome(expected, source?.id ?? null);
    return { id, language, expected, before, previous, after: source?.id ?? reason, current };
  }));
}

export function summarize(rows, key) {
  const count = status => rows.filter(row => row[key] === status).length;
  return {
    questions: rows.length, citations: count("citation"), refusals: count("refusal"),
    wrongCitations: count("wrong"), missedAnswers: count("miss"),
    passed: count("citation") + count("refusal"),
  };
}
