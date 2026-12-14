import { route, param } from "@/server/http";
import { requireSuperUser } from "@/server/auth";
import { revokeApiKey } from "@/server/api-keys";

export default route({
    // 撤銷後立刻失效，不能恢復
    DELETE: async (req, res) => {
        if (!requireSuperUser(req, res)) return;
        const id = param(req.query.id);
        if (!(await revokeApiKey(id))) {
            res.status(404).json({ error: "找不到這把金鑰，或已經撤銷" });
            return;
        }
        res.status(200).json({ result: { id } });
    },
});
