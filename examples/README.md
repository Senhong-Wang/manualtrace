# When should an MCP client ask a follow-up?

[Interactive client](ask.py) · [Decision tests](test_ask.py) · [Five-call transcript](vx7.txt) · [Node server](../server.js)

**“What does E17 mean?”** has two possible answers in this library. If the tool reports a missing model, the client can ask you which camera you have. If the manual lacks the requested detail, the client stops. It keeps the original question intact on the second lookup.

## Ask a question

Use Node.js 22.12 or newer and Python 3.12 from the repository root. Start in a fresh virtual environment. On Windows PowerShell, activate it with `.\.venv\Scripts\Activate.ps1` instead of `source`. Use `npm.cmd` if PowerShell blocks the npm script.

```sh
npm ci --ignore-scripts
python -m venv .venv
source .venv/bin/activate
python -m pip install -r examples/requirements.txt
python examples/ask.py "What does E17 mean?"
```

Enter `VX-7` at the prompt. The second call sends `VX-7 What does E17 mean?` to the same local server.

```text
Which camera? Enter VX-4 or VX-7, or leave blank to stop.
VX-7
Tool calls 2/2
Verified [VX-7/r5/2.1] E17 means the trigger clock differs from the line clock by more than 8 ms. Compare the two timestamps in Diagnostics → Timing.
```

Try a smaller call budget or include the model in your question.

```sh
python examples/ask.py "What does E17 mean?" --max-calls 1
python examples/ask.py "VX-7 的日志能保存多久？"
python examples/ask.py "Does VX-7 TIFF export preserve 12 bits?"
```

The Python SDK launches the local Node process over standard input and output, initializes a session and discovers `lookup_manual`. The budget counts calls to that tool. Decisions follow explicit rules. After installation everything runs offline without an API key or language model.

## What the extra call buys

The [live test](test_ask.py) asks “What does … mean?” for every fault code in the current manuals. Each question starts without a camera. With one lookup the client always stops. Allowing a second lookup **and supplying a camera** yields six verified quotations and two correct refusals across eight combinations.

| Code | One lookup | Second lookup with VX-4 | Second lookup with VX-7 |
| --- | --- | --- | --- |
| E17 | `missing-model` | `VX-4/r3/2.1` Missing reference image | `VX-7/r5/2.1` Trigger clock drift |
| E24 | `missing-model` | `VX-4/r3/2.2` Preview queue full | `VX-7/r5/2.2` Duplicate frame identifier |
| E39 | `missing-model` | `VX-4/r3/2.3` Unrecognized recipe | `no-source` |
| E52 | `missing-model` | `no-source` | `VX-7/r5/2.3` Missing color profile |

These are synthetic cases. The second call has information from a person that the first call lacked. The comparison measures how the client handles clarification and when it stops.

Only a structured `missing-model` refusal with no passage, no existing camera identifier and an unused call permits a prompt. An empty reply, end of input or an unsupported model ends the exchange. A second refusal is final. A longer question that would exceed the tool limit is rejected in full.

For a different failure, ask “Does TIFF export preserve 12 bits?” and enter VX-7. The second response is `partial-match`. The current [export section](https://senhong-wang.github.io/manualtrace/#library/VX-7/r5/3.2) mentions 16 bits. Removing “12” to get a match would silently change the request. Supplying VX-7 up front gives the same refusal in one call. The client also stops on a multi-topic question. The scripted example below shows how to split a known question.

## Follow one exchange

```sh
python examples/verified_client.py --model VX-7
python examples/verified_client.py --model VX-4
python -m unittest discover -s examples -v
```

The five tool calls are real. The client follows a fixed script. The `--model` option supplies the answer to the first clarification. The script proceeds only when the server returns the expected decision.

| Call | Question | Expected VX-7 result |
| --- | --- | --- |
| 1 | What does E17 mean? | Ask for a model and return no passage |
| 2 | What does E17 mean on VX-7? | Verify `VX-7/r5/2.1` and the 8 ms threshold |
| 3 | Which image export formats and languages does VX-7 support? | Request separate lookups and return no passage |
| 4 | VX-7 image export formats | Verify `VX-7/r5/3.2` for PNG and TIFF |
| 5 | VX-7 display languages | Verify `VX-7/r5/5.1` for English, German and Chinese |

Switching to VX-4 changes the first citation to `VX-4/r3/2.1`, which describes a missing reference image. The test suite replays both paths. It also checks the VX-7 transcript against [the recorded output](vx7.txt).

## What the client can check

What if the tool returns a real section ID but changes **8 ms** to **12 ms** in both the message and the excerpt? The [catalog exporter](catalog.js) reads the [manuals](../docs/lib/manuals.js) directly and keeps only current editions. Both clients use this catalog to check the model, complete source record and quotation. They print the local text only after verification.

The [interactive client](ask.py) also checks an explicit fault code against the cited section. For an open topic question, it has no independent answer label. A genuine passage from the right camera may still be irrelevant. The [fixed replay](verified_client.py) checks the expected section at each step because the questions are known in advance. Neither client can detect a mistake in the source manual itself.

The [decision tests](test_ask.py) run the table's paths against the actual Node server. Simulated failures include a repeated prompt, a spurious request to override the camera, an altered quotation and a valid section for the wrong code. The [replay tests](test_verified_client.py) also cover archived editions and inconsistent metadata.
