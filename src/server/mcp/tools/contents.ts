import { randomUUID } from "node:crypto";
import { z } from "zod";
import { danceLevel, danceTypes, simpleDanceTypes } from "@/const/dance";
import { ServiceError } from "../../errors";
import * as repo from "../../repo";
import { assertAdmin, createContent, updateContent } from "../../services/contents";
import { previewOrCommit } from "../confirm";
import { AREA_IDS, isRealDate, normalize, regionLabel, TIME_PATTERN } from "../format";
import { confirmField, destructive, getVenues, guard, ToolContext, writes } from "./context";

const httpUrl = z.string().regex(/^https?:\/\/\S+$/, "要是 http 開頭的網址");

/** 英文名稱轉成 id（Flow Taipei → flow-taipei），全是中文時用隨機 id */
function makeId(name: string, taken: string[]) {
    const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
    if (!base) return randomUUID();
    let id = base;
    for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`;
    return id;
}

export function registerContents({ server, actor }: ToolContext) {
    const venueFields = {
        name: z.string().trim().min(1).describe("場地名稱，例如 Flow Taipei"),
        city: z.enum(AREA_IDS).describe("場地所在城市，決定活動出現在哪個地區：taipei / taoyuan / taichung / tainan / kaohsiung / pingtung"),
        url: httpUrl.describe("Google Maps 連結。只有地址時可以用 https://www.google.com/maps/search/?api=1&query=<編碼後的名稱和地址>"),
    };

    /** 同名擋下，名稱相近的列出來讓使用者判斷 */
    async function checkName(name: string, exceptId?: string) {
        const venues = (await getVenues()).filter((v) => v.id !== exceptId);
        const key = normalize(name);
        const same = venues.find((v) => normalize(v.name) === key);
        if (same) throw new ServiceError(`已經有同名場地「${same.name}」（id: ${same.id}，${regionLabel(same.city)}）`);
        const similar = venues
            .filter((v) => normalize(v.name).length > 1 && (normalize(v.name).includes(key) || key.includes(normalize(v.name))))
            .map((v) => `${v.name}（id: ${v.id}，${regionLabel(v.city)}）`);
        return { venues, warnings: similar.length ? [`名稱相近的場地，請確認不是同一個：${similar.join("、")}`] : [] };
    }

    server.registerTool("create_venue", {
        title: "新增場地",
        description: "新增場地（管理者）。先用 list_venues 確認清單裡沒有。第一次呼叫只會預覽，會列出名稱相近的場地。",
        inputSchema: { ...venueFields, confirmCode: confirmField },
        annotations: writes,
    }, guard(async ({ name, city, url, confirmCode }) => {
        assertAdmin(actor);
        const { venues, warnings } = await checkName(name);
        const preview = { action: "新增場地", region: regionLabel(city), venue: { name, city, url }, warnings };
        return previewOrCommit(actor, preview, confirmCode, async () => {
            const venue = await createContent(actor, "locations", { id: makeId(name, venues.map((v) => v.id)), name, city, url, order: null });
            return { ...venue, region: regionLabel(city), hint: "可以用這個 id 當 create_event 的 venueId" };
        });
    }));

    server.registerTool("update_venue", {
        title: "編輯場地",
        description: "修改場地的名稱、城市或地圖連結（管理者），只填要改的欄位。改城市會讓這個場地的所有活動換到另一個地區。第一次呼叫只會預覽。",
        inputSchema: { id: z.string().min(1).describe("場地 id（用 list_venues 查詢）"), ...z.object(venueFields).partial().shape, confirmCode: confirmField },
        annotations: destructive,
    }, guard(async ({ id, confirmCode, ...input }) => {
        assertAdmin(actor);
        const current = (await getVenues()).find((v) => v.id === id) as Record<string, any> | undefined;
        if (!current) throw new ServiceError(`找不到場地「${id}」，請用 list_venues 查詢`);
        const patch = Object.fromEntries(Object.entries(input).filter(([k, v]) => v !== undefined && v !== current[k]));
        if (Object.keys(patch).length === 0) throw new ServiceError("內容和現在一樣，沒有要修改的地方");
        const warnings = input.name ? (await checkName(input.name, id)).warnings : [];
        if (patch.city) warnings.push(`這個場地的所有活動會從${regionLabel(current.city)}移到${regionLabel(input.city)}`);
        const changes = Object.entries(patch).map(([field, after]) => ({ field, before: current[field], after }));
        return previewOrCommit(actor, { action: "編輯場地", id, venue: current.name, changes, warnings }, confirmCode,
            () => updateContent(actor, "locations", id, patch));
    }));

    const i18n = (label: string) => z.object({
        tw: z.string().trim().min(1).describe(`${label}（中文）`),
        en: z.string().optional().describe(`${label}（英文），沒填時英文版顯示中文`),
    });
    const time = z.string().regex(TIME_PATTERN).optional();

    server.registerTool("create_workshop", {
        title: "新增 workshop",
        description: "新增 workshop（管理者）。第一次呼叫只會預覽。",
        inputSchema: {
            name: i18n("名稱"),
            type: z.enum([...new Set([...simpleDanceTypes, ...danceTypes])] as [string, ...string[]]).describe("舞種"),
            level: z.enum(danceLevel as [string, ...string[]]).describe("程度"),
            date: z.string().describe("日期 YYYY-MM-DD；多天的填第一天"),
            endDate: z.string().optional().describe("多天的填最後一天"),
            startAt: time.describe("開始時間 HH:mm"),
            endAt: time.describe("結束時間 HH:mm"),
            venueId: z.string().optional().describe("場地 id（用 list_venues 查詢）"),
            city: z.enum(["all", ...AREA_IDS]).optional().describe("顯示在哪個地區，all = 全部地區。不給就用場地的城市"),
            price: i18n("價格").optional(),
            details: i18n("詳細說明").optional(),
            url: httpUrl.optional().describe("報名或詳情連結"),
            confirmCode: confirmField,
        },
        annotations: writes,
    }, guard(async ({ confirmCode, ...input }) => {
        assertAdmin(actor);
        for (const day of [input.date, input.endDate]) {
            if (day !== undefined && !isRealDate(day)) throw new ServiceError(`日期不存在或格式不對：${day}（要是 YYYY-MM-DD）`);
        }
        if (input.endDate && input.endDate < input.date) throw new ServiceError("endDate 不能早於 date");
        const [venues, workshops] = await Promise.all([getVenues(), repo.findContents("workshops")]);
        const venue = venues.find((v) => v.id === input.venueId);
        if (input.venueId && !venue) throw new ServiceError(`找不到場地「${input.venueId}」，請用 list_venues 查詢`);
        const city = input.city || venue?.city;
        if (!city) throw new ServiceError("沒有場地時要指定 city");
        const same = workshops.find((w) => w.date === input.date && normalize(w.name?.tw) === normalize(input.name.tw));
        if (same) throw new ServiceError(`同一天已經有 workshop「${same.name.tw}」（id: ${same.id}）`);

        const text = (value?: { tw: string; en?: string }) => ({ tw: value?.tw || "", en: value?.en || "" });
        const workshop = {
            name: text(input.name), type: input.type, level: input.level,
            date: input.date, endDate: input.endDate || "", startAt: input.startAt || "", endAt: input.endAt || "",
            locate: venue?.id || "", city, price: text(input.price), details: text(input.details), url: input.url || "", order: null,
        };
        const preview = { action: "新增 workshop", region: regionLabel(city), venueName: venue?.name || "", workshop };
        return previewOrCommit(actor, preview, confirmCode, () => {
            const id = makeId(input.name.en || "", workshops.map((w) => w.id));
            return createContent(actor, "workshops", { id, ...workshop });
        });
    }));
}
