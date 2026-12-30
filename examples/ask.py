"""Ask one question through MCP, allowing at most one camera clarification."""

import argparse
import asyncio
import re
import subprocess
import sys
import unicodedata
from collections.abc import Callable
from dataclasses import dataclass

from mcp import ClientSession

from verified_client import (
    TOOL, EvidenceError, load_catalog, manual_session, read_reply, verified_quote,
)

# Only client-known refusal labels reach the terminal. Never echo a tool's
# free-text explanation or use it to decide what to call next.
REFUSALS = {
    "missing-model", "multiple-models", "unknown-model", "multiple-codes",
    "multiple-topics", "unsupported-revision", "no-topic", "no-source",
    "weak-match", "partial-match", "ambiguous", "invalid-query",
    "missing-location", "missing-duration",
}


@dataclass(frozen=True)
class Decision:
    calls: int
    reason: str | None
    quote: str | None = None


def identifiers(question: str) -> tuple[set[str], set[str]]:
    """Read explicit camera and fault IDs independently of the returned page."""
    text = unicodedata.normalize("NFKC", question).upper()
    text = re.sub("[‐‑‒–—−]", "-", text)
    ids = re.findall(r"\b(VX|E)[- ]?([0-9]+[A-Z]*)(?![A-Z0-9])", text, re.ASCII)
    return ({"VX-" + value for prefix, value in ids if prefix == "VX"},
            {"E" + value for prefix, value in ids if prefix == "E"})


def prompt_model() -> str:
    print("Which camera? Enter VX-4 or VX-7, or leave blank to stop.")
    return input()


async def ask(session: ClientSession, catalog: dict, question: str, *,
              choose_model: Callable[[], str] = prompt_model, max_calls: int = 2) -> Decision:
    """Only a source-free missing-model reply permits one user-assisted retry."""
    if max_calls not in (1, 2):
        raise ValueError("Choose a budget of one or two lookups")
    question = question.strip()
    calls = 0
    while calls < max_calls:
        # Match the server's 300 UTF-16 code unit limit. Never truncate a constraint.
        if not question or len(question.encode("utf-16-le")) > 600:
            return Decision(calls, "invalid-query")
        models, codes = identifiers(question)
        calls += 1
        data = read_reply(await session.call_tool(TOOL, {"question": question}))
        if data["status"] == "cited":
            if len(models) != 1 or len(codes) > 1:
                raise EvidenceError("The question does not identify a unique scope")
            quote = verified_quote(data, catalog, next(iter(models)), code=next(iter(codes), None))
            return Decision(calls, None, quote)

        reason = data["reason"]
        if reason not in REFUSALS:
            raise EvidenceError("Unrecognized refusal")
        if reason != "missing-model" or models or calls == max_calls:
            return Decision(calls, reason)
        try:
            model = (await asyncio.to_thread(choose_model)).strip().upper()
        except EOFError:
            return Decision(calls, "missing-model")
        if not model:
            return Decision(calls, "missing-model")
        if model not in {page["model"] for page in catalog.values()}:
            return Decision(calls, "unknown-model")
        question = f"{model} {question}"
    raise AssertionError("The final lookup must return a decision")


async def run(question: str, max_calls: int) -> Decision:
    catalog = load_catalog()
    async with manual_session() as session:
        return await ask(session, catalog, question, max_calls=max_calls)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("question")
    parser.add_argument("--max-calls", type=int, choices=(1, 2), default=2,
                        help="Set to 1 to disable the clarification prompt")
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        decision = asyncio.run(run(args.question, args.max_calls))
    except (EvidenceError, ExceptionGroup, OSError, subprocess.SubprocessError):
        parser.exit(1, "MCP lookup or evidence verification failed. No passage returned.\n")
    print(f"Tool calls {decision.calls}/{args.max_calls}")
    print(decision.quote or f"No citation [{decision.reason}]")
