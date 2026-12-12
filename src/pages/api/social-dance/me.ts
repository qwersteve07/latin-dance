import { route } from "@/server/http";
import { requireAuth } from "@/server/auth";

export default route({
    GET: async (req, res) => {
        const user = requireAuth(req, res);
        if (!user) return;
        res.status(200).json({ result: user });
    },
});
