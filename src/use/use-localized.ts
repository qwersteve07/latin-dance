import { useRouter } from "next/router";
import { I18nText } from "@/types/content";

export type Locale = "tw" | "en";

/** 依目前語言取出 { tw, en } 的文字；英文沒填就退回中文。舊資料若是純字串也直接顯示 */
export const pickText = (text: I18nText | string | undefined | null, locale: Locale) => {
    if (!text) return "";
    if (typeof text === "string") return text;
    return (locale === "en" ? text.en?.trim() : "") || text.tw || text.en || "";
};

export function useLocalized() {
    const router = useRouter();
    const locale: Locale = router.locale === "en" ? "en" : "tw";
    const tx = (text: I18nText | string | undefined | null) => pickText(text, locale);
    return { locale, tx };
}
