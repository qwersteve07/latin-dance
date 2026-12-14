import { route, parseBody } from "@/server/http";
import { requireAuth } from "@/server/auth";
import * as repo from "@/server/repo";
import { createEvents } from "@/server/services/events";

export default route({
    // 前台：帶 year & month 回傳前後共三個月，沒帶回傳全部
    GET: async (req, res) => {
        const { year, month } = req.query;
        const params = year === undefined && month === undefined ? undefined : { year, month };
        res.status(200).json({ result: await repo.findEvents(params) });
    },

    POST: async (req, res) => {
        const user = requireAuth(req, res);
        if (!user) return;

        // qs_server 會同步建立 Google 日曆活動；本機測試先不同步，避免測試資料寫進正式日曆
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { calendarEventId, ...event } = parseBody(req);
        await createEvents({ ...user, source: "web" }, [event]);
        res.status(201).json({ result: await repo.findEvents() });
    },
});
