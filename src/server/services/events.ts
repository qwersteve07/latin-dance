// 活動的寫入規則：權限、異動紀錄。網站 API 和 MCP 都走這裡
import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { isSuperUser } from "../auth";
import { Actor, ChangeAction, findDeletedEvent, recordChange } from "../change-log";
import { withTransaction } from "../db";
import { ServiceError } from "../errors";
import { toEventDate } from "../repo";

type Row = Record<string, any>;

/** 管理者可以改全部活動，主辦方帳號（role = 主辦方 id）只能改自己的 */
export const canEditEvent = (actor: { role: string }, host: unknown) => isSuperUser(actor.role) || host === actor.role;

function assertCanEdit(actor: Actor, host: unknown, action: string) {
    if (!canEditEvent(actor, host)) throw new ServiceError(`只能${action}自己主辦的活動`, 403);
}

async function lockEvent(client: PoolClient, id: string) {
    const { rows } = await client.query("SELECT data FROM events WHERE id = $1 FOR UPDATE", [id]);
    if (!rows[0]) throw new ServiceError("event not found", 404);
    return rows[0].data as Row;
}

const insertEvent = (client: PoolClient, event: Row) =>
    client.query("INSERT INTO events (id, event_date, data) VALUES ($1, $2, $3)", [event.id, toEventDate(event.date), event]);

/** 一次新增一筆或多筆，全部成功才會寫入；回傳新活動的 id */
export async function createEvents(actor: Actor, inputs: Row[]) {
    inputs.forEach((e) => assertCanEdit(actor, e.host, "新增"));
    return withTransaction(async (client) => {
        const ids: string[] = [];
        for (const input of inputs) {
            const event = { ...input, id: randomUUID() };
            await insertEvent(client, event);
            await recordChange(client, actor, { action: "create", targetType: "event", targetId: event.id, after: event });
            ids.push(event.id);
        }
        return ids;
    });
}

/** build 收到資料庫目前的內容，回傳修改後的完整活動 */
export async function updateEvent(actor: Actor, id: string, build: (current: Row) => Row, action: ChangeAction = "update") {
    return withTransaction(async (client) => {
        const before = await lockEvent(client, id);
        const next = build(before);
        assertCanEdit(actor, before.host, "修改");
        assertCanEdit(actor, next.host, "修改");
        // 前端送來的資料不含 calendarEventId，要保留原本的，之後才能同步 Google 日曆
        const after: Row = { ...next, id, ...(before.calendarEventId && { calendarEventId: before.calendarEventId }) };
        await client.query("UPDATE events SET event_date = $2, data = $3, updated_at = now() WHERE id = $1", [id, toEventDate(after.date), after]);
        await recordChange(client, actor, { action, targetType: "event", targetId: id, before, after });
        return after;
    });
}

/** 刪除前的內容會留在異動紀錄，可以用 restoreDeletedEvent 還原 */
export async function deleteEvent(actor: Actor, id: string) {
    return withTransaction(async (client) => {
        const before = await lockEvent(client, id);
        assertCanEdit(actor, before.host, "刪除");
        await client.query("DELETE FROM events WHERE id = $1", [id]);
        await recordChange(client, actor, { action: "delete", targetType: "event", targetId: id, before });
        return before;
    });
}

export async function restoreDeletedEvent(actor: Actor, id: string) {
    const event = await findDeletedEvent(id);
    if (!event) throw new ServiceError("找不到這筆已刪除的活動", 404);
    assertCanEdit(actor, event.host, "還原");
    return withTransaction(async (client) => {
        await insertEvent(client, event);
        await recordChange(client, actor, { action: "restore", targetType: "event", targetId: id, after: event });
        return event;
    });
}
