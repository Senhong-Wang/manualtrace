import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { retrieve } from "./docs/lib/retrieve.js";

const server = new McpServer({ name: "manualtrace", version: "0.1.0" });
const source = z.object({
  id: z.string(), model: z.string(), revision: z.number(), section: z.string(),
  code: z.string().nullable(), title: z.string(), text: z.string(),
});

server.registerTool("lookup_manual", {
  title: "Look up a camera manual",
  description: "Search the fictional VX-4 and VX-7 manuals. Pass the original question, including the model if supplied. Cite the section ID. If no source is returned, relay the reason or request clarification.",
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  inputSchema: { question: z.string().trim().min(1).max(300) },
  outputSchema: {
    status: z.enum(["cited", "abstained"]), source: source.nullable(),
    reason: z.string().nullable(), message: z.string(),
  },
}, async ({ question }) => {
  // Never send rejected candidates to a generator, even if they rank first.
  const { source, reason, message } = retrieve(question);
  const output = { status: source ? "cited" : "abstained", source, reason, message };
  const text = source ? "[" + source.id + "] " + message : message;
  return { content: [{ type: "text", text }], structuredContent: output };
});

await server.connect(new StdioServerTransport());
