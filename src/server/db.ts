import pg from "pg";

// 只在 server 端（API route）使用。dev 模式下 HMR 會重新載入模組，
// 把連線池掛在 globalThis 上，避免每次存檔就多開一組連線。
const globalForPg = globalThis as unknown as { pgPool?: pg.Pool };

export function getPool() {
    if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is not set（請參考 .env.example 建立 .env.local）");
    }
    if (!globalForPg.pgPool) {
        globalForPg.pgPool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    }
    return globalForPg.pgPool;
}
