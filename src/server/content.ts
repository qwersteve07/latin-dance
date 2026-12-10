const CITIES = ["all", "taipei", "taichung", "tainan", "kaohsiung", "pingtung"];

/**
 * 寫入前整理共用欄位：
 * - city 不合法時改成 'all'（全部地區）
 * - order 轉成數字，空字串 / 非數字存成 null（排在後面）
 */
export function normalizeContent<T extends Record<string, any>>(item: T): T {
    const order = item.order === "" || item.order === null || item.order === undefined
        ? null
        : Number(item.order);

    return {
        ...item,
        city: CITIES.includes(item.city) ? item.city : "all",
        order: Number.isFinite(order) ? order : null,
    };
}
