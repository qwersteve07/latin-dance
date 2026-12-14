import { randomUUID } from "node:crypto";
import { route, parseBody } from "@/server/http";
import { isSuperUser, requireAuth } from "@/server/auth";
import * as repo from "@/server/repo";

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

        const body = parseBody(req);
        if (!isSuperUser(user.role) && body.host !== user.role) {
            res.status(403).json({ error: "只能新增自己主辦的活動" });
            return;
        }

        // qs_server 會同步建立 Google 日曆活動；本機測試先不同步，避免測試資料寫進正式日曆
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { calendarEventId, ...event } = body;
        const id = randomUUID();
        await repo.upsertEvent({ ...event, id });
        // id：新活動的 id（MCP 等呼叫端用來回報剛建立的是哪一筆），result 維持原本的全部活動
        res.status(201).json({ result: await repo.findEvents(), id });
    },
});
