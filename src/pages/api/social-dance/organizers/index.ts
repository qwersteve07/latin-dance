import { route, parseBody } from "@/server/http";
import { requireSuperUser } from "@/server/auth";
import * as repo from "@/server/repo";

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

export default route({
    GET: async (_req, res) => {
        res.status(200).json({ result: await repo.findOrganizers() });
    },

    // 新增主辦方：只有 superUser / user 可以。id 同時是該主辦方帳號的 role，所以要用英數與 -
    POST: async (req, res) => {
        if (!requireSuperUser(req, res)) return;

        const body = parseBody(req);
        const id = String(body.id || "").trim();
        if (!ID_PATTERN.test(id)) {
            res.status(400).json({ error: "id 只能是小寫英數與 -（例如 flow-taipei）" });
            return;
        }

        const organizer = {
            name: "",
            thumbnail: "",
            content: "",
            links: [],
            classes: [],
            related: [],
            solo: false,
            hide: false,
            city: "taipei",
            ...body,
            id,
        };
        if (!(await repo.insertOrganizer(organizer))) {
            res.status(409).json({ error: `id「${id}」已經存在` });
            return;
        }
        res.status(201).json({ result: await repo.findOrganizers() });
    },
});
