# Verify citations with a Python MCP client

[Five-call transcript](vx7.txt) · [Python client](verified_client.py) · [Node server](../server.js) · [Failure tests](test_verified_client.py)

What if a tool returns a real section ID but changes **8 ms** to **12 ms**? Comparing the tool's message to its own attached excerpt would miss the error if both copies changed. This client also looks up the ID in the local manual and checks the quotation word for word.

## Run the example

Use Node.js 22.12 or newer and Python 3.12 from the repository root. Start in a fresh virtual environment. On Windows PowerShell, activate it with `.\.venv\Scripts\Activate.ps1` instead of `source`. Use `npm.cmd` if PowerShell blocks the npm script.

```sh
npm ci --ignore-scripts
python -m venv .venv
source .venv/bin/activate
python -m pip install -r examples/requirements.txt
python examples/verified_client.py --model VX-7
python examples/verified_client.py --model VX-4
python -m unittest discover -s examples -v
```

The Python SDK launches the local server over standard input and output, initializes a session and discovers `lookup_manual`. No separate server, API key or LLM is required. After dependency installation the example works offline.

## Follow one exchange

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

The [catalog exporter](catalog.js) reads the [manuals](../docs/lib/manuals.js) directly and keeps only current editions. It bypasses ranking and the MCP response. The client looks up the returned ID, checks the requested model and expected section, then compares the full source record and the message with the local edition. It prints the local quotation only after all steps pass.

The negative tests use deliberately altered responses to simulate obsolete editions, wrong models, unrelated sections, changed quotations, contradictory metadata, tool errors and refusals that carry a passage. The live tests use the actual Node process.

The client and server share the same source collection. The check can detect a response that differs from that collection. It cannot catch a mistake already in the underlying manual. Expected sections are specified for these two scenarios, so this example measures protocol behavior and citation fidelity. It does not evaluate arbitrary user intent or generated prose.
