import { readFileSync, writeFileSync } from "node:fs";
import { evaluate } from "../docs/lib/evaluate.js";

const results = evaluate();
console.table(results.map(({ rows, ...counts }) => counts));
const guarded = results.find(item => item.strategy === "guarded");
for (const row of guarded.rows.filter(r => !r.pass)) {
  console.log(row.question, "→", row.actual ?? row.reason, "| expected", row.expected ?? "abstain");
}

const snapshot = new URL("results.json", import.meta.url);
const json = JSON.stringify(results, null, 2) + "\n";
if (process.argv.includes("--write")) {
  writeFileSync(snapshot, json);
} else if (process.argv.includes("--check") && json !== readFileSync(snapshot, "utf8")) {
  console.error("Changed decisions. Review the diff before running npm run eval -- --write.");
  process.exitCode = 1;
}
