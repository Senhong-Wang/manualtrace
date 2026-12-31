# ManualTrace

**What happens when an AI assistant finds the right error code in the wrong manual?**

Two fictional inspection cameras share code `E17`. On the VX-4 it means a missing reference image. On the VX-7 it means clock drift. Even after choosing the VX-7, the top search result says **12 ms**. The current edition says **8 ms**.

[**Try the live demo**](https://senhong-wang.github.io/manualtrace/) · [Explore 36 cases](https://senhong-wang.github.io/manualtrace/#evaluation) · [Python MCP walkthrough](examples/README.md) · [中文说明](ZH.md)

[![The first result is obsolete, the second is for another model and the third is the current VX-7 section](assets/trace.svg)](https://senhong-wang.github.io/manualtrace/)

## Try it in a minute

1. Open the demo and expand the first and third rows to see both thresholds.
2. Select **VX-4 · E17** to change the model while keeping the code.
3. Select **No model**. The tool asks which camera you mean and withholds the passage.
4. Compare [why E17 appears](https://senhong-wang.github.io/manualtrace/#lookup/e17-cause) with [how long it stays visible](https://senhong-wang.github.io/manualtrace/#lookup/e17-duration). The 8 ms threshold answers only the first question.
5. Open **Evaluation → Misses only** to replay two questions the system should have answered.

The browser and a read-only [MCP server](server.js) share one [retrieval engine](docs/lib/retrieve.js). The browser runs locally with no API key. It quotes the selected English section verbatim. An external AI assistant can use that evidence for generation. The demo itself runs no LLM.

## What changes the result?

Each row adds one stage. A correct citation must match the model, revision and section. Refusals count separately.

| Method | Exact citations | Correct refusals | Total passes |
| --- | ---: | ---: | ---: |
| BM25 over all revisions | 7/24 | 1/12 | 8/36 |
| + Filter by model and current revision | 11/24 | 2/12 | 13/36 |
| + English, German and Chinese glossary | 22/24 | 1/12 | 23/36 |
| + Require sufficient evidence | **22/24** | **12/12** | **34/36** |

The glossary helps with vocabulary but can also make an unsupported query look relevant. Evidence checks remove 11 false answers on the 12 unsupported questions. Two valid paraphrases still go unanswered.

These are hand-written regression cases on 20 fictional sections, including four obsolete ones. The rules and cases were developed together. They provide no estimate of production accuracy or generated-answer quality.

[Method and failure analysis](eval/README.md) · [Questions and labels](docs/lib/cases.js) · [All decisions](eval/results.json) · [Automated checks](.github/workflows/check.yml)

### What breaks on new wording?

Select **Two topics** in the [demo](https://senhong-wang.github.io/manualtrace/). The original retriever answered a question about export formats **and** languages with a passage about formats alone. The tool now asks for two lookups.

Now ask [**Does VX-7 TIFF export preserve 16 bits?**](https://senhong-wang.github.io/manualtrace/#lookup/tiff-16) Then [**change 16 to 12**](https://senhong-wang.github.io/manualtrace/#lookup/tiff-12). Only 16 is documented. Normalizing *bits* to *bit* helped the retriever find the passage for both questions. Requiring every topic term in that passage keeps the unsupported number out of the answer.

On [nine pairs of similar questions](eval/wording/README.md), normalization alone recovered nine answers but introduced three wrong citations. The stricter rule prevented all three. It also missed a valid follow-up about which format *keeps* the original pixel values. Run `node eval/wording/run.js` to compare four policies.

On the [30-question multilingual challenge](eval/challenge/README.md), the current tool cites **8 of 15** expected sections and refuses all 15 unsupported requests. In [6 of the 7 misses](eval/challenge/ranking.md), the correct section already ranked first.

### Can a genuine quote answer the wrong question?

In a [separate 54-prompt experiment](eval/intent/README.md), removing question words made four unsupported questions look identical to supported ones. Checking location and duration against the original question and the selected section blocked all four wrong citations. The same run exposed a recall problem. The correct section ranked first for **17 of 18 rewrites**, yet the tool refused **all 18**. Run `node eval/intent/run.js` to see each decision.

### Is a second lookup worth it?

“Why am I getting E17 on my VX-4?” and “Why am I **not** getting E17 on my VX-4?” need different evidence. An [offline MCP experiment](eval/retry/README.md) retries only complete questions about the cause of a fault. Nine extra calls recovered nine exact citations on 12 new cause questions. All 12 paired questions without evidence stayed unanswered. The live demo still uses one lookup.

## Run locally

Use Node.js 22.12 or newer. The test suite starts an MCP client and server over standard input and output, then checks the response and refusal paths.

```sh
git clone https://github.com/Senhong-Wang/manualtrace.git
cd manualtrace
npm ci --ignore-scripts
npm test
npm run eval -- --check
```

To run the website, serve only the `docs` directory. Python 3 is one option. No bundler or dependency installation is needed for the website.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [localhost:8000](http://127.0.0.1:8000/). The evaluation runs in the browser against the same cases as the CLI.

## Connect an AI assistant

**Ask your own question.** After the [Python setup](examples/README.md), run `python examples/ask.py "What does E17 mean?"`. The client asks which camera you have only when the MCP tool reports a missing model. It allows one follow-up, checks the returned quote against the current manual and stops if evidence is incomplete. Add `--max-calls 1` to see the same question end without a citation.

The [one-call and two-call comparison](examples/README.md#what-the-extra-call-buys) uses a rule-based client and the real local MCP server. Across four synthetic codes and two camera choices, supplying the model led to six verified quotes and two refusals for undocumented combinations. A separate [five-call replay](examples/vx7.txt) shows how a scripted workflow can split two topics.

After `npm ci`, configure a client that supports local Model Context Protocol servers. Replace the path with the absolute path to this checkout. Terminal output on stdout is reserved for MCP.

```json
{
  "mcpServers": {
    "manualtrace": {
      "command": "node",
      "args": ["/absolute/path/to/manualtrace/server.js"]
    }
  }
}
```

Ask the client to call `lookup_manual` with `{"question":"What is E17 on VX-7?"}`. The structured result contains `status: "cited"`, the exact excerpt and the source ID `VX-7/r5/2.1`. For `{"question":"E17"}`, it returns `status: "abstained"`, `reason: "missing-model"` and a null source. Rejected passages remain visible in the browser for debugging and stay out of the tool response.

## Scope

All examples are synthetic. The glossary covers a small set of phrases. This tool assumes one model, one topic and the current revision. It cannot certify relevance, infer the equipment in front of you or provide operational guidance for real machinery. See the [limitations](eval/README.md#failure-analysis) before adapting it.

Developed with AI coding assistance. The data, tests and reproducible evaluation are included for inspection.
