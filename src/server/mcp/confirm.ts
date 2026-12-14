// 寫入前先預覽：第一次呼叫只回傳預覽和確認碼，帶著確認碼再呼叫一次才會寫入。
// 確認碼是「帳號 + 預覽內容」的簽章，不用存資料庫；內容或資料庫現況變了，確認碼就失效，會重新預覽。
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Actor } from "../change-log";
import { json } from "./format";

const VALID_MS = 30 * 60_000;

function sign(actor: Actor, preview: unknown, expires: number) {
    const secret = process.env.ACCESS_TOKEN_SECRET;
    if (!secret) throw new Error("ACCESS_TOKEN_SECRET is not set");
    return createHmac("sha256", secret)
        .update(JSON.stringify(["mcp-confirm", actor.id, actor.apiKeyId, expires, preview]))
        .digest("base64url");
}

function isValid(actor: Actor, preview: unknown, code: string) {
    const [expires, signature] = code.split(".");
    if (!signature || !(Number(expires) > Date.now())) return false;
    const actual = Buffer.from(signature);
    const expected = Buffer.from(sign(actor, preview, Number(expires)));
    return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** preview 必須包含所有會影響寫入結果的內容，不能放隨機值 */
export async function previewOrCommit<T>(
    actor: Actor,
    preview: { action: string } & Record<string, unknown>,
    confirmCode: string | undefined,
    commit: () => Promise<T>,
) {
    if (confirmCode && isValid(actor, preview, confirmCode)) return json({ status: "done", result: await commit() });
    const expires = Date.now() + VALID_MS;
    return json({
        status: "preview",
        message: confirmCode
            ? "還沒有寫入：確認碼過期，或內容和上次預覽不同。請重新給使用者確認。"
            : "還沒有寫入。請把 preview 的內容（包含地區和 warnings）列給使用者看，等使用者同意後，用完全相同的參數加上 confirmCode 再呼叫一次。",
        preview,
        confirmCode: `${expires}.${sign(actor, preview, expires)}`,
    });
}
