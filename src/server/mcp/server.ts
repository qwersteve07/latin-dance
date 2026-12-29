import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Actor } from "../change-log";
import { instructions } from "./instructions";
import { registerContents } from "./tools/contents";
import { registerEvents } from "./tools/events";
import { registerOrganizers } from "./tools/organizers";
import { registerQueries } from "./tools/queries";

export function createMcpServer(actor: Actor, origin: string) {
    const server = new McpServer({ name: "latin-dance", version: "1.0.0" }, { instructions: instructions() });
    const context = { server, actor, origin };
    registerQueries(context);
    registerEvents(context);
    registerContents(context);
    registerOrganizers(context);
    return server;
}
