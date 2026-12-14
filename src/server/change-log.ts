import type { PoolClient } from "pg";
import { getPool } from "./db";
import type { AuthUser } from "./auth";

/** 執行操作的人：網站登入的帳號，或 MCP 金鑰對應的帳號 */
export type Actor = AuthUser & { source: "web" | "mcp"; apiKeyId?: string };

export type ChangeAction = "create" | "update" | "cancel" | "restore" | "delete";
export type ChangeTarget = "event" | "venue" | "workshop" | "organizer";
type Row = Record<string, any>;

export type Change = {
    action: ChangeAction;
    targetType: ChangeTarget;
    targetId: string;
    before?: Row | null;
    after?: Row | null;
};

let tableReady = false;

/** 部署後還沒跑 db:migrate 時略過紀錄，網站原本的編輯功能不受影響 */
async function hasTable(client: PoolClient) {
    if (!tableReady) {
        const { rows } = await client.query("SELECT to_regclass('change_log') IS NOT NULL AS ready");
        tableReady = rows[0].ready;
        if (!tableReady) console.warn("[change-log] 找不到 change_log，請執行 pnpm db:migrate");
    }
    return tableReady;
}

/** 和資料寫入放在同一個 transaction，兩者一起成功或一起失敗 */
export async function recordChange(client: PoolClient, actor: Actor, change: Change) {
    if (!(await hasTable(client))) return;
    await client.query(
        `INSERT INTO change_log (user_id, username, source, api_key_id, action, target_type, target_id, before, after)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
            actor.id, actor.username, actor.source, actor.apiKeyId ?? null,
            change.action, change.targetType, change.targetId, change.before ?? null, change.after ?? null,
        ],
    );
}

/** host：只看這個主辦方的活動異動和主辦方資料異動 */
export async function findChanges({ targetId, host, limit }: { targetId?: string; host?: string; limit: number }) {
    const { rows } = await getPool().query(
        `SELECT c.*, k.name AS key_name
         FROM change_log c LEFT JOIN api_keys k ON k.id = c.api_key_id
         WHERE ($1::text IS NULL OR c.target_id = $1)
           AND ($2::text IS NULL
                OR (c.target_type = 'event' AND COALESCE(c.before, c.after)->>'host' = $2)
                OR (c.target_type = 'organizer' AND c.target_id = $2))
         ORDER BY c.id DESC LIMIT $3`,
        [targetId ?? null, host ?? null, limit],
    );
    return rows as Row[];
}

/** 已刪除活動最後的內容 */
export async function findDeletedEvent(id: string) {
    const { rows } = await getPool().query(
        `SELECT before FROM change_log
         WHERE target_type = 'event' AND target_id = $1 AND action = 'delete'
         ORDER BY id DESC LIMIT 1`,
        [id],
    );
    return rows[0]?.before as Row | undefined;
}
