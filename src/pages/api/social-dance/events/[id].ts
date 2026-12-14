import { route, parseBody, param } from "@/server/http";
import { requireAuth } from "@/server/auth";
import * as repo from "@/server/repo";
import { deleteEvent, updateEvent } from "@/server/services/events";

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

        const body = parseBody(req);
        await updateEvent({ ...user, source: "web" }, param(req.query.id), () => body);
        res.status(200).json({ result: await repo.findEvents() });
    },

    DELETE: async (req, res) => {
        const user = requireAuth(req, res);
        if (!user) return;

        await deleteEvent({ ...user, source: "web" }, param(req.query.id));
        res.status(200).json({ result: await repo.findEvents() });
    },
});
