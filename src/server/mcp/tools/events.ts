import { z } from "zod";
import type { Actor } from "../../change-log";
import { findDeletedEvent } from "../../change-log";
import { isSuperUser } from "../../auth";
import { ServiceError } from "../../errors";
import * as repo from "../../repo";
import { canEditEvent, createEvents, deleteEvent, restoreDeletedEvent, updateEvent } from "../../services/events";
import { eventPageUrl } from "../../site-url";
import { previewOrCommit } from "../confirm";
import { eventDay, inRegion, isRealDate, Lookup, normalize, regionLabel, summarizeEvent, taipeiToday, TIME_PATTERN, weekday } from "../format";
import { confirmField, destructive, getLookup, guard, regionField, ToolContext, writes } from "./context";

type Row = Record<string, any>;

// 順序同新增活動表單（EventDialog 的 DANCE_ORDER）
const DANCE_TYPES = ["salsa on 1", "salsa on 2", "cuban salsa", "bachata", "zouk", "lambada", "kizomba", "hustle"] as const;
const URL_OR_EMPTY = /^(https?:\/\/\S+)?$/;

const fields = {
    title: z.string().trim().min(1).describe("活動名稱"),
    venueId: z.string().min(1).describe("場地 id（用 list_venues 查詢，找不到才用 create_venue）。活動的地區由場地決定"),
    startAt: z.string().regex(TIME_PATTERN).describe("開始時間 HH:mm（24 小時制）"),
    endAt: z.string().regex(TIME_PATTERN).describe("結束時間 HH:mm（24 小時制）。跨午夜填隔天的時間，例如 24:00 填 00:00、凌晨一點填 01:00"),
    types: z.array(z.enum(DANCE_TYPES)).min(1).describe("舞種，至少一個。只寫「Salsa」沒寫 On1 或 On2 時先問使用者"),
};
const optionalFields = {
    host: z.string().optional().describe("主辦方 id（用 list_organizers 查詢）。清單裡沒有就不要填"),
    rate: z.string().optional().describe("音樂比例，例如「S:B 1:1」"),
    fee: z.string().optional().describe("費用，例如「現場 400 元，早鳥 350 元（12/31 止）」"),
    content: z.string().optional().describe("活動內容，例如 DJ、教學、優惠"),
    note: z.string().optional().describe("備註，例如 dress code、注意事項"),
    eventUrl: z.string().regex(URL_OR_EMPTY, "要是 http 開頭的網址").optional().describe("報名或活動連結"),
};
const dates = z.array(z.string()).min(1).max(31).describe("活動日期 YYYY-MM-DD，可以多個");
const allowDuplicate = z.boolean().optional().describe("同一天同場地已有相同活動時仍要新增，預設 false");
const eventId = z.string().min(1).describe("活動 id（用 list_events 查詢）");
const region = regionField.describe("使用者指定的地區。跟場地所在地區不符時會擋下來，避免選錯場地");

function assertDate(day: string) {
    if (!isRealDate(day)) throw new ServiceError(`日期不存在或格式不對：${day}（要是 YYYY-MM-DD）`);
}

function resolveVenue(venueId: string, { venues }: Lookup, wanted?: string) {
    const venue = venues.find((v) => v.id === venueId);
    if (!venue) throw new ServiceError(`找不到場地「${venueId}」，請用 list_venues 查詢；清單裡沒有才用 create_venue 新增`);
    if (!inRegion(venue.city, wanted)) {
        throw new ServiceError(`地區不符：場地「${venue.name}」在${regionLabel(venue.city)}，但指定的地區是 ${wanted}。請確認場地`);
    }
    return { locate: venue.id, locateName: venue.name, area: venue.city };
}

function resolveHost(host: string, { organizers }: Lookup) {
    if (!host) return { host: "", hostName: "" };
    const organizer = organizers.find((o) => o.id === host);
    if (!organizer) throw new ServiceError(`找不到主辦方「${host}」。請用 list_organizers 查詢；清單裡沒有就不要填 host`);
    return { host, hostName: organizer.name as string };
}

type CreateInput = {
    title: string; venueId: string; startAt: string; endAt: string; types: string[];
    host?: string; rate?: string; fee?: string; content?: string; note?: string; eventUrl?: string;
};
type CreateOptions = { dates: string[]; region?: string; allowDuplicate?: boolean; confirmCode?: string };

