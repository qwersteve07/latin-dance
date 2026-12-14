import { ServiceError } from "./errors";
import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";

/**
 * 前端的 fetcher 送的是 JSON 字串、沒有 Content-Type: application/json，
 * Next.js 會把它當純文字放進 req.body，這裡統一轉成物件
 */
export function parseBody<T = Record<string, any>>(req: NextApiRequest): T {
    if (typeof req.body === "string") {
        return req.body ? JSON.parse(req.body) : ({} as T);
    }
    return (req.body ?? {}) as T;
}

type Handlers = Partial<Record<"GET" | "POST" | "PUT" | "DELETE", NextApiHandler>>;

/** 依 HTTP method 分派，並把例外轉成 400（JSON 格式錯誤）或 500 */
export function route(handlers: Handlers): NextApiHandler {
    return async (req: NextApiRequest, res: NextApiResponse) => {
        const method = (req.method || "GET").toUpperCase() as keyof Handlers;
        const handler = handlers[method];
        if (!handler) {
            res.setHeader("Allow", Object.keys(handlers).join(", "));
            res.status(405).json({ error: "Method not allowed" });
            return;
        }
        try {
            await handler(req, res);
        } catch (error) {
            if (error instanceof SyntaxError) {
                res.status(400).json({ error: "Invalid JSON body" });
                return;
            }
            if (error instanceof ServiceError) {
                res.status(error.status).json({ error: error.message });
                return;
            }
            console.error(`[api] ${req.method} ${req.url}`, error);
            res.status(500).json({ error: error instanceof Error ? error.message : "Internal error" });
        }
    };
}

export const param = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value ?? "";
