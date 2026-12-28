# When one citation only answers half the question

> Which image export formats and languages does VX-7 support?

[Try **Two topics**](https://senhong-wang.github.io/manualtrace/) · [Inspect all 30 questions and labels](questions.json) · [Frozen decisions](baseline.json)

The original tool cited [§3.2](https://senhong-wang.github.io/manualtrace/#library/VX-7/r5/3.2). PNG and TIFF answer the export question, but the display languages live in [§5.1](https://senhong-wang.github.io/manualtrace/#library/VX-7/r5/5.1). The old rule accepted three of four topic terms, clearing its 65% threshold while losing an entire request.

The [updated rule](../../docs/lib/retrieve.js) looks for a conjunction and an uncovered term that occurs in another current heading for the same camera. When both conditions hold, the single-section tool asks for separate lookups. Asking for “PNG and TIFF” still returns one section. The MCP client receives no rejected passage.

## Paired results

The [original revision](https://github.com/Senhong-Wang/manualtrace/commit/895b9227254d25350f94fed3ef8a44f05fb5a8b7) ran before the rule change. Each language has five answerable and five unsupported questions. An exact citation must match model, revision and section. An unsupported request must return no section. “Wrong” includes any partial citation. “Missed” means the tool withheld an answer it should have given.

| Run | Exact citations | Correct refusals | Wrong | Missed | Passed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Frozen baseline | 7/15 | 14/15 | 1 | 8 | 21/30 |
| With the compound question check | 7/15 | 15/15 | 0 | 8 | 22/30 |
| ↳ English | 4/5 | 5/5 | 0 | 1 | 9/10 |
| ↳ German | 1/5 | 5/5 | 0 | 4 | 6/10 |
| ↳ Chinese | 2/5 | 5/5 | 0 | 3 | 7/10 |

Only the English compound request changed from wrong to correct. The German and Chinese versions already triggered a refusal, but now give the more specific reason `multiple-topics`. The [original 36 regression cases](../README.md) had no decision changes.

## Where the system still fails

The [ranking report](ranking.md) separates retrieval from the decision to cite. On the 15 answerable questions, the correct section ranked first 14 times and second once. Of the eight refusals on those questions, seven discarded the correct first match. The Chinese question about archived recipes ranked the incompatible-recipe section above the storage limit.

All eight missed requests had both an out-of-vocabulary term and less than 65% topic coverage. Removing either check alone would leave the other in place. A better ranker alone would also leave the seven correctly ranked misses unresolved if the accepted passage and coverage rules stay the same.

The opposite policy also has a cost. Selecting the first eligible topic match would produce 13 wrong citations. Twelve would answer unsupported questions, and one would return the wrong recipe section. The comparison keeps the model, edition and code filters fixed.

- **Vocabulary.** The German E24 phrasing includes *wofür*. The evidence check rejects unfamiliar words even when the code is exact.
- **Paraphrases.** All three questions about preserving 16-bit pixel values failed. Only the log history question retrieved the correct section in all three languages.
- **Partial evidence.** The rule can miss a request without an explicit conjunction or a recognizable heading. It cannot combine passages or verify semantic completeness.

## Reproduce the comparison

From the repository root, with Node.js 22.12 or newer, run the following commands.

```sh
node eval/challenge/run.js
node --test test/challenge.test.js
```

The first command compares the current retriever against the read-only [baseline](baseline.json) by intent and language, then reports candidate ranks and refusal reasons. Each frozen decision stores either a section path or a refusal reason. The second checks labels, distinct questions, failure accounting, regressions and report freshness. After an intentional change, run `node eval/challenge/run.js --write-report` and review the diff. This updates only the derived ranking report.

These ten synthetic intents share labels across translations. They produce 30 related observations. The labels were written before the first run, and the rule was designed after observing its errors. This is a development comparison on fictional data. Generalization would require fresh questions and independent review.
