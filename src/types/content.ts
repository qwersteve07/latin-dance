import { DanceType } from "./danceTypes";
import { DanceClassLevel } from "./organizer";
import { Platform } from "./article";

/** 多國語文字：tw 必填，en 沒填時前台會退回顯示 tw */
export type I18nText = {
    tw: string;
    en?: string;
};

/**
 * 內容適用的地區：'all' 代表全部地區都顯示；
 * 其他值對應 src/const/cities.ts 的 areaList（tainan / kaohsiung / pingtung 會出現在「南台灣」）
 */
export type ContentCity = "all" | "taipei" | "taichung" | "tainan" | "kaohsiung" | "pingtung";

type ContentBase = {
    id: string;
    city: ContentCity;
    /** 越小越前面，沒填的排在後面並依建立順序 */
    order?: number | null;
};

export type WorkshopContent = ContentBase & {
    name: I18nText;
    type: DanceType;
    level: DanceClassLevel;
    date: string;
    /** 多天的 workshop 填最後一天，過了這天才會從 banner 消失 */
    endDate?: string;
    startAt: string;
    endAt: string;
    /** 場地清單的 id，或自填的地址 / 場地名稱 */
    locate: string;
    price: I18nText;
    details: I18nText;
    url?: string;
};

export type ArticleCategoryContent = ContentBase & {
    name: I18nText;
};

export type ArticleContent = ContentBase & {
    categoryId: string;
    title: I18nText;
    link: string;
    platform: Platform;
    /** 顯示推薦標記 👍 */
    recommended?: boolean;
};

export type GuideContent = ContentBase & {
    title: I18nText;
    content: I18nText;
};

export type OtherGroup = "rental-paid" | "rental-free" | "shoes";

export type OtherContent = ContentBase & {
    group: OtherGroup;
    name: I18nText;
    link: string;
};

/** 活動 / workshop 的場地。city 必須是實際城市（不能是 'all'） */
export type LocationContent = ContentBase & {
    name: string;
    /** Google Maps 連結 */
    url: string;
    /** 新增活動時列在「常用」捷徑 */
    common?: boolean;
};

/**
 * 活動模板：新增活動時一鍵帶入常用的內容（不含日期）。
 * city 是場地所在城市，用來依地區篩選；host 的主辦方帳號可以自己新增 / 刪除
 */
export type EventTemplateContent = ContentBase & {
    title: string;
    host: string;
    locate: string;
    startAt: string;
    endAt: string;
    rate: string;
    types: string[];
    fee: string;
    content?: string;
    note?: string;
    eventUrl?: string;
};

export type ContentMap = {
    workshops: WorkshopContent;
    "article-categories": ArticleCategoryContent;
    articles: ArticleContent;
    guides: GuideContent;
    others: OtherContent;
    locations: LocationContent;
    "event-templates": EventTemplateContent;
};

export type ContentCollection = keyof ContentMap;

export const contentCollections: ContentCollection[] = [
    "workshops",
    "article-categories",
    "articles",
    "guides",
    "others",
    "locations",
    "event-templates",
];

export const isContentCollection = (value: unknown): value is ContentCollection =>
    typeof value === "string" && (contentCollections as string[]).includes(value);
