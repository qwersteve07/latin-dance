import { useAppState } from "@/store/appState"

/** 場地清單（資料庫的 locations，_app 啟動時載入到 store） */
const locateList = () => useAppState.getState().locations

/**
 * event / workshop 的 locate 是場地清單裡的場地 id（例如 flow-taipei），新增 / 編輯時只能從清單選。
 * 查不到時（場地已被刪除，或是以前自填地址的舊活動），改用活動上存的 locateName / area 顯示。
 */
export const findLocate = (locate: string) => {
    if (!locate) return undefined
    return locateList().find(l => l.id === locate)
}

/** 有對到場地就顯示場地名稱，沒有就顯示活動上存的 locateName */
export const getLocate = (locate: string, locateName?: string) => {
    const fallback = (locateName || '').trim()
    if (!locate) return fallback
    return findLocate(locate)?.name || fallback || locate
}

/** 有對到場地就用場地的城市，沒有就用活動上存的 area */
export const getLocateCity = (locate: string, area?: string) => {
    const fallback = (area || '').trim()
    if (!locate) return fallback
    return findLocate(locate)?.city || fallback
}

/** 有對到場地就用場地的地圖連結，沒有就丟去 Google Maps 搜尋 */
export const getLocateLink = (locate: string, locateName?: string) => {
    const mapped = findLocate(locate)
    if (mapped) return mapped.url

    const keyword = getLocate(locate, locateName)
    if (!keyword) return ''
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(keyword)}`
}
