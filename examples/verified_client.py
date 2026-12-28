"""Replay a clarification and a two-topic request against the local MCP server."""

import argparse
import asyncio
import json
import subprocess
import sys
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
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


def read_reply(result: CallToolResult) -> dict:
    """Validate the decision before acting on it, including a request to clarify."""
    data = result.structuredContent
    if (result.isError or not isinstance(data, dict)
            or not {"status", "reason", "source", "message"} <= data.keys()
            or not isinstance(data["message"], str)):
        raise EvidenceError("The lookup failed or returned no structured evidence")
    source, reason = data["source"], data["reason"]
    if data["status"] == "abstained" and source is None and isinstance(reason, str) and reason:
        return data
    if (data["status"] == "cited" and reason is None
            and isinstance(source, dict) and isinstance(source.get("id"), str)):
        return data
    raise EvidenceError("Inconsistent citation or refusal")


def verified_quote(data: dict, catalog: dict, model: str, *,
                   section: str | None = None, code: str | None = None) -> str:
    """Check a validated reply against the current manual and known constraints."""
    if data["status"] != "cited":
        raise EvidenceError("Expected a cited section")
    source = data["source"]
    page = catalog.get(source["id"])
    if (not page or page["model"] != model
            or (section is not None and page["section"] != section)
            or (code is not None and page["code"] != code)):
        raise EvidenceError("Missing, obsolete or out-of-scope citation")
    if source != page or data.get("message") != page["text"]:
        raise EvidenceError("Citation metadata or quotation differs from the manual")
    return f'Verified [{page["id"]}] {page["text"]}'


def verify(result: CallToolResult, catalog: dict, model: str, *,
           section: str | None = None, refusal: str | None = None) -> str:
    """Require the scripted section or clarification for this replay step."""
    if (section is None) == (refusal is None):
        raise ValueError("Specify exactly one expected section or refusal")
    data = read_reply(result)
    if refusal is not None:
        if data["reason"] != refusal:
            raise EvidenceError("Expected a clarification without a passage")
        return f"Clarify [{refusal}]"
    return verified_quote(data, catalog, model, section=section)


@asynccontextmanager
async def manual_session() -> AsyncIterator[ClientSession]:
    params = StdioServerParameters(command="node", args=[str(ROOT / "server.js")])
    async with stdio_client(params) as (reader, writer):
        async with ClientSession(reader, writer, read_timeout_seconds=timedelta(seconds=15)) as session:
            await session.initialize()
            tools = await session.list_tools()
            if TOOL not in {tool.name for tool in tools.tools}:
                raise EvidenceError("The server did not advertise lookup_manual")
            yield session


async def replay(model: str) -> list[str]:
    catalog = load_catalog()
    transcript = []
    async with manual_session() as session:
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
