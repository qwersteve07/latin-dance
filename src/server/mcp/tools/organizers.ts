import { z } from "zod";
import { danceLevel, simpleDanceTypes, weekdays } from "@/const/dance";
import { isSuperUser } from "../../auth";
import { ServiceError } from "../../errors";
import * as repo from "../../repo";
import { assertOrganizerEditor, canEditOrganizer, updateOrganizer } from "../../services/organizers";
import { previewOrCommit } from "../confirm";
import { AREA_IDS, json, regionLabel } from "../format";
import { confirmField, destructive, guard, readOnly, ToolContext } from "./context";

type Row = Record<string, any>;

const LINK_TYPES = ["website", "instagram", "facebook", "youtube", "location"] as const;
const WEEKDAYS = weekdays.map((w) => w.value) as [string, ...string[]];
const WEEKDAY_LABELS: Record<string, string> = {
    monday: "週一", tuesday: "週二", wednesday: "週三", thursday: "週四", friday: "週五", saturday: "週六", sunday: "週日",
};
const CLASS_TIME = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;
const danceType = z.enum(simpleDanceTypes as [string, ...string[]]);

/** 用來比對課程有沒有變：只看網站上會顯示的欄位 */
const classKey = (c: Row) =>
    JSON.stringify([c.weekday, c.time, c.name, [c.type].flat().join(","), c.level]);
const describeClass = (c: Row) => `${WEEKDAY_LABELS[c.weekday] || c.weekday} ${c.time} ${c.name}（${[c.type].flat().join("、")}，${c.level}）`;

