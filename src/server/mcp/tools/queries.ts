import { z } from "zod";
import { findChanges } from "../../change-log";
import { isSuperUser } from "../../auth";
import { ServiceError } from "../../errors";
import * as repo from "../../repo";
import { eventDay, inRegion, json, matches, regionLabel, summarizeEvent, taipeiToday } from "../format";
import { getLookup, getVenues, guard, readOnly, regionField, ToolContext } from "./context";

const year = z.number().int().min(2000).max(2100).optional().describe("西元年，不給 = 今年");
const month = z.number().int().min(1).max(12).optional().describe("月份 1–12，不給 = 本月");
const query = (target: string) => z.string().optional().describe(`用${target}搜尋，忽略大小寫、空白和標點`);

function resolveMonth(y?: number, m?: number) {
    const [thisYear, thisMonth] = taipeiToday().split("-").map(Number);
    const value = { year: y ?? thisYear, month: m ?? thisMonth };
    return { ...value, prefix: `${value.year}-${String(value.month).padStart(2, "0")}` };
}

export function registerQueries({ server, actor }: ToolContext) {
    server.registerTool("whoami", {
        title: "目前的身分",
        description: "回傳金鑰對應的帳號、角色和可以做的事。",
        annotations: readOnly,
    }, guard(async () => json({
        username: actor.username,
        role: actor.role,
        permission: isSuperUser(actor.role) ? "管理者：可以管理全部活動、場地、workshop 和主辦方資料" : `主辦方：只能管理自己主辦的活動，以及自己的主辦方資料和課程（主辦方 id: ${actor.role}）`,
    })));

    server.registerTool("list_events", {
        title: "查詢活動",
        description: "列出某個月份的活動，依日期排序，包含已取消的。一次查一個月。",
        inputSchema: { year, month, region: regionField, query: query("活動名稱、主辦方或場地名稱") },
        annotations: readOnly,
    }, guard(async (args) => {
        const target = resolveMonth(args.year, args.month);
        const [events, lookup] = await Promise.all([repo.findEvents(target), getLookup()]);
        const areaOf = (e: Record<string, any>) => lookup.venues.find((v) => v.id === e.locate)?.city || e.area;
        // findEvents 會回傳前後共三個月，這裡只留下指定的月份
        const list = events
            .filter((e) => eventDay(e.date).startsWith(target.prefix) && inRegion(areaOf(e), args.region))
            .map((e) => summarizeEvent(e, lookup))
            .filter((e) => matches(`${e.title} ${e.hostName} ${e.venueName}`, args.query));
        return json({ month: target.prefix, count: list.length, events: list });
    }));

    server.registerTool("get_event", {
        title: "查看單一活動",
        description: "用活動 id 查看完整內容。",
        inputSchema: { id: z.string().min(1).describe("活動 id（用 list_events 查詢）") },
        annotations: readOnly,
    }, guard(async ({ id }) => {
        const [event, lookup] = await Promise.all([repo.findEventById(id), getLookup()]);
        if (!event) throw new ServiceError(`找不到活動「${id}」。如果已經刪除，可以用 list_changes 查看`);
        return json(summarizeEvent(event, lookup));
    }));

    server.registerTool("list_venues", {
        title: "查詢場地",
        description: "列出場地清單。活動的 venueId 必須是這裡的 id。",
        inputSchema: { region: regionField, query: query("場地名稱或 id") },
        annotations: readOnly,
    }, guard(async (args) => {
        const list = (await getVenues())
            .filter((v) => inRegion(v.city, args.region) && matches(`${v.name} ${v.id}`, args.query))
            .map((v) => ({ id: v.id, name: v.name, city: v.city, region: regionLabel(v.city), url: v.url }));
        return json({ count: list.length, venues: list });
    }));

    server.registerTool("list_organizers", {
        title: "查詢主辦方",
        description: "列出主辦方。活動的 host 必須是這裡的 id，或留空。",
        inputSchema: { region: regionField, query: query("主辦方名稱或 id") },
        annotations: readOnly,
    }, guard(async (args) => {
        const list = (await repo.findOrganizers())
            .filter((o) => inRegion(o.city, args.region) && matches(`${o.name} ${o.id}`, args.query))
            .map((o) => ({ id: o.id, name: o.name, region: regionLabel(o.city) }));
        return json({ count: list.length, organizers: list });
    }));

    server.registerTool("list_event_templates", {
        title: "查詢活動模板",
        description: "列出常辦活動的模板（名稱、主辦方、場地、時間、舞種、費用），搭配 create_event_from_template 使用。",
        inputSchema: { region: regionField, query: query("模板名稱、主辦方或場地名稱") },
        annotations: readOnly,
    }, guard(async (args) => {
        const [templates, { venues, organizers }] = await Promise.all([repo.findContents("event-templates"), getLookup()]);
        const list = templates
            .map((t) => {
                const venue = venues.find((v) => v.id === t.locate);
                const { city, order, ...template } = t; // eslint-disable-line @typescript-eslint/no-unused-vars
                return {
                    area: venue?.city || city,
                    template: {
                        ...template,
                        region: regionLabel(venue?.city || city),
                        venueName: venue?.name || t.locate,
                        hostName: organizers.find((o) => o.id === t.host)?.name || t.host,
                    },
                };
            })
            .filter(({ area, template: t }) => inRegion(area, args.region) && matches(`${t.title} ${t.hostName} ${t.venueName}`, args.query))
            .map(({ template }) => template);
        return json({ count: list.length, templates: list });
    }));

    server.registerTool("list_workshops", {
        title: "查詢 workshop",
        description: "列出和某個月份有重疊的 workshop。",
        inputSchema: { year, month, region: regionField },
        annotations: readOnly,
    }, guard(async (args) => {
        const { prefix } = resolveMonth(args.year, args.month);
        const [workshops, venues] = await Promise.all([repo.findContents("workshops"), getVenues()]);
        const list = workshops
            .filter((w) => w.date && w.date.slice(0, 7) <= prefix && prefix <= (w.endDate || w.date).slice(0, 7))
            .filter((w) => inRegion(w.city, args.region))
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((w) => ({ ...w, region: regionLabel(w.city), venueName: venues.find((v) => v.id === w.locate)?.name || w.locate }));
        return json({ month: prefix, count: list.length, workshops: list });
    }));

    server.registerTool("list_changes", {
        title: "查詢異動紀錄",
        description:
            "列出最近的異動，新的在前：誰、什麼時候、做了什麼、改之前和改之後。包含網站和 MCP 對活動的修改，以及 MCP 對場地、workshop 和主辦方資料的修改。" +
            "要復原刪除的活動，先用這裡找到活動 id。",
        inputSchema: {
            targetId: z.string().optional().describe("只看這個活動、場地、workshop 或主辦方的異動"),
            limit: z.number().int().min(1).max(50).optional().describe("筆數，預設 20"),
        },
        annotations: readOnly,
    }, guard(async ({ targetId, limit = 20 }) => {
        const changes = await findChanges({ targetId, limit, host: isSuperUser(actor.role) ? undefined : actor.role });
        return json({
            count: changes.length,
            changes: changes.map((c) => ({
                time: c.created_at,
                by: c.username,
                via: c.source === "mcp" ? `MCP（${c.key_name || "金鑰已刪除"}）` : "網站",
                action: c.action,
                type: c.target_type,
                targetId: c.target_id,
                before: c.before,
                after: c.after,
            })),
        });
    }));
}
