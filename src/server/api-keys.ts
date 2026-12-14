// MCP 金鑰：建立、列出、撤銷、驗證。金鑰只能用在 /api/mcp，不能登入網站或呼叫其他 API
import { createHash, randomBytes } from "node:crypto";
import { getPool } from "./db";
import type { Actor } from "./change-log";

const PREFIX = "ld_";
// 金鑰是 256 bits 的隨機值，沒有辦法用字典猜，用 SHA-256 就夠，不需要 bcrypt
const hash = (key: string) => createHash("sha256").update(key).digest("hex");

const COLUMNS = `k.id, k.name, k.prefix, k.created_at AS "createdAt", k.last_used_at AS "lastUsedAt",
    k.revoked_at AS "revokedAt", k.user_id AS "userId", u.username`;

export async function createApiKey(userId: number, name: string) {
    const key = PREFIX + randomBytes(32).toString("base64url");
    const { rows } = await getPool().query(
        "INSERT INTO api_keys (user_id, name, key_hash, prefix) VALUES ($1, $2, $3, $4) RETURNING id, name, prefix",
        [userId, name, hash(key), key.slice(0, PREFIX.length + 4)],
    );
    return { ...rows[0], key } as { id: string; name: string; prefix: string; key: string };
}

/** 使用中的在前，已撤銷的在後 */
export async function findApiKeys() {
    const { rows } = await getPool().query(
        `SELECT ${COLUMNS} FROM api_keys k JOIN users u ON u.id = k.user_id
         ORDER BY (k.revoked_at IS NOT NULL), k.id DESC`,
    );
    return rows;
}

/** 回傳是否有撤銷（找不到或已經撤銷回傳 false） */
export async function revokeApiKey(id: string) {
    const { rowCount } = await getPool().query(
        "UPDATE api_keys SET revoked_at = now() WHERE id::text = $1 AND revoked_at IS NULL",
        [id],
    );
    return (rowCount ?? 0) > 0;
}

/** 用金鑰找出帳號。每次都重新讀角色，所以改角色、刪帳號、撤銷金鑰會立刻生效 */
export async function authenticateApiKey(authorization?: string): Promise<(Actor & { keyName: string }) | null> {
    const key = /^Bearer\s+(\S+)$/i.exec(authorization ?? "")?.[1];
    if (!key?.startsWith(PREFIX)) return null;
    const { rows } = await getPool().query(
        `SELECT k.id AS "apiKeyId", k.name AS "keyName", u.id, u.username, u.role
         FROM api_keys k JOIN users u ON u.id = k.user_id
         WHERE k.key_hash = $1 AND k.revoked_at IS NULL`,
        [hash(key)],
    );
    if (!rows[0]) return null;
    // 一分鐘內只更新一次，避免每個請求都寫入
    await getPool().query(
        `UPDATE api_keys SET last_used_at = now()
         WHERE id = $1 AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute')`,
        [rows[0].apiKeyId],
    );
    return { ...rows[0], source: "mcp" };
}
