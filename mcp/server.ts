// Latin Dance 的 MCP server（stdio）。讀取 / 新增活動、workshop、場地，以及用活動模板快速新增活動。
// 透過網站的 /api/social-dance/* 存取資料，權限由 API 判斷。設定方式見 mcp/README.md。
//
// 注意：stdio 模式下 stdout 是 MCP 協定通道，除錯訊息一律用 console.error。

import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import type { Event } from "@/types/event";
import type { EventTemplateContent, LocationContent, WorkshopContent } from "@/types/content";
import { danceLevel } from "@/const/dance";
import { ApiClient } from "./client";
import {
    AREA_IDS,
    DATE_PATTERN,
    EVENT_DANCE_TYPES,
    REGION_IDS,
    TIME_PATTERN,
    WORKSHOP_DANCE_TYPES,
    areaName,
    eventArea,
    eventDay,
    fail,
    findVenue,
    fuzzy,
    inRegion,
    json,
    monthPrefix,
    resolveMonth,
    taipeiToday,
    weekday,
    workshopInMonth,
} from "./helpers";

type Organizer = { id: string; name: string; city?: string; hide?: boolean };

const api = new ApiClient(
    process.env.LATIN_DANCE_API_BASE || "http://localhost:8000/api",
    process.env.LATIN_DANCE_USERNAME,
    process.env.LATIN_DANCE_PASSWORD,
);

const isAdmin = (role: string) => role === "superUser" || role === "user";

// ---------- 讀取 ----------

const getVenues = () => api.get<LocationContent[]>("/contents/locations");
const getOrganizers = () => api.get<Organizer[]>("/organizers");
const getTemplates = () => api.get<EventTemplateContent[]>("/contents/event-templates");
const getWorkshops = () => api.get<WorkshopContent[]>("/contents/workshops");

/** API 帶 year & month 會回傳前後三個月，這裡只留下指定的月份 */
async function getMonthEvents(year: number, month: number) {
    const events = await api.get<Event[]>(`/events?year=${year}&month=${month}`);
    const prefix = monthPrefix(year, month);
    return events.filter((e) => eventDay(e.date).startsWith(prefix));
}

function summarizeEvent(e: Event, venues: LocationContent[], organizers: Organizer[]) {
    const day = eventDay(e.date);
    const venue = findVenue(venues, e.locate);
    const area = eventArea(e, venues);
    return {
        id: e.id,
        date: day,
        weekday: weekday(day),
        startAt: e.startAt,
        endAt: e.endAt,
        title: e.title,
        host: e.host,
        hostName: organizers.find((o) => o.id === e.host)?.name || e.hostName || e.host,
        venueId: e.locate,
        venueName: venue?.name || e.locateName || e.locate,
        area,
        areaName: areaName(area),
        types: e.types,
        rate: e.rate,
        fee: e.fee,
        canceled: e.canceled || false,
        content: e.content || undefined,
        note: e.note || undefined,
        eventUrl: e.eventUrl || undefined,
    };
}

const server = new McpServer({ name: "latin-dance", version: "1.0.0" });

const regionSchema = z
    .enum(REGION_IDS)
    .optional()
    .describe("地區：taipei / taichung / south-taiwan（含台南、高雄、屏東），也可以直接給 tainan / kaohsiung / pingtung。不給 = 全部地區");
const yearSchema = z.number().int().min(2000).max(2100).optional().describe("西元年，不給 = 台北時間的今年");
const monthSchema = z.number().int().min(1).max(12).optional().describe("月份 1–12，不給 = 台北時間的本月");

server.registerTool(
    "list_events",
    {
        title: "讀取當月活動",
        description: "列出某個月份的舞會 / 活動（依日期排序）。日期與時間都是台北時間。",
        inputSchema: {
            year: yearSchema,
            month: monthSchema,
            region: regionSchema,
            query: z.string().optional().describe("用活動名稱、主辦方或場地名稱模糊搜尋"),
            includeCanceled: z.boolean().optional().describe("是否包含已取消的活動，預設 true"),
        },
        annotations: { readOnlyHint: true },
    },
    async ({ year, month, region, query, includeCanceled = true }) => {
        const ym = resolveMonth(year, month);
        const [events, venues, organizers] = await Promise.all([getMonthEvents(ym.year, ym.month), getVenues(), getOrganizers()]);
        const list = events
            .map((e) => summarizeEvent(e, venues, organizers))
            .filter((e) => inRegion(e.area, region))
            .filter((e) => includeCanceled || !e.canceled)
            .filter((e) => fuzzy(`${e.title} ${e.hostName} ${e.venueName}`, query));
        return json({ month: monthPrefix(ym.year, ym.month), region: region || "all", count: list.length, events: list });
    },
);

