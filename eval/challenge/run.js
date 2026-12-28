import { baseline, compare, languages, summarize } from "./compare.js";

const rows = compare();
console.log("Frozen reference", baseline.revision, "· strategy", baseline.strategy);
console.table(["all", ...languages].flatMap(language => {
  const subset = rows.filter(row => language === "all" || row.language === language);
  return ["previous", "current"].map(run => ({ language, run, ...summarize(subset, run) }));
}));

const changes = rows.filter(row => row.before !== row.after);
if (changes.length) {
  console.log("Changed decisions, including changes to refusal reasons");
  console.table(changes);
}
console.log("Current errors");
console.table(rows.filter(row => ["wrong", "miss"].includes(row.current)));
