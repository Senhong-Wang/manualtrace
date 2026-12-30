# Can a lookup survive a rewrite and reject a change of intent?

Use the default guarded retriever and fictional manuals at [a31a6fd](https://github.com/Senhong-Wang/manualtrace/commit/a31a6fd8f11efc9d19eca578739656a48d3e2839). Fix [the prompts and evidence](prompts.json) before the first run. Keep every result. No tuning on this run.

Each of six topics has three questions per language in English, German and Chinese. A direct question and a paraphrase share one exact current section and an evidence sentence. The third question requires refusal. Three contrasts change the requested fact (location or duration). Three check a revision, number or camera model. Include the older edition in the index, but never accept it as a citation.

- Score the two answerable variants separately. Report the first eligible section containing a non-model query term after model, edition and code filtering. A camera name alone cannot count as retrieval. Record the expected section's rank, the returned citation or refusal reason, and whether the correct first candidate was withheld.
- For each language and topic, count both correct, direct only, rewrite only and neither. A complete success requires both correct citations **and** refusal on the contrast. Report false citations on the contrasts separately. Break down by language and change type.
- Check whether the normalized term sets for direct and contrast become identical. Inspect the decision as well. Other rules can still see the original question, so identical sets alone do not prove identical decisions.

These are deliberately difficult synthetic cases written with knowledge of the corpus and rules. Topics overlap earlier examples. Translations and paraphrases share labels. Do not combine these counts with other suites or estimate live accuracy from them.
