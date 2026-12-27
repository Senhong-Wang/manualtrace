import { cases } from "./cases.js";
import { retrieve, strategies } from "./retrieve.js";

export function evaluate(suite = cases) {
  return strategies.map(strategy => {
    const rows = suite.map(item => {
      const result = retrieve(item.question, strategy);
      const actual = result.source?.id ?? null;
      return { ...item, actual, reason: result.reason, pass: actual === item.expected };
    });
    const answerable = rows.filter(r => r.expected !== null);
    const unsupported = rows.filter(r => r.expected === null);
    return {
      strategy,
      citations: answerable.filter(r => r.pass).length,
      possible: answerable.length,
      abstentions: unsupported.filter(r => r.pass).length,
      unsupported: unsupported.length,
      wrongAnswers: rows.filter(r => !r.pass && r.actual !== null).length,
      missedAnswers: answerable.filter(r => r.actual === null).length,
      passed: rows.filter(r => r.pass).length,
      total: rows.length,
      rows,
    };
  });
}
