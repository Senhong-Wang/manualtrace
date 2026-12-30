import { baseline, capture, score, stats, tables } from "./measure.js";

const current = capture();
if (process.argv.includes("--json")) {
  console.log("[\n  " + current.map(row => JSON.stringify(row)).join(",\n  ") + "\n]");
} else {
  const frozen = score(baseline);
  const groups = score(current);
  console.log(tables(frozen, groups));
  console.table([frozen, groups].map((sample, index) => {
    const { both, directOnly, rewriteOnly, neither, complete, directWithheld, rewriteWithheld } = stats(sample);
    return { run: index ? "Current" : "Frozen", both, directOnly, rewriteOnly, neither,
      complete, directWithheld, rewriteWithheld };
  }));

  console.log("\nCurrent decisions. Rank counts eligible sections with at least one topic match.");
  const answer = row => row.source ?? row.reason;
  console.table(groups.map(({ id, direct, rewrite, contrast, sameTerms }) => ({
    id, directRank: direct.rank, direct: answer(direct), rewriteRank: rewrite.rank, rewrite: answer(rewrite),
    contrast: answer(contrast), sameTerms,
  })));
  const before = new Map(baseline.map(row => [row.id, answer(row)]));
  console.log("\nChanges since the frozen run");
  console.table(current.filter(row => before.get(row.id) !== answer(row)).map(row => ({
    id: row.id, before: before.get(row.id), after: answer(row),
  })));
}