server.registerTool(
    "list_workshops",
    {
        title: "讀取當月 workshop",
        description: "列出和某個月份有重疊的 workshop（多天的 workshop 以 date～endDate 判斷）。city 為 all 的 workshop 會出現在每個地區。",
        inputSchema: { year: yearSchema, month: monthSchema, region: regionSchema },
        annotations: { readOnlyHint: true },
    },
    async ({ year, month, region }) => {
        const ym = resolveMonth(year, month);
        const prefix = monthPrefix(ym.year, ym.month);
        const [workshops, venues] = await Promise.all([getWorkshops(), getVenues()]);
        const list = workshops
            .filter((w) => workshopInMonth(w, prefix))
            .filter((w) => inRegion(w.city, region))
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((w) => ({
                ...w,
                venueName: findVenue(venues, w.locate)?.name || w.locate || undefined,
            }));
        return json({ month: prefix, region: region || "all", count: list.length, workshops: list });
    },
);

server.registerTool(
    "list_venues",
    {
        title: "查詢場地",
        description: "列出場地清單。新增活動時 venueId 必須是這裡的 id；找不到場地可以用 create_venue 新增（需要 admin 帳號）。",
        inputSchema: {
            region: regionSchema,
            query: z.string().optional().describe("用場地名稱或 id 模糊搜尋"),
        },
        annotations: { readOnlyHint: true },
    },
    async ({ region, query }) => {
        const venues = await getVenues();
        const list = venues
            .filter((v) => inRegion(v.city, region))
            .filter((v) => fuzzy(`${v.name} ${v.id}`, query))
            .map((v) => ({ id: v.id, name: v.name, city: v.city, cityName: areaName(v.city), url: v.url }));
        return json({ count: list.length, venues: list });
    },
);

server.registerTool(
    "list_organizers",
    {
        title: "查詢主辦方",
        description: "列出主辦方。新增活動時 host 必須是這裡的 id。",
        inputSchema: {
            region: regionSchema,
            query: z.string().optional().describe("用主辦方名稱或 id 模糊搜尋"),
        },
        annotations: { readOnlyHint: true },
    },
    async ({ region, query }) => {
        const organizers = await getOrganizers();
        const list = organizers
            .filter((o) => inRegion(o.city, region))
            .filter((o) => fuzzy(`${o.name} ${o.id}`, query))
            .map((o) => ({ id: o.id, name: o.name, city: o.city, hidden: o.hide || undefined }));
        return json({ count: list.length, organizers: list });
    },
);

server.registerTool(
    "list_event_templates",
    {
        title: "查詢活動模板",
        description: "列出活動模板（常辦活動的名稱、主辦、場地、時間、舞種、費用）。找到後可以用 create_event_from_template 指定日期快速新增活動。",
        inputSchema: {
            region: regionSchema,
            host: z.string().optional().describe("只列出這個主辦方 id 的模板"),
            query: z.string().optional().describe("用模板名稱、主辦方或場地名稱模糊搜尋"),
        },
        annotations: { readOnlyHint: true },
    },
    async ({ region, host, query }) => {
        const [templates, venues, organizers] = await Promise.all([getTemplates(), getVenues(), getOrganizers()]);
        const list = templates
            .map((t) => {
                const venue = findVenue(venues, t.locate);
                return {
                    ...t,
                    area: venue?.city || t.city,
                    venueName: venue?.name || t.locate,
                    hostName: organizers.find((o) => o.id === t.host)?.name || t.host,
                };
            })
            .filter((t) => inRegion(t.area, region))
            .filter((t) => !host || t.host === host)
            .filter((t) => fuzzy(`${t.title} ${t.hostName} ${t.venueName}`, query));
        return json({ count: list.length, templates: list });
    },
);

server.registerTool(
    "whoami",
    {
        title: "目前登入的帳號",
        description: "回傳 MCP 登入的帳號與角色。superUser / user 是 admin；其他角色是主辦方 id，只能新增自己主辦的活動，不能新增場地或 workshop。",
        annotations: { readOnlyHint: true },
    },
    async () => {
        const me = await api.me();
        return json({ ...me, isAdmin: isAdmin(me.role) });
    },
);

// ---------- 新增場地 ----------

/** 英文名稱轉成 id（例如 Flow Taipei → flow-taipei）；全是中文時回傳空字串 */
const slugify = (text: string) =>
    text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

