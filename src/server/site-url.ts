import type { IncomingMessage } from "node:http";
import { citiesList, matchesCity } from "@/const/cities";

/** 目前網站的網址開頭。用請求的網域，正式站、preview 和本機都會對 */
export function getOrigin(req: Pick<IncomingMessage, "headers">) {
    const host = req.headers.host ?? "social-dance.tw";
    const protocol = /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https";
    return `${protocol}://${host}`;
}

/** 活動頁網址，打開會直接顯示該活動，格式同分享按鈕（ShareEventButton）。area 是場地的實際城市 */
export function eventPageUrl(origin: string, id: string, area?: string) {
    const city = area && citiesList.find((c) => matchesCity(area, c.id))?.id;
    return `${origin}/calendar?${new URLSearchParams({ ...(city ? { city } : {}), event: id })}`;
}
