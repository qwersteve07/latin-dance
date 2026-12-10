import { useAppState } from "@/store/appState"

/** 場地清單（資料庫的 locations，_app 啟動時載入到 store） */
const locateList = () => useAppState.getState().locations

/**
 * event / workshop 的 locate 可能是兩種東西：
 * 1. 場地清單裡的場地 id（例如 flow-taipei）
 * 2. 建立活動時自填的地址或場地名稱（沒有登錄在場地清單裡）
 * 所以查不到 mapping 時（包含場地已被刪除），就直接拿 API 回傳的文字來顯示。
 */
export const findLocate = (locate: string) => {
    if (!locate) return undefined
    return locateList().find(l => l.id === locate)
}

export const isMappedLocate = (locate: string) => Boolean(findLocate(locate))

/** 表單是用場地名稱當輸入值，送出前再換回 id */
export const findLocateByName = (name: string) => {
    const needle = (name || '').trim().toLowerCase()
    if (!needle) return undefined
    return locateList().find(l => l.name.trim().toLowerCase() === needle)
}

/** 有 mapping 到就顯示場地名稱，沒有就顯示 API 回傳的文字 */
export const getLocate = (locate: string, locateName?: string) => {
    const fallback = (locateName || '').trim()
    if (!locate) return fallback
    return findLocate(locate)?.name || fallback || locate
}

/** 自填地址沒有城市資訊，就用 API 回傳的 area */
export const getLocateCity = (locate: string, area?: string) => {
    const fallback = (area || '').trim()
    if (!locate) return fallback
    return findLocate(locate)?.city || fallback
}

/** 自填地址沒有現成的地圖連結，改成丟去 Google Maps 搜尋 */
export const getLocateLink = (locate: string, locateName?: string) => {
    const mapped = findLocate(locate)
    if (mapped) return mapped.url

    const keyword = getLocate(locate, locateName)
    if (!keyword) return ''
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(keyword)}`
}
