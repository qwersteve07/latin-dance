// 帳號管理（權限管理頁）共用的驗證
import { isSuperUser } from "./auth";
import * as repo from "./repo";

export const USERNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{1,49}$/;
export const MIN_PASSWORD_LENGTH = 8;

/** 角色只能是管理者（superUser / user）或既有的主辦方 id；回傳錯誤訊息，沒問題回傳 null */
export async function validateRole(role: unknown): Promise<string | null> {
    if (typeof role !== "string" || !role) return "請選擇角色";
    if (isSuperUser(role)) return null;
    const organizers = await repo.findOrganizers();
    return organizers.some((o: { id: string }) => o.id === role) ? null : `找不到主辦單位：${role}`;
}

export function validatePassword(password: unknown): string | null {
    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
        return `密碼至少 ${MIN_PASSWORD_LENGTH} 個字元`;
    }
    return null;
}
