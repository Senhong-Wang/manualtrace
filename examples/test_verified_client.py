"""Live protocol checks plus deliberately corrupted responses for the verifier."""

import unittest
from pathlib import Path

from mcp.types import CallToolResult

from verified_client import EvidenceError, load_catalog, replay, verify


def fake_citation(page):
    """Test double for failures the real fixture server should never emit."""
    return CallToolResult(content=[], structuredContent={
        "status": "cited", "source": dict(page), "message": page["text"], "reason": None,
    })


class VerificationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = load_catalog()
        cls.page = cls.catalog["VX-7/r5/2.1"]

    def reject(self, result):
        with self.assertRaises(EvidenceError):
            verify(result, self.catalog, "VX-7", section="2.1")

    def test_same_code_wrong_model(self):
        self.reject(fake_citation(self.catalog["VX-4/r3/2.1"]))

    def test_current_but_unrelated_section(self):
        self.reject(fake_citation(self.catalog["VX-7/r5/3.2"]))

    def test_archived_revision(self):
        self.assertNotIn("VX-7/r4/2.1", self.catalog)
        self.reject(fake_citation({**self.page, "id": "VX-7/r4/2.1", "revision": 4}))

    def test_changed_threshold_even_if_both_returned_copies_agree(self):
        self.reject(fake_citation({**self.page, "text": self.page["text"].replace("8 ms", "12 ms")}))

    def test_inconsistent_message_or_metadata(self):
        changed = fake_citation(self.page)
        changed.structuredContent["message"] = "The clock limit is 12 ms."
        self.reject(changed)
        self.reject(fake_citation({**self.page, "model": "VX-4"}))

    def test_tool_error_and_missing_data(self):
        failed = fake_citation(self.page)
        failed.isError = True
        self.reject(failed)
        self.reject(CallToolResult(content=[]))

    def test_clarification_must_have_no_source_and_the_right_reason(self):
        for source, reason in [(self.page, "missing-model"), (None, "no-source")]:
            result = CallToolResult(content=[], structuredContent={
                "status": "abstained", "source": source, "reason": reason, "message": "Clarify",
            })
            with self.assertRaises(EvidenceError):
                verify(result, self.catalog, "VX-7", refusal="missing-model")


class LiveProtocolTests(unittest.IsolatedAsyncioTestCase):
    async def test_vx7_reproduces_the_published_transcript(self):
        steps = await replay("VX-7")
        expected = Path(__file__).with_name("vx7.txt").read_text(encoding="utf-8")
        self.assertEqual("\n".join(steps) + "\n", expected)

    async def test_vx4_resolves_the_same_code_differently(self):
        steps = await replay("VX-4")
        self.assertEqual(len(steps), 5)
        self.assertIn("no reference image", steps[1])
        self.assertIn("[VX-4/r3/3.2]", steps[3])
        self.assertIn("[VX-4/r3/5.1]", steps[4])
        self.assertNotIn("VX-7", "\n".join(steps))


if __name__ == "__main__":
    unittest.main()
