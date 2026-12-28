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

// Read the retriever's own ordered trace. A matching camera name alone
// cannot establish that the search found a section about the question.
export function inspectRanking({ models, terms, ranked }, expected) {
  const modelTerms = new Set(models.map(model => model.toLowerCase().replace("-", "")));
  const topic = terms.filter(term => !modelTerms.has(term));
  const matches = row => row.matched.filter(term => topic.includes(term));
  const candidates = ranked.filter(row => !row.exclude && row.score > 0 && matches(row).length);
  const first = candidates[0];
  const position = candidates.findIndex(row => row.page.id === expected);
  // Use the entire index here, including pages excluded by model or edition.
  const unknown = topic.filter(term => !ranked.some(row => row.matched.includes(term)));
  return {
    first: first?.page.id ?? null,
    rank: position < 0 ? null : position + 1,
    matched: first ? matches(first).length : 0,
    terms: topic.length,
    unknown,
  };
}

export function compare(lookup = retrieve) {
  const prior = new Map(baseline.rows.map(item => [item.id, item]));
  return questions.flatMap(item => languages.map(language => {
    const { id, expected } = item;
    // The frozen run records a section path or a refusal reason, never free text.
    const before = prior.get(id)[language];
    const previous = outcome(expected, before.includes("/") ? before : null);
    const result = lookup(item[language], baseline.strategy);
    const { source, reason } = result;
    const current = outcome(expected, source?.id ?? null);
    const ranking = inspectRanking(result, expected);
    return { id, language, expected, before, previous, after: source?.id ?? reason, current, ranking };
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
