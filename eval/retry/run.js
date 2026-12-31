import { withTool } from "./client.js";
import { replay } from "./policy.js";

const args = process.argv.slice(2);
if (args.length === 2 && args[0] === "--ask" && args[1].trim() && args[1].length <= 300) {
  const calls = await withTool(lookup => replay(args[1], lookup));
  for (const [i, { question, source, reason }] of calls.entries()) {
    console.log("Call " + (i + 1) + "  " + question);
    console.log(source ? "[" + source.id + "] " + source.text : "Refused (" + reason + ")");
  }
} else if (!args.length || (args.length === 1 && args[0] === "--json")) {
  const { measure, table } = await import("./measure.js");
  const rows = await withTool(measure);
  if (args.length) {
    console.log(JSON.stringify(rows, null, 2));
  } else {
    console.log(table(rows));
    console.log("\nAll retries");
    console.table(rows.filter(r => r.calls.length > 1).map(({ id, calls: [a, b] }) => ({
      id, question: a.question, retry: b.question, decision: b.source?.id ?? b.reason,
    })));
  }
} else {
  console.error('Usage: node eval/retry/run.js [--json | --ask "question of 1–300 characters"]');
  process.exitCode = 1;
}
