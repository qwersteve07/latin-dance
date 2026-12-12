import bcrypt from "bcryptjs";
import { route, parseBody, param } from "@/server/http";
import { requireSuperUser } from "@/server/auth";
import * as repo from "@/server/repo";
import { validatePassword, validateRole } from "@/server/users";

// 權限管理：改角色 / 重設密碼 / 刪除帳號，只有管理者可以操作。
// 不能改自己的角色、不能刪自己，避免把自己鎖在外面。
// 角色變更與刪除會在對方下一次換發 token 時生效（access token 最長 1 天）。
export default route({
    PUT: async (req, res) => {
        const me = requireSuperUser(req, res);
        if (!me) return;

        const id = Number(param(req.query.id));
        const target = await repo.findUserById(id);
        if (!target) {
            res.status(404).json({ error: "user not found" });
            return;
        }

        const { role, password } = parseBody<{ role?: string; password?: string }>(req);
        const changes: { role?: string; passwordHash?: string } = {};

        if (role !== undefined && role !== target.role) {
            if (target.id === me.id) {
                res.status(400).json({ error: "不能修改自己的角色" });
                return;
            }
            const error = await validateRole(role);
            if (error) {
                res.status(400).json({ error });
                return;
            }
            changes.role = role;
        }
        if (password) {
            const error = validatePassword(password);
            if (error) {
                res.status(400).json({ error });
                return;
            }
            changes.passwordHash = bcrypt.hashSync(password, 10);
        }

        const user = Object.keys(changes).length ? await repo.updateUser(id, changes) : target;
        res.status(200).json({ result: user });
    },

    DELETE: async (req, res) => {
        const me = requireSuperUser(req, res);
        if (!me) return;

        const id = Number(param(req.query.id));
        if (id === me.id) {
            res.status(400).json({ error: "不能刪除自己的帳號" });
            return;
        }
        if (!(await repo.deleteUser(id))) {
            res.status(404).json({ error: "user not found" });
            return;
        }
        res.status(200).json({ result: { id } });
    },
});
