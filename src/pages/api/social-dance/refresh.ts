import { route, parseBody } from "@/server/http";
import { generateTokens, verifyRefreshToken } from "@/server/auth";
import * as repo from "@/server/repo";

export default route({
    POST: async (req, res) => {
        const { refreshToken } = parseBody<{ refreshToken?: string }>(req);

        if (!refreshToken || !(await repo.refreshTokenExists(refreshToken))) {
            res.status(403).json({ error: "Invalid refresh token" });
            return;
        }

        let payload;
        try {
            payload = verifyRefreshToken(refreshToken);
        } catch {
            res.status(403).json({ error: "Invalid refresh token" });
            return;
        }

        // 以資料庫目前的帳號為準：權限管理頁改過角色會在這裡生效，被刪除的帳號不能再換發
        const user = await repo.findUserById(payload.id);
        if (!user) {
            await repo.deleteRefreshToken(refreshToken);
            res.status(403).json({ error: "User no longer exists" });
            return;
        }

        const tokens = await generateTokens(user);
        await repo.deleteRefreshToken(refreshToken);
        await repo.deleteExpiredRefreshTokens();
        res.status(200).json({ data: tokens });
    },
});
