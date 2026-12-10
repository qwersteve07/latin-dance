import { route, parseBody, param } from "@/server/http";
import { AuthUser, isSuperUser, requireAuth } from "@/server/auth";
import * as repo from "@/server/repo";

const canEdit = (user: AuthUser, host: unknown) => isSuperUser(user.role) || host === user.role;

export default route({
    GET: async (req, res) => {
        const result = await repo.findEventById(param(req.query.id));
        if (!result) {
            res.status(404).json({ error: "event not found" });
            return;
        }
        res.status(200).json({ result });
    },

    PUT: async (req, res) => {
        const user = requireAuth(req, res);
        if (!user) return;

        const id = param(req.query.id);
        const target = await repo.findEventById(id);
        if (!target) {
            res.status(404).json({ error: "event not found" });
            return;
        }

        const body = parseBody(req);
        if (!canEdit(user, target.host) || !canEdit(user, body.host)) {
            res.status(403).json({ error: "只能修改自己主辦的活動" });
            return;
        }

        // 前端送來的資料不含 calendarEventId，要保留原本的，之後才能同步 Google 日曆
        await repo.upsertEvent({
            ...body,
            id,
            ...(target.calendarEventId && { calendarEventId: target.calendarEventId }),
        });
        res.status(200).json({ result: await repo.findEvents() });
    },

    DELETE: async (req, res) => {
        const user = requireAuth(req, res);
        if (!user) return;

        const id = param(req.query.id);
        const target = await repo.findEventById(id);
        if (!target) {
            res.status(404).json({ error: "event not found" });
            return;
        }
        if (!canEdit(user, target.host)) {
            res.status(403).json({ error: "只能刪除自己主辦的活動" });
            return;
        }

        await repo.deleteEventById(id);
        res.status(200).json({ result: await repo.findEvents() });
    },
});
