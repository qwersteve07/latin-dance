// 場地與 workshop 的寫入（MCP 使用），只有管理者可以操作
import type { PoolClient } from "pg";
import { isSuperUser } from "../auth";
import { Actor, ChangeTarget, recordChange } from "../change-log";
import { normalizeContent } from "../content";
import { withTransaction } from "../db";
import { ServiceError } from "../errors";

type Row = Record<string, any>;
type Collection = "locations" | "workshops";
const TARGET: Record<Collection, ChangeTarget> = { locations: "venue", workshops: "workshop" };

export function assertAdmin(actor: Actor) {
    if (!isSuperUser(actor.role)) throw new ServiceError("只有管理者可以管理場地和 workshop", 403);
}

export async function createContent(actor: Actor, collection: Collection, input: Row) {
    assertAdmin(actor);
    const item = normalizeContent(input);
    return withTransaction(async (client) => {
        const { rowCount } = await client.query(
            "INSERT INTO contents (collection, id, data) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
            [collection, item.id, item],
        );
        if (!rowCount) throw new ServiceError(`id「${item.id}」已經存在`, 409);
        await recordChange(client, actor, { action: "create", targetType: TARGET[collection], targetId: item.id, after: item });
        return item;
    });
}

async function lockContent(client: PoolClient, collection: Collection, id: string) {
    const { rows } = await client.query("SELECT data FROM contents WHERE collection = $1 AND id = $2 FOR UPDATE", [collection, id]);
    if (!rows[0]) throw new ServiceError(`找不到「${id}」`, 404);
    return rows[0].data as Row;
}

export async function updateContent(actor: Actor, collection: Collection, id: string, patch: Row) {
    assertAdmin(actor);
    return withTransaction(async (client) => {
        const before = await lockContent(client, collection, id);
        const after = normalizeContent({ ...before, ...patch, id } as Row);
        await client.query("UPDATE contents SET data = $3, updated_at = now() WHERE collection = $1 AND id = $2", [collection, id, after]);
        await recordChange(client, actor, { action: "update", targetType: TARGET[collection], targetId: id, before, after });
        return after;
    });
}
