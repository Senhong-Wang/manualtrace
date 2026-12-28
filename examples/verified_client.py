"""Replay a clarification and a two-topic request against the local MCP server."""

import argparse
import asyncio
import json
import subprocess
import sys
from datetime import timedelta
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from mcp.types import CallToolResult

ROOT = Path(__file__).resolve().parents[1]
TOOL = "lookup_manual"


class EvidenceError(ValueError):
    """The tool response cannot be used as evidence for this step."""


def load_catalog() -> dict:
    output = subprocess.run(
        ["node", str(ROOT / "examples" / "catalog.js")],
        check=True, capture_output=True, encoding="utf-8", timeout=10,
    )
    return json.loads(output.stdout)


def verify(result: CallToolResult, catalog: dict, model: str, *,
           section: str | None = None, refusal: str | None = None) -> str:
    """Render only validated evidence or the expected clarification reason."""
    if (section is None) == (refusal is None):
        raise ValueError("Specify exactly one expected section or refusal")
    data = result.structuredContent
    if result.isError or not data:
        raise EvidenceError("The lookup failed or returned no structured evidence")
    source = data.get("source")
    if refusal is not None:
        if (data.get("status") != "abstained" or data.get("reason") != refusal
                or "source" not in data or source is not None):
            raise EvidenceError("Expected a clarification without a passage")
        return f"Clarify [{refusal}]"

    if (data.get("status") != "cited" or data.get("reason") is not None
            or not isinstance(source, dict) or not isinstance(source.get("id"), str)):
        raise EvidenceError("Expected a cited section")
    page = catalog.get(source["id"])
    if not page or page["model"] != model or page["section"] != section:
        raise EvidenceError("Missing, obsolete or out-of-scope citation")
    if source != page or data.get("message") != page["text"]:
        raise EvidenceError("Citation metadata or quotation differs from the manual")
    return f'Verified [{page["id"]}] {page["text"]}'


async def replay(model: str) -> list[str]:
    catalog = load_catalog()
    params = StdioServerParameters(command="node", args=[str(ROOT / "server.js")])
    transcript = []
    async with stdio_client(params) as (reader, writer):
        async with ClientSession(reader, writer, read_timeout_seconds=timedelta(seconds=15)) as session:
            await session.initialize()
            tools = await session.list_tools()
            if TOOL not in {tool.name for tool in tools.tools}:
                raise EvidenceError("The server did not advertise lookup_manual")

            async def ask(question: str, **expected: str) -> None:
                result = await session.call_tool(TOOL, {"question": question})
                answer = verify(result, catalog, model, **expected)
                transcript.append(f"> {question}\n  {answer}")

            # Scripted follow-ups only run after the expected clarification.
            await ask("What does E17 mean?", refusal="missing-model")
            await ask(f"What does E17 mean on {model}?", section="2.1")
            await ask(f"Which image export formats and languages does {model} support?",
                      refusal="multiple-topics")
            await ask(f"{model} image export formats", section="3.2")
            await ask(f"{model} display languages", section="5.1")
    return transcript


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", default="VX-7", choices=["VX-4", "VX-7"],
                        help="Scripted answer to the missing-model clarification")
    args = parser.parse_args()
    # Keep the original arrows and punctuation on Windows and in redirected output.
    sys.stdout.reconfigure(encoding="utf-8")
    print("\n".join(asyncio.run(replay(args.model))))
