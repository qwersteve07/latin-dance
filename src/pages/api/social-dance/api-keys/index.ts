import { route, parseBody } from "@/server/http";
import { requireSuperUser } from "@/server/auth";
import { createApiKey, findApiKeys } from "@/server/api-keys";

const MAX_NAME_LENGTH = 50;

// MCP 金鑰：目前只開放管理者。完整的金鑰只在建立時回傳這一次
export default route({
    GET: async (req, res) => {
        if (!requireSuperUser(req, res)) return;
        res.status(200).json({ result: await findApiKeys() });
    },

    POST: async (req, res) => {
        const me = requireSuperUser(req, res);
        if (!me) return;

        const name = String(parseBody(req).name ?? "").trim();
        if (!name || name.length > MAX_NAME_LENGTH) {
            res.status(400).json({ error: `請填金鑰名稱（${MAX_NAME_LENGTH} 個字以內）` });
            return;
        }
        res.status(201).json({ result: await createApiKey(me.id, name) });
    },
});
