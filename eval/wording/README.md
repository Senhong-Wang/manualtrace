# What changes when 16 bits become 12?

Try these questions in the [live demo](https://senhong-wang.github.io/manualtrace/).

| Question | Decision | Evidence |
| --- | --- | --- |
| [Does VX-7 TIFF export preserve **16 bits**?](https://senhong-wang.github.io/manualtrace/#lookup/tiff-16) | Cite [§3.2](https://senhong-wang.github.io/manualtrace/#library/VX-7/r5/3.2) | The section explicitly mentions 16-bit pixel values. |
| [Does VX-7 TIFF export preserve **12 bits**?](https://senhong-wang.github.io/manualtrace/#lookup/tiff-12) | Withhold | The section says nothing about 12-bit input. |

The old vocabulary missed *bits*, so the tool refused both questions. Mapping *bits* to *bit* fixed the first one. It also made the second query look convincing. Four of its five topic terms matched the export section. The remaining number, **12**, appeared elsewhere in the library, including an obsolete clock threshold measured in milliseconds.

**The live tool now requires a single section to cover every remaining topic term.** On [nine paired probes](pairs.json), normalization alone recovered all nine answers but introduced three wrong citations. The stricter check blocked those errors. It also withheld a valid paraphrase in the separate follow-up questions below.

## Four runs on the same manuals

- **Original** replays the [pre-change retriever](https://github.com/Senhong-Wang/manualtrace/tree/9e9482c1c43f4dc4c7469c46978848b95bfcac62). A section must match at least 65% of topic terms and the whole index must recognize every term.
- **Normalize** keeps that threshold. It ignores five German question words, leading *请问* and final *吗* or *呢*. It strips a final *s* only from an unknown alphabetic word of at least four letters whose base occurs in the index. Identifiers, numbers and short units such as *ms* are left intact.
- **Full coverage** keeps the original query vocabulary and requires all topic terms in one section.
- **Both** combines normalization and full coverage. The [browser and MCP server](../../docs/lib/retrieve.js) also check [location and duration](../intent/README.md) after this step. This comparison keeps all four policies at the earlier stage.

All runs share the same documents, BM25 settings, model, edition and code filters, compound-question check and ambiguity rule. A citation must match the exact expected source ID. A wrong citation includes any section returned for an unsupported request. A missed answer is a refusal on an answerable question.

| Suite | Policy | Exact citations | Correct refusals | Wrong citations | Missed answers | Passed |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Regression | Original | 22/24 | 12/12 | 0 | 2 | 34/36 |
| Regression | Normalize | 22/24 | 12/12 | 0 | 2 | 34/36 |
| Regression | Full coverage | 22/24 | 12/12 | 0 | 2 | 34/36 |
| Regression | Both | 22/24 | 12/12 | 0 | 2 | 34/36 |
| Challenge | Original | 7/15 | 15/15 | 0 | 8 | 22/30 |
| Challenge | Normalize | 9/15 | 15/15 | 0 | 6 | 24/30 |
| Challenge | Full coverage | 7/15 | 15/15 | 0 | 8 | 22/30 |
| Challenge | Both | 8/15 | 15/15 | 0 | 7 | 23/30 |
| Pairs | Original | 0/9 | 9/9 | 0 | 9 | 9/18 |
| Pairs | Normalize | 9/9 | 6/9 | 3 | 0 | 15/18 |
| Pairs | Full coverage | 0/9 | 9/9 | 0 | 9 | 9/18 |
| Pairs | Both | 9/9 | 9/9 | 0 | 0 | 18/18 |
| Follow-ups | Original | 1/1 | 0/3 | 3 | 0 | 1/4 |
| Follow-ups | Normalize | 1/1 | 0/3 | 3 | 0 | 1/4 |
| Follow-ups | Full coverage | 0/1 | 3/3 | 0 | 1 | 3/4 |
| Follow-ups | Both | 0/1 | 3/3 | 0 | 1 | 3/4 |

## Where the stricter rule hurts

The [30-question challenge](../challenge/README.md) gains the German E24 answer when *wofür* drops out. Normalization alone also answers “Which VX-7 export format preserves all 16 bits per pixel?” Full coverage loses that answer because *all* and *per* are absent from §3.2. The correct section still [ranks first](../challenge/ranking.md).

The four [follow-ups](compare.js) came **after** the paired experiment. The first three rephrase the unsupported requests about timestamps, 12-bit pixels and individual users. The original retriever answered all three incorrectly even without the new word handling. This is why full coverage applies to every guarded lookup.

The fourth exposes a regression. “Which VX-7 export format **keeps** the original pixel values?” used to succeed. The glossary maps *keeps* to log retention, so the stricter rule now refuses it. Replacing *keeps* with *preserves* works. A single word can change the decision even when the intent stays the same.

## Reproduce

From the repository root, with Node.js 22.12 or newer, run

```sh
node eval/wording/run.js
node --test test/wording.test.js
```

The first command prints the table and every question whose outcome differs between policies. The second checks the table, exact sources, refusals and preservation of constraints. The [36 regression questions](../../docs/lib/cases.js) and [30 challenge questions](../challenge/questions.json) retain their original labels.

The [pairs were committed before the code change](https://github.com/Senhong-Wang/manualtrace/commit/9e9482c1c43f4dc4c7469c46978848b95bfcac62). They target known vocabulary problems and informed the policy choice. The four follow-ups are reported separately because they were written after seeing results. All suites use fictional manuals and developer-written labels. Matching every term cannot establish that its meaning, units or relationship to another term are correct.
