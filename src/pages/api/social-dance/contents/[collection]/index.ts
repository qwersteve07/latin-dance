import { randomUUID } from "node:crypto";
import { route, parseBody, param } from "@/server/http";
import { requireAuth } from "@/server/auth";
import * as repo from "@/server/repo";
import { ContentCollection, isContentCollection } from "@/types/content";
import { normalizeContent, requireContentWriter } from "@/server/content";

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

// 這些 collection 只能編輯既有資料，不開放新增（文章分類、舞會指引目前固定，不會再加）
const NON_CREATABLE: ContentCollection[] = ["article-categories", "guides"];

export default route({
    // 前台讀取：/api/social-dance/contents/workshops
    GET: async (req, res) => {
        const collection = param(req.query.collection);
        if (!isContentCollection(collection)) {
            res.status(404).json({ error: `unknown collection: ${collection}` });
            return;
        }
        res.status(200).json({ result: await repo.findContents(collection) });
    },

    // 新增：預設只有 superUser / user（活動模板的主辦方也可以，見 canWriteContent）。
    // 可以自己指定 id（例如場地），沒給就自動產生
    POST: async (req, res) => {
        if (!requireAuth(req, res)) return;

        const collection = param(req.query.collection);
        if (!isContentCollection(collection)) {
            res.status(404).json({ error: `unknown collection: ${collection}` });
            return;
        }
        if (NON_CREATABLE.includes(collection)) {
            res.status(405).json({ error: `${collection} 不開放新增` });
            return;
        }

        const body = parseBody(req);
        if (!requireContentWriter(req, res, collection, undefined, body)) return;

        const id = String(body.id || "").trim() || randomUUID();
        if (!ID_PATTERN.test(id)) {
            res.status(400).json({ error: "id 只能是英數、- 或 _" });
            return;
        }

        const item = normalizeContent({ ...body, id });
        if (!(await repo.insertContent(collection, item))) {
            res.status(409).json({ error: `id「${id}」已經存在` });
            return;
        }
        res.status(201).json({ result: await repo.findContents(collection) });
    },
});
