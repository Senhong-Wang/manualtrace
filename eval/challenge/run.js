import { writeFileSync } from "node:fs";
import { baseline, compare, languages, summarize } from "./compare.js";
import { renderReport } from "./report.js";

const rows = compare();
console.log("Frozen reference", baseline.revision, "· strategy", baseline.strategy);
console.table(["all", ...languages].flatMap(language => {
  const subset = rows.filter(row => language === "all" || row.language === language);
  return ["previous", "current"].map(run => ({ language, run, ...summarize(subset, run) }));
}));

const decisions = rows.map(({ ranking, ...decision }) => decision);
const changes = decisions.filter(row => row.before !== row.after);
if (changes.length) {
  console.log("Changed decisions, including changes to refusal reasons");
  console.table(changes);
}
const wrong = decisions.filter(row => row.current === "wrong");
if (wrong.length) {
  console.log("Current wrong citations");
  console.table(wrong);
}
const report = renderReport(rows);
console.log(report);
if (process.argv.includes("--write-report")) {
  writeFileSync(new URL("ranking.md", import.meta.url), report);
}
