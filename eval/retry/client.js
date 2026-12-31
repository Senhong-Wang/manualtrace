import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { editions, manuals } from "../../docs/lib/manuals.js";

const current = new Map(manuals.filter(p => p.revision === editions[p.model]).map(p => [p.id, p]));

export function checkReply(reply) {
  const data = reply.structuredContent;
  if (reply.isError || !data) throw new Error("Missing or failed tool response");
  const { status, source, message, reason } = data;
  if (status === "cited" && source && reason === null &&
      isDeepStrictEqual(source, current.get(source.id)) && message === source.text) {
    return { source, reason };
  }
  if (status === "abstained" && source === null && typeof reason === "string" && reason.trim()) {
    return { source, reason };
  }
  throw new Error("Expected a complete current passage or an explicit refusal");
}

export async function withTool(run) {
  const client = new Client({ name: "manualtrace-replay", version: "1.0.0" });
  try {
    await client.connect(new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL("../../server.js", import.meta.url))],
    }));
    return await run(async question => checkReply(await client.callTool({
      name: "lookup_manual", arguments: { question },
    })));
  } finally {
    await client.close();
  }
}
