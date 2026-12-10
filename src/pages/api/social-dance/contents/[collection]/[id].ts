import { route, parseBody, param } from "@/server/http";
import { requireSuperUser } from "@/server/auth";
import * as repo from "@/server/repo";
import { isContentCollection } from "@/types/content";
import { normalizeContent } from "@/server/content";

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
        if (!requireSuperUser(req, res)) return;

        const collection = param(req.query.collection);
        if (!isContentCollection(collection)) {
            res.status(404).json({ error: `unknown collection: ${collection}` });
            return;
        }

        const id = param(req.query.id);
        const found = await repo.replaceContent(collection, id, normalizeContent({ ...parseBody(req), id }));
        if (!found) {
            res.status(404).json({ error: "not found" });
            return;
        }
        res.status(200).json({ result: await repo.findContents(collection) });
    },

    DELETE: async (req, res) => {
        if (!requireSuperUser(req, res)) return;

        const collection = param(req.query.collection);
        if (!isContentCollection(collection)) {
            res.status(404).json({ error: `unknown collection: ${collection}` });
            return;
        }

        await repo.deleteContent(collection, param(req.query.id));
        res.status(200).json({ result: await repo.findContents(collection) });
    },
});
