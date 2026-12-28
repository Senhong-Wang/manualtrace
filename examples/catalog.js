// Read the manuals directly, independently of the MCP response and ranking code.
import { editions, manuals } from "../docs/lib/manuals.js";

const current = manuals.filter(page => page.revision === editions[page.model]);
process.stdout.write(JSON.stringify(Object.fromEntries(current.map(page => [page.id, page]))));
