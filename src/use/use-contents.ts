import useSWR from "swr";
import { fetcher } from "@/utils/fetcher";
import { ContentCollection, ContentMap } from "@/types/content";
import { useAppStore } from "@/store/appStore";
import { useAppState } from "@/store/appState";
import { matchesCity } from "@/const/cities";

export const contentsKey = (collection: ContentCollection) => `/social-dance/contents/${collection}`;

/**
 * 讀取網站內容（workshops / 文章 / 指引 / 其他資訊）
 * - items：全部資料（後台編輯用）
 * - cityItems：只留目前地區要顯示的（city 為 'all' 或符合目前選的地區）
 */
export function useContents<C extends ContentCollection>(collection: C) {
    const { data, error, isLoading, mutate } = useSWR(contentsKey(collection), fetcher, {
        revalidateOnFocus: false,
    });
    const currentCity = useAppStore(state => state.currentCity);
    // currentCity 存在 localStorage，hydration 前先不過濾，避免 server / client 畫面不一致
    const domLoaded = useAppState(state => state.domLoaded);

    const items: ContentMap[C][] = Array.isArray(data?.result) ? data.result : [];
    const cityItems = domLoaded ? items.filter(item => matchesCity(item.city, currentCity)) : items;

    return { items, cityItems, error, isLoading, mutate };
}
