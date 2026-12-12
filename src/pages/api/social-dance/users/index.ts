import bcrypt from "bcryptjs";
import { route, parseBody } from "@/server/http";
import { requireSuperUser } from "@/server/auth";
import * as repo from "@/server/repo";
import { USERNAME_PATTERN, validatePassword, validateRole } from "@/server/users";

// 權限管理：只有管理者可以看帳號列表、新增帳號
export default route({
    GET: async (req, res) => {
        if (!requireSuperUser(req, res)) return;
        res.status(200).json({ result: await repo.findUsers() });
    },

    POST: async (req, res) => {
        if (!requireSuperUser(req, res)) return;

        const { username, password, role } = parseBody<{ username?: string; password?: string; role?: string }>(req);
        const name = (username || "").trim();
        if (!USERNAME_PATTERN.test(name)) {
            res.status(400).json({ error: "帳號只能用英數與 . _ -，2～50 個字元" });
            return;
        }
        const error = validatePassword(password) || (await validateRole(role));
        if (error) {
            res.status(400).json({ error });
            return;
        }

        const user = await repo.insertUser(name, bcrypt.hashSync(password!, 10), role!);
        if (!user) {
            res.status(409).json({ error: `帳號 ${name} 已經存在` });
            return;
        }
        res.status(201).json({ result: user });
    },
});
