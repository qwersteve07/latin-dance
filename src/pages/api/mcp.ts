// 遠端 MCP（Streamable HTTP）：Claude 等 AI 工具用「網址 + 金鑰」連線，說明見 docs/mcp.md
import type { NextApiRequest, NextApiResponse } from "next";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { authenticateApiKey } from "@/server/api-keys";
import { createMcpServer } from "@/server/mcp/server";
import { getOrigin } from "@/server/site-url";

const rpcError = (message: string) => ({ jsonrpc: "2.0", error: { code: -32000, message }, id: null });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    // 無狀態模式：每個請求各自獨立（Vercel 的 function 不會保留連線），不支援 GET 的長連線
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        res.status(405).json(rpcError("Method not allowed"));
        return;
    }
    try {
        const actor = await authenticateApiKey(req.headers.authorization);
        if (!actor) {
            res.setHeader("WWW-Authenticate", "Bearer");
            res.status(401).json(rpcError("金鑰無效或已撤銷，請到網站的「權限管理 › MCP 金鑰」建立"));
            return;
        }
        const server = createMcpServer(actor, getOrigin(req));
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
        res.on("close", () => {
            transport.close();
            server.close();
        });
        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
    } catch (error) {
        console.error("[mcp]", error);
        if (!res.headersSent) res.status(500).json(rpcError("Internal error"));
    }
}
