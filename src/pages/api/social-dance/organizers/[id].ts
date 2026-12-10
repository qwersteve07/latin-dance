import { route, parseBody, param } from "@/server/http";
import { isSuperUser, requireAuth } from "@/server/auth";
import * as repo from "@/server/repo";

export default route({
    PUT: async (req, res) => {
        const user = requireAuth(req, res);
        if (!user) return;

        const id = param(req.query.id);
        // 主辦方帳號的 role 就是自己的主辦方 id，只能改自己的
        if (!isSuperUser(user.role) && user.role !== id) {
            res.status(403).json({ error: "只能修改自己的主辦方資料" });
            return;
        }

        const found = await repo.replaceOrganizer(id, parseBody(req));
        if (!found) {
            res.status(404).json({ error: "organizer not found" });
            return;
        }
        res.status(200).json({ result: await repo.findOrganizers() });
    },
});
