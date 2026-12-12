import { route } from "@/server/http";
import { requireAuth } from "@/server/auth";
import * as repo from "@/server/repo";

// 後台用：回傳全部活動，需要登入
export default route({
    GET: async (req, res) => {
        if (!requireAuth(req, res)) return;
        res.status(200).json({ result: await repo.findEvents() });
    },
});