export function registerOrganizers({ server, actor }: ToolContext) {
    const admin = isSuperUser(actor.role);
    const idField = z.string().min(1).optional()
        .describe(admin ? "主辦方 id（用 list_organizers 查詢）" : "主辦方 id，不填 = 自己的主辦方");

    /** 主辦方帳號不填 id 時就是自己 */
    async function findOrganizer(id?: string) {
        const target = id || (admin ? undefined : actor.role);
        if (!target) throw new ServiceError("請指定主辦方 id（用 list_organizers 查詢）");
        const organizer = (await repo.findOrganizers()).find((o) => o.id === target) as Row | undefined;
        if (!organizer) throw new ServiceError(`找不到主辦方「${target}」，請用 list_organizers 查詢`);
        return organizer;
    }

    server.registerTool("get_organizer", {
        title: "查看主辦方",
        description: "查看主辦方的完整資料：名稱、地區、介紹、連結和每週課程。修改前先用這個看現在的內容。",
        inputSchema: { id: idField },
        annotations: readOnly,
    }, guard(async ({ id }) => {
        const o = await findOrganizer(id);
        return json({
            id: o.id,
            name: o.name,
            city: o.city,
            region: regionLabel(o.city),
            content: o.content || "",
            contentEn: o.contentEn || "",
            links: o.links || [],
            solo: Boolean(o.solo),
            hide: Boolean(o.hide),
            classes: (o.classes || []).map((c: Row) => ({
                weekday: c.weekday, time: c.time, name: c.name, type: c.type, level: c.level,
            })),
            canEdit: canEditOrganizer(actor, o.id),
        });
    }));

    server.registerTool("update_organizer", {
        title: "編輯主辦方資料",
        description:
            "修改主辦方的名稱、介紹、地區、連結或顯示設定，只填要改的欄位。主辦方帳號只能改自己的。" +
            "links 會整組取代，要保留的連結也要一起給。課程用 update_organizer_classes。第一次呼叫只會預覽。",
        inputSchema: {
            id: idField,
            name: z.string().trim().min(1).optional().describe("名稱"),
            content: z.string().optional().describe("介紹（中文）"),
            contentEn: z.string().optional().describe("介紹（英文），空字串 = 英文版顯示中文"),
            city: z.enum(AREA_IDS).optional().describe("所在城市，決定出現在哪個地區的主辦方頁面"),
            links: z.array(z.object({
                type: z.enum(LINK_TYPES).describe("website / instagram / facebook / youtube / location（地圖）"),
                url: z.string().regex(/^https?:\/\/\S+$/, "要是 http 開頭的網址"),
            })).optional().describe("全部連結，會整組取代現在的連結"),
            solo: z.boolean().optional().describe("是否為獨立舞者"),
            hide: z.boolean().optional().describe("true = 不顯示在主辦方列表"),
            confirmCode: confirmField,
        },
        annotations: destructive,
    }, guard(async ({ id, confirmCode, ...input }) => {
        const current = await findOrganizer(id);
        assertOrganizerEditor(actor, current.id);
        const same = (field: string, value: unknown) =>
            JSON.stringify(value) === JSON.stringify(field === "solo" || field === "hide" ? Boolean(current[field]) : current[field] ?? (field === "links" ? [] : ""));
        const patch: Row = Object.fromEntries(Object.entries(input).filter(([k, v]) => v !== undefined && !same(k, v)));
        if (Object.keys(patch).length === 0) throw new ServiceError("內容和現在一樣，沒有要修改的地方");

        const warnings: string[] = [];
        if (patch.city) warnings.push(`主辦方會從${regionLabel(current.city)}移到${regionLabel(patch.city)}的主辦方頁面`);
        if (patch.hide === true) warnings.push("主辦方會從列表隱藏");
        if (patch.links) {
            const kept = new Set(patch.links.map((l: Row) => l.url));
            const removed = (current.links || []).filter((l: Row) => !kept.has(l.url)).map((l: Row) => `${l.type}: ${l.url}`);
            if (removed.length) warnings.push(`會移除這些連結：${removed.join("、")}`);
        }
        const changes = Object.entries(patch).map(([field, after]) => ({ field, before: current[field] ?? null, after }));
        const preview = { action: "編輯主辦方", id: current.id, organizer: current.name, region: regionLabel(current.city), changes, warnings };
        return previewOrCommit(actor, preview, confirmCode, () => updateOrganizer(actor, current.id, patch));
    }));

    server.registerTool("update_organizer_classes", {
        title: "編輯主辦方課程",
        description:
            "設定主辦方的每週固定課程（主辦方頁面上的課表）。主辦方帳號只能改自己的。" +
            "classes 是修改後的完整清單，會整組取代：先用 get_organizer 拿到現在的課程，新增、修改或刪掉後把全部課程傳回來。" +
            "給空陣列 = 刪除全部課程。第一次呼叫只會預覽，會列出新增和刪除的課程。",
        inputSchema: {
            id: idField,
            classes: z.array(z.object({
                weekday: z.enum(WEEKDAYS).describe("星期：monday … sunday"),
                time: z.string().trim().min(1).describe("時間 HH:mm-HH:mm，例如 19:30-21:00"),
                name: z.string().trim().min(1).describe("課程名稱，例如 Salsa Lv1"),
                type: z.union([danceType, z.array(danceType).min(1)]).describe("舞種：salsa / bachata / zouk / lambada / kizomba / hustle"),
                level: z.enum(danceLevel as [string, ...string[]]).describe("程度：beginner / intermediate / advanced / open-lv"),
            })).max(100).describe("修改後的完整課程清單，依網站上的順序"),
            confirmCode: confirmField,
        },
        annotations: destructive,
    }, guard(async ({ id, classes, confirmCode }) => {
        const current = await findOrganizer(id);
        assertOrganizerEditor(actor, current.id);
        const before: Row[] = current.classes || [];

        // 原本就有的課程保留原物件（舊資料的時間格式可能不一樣），新的課程要檢查時間格式
        const existing = new Map(before.map((c) => [classKey(c), c]));
        const next = classes.map((c) => {
            const kept = existing.get(classKey(c));
            if (kept) return kept;
            const [start, end] = c.time.split("-");
            if (!CLASS_TIME.test(c.time) || start >= end) throw new ServiceError(`課程「${c.name}」的時間要是 HH:mm-HH:mm，而且結束晚於開始：${c.time}`);
            return c;
        });
        if (JSON.stringify(next.map(classKey)) === JSON.stringify(before.map(classKey))) {
            throw new ServiceError("課程和現在一樣，沒有要修改的地方");
        }

        const count = (list: Row[]) => list.reduce((m, c) => m.set(classKey(c), (m.get(classKey(c)) || 0) + 1), new Map<string, number>());
        const diff = (from: Row[], against: Row[]) => {
            const left = count(against);
            return from.filter((c) => {
                const n = left.get(classKey(c)) || 0;
                left.set(classKey(c), n - 1);
                return n <= 0;
            }).map(describeClass);
        };
        const added = diff(next, before);
        const removed = diff(before, next);
        const warnings = removed.length ? [`會刪除 ${removed.length} 堂課程，請確認不是漏傳`] : [];
        const preview = {
            action: "編輯主辦方課程",
            id: current.id,
            organizer: current.name,
            region: regionLabel(current.city),
            added,
            removed,
            orderChanged: added.length === 0 && removed.length === 0,
            classes: next.map(describeClass),
            warnings,
        };
        return previewOrCommit(actor, preview, confirmCode, async () => {
            const after = await updateOrganizer(actor, current.id, { classes: next });
            return { id: after.id, classes: after.classes.map(describeClass) };
        });
    }));
}
