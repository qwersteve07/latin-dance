// 從 qs_server/db/socialDanceRepo.js 移植，查詢與資料格式保持一致
import { getPool } from "./db";
import { ContentCollection } from "@/types/content";

const query = (text: string, params?: unknown[]) => getPool().query(text, params);

// 舊資料的 date 有兩種格式：
//   "2026-04-04T00:00:00"      → 沒有時區，視為台北時間
//   "2026-04-03T16:00:00.000Z" → UTC
export function toEventDate(date: unknown) {
    if (typeof date !== "string" || !date) {
        throw new Error(`invalid event date: ${date}`);
    }
    const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(date);
    const parsed = new Date(hasZone ? date : `${date}+08:00`);
    if (Number.isNaN(parsed.getTime())) {
        throw new Error(`invalid event date: ${date}`);
    }
    return parsed;
}

function taipeiMonthStart(year: number, month: number) {
    // month 是 1-based，可超出 1–12，Date.UTC 會自動進位或退位到前後年
    const utc = new Date(Date.UTC(year, month - 1, 1));
    const y = utc.getUTCFullYear();
    const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
    return `${y}-${m}-01T00:00:00+08:00`;
}

type Row = Record<string, any>;

// ---------- events ----------

// 沒帶 year & month 時回傳全部；有帶時回傳前一個月到下一個月（共三個月）
export async function findEvents(params?: { year?: unknown; month?: unknown }) {
    if (!params || (params.year === undefined && params.month === undefined)) {
        const { rows } = await query("SELECT data FROM events ORDER BY event_date, seq");
        return rows.map((r) => r.data);
    }

    const year = parseInt(String(params.year));
    const month = parseInt(String(params.month));
    if (Number.isNaN(year) || Number.isNaN(month)) return [];

    const { rows } = await query(
        `SELECT data FROM events
         WHERE event_date >= $1 AND event_date < $2
         ORDER BY event_date, seq`,
        [taipeiMonthStart(year, month - 1), taipeiMonthStart(year, month + 2)],
    );
    return rows.map((r) => r.data);
}

export async function findEventById(id: string) {
    const { rows } = await query("SELECT data FROM events WHERE id = $1", [id]);
    return rows[0]?.data as Row | undefined;
}

// 有同 id 就覆寫，沒有就新增（覆寫時保留原本的 seq）
export async function upsertEvent(event: Row) {
    await query(
        `INSERT INTO events (id, event_date, data) VALUES ($1, $2, $3)
         ON CONFLICT (id) DO UPDATE
           SET event_date = EXCLUDED.event_date, data = EXCLUDED.data, updated_at = now()`,
        [event.id, toEventDate(event.date), event],
    );
}

export async function deleteEventById(id: string) {
    await query("DELETE FROM events WHERE id = $1", [id]);
}

// ---------- organizers ----------

export async function findOrganizers() {
    const { rows } = await query("SELECT data FROM organizers ORDER BY seq");
    return rows.map((r) => r.data);
}

// 回傳是否有找到並更新
export async function replaceOrganizer(id: string, organizer: Row) {
    const { rowCount } = await query(
        "UPDATE organizers SET data = $2, updated_at = now() WHERE id = $1",
        [id, { ...organizer, id }],
    );
    return (rowCount ?? 0) > 0;
}

// 回傳是否新增成功（id 已存在就不新增）
export async function insertOrganizer(organizer: Row) {
    const { rowCount } = await query(
        "INSERT INTO organizers (id, data) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING",
        [organizer.id, organizer],
    );
    return (rowCount ?? 0) > 0;
}

// ---------- contents（workshops / articles / guides / others ...） ----------

const ORDER_BY = `ORDER BY (data->>'order')::numeric NULLS LAST, seq`;

export async function findContents(collection: ContentCollection) {
    const { rows } = await query(
        `SELECT data FROM contents WHERE collection = $1 ${ORDER_BY}`,
        [collection],
    );
    return rows.map((r) => r.data);
}

export async function findContentById(collection: ContentCollection, id: string) {
    const { rows } = await query(
        "SELECT data FROM contents WHERE collection = $1 AND id = $2",
        [collection, id],
    );
    return rows[0]?.data as Row | undefined;
}

// 回傳是否新增成功（同 collection 已有同 id 就不新增）
export async function insertContent(collection: ContentCollection, item: Row) {
    const { rowCount } = await query(
        "INSERT INTO contents (collection, id, data) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
        [collection, item.id, item],
    );
    return (rowCount ?? 0) > 0;
}

export async function replaceContent(collection: ContentCollection, id: string, item: Row) {
    const { rowCount } = await query(
        "UPDATE contents SET data = $3, updated_at = now() WHERE collection = $1 AND id = $2",
        [collection, id, { ...item, id }],
    );
    return (rowCount ?? 0) > 0;
}

export async function deleteContent(collection: ContentCollection, id: string) {
    await query("DELETE FROM contents WHERE collection = $1 AND id = $2", [collection, id]);
}

// ---------- users & tokens ----------

export async function findUserByUsername(username: string) {
    const { rows } = await query(
        "SELECT id, username, password_hash, role FROM users WHERE username = $1",
        [username],
    );
    return rows[0] as { id: number; username: string; password_hash: string; role: string } | undefined;
}

export type UserRow = { id: number; username: string; role: string };

/** 帳號列表（不含密碼） */
export async function findUsers() {
    const { rows } = await query("SELECT id, username, role FROM users ORDER BY id");
    return rows as UserRow[];
}

export async function findUserById(id: number) {
    const { rows } = await query("SELECT id, username, role FROM users WHERE id = $1", [id]);
    return rows[0] as UserRow | undefined;
}

/** 帳號已存在時回傳 undefined */
export async function insertUser(username: string, passwordHash: string, role: string) {
    const { rows } = await query(
        `INSERT INTO users (id, username, password_hash, role)
         VALUES ((SELECT COALESCE(MAX(id), 0) + 1 FROM users), $1, $2, $3)
         ON CONFLICT (username) DO NOTHING
         RETURNING id, username, role`,
        [username, passwordHash, role],
    );
    return rows[0] as UserRow | undefined;
}

export async function updateUser(id: number, changes: { role?: string; passwordHash?: string }) {
    const { rows } = await query(
        `UPDATE users SET role = COALESCE($2, role), password_hash = COALESCE($3, password_hash)
         WHERE id = $1 RETURNING id, username, role`,
        [id, changes.role ?? null, changes.passwordHash ?? null],
    );
    return rows[0] as UserRow | undefined;
}

export async function deleteUser(id: number) {
    const { rowCount } = await query("DELETE FROM users WHERE id = $1", [id]);
    return (rowCount ?? 0) > 0;
}

export async function saveRefreshToken(token: string, expiresAt: Date) {
    await query(
        "INSERT INTO refresh_tokens (token, expires_at) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [token, expiresAt],
    );
}

export async function refreshTokenExists(token: string) {
    const { rowCount } = await query(
        "SELECT 1 FROM refresh_tokens WHERE token = $1 AND expires_at > now()",
        [token],
    );
    return (rowCount ?? 0) > 0;
}

export async function deleteRefreshToken(token: string) {
    await query("DELETE FROM refresh_tokens WHERE token = $1", [token]);
}

export async function deleteExpiredRefreshTokens() {
    await query("DELETE FROM refresh_tokens WHERE expires_at <= now()");
}
