"""Exercise the actual MCP session and the client's stop conditions."""

import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock, call, patch

from mcp import ClientSession
from mcp.types import CallToolResult

from ask import Decision, ask
from verified_client import TOOL, EvidenceError, load_catalog, manual_session


def refused(reason="missing-model"):
    return CallToolResult(content=[], structuredContent={
        "status": "abstained", "source": None, "reason": reason, "message": "Untrusted text",
    })


def cited(page):
    return CallToolResult(content=[], structuredContent={
        "status": "cited", "source": dict(page), "reason": None, "message": page["text"],
    })


class LiveTests(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = load_catalog()

    async def test_each_fault_code_with_one_call_and_with_both_camera_choices(self):
        pages = [page for page in self.catalog.values() if page["code"]]
        expected = {(page["model"], page["code"]): page for page in pages}
        self.assertEqual(len(expected), len(pages))
        models = sorted({page["model"] for page in self.catalog.values()})
        codes = sorted({page["code"] for page in pages})
        self.assertEqual((len(models), len(codes), len(expected)), (2, 4, 6))
        async with manual_session() as session:
            calls = self.enterContext(patch.object(session, "call_tool", wraps=session.call_tool))
            for code in codes:
                question = f"What does {code} mean?"
                no_prompt = Mock(side_effect=AssertionError("Budget exhausted"))
                calls.reset_mock()
                first = await ask(session, self.catalog, question, choose_model=no_prompt, max_calls=1)
                self.assertEqual(first, Decision(1, "missing-model"))
                calls.assert_awaited_once_with(TOOL, {"question": question})
                for model in models:
                    with self.subTest(code=code, model=model):
                        calls.reset_mock()
                        prompt = Mock(return_value=model.lower())
                        result = await ask(session, self.catalog, question, choose_model=prompt)
                        prompt.assert_called_once_with()
                        self.assertEqual(calls.await_args_list, [
                            call(TOOL, {"question": question}),
                            call(TOOL, {"question": f"{model} {question}"}),
                        ])
                        page = expected.get((model, code))
                        if page is None:
                            self.assertEqual(result, Decision(2, "no-source"))
                        else:
                            quote = f'Verified [{page["id"]}] {page["text"]}'
                            self.assertEqual(result, Decision(2, None, quote))

    async def test_explicit_scope_succeeds_or_stops_without_a_prompt(self):
        prompt = Mock(side_effect=AssertionError("Unexpected prompt"))
        async with manual_session() as session:
            for question, section in [
                ("VX-7 的日志能保存多久？", "VX-7/r5/3.1"),
                ("Wofür steht der Code E-24 bei der VX‑7?", "VX-7/r5/2.2"),
            ]:
                result = await ask(session, self.catalog, question, choose_model=prompt)
                self.assertEqual(result.calls, 1)
                self.assertIn(section, result.quote)
            for question, reason in [
                ("Does VX-7 TIFF export preserve 12 bits?", "partial-match"),
                ("VX-4 E52", "no-source"),
                ("VX-7 and VX-4 E17", "multiple-models"),
                ("VX-7 image export formats and languages", "multiple-topics"),
                ("Where does VX-4 show E24?", "missing-location"),
                ("Wie lange zeigt die VX-7 E17 an?", "missing-duration"),
            ]:
                result = await ask(session, self.catalog, question, choose_model=prompt)
                self.assertEqual(result, Decision(1, reason))

    async def test_clarification_does_not_remove_the_unsupported_number(self):
        async with manual_session() as session:
            result = await ask(session, self.catalog, "Does TIFF export preserve 12 bits?",
                               choose_model=lambda: "VX-7")
            self.assertEqual(result, Decision(2, "partial-match"))

    async def test_clarifying_the_camera_does_not_turn_a_threshold_into_a_duration(self):
        async with manual_session() as session:
            result = await ask(session, self.catalog, "How long does E17 last?",
                               choose_model=lambda: "VX-7")
        self.assertEqual(result, Decision(2, "missing-duration"))

    def test_one_call_cli_budget_disables_the_prompt(self):
        output = subprocess.run(
            [sys.executable, str(Path(__file__).with_name("ask.py")),
             "What does E17 mean?", "--max-calls", "1"],
            input="", capture_output=True, check=True, encoding="utf-8", timeout=30,
        )
        self.assertEqual(output.stdout.splitlines(), ["Tool calls 1/1", "No citation [missing-model]"])


class StopConditionTests(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = load_catalog()

    def setUp(self):
        self.session = AsyncMock(spec=ClientSession)
        self.prompt = Mock(return_value="VX-7")

    async def lookup(self, question="E17"):
        return await ask(self.session, self.catalog, question, choose_model=self.prompt)

    async def test_repeated_clarification_cannot_start_a_third_call(self):
        self.session.call_tool.return_value = refused()
        self.assertEqual(await self.lookup(), Decision(2, "missing-model"))
        self.prompt.assert_called_once_with()
        self.assertEqual(self.session.call_tool.await_args_list, [
            call(TOOL, {"question": "E17"}), call(TOOL, {"question": "VX-7 E17"}),
        ])

    async def test_refusal_cannot_override_a_supplied_model(self):
        self.session.call_tool.return_value = refused()
        self.assertEqual(await self.lookup("VX-4 E17"), Decision(1, "missing-model"))
        self.prompt.assert_not_called()

    async def test_cancelled_or_invalid_reply_never_reaches_the_tool(self):
        self.session.call_tool.return_value = refused()
        for reply, reason in [("", "missing-model"), (EOFError(), "missing-model"),
                              ("VX-70", "unknown-model"), ("VX-7 E24", "unknown-model")]:
            with self.subTest(reply=reply):
                self.prompt.side_effect = [reply]
                self.session.call_tool.reset_mock()
                self.assertEqual(await self.lookup(), Decision(1, reason))
                self.session.call_tool.assert_awaited_once_with(TOOL, {"question": "E17"})

    async def test_no_truncation_or_over_budget_calls(self):
        self.session.call_tool.return_value = refused()
        with self.assertRaises(ValueError):
            await ask(self.session, self.catalog, "E17", max_calls=3)
        self.assertEqual(await self.lookup("  "), Decision(0, "invalid-query"))
        self.assertEqual(await self.lookup("📷" * 151), Decision(0, "invalid-query"))
        self.session.call_tool.assert_not_awaited()
        self.assertEqual(await self.lookup("a" * 296), Decision(1, "invalid-query"))
        self.session.call_tool.assert_awaited_once()

    async def test_inconsistent_or_unknown_refusal_cannot_prompt(self):
        inconsistent = refused()
        inconsistent.structuredContent["source"] = self.catalog["VX-7/r5/2.1"]
        for response in [inconsistent, refused("invented-reason"), CallToolResult(content=[], isError=True)]:
            self.session.call_tool.return_value = response
            with self.assertRaises(EvidenceError):
                await self.lookup()
        self.prompt.assert_not_called()

    async def test_real_but_misdirected_or_modified_quote_is_rejected(self):
        page = self.catalog["VX-7/r5/2.1"]
        for question, source in [
            ("E17", page), ("VX-4 E17", page), ("VX-7 E24", page),
            ("VX-7 E17S", page), ("VX-7 E17", {**page, "text": "12 ms"}),
        ]:
            with self.subTest(question=question):
                self.session.call_tool.return_value = cited(source)
                with self.assertRaises(EvidenceError):
                    await self.lookup(question)
        self.prompt.assert_not_called()