async function previewCreate({ actor, origin }: ToolContext, input: CreateInput, options: CreateOptions) {
    const days = [...new Set(options.dates)].sort();
    days.forEach(assertDate);
    const lookup = await getLookup();
    // 主辦方帳號沒填 host 時就是自己
    const host = input.host || (isSuperUser(actor.role) ? "" : actor.role);
    const base = {
        title: input.title,
        ...resolveHost(host, lookup),
        ...resolveVenue(input.venueId, lookup, options.region),
        startAt: input.startAt,
        endAt: input.endAt,
        types: input.types,
        rate: input.rate || "",
        fee: input.fee || "",
        content: input.content || "",
        note: input.note || "",
        eventUrl: input.eventUrl || "",
        canceled: false,
    };
    if (!canEditEvent(actor, base.host)) throw new ServiceError("只能新增自己主辦的活動", 403);

    const months = [...new Set(days.map((d) => d.slice(0, 7)))];
    const existing = (await Promise.all(months.map((m) => {
        const [year, month] = m.split("-");
        return repo.findEvents({ year, month });
    }))).flat();

    const toCreate: Row[] = [];
    const schedule = days.map((day) => {
        const duplicate = existing.find((e) =>
            eventDay(e.date) === day && e.locate === base.locate &&
            (normalize(e.title) === normalize(base.title) || e.startAt === base.startAt));
        if (!duplicate || options.allowDuplicate) toCreate.push({ ...base, date: `${day}T00:00:00` });
        return {
            date: day,
            weekday: weekday(day),
            ...(duplicate && {
                status: options.allowDuplicate ? "仍要新增（已有相同活動）" : "跳過：同一天同場地已有這個活動",
                existing: summarizeEvent(duplicate, lookup),
            }),
            ...(day < taipeiToday() && { warning: "這個日期已經過了" }),
        };
    });

    const { date: _date, weekday: _weekday, id: _id, canceled: _canceled, ...event } = summarizeEvent({ ...base, date: `${days[0]}T00:00:00` }, lookup); // eslint-disable-line @typescript-eslint/no-unused-vars
    const preview = {
        action: "新增活動",
        region: event.region,
        event,
        dates: schedule,
        warnings: base.host ? [] : ["主辦方未指定"],
    };
    if (toCreate.length === 0) {
        return previewNothing("沒有新增：指定的日期都已經有這個活動。要補資料請用 update_event；確定要重複新增請帶 allowDuplicate: true。", preview);
    }
    return previewOrCommit(actor, preview, options.confirmCode, async () => {
        const ids = await createEvents(actor, toCreate);
        return {
            region: event.region,
            created: toCreate.map((e, i) => ({
                id: ids[i],
                date: eventDay(e.date),
                title: e.title,
                pageUrl: eventPageUrl(origin, ids[i], base.area),
            })),
            hint: "把每個活動的 pageUrl 用連結列給使用者",
        };
    });
}

const previewNothing = (message: string, preview: unknown) => ({
    content: [{ type: "text" as const, text: JSON.stringify({ status: "nothing_to_do", message, preview }, null, 2) }],
});

async function requireEvent(actor: Actor, id: string) {
    const event = await repo.findEventById(id);
    if (!event) throw new ServiceError(`找不到活動「${id}」，請用 list_events 查詢`);
    if (!canEditEvent(actor, event.host)) throw new ServiceError("只能修改自己主辦的活動", 403);
    return event;
}

/** 預覽之後資料又被別人改過時不要覆蓋 */
function assertUnchanged(previewed: Row, current: Row) {
    if (JSON.stringify(previewed) !== JSON.stringify(current)) throw new ServiceError("活動剛剛被修改過，請重新預覽", 409);
}