function uniqueId(base: string, taken: Set<string>) {
    if (!base) return randomUUID();
    let id = base;
    for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
    return id;
}

server.registerTool(
    "create_venue",
    {
        title: "新增場地",
        description: "新增一個場地到場地清單（需要 admin 帳號）。新增前會檢查是否已有同名場地。新增完可以把回傳的 id 當作 create_event 的 venueId。",
        inputSchema: {
            name: z.string().min(1).describe("場地名稱，例如 Flow Taipei"),
            city: z.enum(AREA_IDS).describe("場地所在城市：taipei / taichung / tainan / kaohsiung / pingtung"),
            url: z.string().url().describe("Google Maps 連結"),
            id: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/).optional().describe("自訂 id（英數、- 或 _），不給就用英文名稱產生"),
        },
    },
    async ({ name, city, url, id }) => {
        const venues = await getVenues();
        const same = venues.find((v) => v.name.trim().toLowerCase() === name.trim().toLowerCase());
        if (same) {
            return fail(`已經有同名場地「${same.name}」（id: ${same.id}，${areaName(same.city)}），請直接使用這個 id`);
        }
        const venueId = id || uniqueId(slugify(name), new Set(venues.map((v) => v.id)));
        await api.authed("/contents/locations", {
            method: "POST",
            body: JSON.stringify({ id: venueId, name: name.trim(), city, url, order: null }),
        });
        return json({ created: { id: venueId, name: name.trim(), city, cityName: areaName(city), url } });
    },
);

// ---------- 新增活動 ----------

const eventFields = {
    title: z.string().min(1).describe("活動名稱"),
    venueId: z.string().min(1).describe("場地 id（用 list_venues 查詢，找不到可以 create_venue）"),
    startAt: z.string().regex(TIME_PATTERN).describe("開始時間 HH:mm（24 小時制）"),
    endAt: z.string().regex(TIME_PATTERN).describe("結束時間 HH:mm（24 小時制，跨午夜就填隔天的時間，例如 01:00）"),
    types: z.array(z.enum(EVENT_DANCE_TYPES)).min(1).describe("舞種，至少一個"),
    rate: z.string().optional().describe("音樂比例，例如「S:B 1:1」或「100% Bachata」"),
    fee: z.string().optional().describe("費用，例如「300 TWD（含一杯飲料）」"),
    content: z.string().optional().describe("活動內容（DJ、教學、特別企劃⋯⋯）"),
    note: z.string().optional().describe("備註，例如「20:00 – 21:00 免費體驗課」"),
    eventUrl: z.string().optional().describe("活動連結（FB / IG / 報名表）"),
};

type EventInput = {
    title: string;
    host?: string;
    venueId: string;
    startAt: string;
    endAt: string;
    types: string[];
    rate?: string;
    fee?: string;
    content?: string;
    note?: string;
    eventUrl?: string;
};

/** host 沒給時：主辦方帳號用自己的 id，admin 一定要指定 */
async function resolveHost(host: string | undefined) {
    if (host) return host;
    const me = await api.me();
    if (isAdmin(me.role)) throw new Error("admin 帳號新增活動時要指定 host（主辦方 id，用 list_organizers 查詢）");
    return me.role;
}

