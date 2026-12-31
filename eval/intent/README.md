# How long does E17 stay on screen?

[Why does VX-7 show E17?](https://senhong-wang.github.io/manualtrace/#lookup/e17-cause) · [How long does VX-7 show E17?](https://senhong-wang.github.io/manualtrace/#lookup/e17-duration)

Open both lookups. The [current manual](https://senhong-wang.github.io/manualtrace/#library/VX-7/r5/2.1) says that a clock difference of more than **8 ms** triggers the warning. It gives no duration for the warning itself. The original retriever dropped the question words. Both searches reduced to `vx7` and `e17`, ranked the same section first after filtering and returned its text.

The updated lookup still ranks the same passage first. It withholds the second citation. The browser lets you inspect the rejected passage. An MCP client receives a refusal without that passage.

## Measure ranking and citation separately

[Questions and labels fixed before scoring](https://github.com/Senhong-Wang/manualtrace/blob/366ebdecd3e73504bafec618138b6803419f0946/eval/intent/prompts.json) · [Scoring plan](protocol.md) · [Frozen output before the fix](https://github.com/Senhong-Wang/manualtrace/blob/79dadb8d629e081ba211e8e3bc434149ae0b6fd0/eval/intent/baseline.json)

Each group asks a direct question, rephrases it, then changes one detail to ask for something the current manual cannot establish. Six topics in three languages give 18 groups and 54 prompts. **First** counts the correct section at the top after eligibility filters, excluding matches on the camera alone. **Cited** requires the tool to return that exact section. A citation on a contrast is always an error.

| Language | Groups | Direct first | Direct cited | Rewrite first | Rewrite cited | Wrong on contrast before | Wrong now |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| EN | 6 | 6 | 6 | 6 | 0 | 3 | 0 |
| DE | 6 | 6 | 4 | 6 | 0 | 1 | 0 |
| ZH | 6 | 6 | 4 | 5 | 0 | 0 | 0 |
| ALL | 18 | 18 | 14 | 17 | 0 | 4 | 0 |

| Change | Contrasts | Same terms as direct | Wrong before | Wrong now |
| --- | ---: | ---: | ---: | ---: |
| location | 6 | 2 | 2 | 0 |
| duration | 3 | 2 | 2 | 0 |
| revision | 3 | 0 | 0 | 0 |
| number | 3 | 0 | 0 | 0 |
| model | 3 | 0 | 0 | 0 |

Only four decisions changed. The two English location requests concerned the position of an E24 alert and the storage location of the event log. The English and German duration requests concerned E17. In all four cases, removing question words erased the difference between the direct and unsupported requests. The other 14 contrasts already received refusals. Some did so because a word was missing from the glossary.

## The remaining failure

**All 18 rewrites were refused**, even though the correct section ranked first for 17. Both before and after the change, 14 groups received only the direct citation and four received neither citation. No group passed all three questions. Four direct questions and 17 rewrites lost a correct first candidate at the evidence check.

For example, *How far back can I see events on my VX-7?* retrieves [log retention](https://senhong-wang.github.io/manualtrace/#library/VX-7/r5/3.1) first. The words `far`, `back` and `see` are outside the vocabulary, so the passage is withheld. In one Chinese rewrite about recipe capacity, the correct section ranks second. Better ranking alone would leave the vocabulary problem unresolved.

## What the change costs

The [detail check](../../docs/lib/details.js) reads explicit location and duration cues from the original question after a passage passes the usual checks. It requires a reviewed phrase in that exact edition and a matching subject. A log retention period supports a duration. The location of a diagnostics screen can answer where to compare timestamps, but cannot locate the alarm.

The first version also blocked valid questions about selecting TIFF, exporting individual PNG frames and choosing English. The [follow-up tests](../../test/intent.test.js) now cover these paths separately. An export panel can locate a user action without establishing where the files end up. These narrow rules require manual upkeep. A new menu, edition or phrasing can still cause a false refusal. The checks do not prove semantic relevance.

These are deliberately difficult synthetic cases written with knowledge of the rules. The labels were fixed before measurement, then the failures informed the change. Translations share labels. The results describe this development set only.

## Can we recover the missed rewrites?

An [offline MCP experiment](../retry/README.md) recovered six fault questions with six extra calls. It also checks 12 new cause questions against similar requests that should stay unanswered. The results above still describe a single lookup.

## Replay

From the repository root with Node.js 22.12 or later, run

```sh
node eval/intent/run.js
node eval/intent/run.js --json
node --test test/intent.test.js
```

The first command compares the original and current decisions. The second prints every current trace, including retained terms, unmatched vocabulary, first eligible section, expected rank, citation and refusal reason. Each ID identifies the topic, language and question variant in [prompts.json](prompts.json). Neither command rewrites the [baseline](baseline.json).
