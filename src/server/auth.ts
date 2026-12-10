// 從 qs_server/controller/socialDance.js 移植的 JWT 登入機制，token 格式不變
import jwt from "jsonwebtoken";
import type { NextApiRequest, NextApiResponse } from "next";
import * as repo from "./repo";

export type AuthUser = { id: number; username: string; role: string };

function secrets() {
    const { ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET } = process.env;
    if (!ACCESS_TOKEN_SECRET || !REFRESH_TOKEN_SECRET) {
        throw new Error("ACCESS_TOKEN_SECRET / REFRESH_TOKEN_SECRET are not set（請參考 .env.example）");
    }
    return { ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET };
}

// superUser / user 可以管理所有內容；其他角色名稱 = 自己的主辦方 id，只能改自己的
export const isSuperUser = (role: string) => role === "superUser" || role === "user";

export async function generateTokens(user: AuthUser) {
    const { ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET } = secrets();
    const payload = { id: user.id, username: user.username, role: user.role };
    const accessToken = jwt.sign(payload, ACCESS_TOKEN_SECRET, { expiresIn: "1d" });
    const refreshToken = jwt.sign(payload, REFRESH_TOKEN_SECRET, { expiresIn: "7d" });

    const { exp } = jwt.decode(refreshToken) as { exp: number };
    await repo.saveRefreshToken(refreshToken, new Date(exp * 1000));

    return { accessToken, refreshToken };
}

export function verifyRefreshToken(token: string) {
    return jwt.verify(token, secrets().REFRESH_TOKEN_SECRET) as AuthUser;
}

/** 驗證 Authorization: Bearer <token>，失敗時直接回 401 並回傳 null */
export function requireAuth(req: NextApiRequest, res: NextApiResponse): AuthUser | null {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        res.status(401).json({ error: "Unauthorized" });
        return null;
    }
    try {
        const token = authHeader.split(" ")[1];
        return jwt.verify(token, secrets().ACCESS_TOKEN_SECRET) as AuthUser;
    } catch {
        res.status(401).json({ error: "Invalid token" });
        return null;
    }
}

/** 需要 superUser / user，失敗時回 401 / 403 並回傳 null */
export function requireSuperUser(req: NextApiRequest, res: NextApiResponse): AuthUser | null {
    const user = requireAuth(req, res);
    if (!user) return null;
    if (!isSuperUser(user.role)) {
        res.status(403).json({ error: "Forbidden" });
        return null;
    }
    return user;
}