/** 依序在每個日期新增同一筆活動。同一天同場地已有同名或同時間的活動就跳過（除非 allowDuplicate） */
async function createEvents(input: EventInput, dates: string[], allowDuplicate: boolean) {
    const bad = dates.filter((d) => !DATE_PATTERN.test(d) || Number.isNaN(Date.parse(d)));
    if (bad.length) throw new Error(`日期格式要是 YYYY-MM-DD：${bad.join(", ")}`);

    const [venues, organizers, host] = await Promise.all([getVenues(), getOrganizers(), resolveHost(input.host)]);
    const venue = findVenue(venues, input.venueId);
    if (!venue) {
        throw new Error(`找不到場地「${input.venueId}」。請先用 list_venues 查詢；清單裡沒有的話用 create_venue 新增`);
    }
    const organizer = organizers.find((o) => o.id === host);
    if (!organizer) throw new Error(`找不到主辦方「${host}」，請用 list_organizers 查詢 id`);

    const today = taipeiToday();
    const monthCache = new Map<string, Event[]>();
    const results = [];

    for (const day of [...new Set(dates)].sort()) {
        const [y, m] = day.split("-").map(Number);
        const key = monthPrefix(y, m);
        if (!monthCache.has(key)) monthCache.set(key, await getMonthEvents(y, m));

        const sameDay = monthCache.get(key)!.filter((e) => eventDay(e.date) === day && e.locate === venue.id);
        const duplicate = sameDay.find(
            (e) => e.title.trim().toLowerCase() === input.title.trim().toLowerCase() || e.startAt === input.startAt,
        );
        if (duplicate && !allowDuplicate) {
            results.push({
                date: day,
                status: "skipped",
                reason: `同一天同場地已有「${duplicate.title}」${duplicate.startAt}–${duplicate.endAt}（id: ${duplicate.id}）。確定要重複新增請帶 allowDuplicate: true`,
            });
            continue;
        }

        // 欄位與前台新增活動表單（EventDialog 的 handleSubmit）一致
        const body: Event = {
            date: `${day}T00:00:00`,
            title: input.title.trim(),
            host,
            hostName: organizer.name,
            locate: venue.id,
            locateName: venue.name,
            area: venue.city,
            startAt: input.startAt,
            endAt: input.endAt,
            rate: input.rate || "",
            types: input.types,
            fee: input.fee || "",
            canceled: false,
            content: input.content || "",
            note: input.note || "",
            eventUrl: input.eventUrl || "",
        };
        try {
            const res = await api.authed("/events", { method: "POST", body: JSON.stringify(body) });
            monthCache.get(key)!.push({ ...body, id: res.id });
            results.push({
                date: day,
                weekday: weekday(day),
                status: "created",
                id: res.id,
                ...(day < today && { warning: "這個日期已經過了" }),
            });
        } catch (e) {
            results.push({ date: day, status: "failed", reason: e instanceof Error ? e.message : String(e) });
        }
    }

    return {
        event: {
            title: input.title.trim(),
            host,
            hostName: organizer.name,
            venue: `${venue.name}（${areaName(venue.city)}）`,
            time: `${input.startAt}–${input.endAt}`,
            types: input.types,
        },
        results,
    };
}

server.registerTool(
    "create_event",
    {
        title: "新增活動",
        description:
            "新增舞會 / 活動，可以一次給多個日期。場地必須是場地清單裡的 id。主辦方帳號只能新增自己主辦的活動（host 可省略）；admin 要指定 host。" +
            "同一天同場地已有同名或同開始時間的活動會跳過，避免重複。",
        inputSchema: {
            dates: z.array(z.string()).min(1).max(31).describe("活動日期 YYYY-MM-DD（台北時間），可以多個"),
            host: z.string().optional().describe("主辦方 id（用 list_organizers 查詢）；主辦方帳號可省略"),
            ...eventFields,
            allowDuplicate: z.boolean().optional().describe("同一天同場地已有相同活動時仍要新增，預設 false"),
        },
    },
    async ({ dates, allowDuplicate = false, ...input }) => {
        try {
            return json(await createEvents(input, dates, allowDuplicate));
        } catch (e) {
            return fail(e instanceof Error ? e.message : String(e));
        }
    },
);

server.registerTool(
    "create_event_from_template",
    {
        title: "用模板新增活動",
        description:
            "用活動模板（list_event_templates 查詢）在指定日期新增活動，例如每週固定的 social 一次新增整個月。可以用 overrides 覆蓋模板的部分欄位。",
        inputSchema: {
            templateId: z.string().min(1).describe("模板 id"),
            dates: z.array(z.string()).min(1).max(31).describe("活動日期 YYYY-MM-DD（台北時間），可以多個"),
            overrides: z
                .object({ host: z.string().optional(), ...z.object(eventFields).partial().shape })
                .optional()
                .describe("要覆蓋模板的欄位，例如這次換場地或改時間"),
            allowDuplicate: z.boolean().optional().describe("同一天同場地已有相同活動時仍要新增，預設 false"),
        },
    },
    async ({ templateId, dates, overrides = {}, allowDuplicate = false }) => {
        try {
            const template = (await getTemplates()).find((t) => t.id === templateId);
            if (!template) return fail(`找不到模板「${templateId}」，請用 list_event_templates 查詢`);

            const merged = {
                title: template.title,
                host: template.host,
                venueId: template.locate,
                startAt: template.startAt,
                endAt: template.endAt,
                types: template.types,
                rate: template.rate,
                fee: template.fee,
                content: template.content,
                note: template.note,
                eventUrl: template.eventUrl,
                ...Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined)),
            } as EventInput;

            const missing = (["title", "host", "venueId", "startAt", "endAt"] as const).filter((k) => !merged[k]);
            if (!merged.types?.length) missing.push("types" as never);
            if (missing.length) return fail(`模板缺少欄位：${missing.join(", ")}，請用 overrides 補上`);
            if (!TIME_PATTERN.test(merged.startAt) || !TIME_PATTERN.test(merged.endAt)) {
                return fail(`時間格式要是 HH:mm（模板是 ${merged.startAt}–${merged.endAt}），請用 overrides 修正`);
            }

            return json({ template: template.title, ...(await createEvents(merged, dates, allowDuplicate)) });
        } catch (e) {
            return fail(e instanceof Error ? e.message : String(e));
        }
    },
);

