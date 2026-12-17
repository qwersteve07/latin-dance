import type { GetServerSidePropsContext } from "next";
import { isCityId } from "@/const/cities";
import type { EventMeta } from "@/components/EventSeo";
import * as repo from "./repo";

const TAIPEI_OFFSET = 8 * 60 * 60 * 1000;

/**
 * 網址帶 ?event=<活動 id> 時，在伺服器端查活動，讓分享預覽（LINE、Facebook…不會執行 JS）看得到活動資訊。
 * 查不到或資料庫出錯時回傳 null，頁面照常顯示一般的 meta。
 */
export async function getEventMeta({ query, req }: GetServerSidePropsContext): Promise<EventMeta | null> {
    const id = query.event;
    if (typeof id !== "string" || !id) return null;

    try {
        const event = await repo.findEventById(id);
        if (!event) return null;

        const [venue, organizers] = await Promise.all([
            event.locate ? repo.findContentById("locations", event.locate) : undefined,
            event.host ? repo.findOrganizers() : [],
        ]);

        // 日期固定用台北時間算，Vercel 的主機是 UTC
        const taipei = new Date(repo.toEventDate(event.date).getTime() + TAIPEI_OFFSET);

        // og:url 要跟實際網站一致（Facebook 會改抓 og:url 的頁面），所以用目前的網域，preview 也能測
        const host = req.headers.host ?? "social-dance.tw";
        const protocol = /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https";
        const params = new URLSearchParams({ ...(isCityId(query.city) ? { city: query.city } : {}), event: id });

        return {
            id,
            title: event.title ?? "",
            canceled: Boolean(event.canceled),
            date: taipei.toISOString().slice(0, 10),
            weekday: taipei.getUTCDay(),
            time: [event.startAt, event.endAt].filter(Boolean).join(" – "),
            venue: venue?.name || event.locateName || "",
            host: organizers.find((o) => o.id === event.host)?.name || event.hostName || "",
            origin: `${protocol}://${host}`,
            url: `${protocol}://${host}/calendar?${params}`,
        };
    } catch (error) {
        console.error("[event-meta]", error);
        return null;
    }
}
