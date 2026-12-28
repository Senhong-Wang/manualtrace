import { languages, outcome, summarize } from "./compare.js";

export function rankingStats(rows) {
  const valid = rows.filter(row => row.expected !== null);
  const misses = valid.filter(row => row.current === "miss");
  const countAt = k => valid.filter(({ ranking }) => ranking.rank !== null && ranking.rank <= k).length;
  return {
    answerable: valid.length,
    top1: countAt(1),
    top3: countAt(3),
    cited: valid.filter(row => row.current === "citation").length,
    blockedFirst: misses.filter(row => row.ranking.rank === 1).length,
    rankedLower: misses.filter(row => row.ranking.rank > 1).length,
    absent: misses.filter(row => row.ranking.rank === null).length,
  };
}

export function renderReport(rows) {
  const all = rankingStats(rows);
  const misses = rows.filter(row => row.current === "miss");
  const top = rows.map(row => ({ first: outcome(row.expected, row.ranking.first) }));
  const policies = [
    ["First eligible topic match", summarize(top, "first")],
    ["Evidence checks enabled", summarize(rows, "current")],
  ];
  const out = [
    "# Where did the correct section go?",
    "",
    `The correct section ranked first in **${all.blockedFirst} of ${misses.length} missed answers**. ` +
      `Always citing the first eligible match would produce **${policies[0][1].wrongCitations} wrong citations** across ${rows.length} questions.`,
    "",
    "## Answerable questions",
    "",
    "| Language | Questions | Top 1 | Top 3 | Correct citations | Missed at #1 | Missed below #1 | No match |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const language of [...languages, "all"]) {
    const s = language === "all" ? all : rankingStats(rows.filter(row => row.language === language));
    out.push(`| ${language.toUpperCase()} | ${s.answerable} | ${s.top1} | ${s.top3} | ${s.cited} | ${s.blockedFirst} | ${s.rankedLower} | ${s.absent} |`);
  }
  out.push("",
    "Top 1 and Top 3 count the expected section in the first one or three candidates **before** the final decision. The trace retains the retriever’s order and model, revision and code filters. A candidate needs a positive score and at least one match beyond the model name.",
    "",
    "## What if we always used the first candidate?",
    "",
    "| Policy | Correct citations | Correct refusals | Wrong citations | Missed answers | Passed |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
  );
  for (const [label, s] of policies) {
    out.push(`| ${label} | ${s.citations} | ${s.refusals} | ${s.wrongCitations} | ${s.missedAnswers} | ${s.passed}/${s.questions} |`);
  }
  out.push("",
    "Both rows use the same search results across all questions, including unsupported requests. The first policy only refuses when there is no eligible topic match. It is an offline comparison and does not change the live tool.",
    "",
    "## Missed answers by question",
    "",
    "| Intent | Language | Expected | Rank | First candidate | Topic terms matched | Terms absent from index | Decision |",
    "| --- | --- | --- | ---: | --- | ---: | --- | --- |",
  );
  for (const { id, language, expected, ranking: r, after } of misses) {
    out.push(`| ${id} | ${language} | ${expected} | ${r.rank ?? "—"} | ${r.first ?? "—"} | ${r.matched}/${r.terms} | ${r.unknown.join(", ") || "—"} | ${after} |`);
  }
  out.push("",
    "Coverage is measured on the first candidate using distinct normalized topic terms. A term is absent if it matches no page in the full index, including archived sections. The two signals can overlap.",
    "",
    "These are synthetic translations of ten intents. See the [questions](questions.json), [method and limitations](README.md) and [diagnostic code](compare.js). Regenerate this report from the repository root with `node eval/challenge/run.js --write-report`.",
    "");
  return out.join("\n");
}