// ---------- 新增 workshop ----------

const i18n = (label: string) =>
    z.object({
        tw: z.string().min(1).describe(`${label}（中文）`),
        en: z.string().optional().describe(`${label}（英文，沒填時英文版顯示中文）`),
    });

server.registerTool(
    "create_workshop",
    {
        title: "新增 workshop",
        description: "新增 workshop（需要 admin 帳號）。場地請用場地清單的 id；city 不給時用場地的城市。",
        inputSchema: {
            name: i18n("名稱"),
            type: z.enum(WORKSHOP_DANCE_TYPES).describe("舞種"),
            level: z.enum(danceLevel as [string, ...string[]]).describe("程度：beginner / intermediate / advanced / open-lv"),
            date: z.string().regex(DATE_PATTERN).describe("日期 YYYY-MM-DD；多天的 workshop 填第一天"),
            endDate: z.string().regex(DATE_PATTERN).optional().describe("多天的 workshop 填最後一天"),
            startAt: z.string().regex(TIME_PATTERN).optional().describe("開始時間 HH:mm"),
            endAt: z.string().regex(TIME_PATTERN).optional().describe("結束時間 HH:mm"),
            venueId: z.string().optional().describe("場地 id（用 list_venues 查詢）"),
            city: z.enum(["all", ...AREA_IDS] as [string, ...string[]]).optional().describe("顯示在哪個地區；all = 全部地區。不給就用場地的城市"),
            price: i18n("價格").optional(),
            details: i18n("詳細說明（師資、票種、報名方式⋯⋯）").optional(),
            url: z.string().optional().describe("報名 / 詳情連結"),
            order: z.number().optional().describe("排序，越小越前面，不給排在後面"),
        },
    },
    async (input) => {
        try {
            if (input.endDate && input.endDate < input.date) return fail("endDate 不能早於 date");
            const [venues, workshops] = await Promise.all([getVenues(), getWorkshops()]);
            const venue = input.venueId ? findVenue(venues, input.venueId) : undefined;
            if (input.venueId && !venue) {
                return fail(`找不到場地「${input.venueId}」。請先用 list_venues 查詢；清單裡沒有的話用 create_venue 新增`);
            }
            const city = input.city || venue?.city;
            if (!city) return fail("沒有場地時要指定 city（all 或城市 id）");

            const same = workshops.find((w) => w.date === input.date && w.name.tw.trim() === input.name.tw.trim());
            if (same) return fail(`同一天已經有 workshop「${same.name.tw}」（id: ${same.id}）`);

            const base = slugify(input.name.en || input.name.tw);
            const id = uniqueId(base ? `ws-${base}-${input.date.slice(0, 4)}` : "", new Set(workshops.map((w) => w.id)));
            const body: WorkshopContent = {
                id,
                name: { tw: input.name.tw.trim(), en: (input.name.en || "").trim() },
                type: input.type as WorkshopContent["type"],
                level: input.level as WorkshopContent["level"],
                date: input.date,
                endDate: input.endDate || "",
                startAt: input.startAt || "",
                endAt: input.endAt || "",
                locate: venue?.id || "",
                city: city as WorkshopContent["city"],
                price: { tw: input.price?.tw || "", en: input.price?.en || "" },
                details: { tw: input.details?.tw || "", en: input.details?.en || "" },
                url: (input.url || "").trim(),
                order: input.order ?? null,
            };
            await api.authed("/contents/workshops", { method: "POST", body: JSON.stringify(body) });
            return json({ created: { ...body, venueName: venue?.name } });
        } catch (e) {
            return fail(e instanceof Error ? e.message : String(e));
        }
    },
);

server
    .connect(new StdioServerTransport())
    .then(() => console.error(`[latin-dance-mcp] ready（API: ${process.env.LATIN_DANCE_API_BASE || "http://localhost:8000/api"}）`))
    .catch((error) => {
        console.error("[latin-dance-mcp] failed to start", error);
        process.exit(1);
    });
