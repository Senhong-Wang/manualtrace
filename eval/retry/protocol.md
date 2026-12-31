# Protocol for one retry on a fault question

Can a read-only client recover an answer after a vocabulary mismatch without turning a different question into a citation? Freeze the [rule](policy.js) and [probes](probes.json) before scoring. Keep failures in the report. Leave the website, MCP server and all older questions unchanged.

## Comparison

1. Call the local `lookup_manual` tool with the original question. Use the guarded engine at [7e36d2a](https://github.com/Senhong-Wang/manualtrace/commit/7e36d2a61414c31d0c55a50abccae619cd3e43dc) as the one-call baseline. The older [intent snapshot](../intent/baseline.json) predates the location and duration checks.
2. Share that first call with the candidate. Only a `weak-match` refusal can trigger a retry. Require a whole cause question in English, German or Chinese, with a single camera and fault. Preserve both digit strings. Send the canonical question through the same tool once. Never expose a rejected candidate or retry a second refusal.
3. Score the first and last replies against the same labels. Fail the run on protocol errors, a quote inconsistent with the current manual or a retry citation for a different camera or fault. Count actual tool calls, including unsuccessful retries. Exclude initialization. No language model or simulated user reply.

## Question sets

- Use the 54 [intent questions](../intent/prompts.json) for development. Report direct, rewrite and contrast questions separately. Two model and fault combinations informed the rule, VX-4 E24 and VX-7 E17.
- Use the other four current model and fault combinations for 12 new cause questions, each paired with a close question that should be refused. Include paraphrases outside the grammar. Each language contributes four pairs. These are synthetic probes from the same author and manuals. They test transfer across combinations within this exercise. They do not establish performance on independent users or unseen manuals.
- Replay the four [earlier suites](../wording/compare.js) as separate regression checks. Do not mix them into either score.

For each group show exact current citations, correct refusals, missed answers, wrong citations and tool calls for both policies. Count a pair only when both decisions are right. Inspect every changed decision for new wrong citations and extra calls per recovered answer. Even a clean result qualifies only for offline use until tested on independently collected questions.
