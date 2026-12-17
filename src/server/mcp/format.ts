import { areaList, citiesList, matchesCity, southTaiwanCities } from "@/const/cities";
import type { LocationContent } from "@/types/content";

type Row = Record<string, any>;

const ids = (list: { id: string }[]) => list.map((c) => c.id);
/** 地區篩選：頁面上的地區（taipei / taoyuan / taichung / south-taiwan）或實際城市 */
export const REGION_IDS = [...new Set([...ids(citiesList), ...ids(areaList)])] as [string, ...string[]];
/** 場地的實際城市 */
export const AREA_IDS = ids(areaList) as [string, ...string[]];

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 格式正確而且真的存在的日期（2027-02-30 會是 false） */
export function isRealDate(day: string) {
    if (!DATE_PATTERN.test(day)) return false;
    const date = new Date(`${day}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

/** 台北時間的 YYYY-MM-DD */
const toTaipeiDay = (time: number) => new Date(time + 8 * 3600_000).toISOString().slice(0, 10);
export const taipeiToday = () => toTaipeiDay(Date.now());

/** 活動的 date 可能沒有時區（台北時間）或是 UTC（見 src/server/repo.ts 的 toEventDate），統一轉成台北日期 */
export function eventDay(date: string) {
    const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(date);
    const time = Date.parse(hasZone ? date : `${date}+08:00`);
    return Number.isNaN(time) ? date.slice(0, 10) : toTaipeiDay(time);
}

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
export const weekday = (day: string) => `週${WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]}`;

/** 網站上的地區加實際城市，例如「南台灣（高雄）」 */
export function regionLabel(area?: string) {
    const city = areaList.find((a) => a.id === area)?.name;
    if (!city) return area === "all" ? "全部地區" : area || "未設定";
    return southTaiwanCities.includes(area!) ? `南台灣（${city}）` : city;
}

export const inRegion = (area: string | undefined, region?: string) => !region || matchesCity(area || "unknown", region);

/** 比對用：不分全形半形、大小寫，忽略空白和標點 */
export const normalize = (text?: string) => (text || "").normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
export const matches = (text: string, query?: string) => !query || normalize(text).includes(normalize(query));

export type Lookup = { venues: LocationContent[]; organizers: Row[] };

export function summarizeEvent(e: Row, { venues, organizers }: Lookup) {
    const day = eventDay(e.date);
    const venue = venues.find((v) => v.id === e.locate);
    const area = venue?.city || e.area;
    return {
        id: e.id,
        date: day,
        weekday: weekday(day),
        startAt: e.startAt,
        endAt: e.endAt,
        title: e.title,
        region: regionLabel(area),
        venueId: e.locate,
        venueName: venue?.name || e.locateName || e.locate,
        host: e.host || "",
        hostName: organizers.find((o) => o.id === e.host)?.name || e.hostName || e.host || "未指定",
        types: e.types,
        rate: e.rate || "",
        fee: e.fee || "",
        content: e.content || "",
        note: e.note || "",
        eventUrl: e.eventUrl || "",
        canceled: Boolean(e.canceled),
    };
}

export const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });
export const fail = (message: string) => ({ content: [{ type: "text" as const, text: message }], isError: true });
