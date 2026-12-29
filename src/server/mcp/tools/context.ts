import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { LocationContent } from "@/types/content";
import type { Actor } from "../../change-log";
import { ServiceError } from "../../errors";
import * as repo from "../../repo";
import { fail, REGION_IDS } from "../format";

export type ToolContext = { server: McpServer; actor: Actor; origin: string };

export const getVenues = () => repo.findContents("locations") as Promise<LocationContent[]>;

export async function getLookup() {
    const [venues, organizers] = await Promise.all([getVenues(), repo.findOrganizers()]);
    return { venues, organizers };
}

/** ServiceError 的訊息直接給 AI 看，其他錯誤只記在 server，不把內部細節傳出去 */
export const guard = <A, R>(handler: (args: A) => Promise<R>) => async (args: A) => {
    try {
        return await handler(args);
    } catch (error) {
        if (error instanceof ServiceError) return fail(error.message);
        console.error("[mcp]", error);
        return fail("網站發生錯誤，請稍後再試");
    }
};

export const regionField = z
    .enum(REGION_IDS)
    .optional()
    .describe("地區：taipei / taoyuan / taichung / south-taiwan（含台南、高雄、屏東），也可以直接給 tainan / kaohsiung / pingtung");

export const confirmField = z
    .string()
    .optional()
    .describe("預覽時拿到的確認碼。第一次呼叫不要填；使用者看過預覽並同意後，才用相同參數加上它再呼叫一次");

export const readOnly = { readOnlyHint: true } as const;
export const writes = { readOnlyHint: false, destructiveHint: false } as const;
export const destructive = { readOnlyHint: false, destructiveHint: true } as const;
