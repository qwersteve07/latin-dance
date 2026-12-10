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

        let user;
        try {
            user = verifyRefreshToken(refreshToken);
        } catch {
            res.status(403).json({ error: "Invalid refresh token" });
            return;
        }

        const tokens = await generateTokens(user);
        await repo.deleteRefreshToken(refreshToken);
        await repo.deleteExpiredRefreshTokens();
        res.status(200).json({ data: tokens });
    },
});
