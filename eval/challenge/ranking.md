# Where did the correct section go?

The correct section ranked first in **7 of 8 missed answers**. Always citing the first eligible match would produce **13 wrong citations** across 30 questions.

## Answerable questions

| Language | Questions | Top 1 | Top 3 | Correct citations | Missed at #1 | Missed below #1 | No match |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| EN | 5 | 5 | 5 | 4 | 1 | 0 | 0 |
| DE | 5 | 5 | 5 | 1 | 4 | 0 | 0 |
| ZH | 5 | 4 | 5 | 2 | 2 | 1 | 0 |
| ALL | 15 | 14 | 15 | 7 | 7 | 1 | 0 |

Top 1 and Top 3 count the expected section in the first one or three candidates **before** the final decision. The trace retains the retriever’s order and model, revision and code filters. A candidate needs a positive score and at least one match beyond the model name.

## What if we always used the first candidate?

| Policy | Correct citations | Correct refusals | Wrong citations | Missed answers | Passed |
| --- | ---: | ---: | ---: | ---: | ---: |
| First eligible topic match | 14 | 3 | 13 | 0 | 17/30 |
| Evidence checks enabled | 7 | 15 | 0 | 8 | 22/30 |

Both rows use the same search results across all questions, including unsupported requests. The first policy only refuses when there is no eligible topic match. It is an offline comparison and does not change the live tool.

## Missed answers by question

| Intent | Language | Expected | Rank | First candidate | Topic terms matched | Terms absent from index | Decision |
| --- | --- | --- | ---: | --- | ---: | --- | --- |
| duplicate-frame | de | VX-7/r5/2.2 | 1 | VX-7/r5/2.2 | 1/2 | wofür | weak-match |
| pixel-depth | en | VX-7/r5/3.2 | 1 | VX-7/r5/3.2 | 4/8 | preserves, bits | weak-match |
| pixel-depth | de | VX-7/r5/3.2 | 1 | VX-7/r5/3.2 | 3/8 | welches, exportformat, erhält, alle, pro | weak-match |
| pixel-depth | zh | VX-7/r5/3.2 | 1 | VX-7/r5/3.2 | 4/10 | 时选, 才, 每, 像素, 位数据 | weak-match |
| archived-recipes | de | VX-4/r3/4.2 | 1 | VX-4/r3/4.2 | 2/6 | zählen, archivierte, zur, maximalen | weak-match |
| archived-recipes | zh | VX-4/r3/4.2 | 2 | VX-4/r3/2.3 | 1/4 | 上已归档, 也占用, 名额吗 | weak-match |
| workspace-language | de | VX-7/r5/5.1 | 1 | VX-7/r5/5.1 | 1/3 | je, arbeitsbereich | weak-match |
| workspace-language | zh | VX-7/r5/5.1 | 1 | VX-7/r5/5.1 | 2/6 | 每, 工作区, 单独设置, 吗 | weak-match |

Coverage is measured on the first candidate using distinct normalized topic terms. A term is absent if it matches no page in the full index, including archived sections. The two signals can overlap.

These are synthetic translations of ten intents. See the [questions](questions.json), [method and limitations](README.md) and [diagnostic code](compare.js). Regenerate this report from the repository root with `node eval/challenge/run.js --write-report`.
