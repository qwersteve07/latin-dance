import { areaList, citiesList, matchesCity } from "@/const/cities";
import { danceTypes, simpleDanceTypes } from "@/const/dance";
import type { Event } from "@/types/event";
import type { LocationContent, WorkshopContent } from "@/types/content";

/** 地區參數可以是頁面上的地區（taipei / taichung / south-taiwan）或實際城市（tainan ...） */
export const REGION_IDS = [...new Set([...citiesList.map((c) => c.id), ...areaList.map((a) => a.id)])] as [string, ...string[]];
/** 場地 / workshop 的實際城市 */
export const AREA_IDS = areaList.map((a) => a.id) as [string, ...string[]];
/** 活動的舞種選項，順序同新增活動表單（EventDialog 的 DANCE_ORDER） */
export const EVENT_DANCE_TYPES = ["salsa on 1", "salsa on 2", "cuban salsa", "bachata", "zouk", "lambada", "kizomba", "hustle"] as const;
/** workshop 的舞種選項，同 WorkshopDialog */
export const WORKSHOP_DANCE_TYPES = [...new Set([...simpleDanceTypes, ...danceTypes])] as [string, ...string[]];

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const pad = (n: number) => String(n).padStart(2, "0");

/** 台北時間的今天 YYYY-MM-DD */
export function taipeiToday() {
    return new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
}

/** 沒給年月時用台北時間的本月 */
export function resolveMonth(year?: number, month?: number) {
    const [y, m] = taipeiToday().split("-").map(Number);
    return { year: year ?? y, month: month ?? m };
}

export const monthPrefix = (year: number, month: number) => `${year}-${pad(month)}`;

/**
 * 活動的 date 有兩種格式（見 src/server/repo.ts 的 toEventDate）：
 * "2026-04-04T00:00:00" 沒有時區 = 台北時間；"2026-04-03T16:00:00.000Z" = UTC。統一轉成台北的 YYYY-MM-DD
 */
export function eventDay(date: string) {
    const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(date);
    const parsed = new Date(hasZone ? date : `${date}+08:00`);
    if (Number.isNaN(parsed.getTime())) return date.slice(0, 10);
    return new Date(parsed.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
export const weekday = (day: string) => `週${WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]}`;

export const areaName = (id: string) => areaList.find((a) => a.id === id)?.name || id;

/** 場地 id → 場地；查不到回傳 undefined */
export const findVenue = (venues: LocationContent[], id: string) => venues.find((v) => v.id === id);

/** 活動的城市：對得到場地就用場地的 city，否則用活動上存的 area（同 getLocateCity） */
export const eventArea = (event: Event, venues: LocationContent[]) =>
    findVenue(venues, event.locate)?.city || event.area || "";

export const inRegion = (area: string | undefined, region?: string) => !region || matchesCity(area, region);

/** workshop 是否和這個月有重疊（多天的 workshop 用 endDate） */
export function workshopInMonth(w: WorkshopContent, prefix: string) {
    if (!w.date) return false;
    const start = w.date.slice(0, 7);
    const end = (w.endDate || w.date).slice(0, 7);
    return start <= prefix && prefix <= end;
}

/** 不分大小寫的模糊比對 */
export const fuzzy = (text: string | undefined, query?: string) =>
    !query || (text || "").toLowerCase().includes(query.trim().toLowerCase());

/** 回傳給模型的 JSON 文字 */
export const json = (data: unknown) => ({
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
});

export const fail = (message: string) => ({
    content: [{ type: "text" as const, text: message }],
    isError: true,
});
