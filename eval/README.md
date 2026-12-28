# How to read the evaluation

The system makes one decision per question. It either returns a single current section or withholds evidence. It never writes a new technical specification.

## Experimental setup

The [corpus](../docs/lib/manuals.js) has eight current sections per camera and four superseded sections. The two cameras share some error codes and have model-specific codes. Archive entries intentionally repeat keywords to create hard negatives.

The [36 questions](../docs/lib/cases.js) include 12 per language, with eight answerable and four unsupported in each. Label `null` means the question needs clarification or the current library cannot answer it. A match requires the exact source ID. A wrong citation on an answerable question counts once as a wrong answer. A refusal on an answerable question counts once as a missed answer.

The examples and glossary were written during development. Treat this as a regression suite. A real benchmark would need independent questions, version histories, reviewer labels and a held-out evaluation split.

## Cumulative comparison

1. **Plain BM25** lowercases, normalizes identifiers and removes common question words. It ranks the full library and returns the first positive match. This intentionally simple baseline can return a result based on a model name alone.
2. **Scope** removes superseded editions and enforces a model when one is present. Scores still use document frequencies from the full library.
3. **Glossary** maps selected terms to a shared vocabulary on both sides. For example, German *Ereignisprotokolle* and Chinese *日志* map to *log*.
4. **Guarded lookup** normalizes selected question words and inflections, then requires one known model, one topic and at most one explicit code. A code must belong to the selected section. Unsupported revisions, unknown terms and incomplete coverage trigger refusal. For non-code questions a runner-up above 90% of the leading score triggers clarification.

The [implementation](../docs/lib/retrieve.js) uses BM25 with k1 of 1.2 and b of 0.75. Document length includes the model, title and excerpt. Each distinct query term contributes once. Scores indicate rank. Topic coverage excludes the model token. All remaining normalized tokens must occur in the leading section. The [wording experiment](wording/README.md) tests normalization and this coverage rule separately against the former 65% threshold.

## Failure analysis

| Question | Expected evidence | Observed behavior |
| --- | --- | --- |
| VX-4 rolling audit trail duration | VX-4/r3/3.1 | No terms other than the model match. The glossary misses “audit trail”. |
| Wie viele Prüfprogramme passen auf die VX-7? | VX-7/r5/4.2 | The vocabulary covers recipes but misses the paraphrase *Prüfprogramme*. |

A strict gate reduces the number of passages that reach a downstream assistant. It can also hide useful pages from people who use different vocabulary. A useful next experiment is to compare lexical and semantic retrieval on new paraphrases, while keeping the revision and code checks fixed. Adding these two phrases to the glossary alone would say little about generalization.

Even a correct section may only partially answer a compound question. A [separate multilingual challenge](challenge/README.md) caught a query that matched three out of four topic terms while dropping the language request. The tool now asks for separate lookups if it detects a conjunction and a missing term from another current heading for the same model. A lexical overlap test still cannot prove that the excerpt entails every requested fact. The browser intentionally reveals all ranked candidates. Only the single accepted excerpt or a clarification goes to the MCP client.

## Reproduce

Run from the repository root with Node.js 22.12 or newer.

```sh
node eval/run.js --check
node eval/trace.js --check
```

The first command compares every decision and refusal reason to [the snapshot](results.json). The second verifies the chart in the main README. After an intentional change, run `node eval/run.js --write` and `node eval/trace.js`, review the diff including any new wrong answers, then refresh the summary table if needed.
