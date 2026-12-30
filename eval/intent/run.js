import { languages } from "../challenge/compare.js";
import { baseline, capture, score, stats } from "./measure.js";

const current = capture();
if (process.argv.includes("--json")) {
  console.log("[\n  " + current.map(row => JSON.stringify(row)).join(",\n  ") + "\n]");
} else {
  for (const [label, rows] of [["Frozen", baseline], ["Current", current]]) {
    const groups = score(rows);
    console.log("\n" + label);
    console.table([...languages, "all"].map(language => ({
      language, ...stats(groups.filter(g => language === "all" || g.language === language)),
    })));
    console.table([...new Set(groups.map(g => g.change))].map(change => {
      const sample = stats(groups.filter(g => g.change === change));
      return { change, contrasts: sample.groups, falseCitations: sample.falseCitations, sameTerms: sample.sameTerms };
    }));
  }

  console.log("\nCurrent decisions. Rank counts eligible sections with at least one topic match.");
  const answer = row => row.source ?? row.reason;
  console.table(score(current).map(({ id, direct, rewrite, contrast, sameTerms }) => ({
    id, directRank: direct.rank, direct: answer(direct), rewriteRank: rewrite.rank, rewrite: answer(rewrite),
    contrast: answer(contrast), sameTerms,
  })));
  const before = new Map(baseline.map(row => [row.id, answer(row)]));
  console.log("\nChanges since the frozen run");
  console.table(current.filter(row => before.get(row.id) !== answer(row)).map(row => ({
    id: row.id, before: before.get(row.id), after: answer(row),
  })));
}