export function registerEvents(context: ToolContext) {
    const { server, actor } = context;
    server.registerTool("create_event", {
        title: "新增活動",
        description:
            "新增活動，可以一次給多個日期。第一次呼叫只會預覽，不會寫入。活動會出現在場地所在的地區，確認時一定要告訴使用者是哪個地區。" +
            "同一天同場地已有同名或同開始時間的活動會跳過，並回傳現有內容，可以改用 update_event 補資料。" +
            "新增成功會回傳每個活動的 pageUrl（網站上的活動網址），要用連結列給使用者。",
        inputSchema: { dates, ...fields, ...optionalFields, region, allowDuplicate, confirmCode: confirmField },
        annotations: writes,
    }, guard(async ({ dates, region, allowDuplicate, confirmCode, ...input }) =>
        previewCreate(context, input, { dates, region, allowDuplicate, confirmCode })));

    server.registerTool("create_event_from_template", {
        title: "用模板新增活動",
        description: "用活動模板在指定日期新增活動，例如一次新增整個月的固定活動。可以用 overrides 改掉部分欄位。第一次呼叫只會預覽。新增成功會回傳每個活動的 pageUrl，要用連結列給使用者。",
        inputSchema: {
            templateId: z.string().min(1).describe("模板 id（用 list_event_templates 查詢）"),
            dates,
            overrides: z.object({ ...z.object(fields).partial().shape, ...optionalFields }).optional().describe("要改掉的欄位"),
            region, allowDuplicate, confirmCode: confirmField,
        },
        annotations: writes,
    }, guard(async ({ templateId, overrides = {}, ...options }) => {
        const template = await repo.findContentById("event-templates", templateId);
        if (!template) throw new ServiceError(`找不到模板「${templateId}」，請用 list_event_templates 查詢`);
        const changed = Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined));
        const parsed = z.object({ ...fields, ...optionalFields }).safeParse({ ...template, venueId: template.locate, ...changed });
        if (!parsed.success) {
            throw new ServiceError(`模板的欄位不完整或格式不對，請用 overrides 補上：${parsed.error.issues.map((i) => i.path.join(".")).join("、")}`);
        }
        return previewCreate(context, parsed.data, options);
    }));

    server.registerTool("update_event", {
        title: "編輯活動",
        description: "修改活動，只填要改的欄位，其他欄位不會動。選填欄位給空字串 = 清空。第一次呼叫只會預覽改之前和改之後。",
        inputSchema: {
            id: eventId,
            date: z.string().optional().describe("新的日期 YYYY-MM-DD"),
            ...z.object(fields).partial().shape,
            ...optionalFields,
            region, confirmCode: confirmField,
        },
        annotations: destructive,
    }, guard(async ({ id, confirmCode, region, date, venueId, host, ...rest }) => {
        const [current, lookup] = await Promise.all([requireEvent(actor, id), getLookup()]);
        const patch: Row = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
        if (date !== undefined) {
            assertDate(date);
            if (date !== eventDay(current.date)) patch.date = `${date}T00:00:00`;
        }
        if (venueId !== undefined) Object.assign(patch, resolveVenue(venueId, lookup, region));
        if (host !== undefined) Object.assign(patch, resolveHost(host, lookup));
        const next = { ...current, ...patch };
        if (!canEditEvent(actor, next.host)) throw new ServiceError("不能把活動改成別人主辦", 403);

        const before: Row = summarizeEvent(current, lookup);
        const after: Row = summarizeEvent(next, lookup);
        const area = lookup.venues.find((v) => v.id === next.locate)?.city || next.area;
        if (!inRegion(area, region)) throw new ServiceError(`地區不符：這個活動在${after.region}，但指定的地區是 ${region}`);
        const changes = Object.keys(after)
            .filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
            .map((field) => ({ field, before: before[field], after: after[field] }));
        if (changes.length === 0) return previewNothing("內容和現在一樣，沒有要修改的地方。", after);

        const preview = { action: "編輯活動", region: after.region, changes, event: after };
        return previewOrCommit(actor, preview, confirmCode, async () => {
            const saved = await updateEvent(actor, id, (latest) => {
                assertUnchanged(current, latest);
                return next;
            });
            return summarizeEvent(saved, lookup);
        });
    }));

    server.registerTool("cancel_event", {
        title: "取消活動",
        description: "把活動標示為已取消，網站上仍看得到。活動停辦時用這個，不要刪除。可以用 restore_event 復原。第一次呼叫只會預覽。",
        inputSchema: { id: eventId, confirmCode: confirmField },
        annotations: destructive,
    }, guard(async ({ id, confirmCode }) => {
        const [current, lookup] = await Promise.all([requireEvent(actor, id), getLookup()]);
        if (current.canceled) throw new ServiceError("這個活動已經是取消狀態");
        const event = summarizeEvent(current, lookup);
        return previewOrCommit(actor, { action: "取消活動", region: event.region, event }, confirmCode, async () => {
            const saved = await updateEvent(actor, id, (latest) => ({ ...latest, canceled: true }), "cancel");
            return summarizeEvent(saved, lookup);
        });
    }));

    server.registerTool("delete_event", {
        title: "刪除活動",
        description: "把活動從網站整筆移除，用在建錯或重複的時候。停辦請用 cancel_event。可以用 restore_event 復原。第一次呼叫只會預覽。",
        inputSchema: { id: eventId, confirmCode: confirmField },
        annotations: destructive,
    }, guard(async ({ id, confirmCode }) => {
        const [current, lookup] = await Promise.all([requireEvent(actor, id), getLookup()]);
        const event = summarizeEvent(current, lookup);
        return previewOrCommit(actor, { action: "刪除活動", region: event.region, event }, confirmCode, async () => {
            await deleteEvent(actor, id);
            return { deleted: id, hint: "要復原可以用 restore_event，帶同一個 id" };
        });
    }));

    server.registerTool("restore_event", {
        title: "復原活動",
        description: "復原已取消或已刪除的活動。刪除的活動用 list_changes 找 id。第一次呼叫只會預覽。",
        inputSchema: { id: eventId, confirmCode: confirmField },
        annotations: writes,
    }, guard(async ({ id, confirmCode }) => {
        const [current, lookup] = await Promise.all([repo.findEventById(id), getLookup()]);
        const target = current ?? (await findDeletedEvent(id));
        if (!target) throw new ServiceError(`找不到活動「${id}」，也沒有刪除紀錄`);
        if (!canEditEvent(actor, target.host)) throw new ServiceError("只能復原自己主辦的活動", 403);
        if (current && !current.canceled) throw new ServiceError("這個活動沒有被取消或刪除，不用復原");
        const event = summarizeEvent(current ? { ...target, canceled: false } : target, lookup);
        const preview = { action: current ? "復原取消的活動" : "復原刪除的活動", region: event.region, event };
        return previewOrCommit(actor, preview, confirmCode, async () => {
            const saved = current
                ? await updateEvent(actor, id, (latest) => ({ ...latest, canceled: false }), "restore")
                : await restoreDeletedEvent(actor, id);
            return summarizeEvent(saved, lookup);
        });
    }));
}
