import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

test("a real stdio client discovers and calls the read-only tool", { timeout: 15000 }, async t => {
  const client = new Client({ name: "manualtrace-test", version: "1.0.0" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../server.js", import.meta.url))],
  }));

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name), ["lookup_manual"]);
  assert.equal(tools[0].annotations.readOnlyHint, true);
  const lookup = question => client.callTool({ name: "lookup_manual", arguments: { question } });
  const result = await lookup("VX-7 E17");
  assert.equal(result.structuredContent.source.id, "VX-7/r5/2.1");
  assert.equal(result.structuredContent.status, "cited");
  assert.doesNotMatch(JSON.stringify(result), /12 ms|VX-4|ranked/);
  const refusal = await lookup("E17");
  assert.equal(refusal.structuredContent.status, "abstained");
  assert.equal(refusal.structuredContent.source, null);
  assert.doesNotMatch(JSON.stringify(refusal), /8 ms|12 ms/);
  const partial = await lookup("Which image export formats and languages does VX-7 support?");
  assert.equal(partial.structuredContent.reason, "multiple-topics");
  assert.equal(partial.structuredContent.source, null);
  assert.doesNotMatch(JSON.stringify(partial), /PNG|TIFF/);
  const validDepth = await lookup("Does VX-7 TIFF export preserve 16 bits?");
  assert.equal(validDepth.structuredContent.source.id, "VX-7/r5/3.2");
  const otherDepth = await lookup("Does VX-7 TIFF export preserve 12 bits?");
  assert.equal(otherDepth.structuredContent.reason, "partial-match");
  assert.equal(otherDepth.structuredContent.source, null);
  assert.doesNotMatch(JSON.stringify(otherDepth), /pixel values|16-bit|ranked/);
  for (const [question, reason] of [
    ["How long does VX-7 show E17?", "missing-duration"],
    ["Where does VX-7 keep the event log?", "missing-location"],
  ]) {
    const reply = await lookup(question);
    assert.equal(reply.structuredContent.status, "abstained");
    assert.equal(reply.structuredContent.source, null);
    assert.equal(reply.structuredContent.reason, reason);
    assert.doesNotMatch(JSON.stringify(reply), /8 ms|30 days|ranked/);
  }
  for (const bad of [" ", "x".repeat(301), 17]) {
    assert.ok((await lookup(bad)).isError);
  }
});
