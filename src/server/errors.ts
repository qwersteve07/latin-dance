/** 可以直接給使用者看的錯誤；API route 會轉成對應的 HTTP status，MCP 會原文回傳 */
export class ServiceError extends Error {
    constructor(message: string, readonly status = 400) {
        super(message);
    }
}
