import { route, parseBody, param } from "@/server/http";
import { requireAuth } from "@/server/auth";
import * as repo from "@/server/repo";
import { isContentCollection } from "@/types/content";
import { normalizeContent, requireContentWriter } from "@/server/content";

export default route({
    GET: async (req, res) => {
        const collection = param(req.query.collection);
        if (!isContentCollection(collection)) {
            res.status(404).json({ error: `unknown collection: ${collection}` });
            return;
        }
        const result = await repo.findContentById(collection, param(req.query.id));
        if (!result) {
            res.status(404).json({ error: "not found" });
            return;
        }
        res.status(200).json({ result });
    },

    PUT: async (req, res) => {
        if (!requireAuth(req, res)) return;

        const collection = param(req.query.collection);
        if (!isContentCollection(collection)) {
            res.status(404).json({ error: `unknown collection: ${collection}` });
            return;
        }

        const id = param(req.query.id);
        const existing = await repo.findContentById(collection, id);
        if (!existing) {
            res.status(404).json({ error: "not found" });
            return;
        }

        const body = parseBody(req);
        if (!requireContentWriter(req, res, collection, existing, body)) return;

        await repo.replaceContent(collection, id, normalizeContent({ ...body, id }));
        res.status(200).json({ result: await repo.findContents(collection) });
    },

    DELETE: async (req, res) => {
        if (!requireAuth(req, res)) return;

        const collection = param(req.query.collection);
        if (!isContentCollection(collection)) {
            res.status(404).json({ error: `unknown collection: ${collection}` });
            return;
        }

        const id = param(req.query.id);
        const existing = await repo.findContentById(collection, id);
        if (existing && !requireContentWriter(req, res, collection, existing)) return;

        await repo.deleteContent(collection, id);
        res.status(200).json({ result: await repo.findContents(collection) });
    },
});
