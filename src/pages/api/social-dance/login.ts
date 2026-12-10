import bcrypt from "bcryptjs";
import { route, parseBody } from "@/server/http";
import { generateTokens } from "@/server/auth";
import * as repo from "@/server/repo";

export default route({
    POST: async (req, res) => {
        const { username, password } = parseBody<{ username?: string; password?: string }>(req);
        const user = username ? await repo.findUserByUsername(username) : undefined;

        if (!user || !password || !bcrypt.compareSync(password, user.password_hash)) {
            res.status(401).json({ error: "Invalid credentials" });
            return;
        }

        const tokens = await generateTokens(user);
        res.status(200).json({ data: tokens });
    },
});
