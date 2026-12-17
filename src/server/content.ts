import type { NextApiRequest, NextApiResponse } from "next";
import { AuthUser, isSuperUser, requireAuth } from "./auth";
import { contentCityList } from "@/const/cities";
import { ContentCollection } from "@/types/content";

const CITIES = contentCityList.map((city) => city.id);

/**
 * 內容寫入權限：預設只有 superUser / user。
 * 活動模板例外：主辦方帳號（role = 主辦方 id）可以新增 / 修改 / 刪除自己主辦的模板，
 * 新的資料（incoming）和原本的資料（existing）的 host 都必須是自己
 */
export function canWriteContent(
    user: AuthUser,
    collection: ContentCollection,
    existing?: Record<string, any>,
    incoming?: Record<string, any>,
) {
    if (isSuperUser(user.role)) return true;
    if (collection !== "event-templates") return false;
    if (existing && existing.host !== user.role) return false;
    if (incoming && incoming.host !== user.role) return false;
    return true;
}

/** 驗證登入與寫入權限，失敗時回 401 / 403 並回傳 null */
export function requireContentWriter(
    req: NextApiRequest,
    res: NextApiResponse,
    collection: ContentCollection,
    existing?: Record<string, any>,
    incoming?: Record<string, any>,
) {
    const user = requireAuth(req, res);
    if (!user) return null;
    if (!canWriteContent(user, collection, existing, incoming)) {
        res.status(403).json({ error: "Forbidden" });
        return null;
    }
    return user;
}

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
