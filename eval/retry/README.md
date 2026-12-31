# When is a second manual lookup worth it?

“Why am I getting E17 on my VX-4?” and “Why am I **not** getting E17 on my VX-4?” both get a `weak-match` refusal. The [manual](https://senhong-wang.github.io/manualtrace/#library/VX-4/r3/2.1) explains what triggers E17. It says nothing about a missing alarm. Retrying both questions as a bare code lookup would hide that distinction.

This offline MCP client retries only the first question. On [12 new synthetic pairs](probes.json), **9 extra calls recovered 9 exact citations**. All 12 unsupported questions stayed unanswered. Three valid questions still failed. The browser, server and Python client keep their original behavior.

## See both decisions

Run from the repository root with Node.js 22.12 or newer. No model, API key or outside service is needed to run the experiment once dependencies are installed.

```sh
npm ci --ignore-scripts
node eval/retry/run.js --ask "Why am I getting E17 on my VX-4?"
node eval/retry/run.js --ask "Why am I not getting E17 on my VX-4?"
```

| Original | Call 1 | Call 2 | Final evidence |
| --- | --- | --- | --- |
| Why am I getting E17 on my VX-4? | `weak-match` | Why does VX-4 show E17? | [VX-4/r3/2.1](https://senhong-wang.github.io/manualtrace/#library/VX-4/r3/2.1) |
| Why am I **not** getting E17 on my VX-4? | `weak-match` | Skipped | None |

The [rule](policy.js) requires the **entire** question to fit a known way of asking about a cause in English, German or Chinese. A negation, extra condition, unknown suffix or second question blocks the rewrite. The model and fault digits must survive intact. The same read-only tool evaluates the retry. The [client](client.js) checks cited passages against the current local manual and stops after the second response. A verified quote can still be irrelevant.

## What changed

We [fixed the rule, questions and scoring plan](https://github.com/Senhong-Wang/manualtrace/tree/c30365a4759067a25225eced97aa2634a4eaac2c/eval/retry) before the first replay. The first call uses the [existing guarded lookup](https://github.com/Senhong-Wang/manualtrace/commit/7e36d2a61414c31d0c55a50abccae619cd3e43dc). Each arrow compares **one call → at most two calls**. A miss is a refusal on an answerable question. A pair passes only with the exact current section for the cause and a refusal on its contrast.

| Questions | Count | Exact citations | Correct refusals | Misses | Wrong citations | Tool calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Dev direct | 18 | 14 → 14 | 0 → 0 | 4 → 4 | 0 → 0 | 18 → 18 |
| Dev rewrite | 18 | 0 → 6 | 0 → 0 | 18 → 12 | 0 → 0 | 18 → 24 |
| Dev contrast | 18 | 0 → 0 | 18 → 18 | 0 → 0 | 0 → 0 | 18 → 18 |
| Probe cause | 12 | 0 → 9 | 0 → 0 | 12 → 3 | 0 → 0 | 12 → 21 |
| Probe contrast | 12 | 0 → 0 | 12 → 12 | 0 → 0 | 0 → 0 | 12 → 12 |
| Regression | 36 | 22 → 22 | 12 → 12 | 2 → 2 | 0 → 0 | 36 → 36 |
| Challenge | 30 | 8 → 8 | 15 → 15 | 7 → 7 | 0 → 0 | 30 → 30 |
| Pairs | 18 | 9 → 9 | 9 → 9 | 0 → 0 | 0 → 0 | 18 → 18 |
| Follow-ups | 4 | 0 → 0 | 3 → 3 | 1 → 1 | 0 → 0 | 4 → 4 |

**Complete probe pairs** 0 → 9 out of 12.

- **Development.** The [54 earlier prompts](../intent/README.md) informed the rule. Six extra calls recovered the six fault rewrites. The other 12 rewrites cover logs, recipes, pixels and preview speed. The client makes no attempt to reword those.
- **New probes.** The probes use the four other documented camera and fault combinations. Seven of the 12 unsupported questions received the same initial `weak-match` reason as the valid paraphrases. None passed the whole-question check. The other five failed earlier checks such as the model or revision.
- **Earlier suites.** The [88 other decisions](../wording/compare.js) required no retries. Sharing each first call between both policies took 181 actual MCP lookups across all 166 prompts, including 15 retries. Elapsed time was outside the scope of this comparison.

## Does the client have a blind spot for E39?

All three missed causes concerned E39 on VX-4. Code and wording varied together. In a separate [follow-up test](../../test/retry.test.js), we exchanged **only the digits** of E17 and E39 in the two VX-4 questions per language. Here is the English comparison.

| Question form | E17 | E39 |
| --- | --- | --- |
| Why am I getting … on my VX-4? | §2.1, original | §2.3, swapped |
| What brings up … on my VX-4? | Refused, swapped | Refused, original |

The same pattern held in German and Chinese. Wording determined whether the client retried. The code determined which passage came back. These six swaps are outside the table above.

The [protocol](protocol.md) uses synthetic questions from the same author and manuals. Some phrasings were deliberately outside the grammar. The scores describe this small exercise. They cannot establish a real-world recovery rate. Keep this policy opt-in until independently written questions test its coverage and failure modes.

## Reproduce the comparison

```sh
node eval/retry/run.js
node eval/retry/run.js --json
node --test test/retry.test.js
```

The first command prints the table and every retry. The JSON includes each original question, label, call, refusal reason or quoted section. The tests start the real local MCP server, check the published numbers and repeat the code swaps.
