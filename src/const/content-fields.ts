import { danceLevel, danceTypes, simpleDanceTypes } from "@/const/dance";
import { ArticleCategoryContent, ContentCollection, ContentMap } from "@/types/content";
import { Location } from "@/types/locate";
import { areaList, citiesList, matchesCity } from "@/const/cities";

export type FieldOption = { value: string; label: string };

/**
 * 後台編輯表單的欄位設定，ContentEditDrawer 依這份設定產生表單。
 * - i18n：同時顯示中文 / English 兩個輸入框，存成 { tw, en }；中文必填，英文沒填前台會顯示中文
 * - id：只有新增時可以填（留空自動產生），之後不能改
 * 每個表單最後都會自動加上「地區」與「排序」兩個欄位（欄位設定裡已經有 city 的話就不再自動加地區）
 */
export type ContentField =
    | { key: string; label: string; type: "i18n"; multiline?: boolean; required?: boolean; description?: string }
    | { key: string; label: string; type: "text" | "url" | "textarea" | "date" | "time"; required?: boolean; description?: string }
    | { key: string; label: string; type: "select"; options: FieldOption[]; required?: boolean; description?: string }
    | { key: string; label: string; type: "checkbox"; description?: string }
    | { key: string; label: string; type: "id"; description?: string };

const toOptions = (values: string[]): FieldOption[] => values.map(value => ({ value, label: value }));

const i18nEmpty = () => ({ tw: "", en: "" });

const cityLabel = (id: string) => areaList.find(a => a.id === id)?.name ?? id;

/**
 * 場地下拉選單：顯示「名稱（城市）」，值是場地 id。
 * 只列出目前選擇地區（currentCity，南台灣含台南 / 高雄 / 屏東）的場地；
 * keepId 是正在編輯的資料原本的場地，即使在其他地區也保留，才不會顯示成空白。
 */
export const locationOptions = (locations: Location[], currentCity: string, keepId?: string): FieldOption[] =>
    locations
        .filter(l => matchesCity(l.city, currentCity) || l.id === keepId)
        .map(l => ({ value: l.id, label: `${l.name}（${cityLabel(l.city)}）` }));

/** 場地欄位的說明：提示目前只列出哪個地區 */
export const locationDescription = (currentCity: string) => {
    const region = citiesList.find(c => c.id === currentCity)?.name ?? currentCity;
    return `只列出目前地區（${region}）的場地，要選其他地區請先切換右上角的地區；清單沒有的場地請先到「場地管理」新增`;
};

export const workshopFields = (locations: Location[], currentCity: string, keepId?: string): ContentField[] => [
    { key: "name", label: "名稱", type: "i18n", required: true },
    { key: "type", label: "舞種", type: "select", options: toOptions([...new Set([...simpleDanceTypes, ...danceTypes])]), required: true },
    { key: "level", label: "程度", type: "select", options: toOptions(danceLevel), required: true },
    { key: "date", label: "日期", type: "date", required: true },
    { key: "endDate", label: "結束日期", type: "date", description: "多天的 workshop 填最後一天；過了這天才會從上方列表消失" },
    { key: "startAt", label: "開始時間", type: "time" },
    { key: "endAt", label: "結束時間", type: "time" },
    { key: "locate", label: "地點", type: "select", options: locationOptions(locations, currentCity, keepId), description: locationDescription(currentCity) },
    { key: "price", label: "費用", type: "i18n" },
    { key: "details", label: "課程說明", type: "i18n", multiline: true },
    { key: "url", label: "報名連結", type: "url", description: "沒填會顯示「活動籌備中」" },
];

export const articleCategoryFields: ContentField[] = [
    { key: "id", label: "分類代號", type: "id", description: "英數與 -，例如 newcomer；建立後不能修改" },
    { key: "name", label: "分類名稱", type: "i18n", required: true },
];

export const articleFields = (categories: ArticleCategoryContent[]): ContentField[] => [
    { key: "categoryId", label: "分類", type: "select", required: true, options: categories.map(c => ({ value: c.id, label: c.name?.tw || c.id })) },
    { key: "title", label: "標題", type: "i18n", required: true },
    { key: "link", label: "連結", type: "url", required: true },
    { key: "platform", label: "平台", type: "select", required: true, options: toOptions(["instagram", "threads", "medium", "blog", "other"]) },
    { key: "recommended", label: "推薦（顯示 👍）", type: "checkbox" },
];

export const guideFields: ContentField[] = [
    { key: "title", label: "標題", type: "i18n", required: true },
    { key: "content", label: "內容", type: "i18n", multiline: true, required: true },
];

export const otherGroupOptions: FieldOption[] = [
    { value: "rental-paid", label: "場地租借 - 付費場地" },
    { value: "rental-free", label: "場地租借 - 免費場地" },
    { value: "shoes", label: "舞鞋購買" },
];

export const otherFields: ContentField[] = [
    { key: "group", label: "類別", type: "select", options: otherGroupOptions, required: true },
    { key: "name", label: "名稱", type: "i18n", required: true },
    { key: "link", label: "連結", type: "url", required: true },
];

export const locationFields: ContentField[] = [
    { key: "id", label: "場地代號", type: "id", description: "英數與 -，例如 flow-taipei；留空會自動產生，建立後不能修改" },
    { key: "name", label: "場地名稱", type: "text", required: true },
    { key: "city", label: "城市", type: "select", required: true, options: areaList.map(a => ({ value: a.id, label: a.name })) },
    { key: "url", label: "Google Maps 連結", type: "url", required: true },
    { key: "common", label: "常用場地", type: "checkbox", description: "新增活動選場地時，會列在最上面的「常用」捷徑" },
];

/** 新增時的預設值 */
export function emptyContent<C extends ContentCollection>(collection: C): Partial<ContentMap[C]> {
    const base = { city: "all", order: null } as const;
    switch (collection) {
        case "workshops":
            return { ...base, name: i18nEmpty(), type: "salsa", level: "open-lv", date: "", endDate: "", startAt: "", endAt: "", locate: "", price: i18nEmpty(), details: i18nEmpty(), url: "" } as any;
        case "article-categories":
            return { ...base, id: "", name: i18nEmpty() } as any;
        case "articles":
            return { ...base, categoryId: "", title: i18nEmpty(), link: "", platform: "instagram", recommended: false } as any;
        case "guides":
            return { ...base, title: i18nEmpty(), content: i18nEmpty() } as any;
        case "locations":
            return { order: null, id: "", name: "", city: "taipei", url: "" } as any;
        case "others":
            return { ...base, group: "rental-paid", name: i18nEmpty(), link: "" } as any;
        default:
            return { ...base } as any;
    }
}
