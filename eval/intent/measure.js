import { readFileSync } from "node:fs";
import { retrieve } from "../../docs/lib/retrieve.js";
import { inspectRanking, languages, outcome } from "../challenge/compare.js";

export const prompts = JSON.parse(readFileSync(new URL("prompts.json", import.meta.url), "utf8"));
export const baseline = JSON.parse(readFileSync(new URL("baseline.json", import.meta.url), "utf8"));
export const variants = ["direct", "rewrite", "contrast"];

export function capture(lookup = retrieve) {
  return prompts.flatMap(item => languages.flatMap(language => variants.map(variant => {
    const expected = variant === "contrast" ? null : item.expected;
    const trace = lookup(item[language][variant]);
    const { first, rank, unknown } = inspectRanking(trace, expected);
    return {
      id: [item.id, language, variant].join("/"),
      terms: trace.terms, first, rank, unknown,
      source: trace.source?.id ?? null,
      reason: trace.reason,
    };
  })));
}

export function score(rows) {
  const index = new Map(rows.map(row => [row.id, row]));
  if (index.size !== rows.length || rows.length !== prompts.length * languages.length * variants.length) {
    throw new Error("Expected one decision per prompt");
  }
  return prompts.flatMap(item => languages.map(language => {
    const id = item.id + "/" + language;
    const [direct, rewrite, contrast] = variants.map(variant => {
      const row = index.get(id + "/" + variant);
      if (!row || (row.source === null) === (row.reason === null)) {
        throw new Error("Missing or contradictory decision for " + id + "/" + variant);
      }
      const expected = variant === "contrast" ? null : item.expected;
      return { ...row, result: outcome(expected, row.source) };
    });
    const sameTerms = direct.terms.length === contrast.terms.length &&
      direct.terms.every(term => contrast.terms.includes(term));
    return { id, language, change: item.change, direct, rewrite, contrast, sameTerms };
  }));
}

export function stats(groups) {
  const count = test => groups.filter(test).length;
  const both = count(g => g.direct.result === "citation" && g.rewrite.result === "citation");
  const direct = count(g => g.direct.result === "citation");
  const rewrite = count(g => g.rewrite.result === "citation");
  const withheld = key => count(g => g[key].rank === 1 && g[key].result === "miss");
  return {
    groups: groups.length,
    directFirst: count(g => g.direct.rank === 1), direct, directWithheld: withheld("direct"),
    rewriteFirst: count(g => g.rewrite.rank === 1), rewrite, rewriteWithheld: withheld("rewrite"),
    both, directOnly: direct - both, rewriteOnly: rewrite - both, neither: groups.length - direct - rewrite + both,
    falseCitations: count(g => g.contrast.result === "wrong"),
    complete: count(g => g.direct.result === "citation" && g.rewrite.result === "citation" &&
      g.contrast.result === "refusal"),
    sameTerms: count(g => g.sameTerms),
  };
}

export function tables(frozen, current) {
  const lines = [
    "| Language | Groups | Direct first | Direct cited | Rewrite first | Rewrite cited | Wrong on contrast before | Wrong now |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const language of [...languages, "all"]) {
    const filter = g => language === "all" || g.language === language;
    const old = stats(frozen.filter(filter));
    const now = stats(current.filter(filter));
    lines.push("| " + [language.toUpperCase(), now.groups, now.directFirst, now.direct,
      now.rewriteFirst, now.rewrite, old.falseCitations, now.falseCitations].join(" | ") + " |");
  }
  lines.push("", "| Change | Contrasts | Same terms as direct | Wrong before | Wrong now |",
    "| --- | ---: | ---: | ---: | ---: |");
  for (const change of new Set(prompts.map(item => item.change))) {
    const old = stats(frozen.filter(g => g.change === change));
    const now = stats(current.filter(g => g.change === change));
    lines.push("| " + [change, now.groups, old.sameTerms, old.falseCitations, now.falseCitations].join(" | ") + " |");
  }
  return lines.join("\n");
}
