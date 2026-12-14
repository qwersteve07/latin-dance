import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../change-log";
import { instructions } from "./instructions";
import { registerContents } from "./tools/contents";
import { registerEvents } from "./tools/events";
import { registerQueries } from "./tools/queries";

export function createMcpServer(actor: Actor) {
    const server = new McpServer({ name: "latin-dance", version: "1.0.0" }, { instructions: instructions() });
    const context = { server, actor };
    registerQueries(context);
    registerEvents(context);
    registerContents(context);
    return server;
}
