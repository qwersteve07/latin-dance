// 主辦方資料的寫入（MCP 使用）：管理者可以改全部，主辦方帳號（role = 主辦方 id）只能改自己的
import { isSuperUser } from "../auth";
import { Actor, recordChange } from "../change-log";
import { withTransaction } from "../db";
import { ServiceError } from "../errors";

type Row = Record<string, any>;

export const canEditOrganizer = (actor: Actor, id: string) => isSuperUser(actor.role) || actor.role === id;

export function assertOrganizerEditor(actor: Actor, id: string) {
    if (!canEditOrganizer(actor, id)) throw new ServiceError("只能修改自己的主辦方資料", 403);
}

export async function updateOrganizer(actor: Actor, id: string, patch: Row) {
    assertOrganizerEditor(actor, id);
    return withTransaction(async (client) => {
        const { rows } = await client.query("SELECT data FROM organizers WHERE id = $1 FOR UPDATE", [id]);
        if (!rows[0]) throw new ServiceError(`找不到主辦方「${id}」`, 404);
        const before = rows[0].data as Row;
        const after: Row = { ...before, ...patch, id };
        await client.query("UPDATE organizers SET data = $2, updated_at = now() WHERE id = $1", [id, after]);
        await recordChange(client, actor, { action: "update", targetType: "organizer", targetId: id, before, after });
        return after;
    });
}
