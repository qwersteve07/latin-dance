import pg from "pg";

// 只在 server 端（API route）使用。dev 模式下 HMR 會重新載入模組，
// 把連線池掛在 globalThis 上，避免每次存檔就多開一組連線。
const globalForPg = globalThis as unknown as { pgPool?: pg.Pool };

export function getPool() {
    if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is not set（請參考 .env.example 建立 .env.local）");
    }
    if (!globalForPg.pgPool) {
        globalForPg.pgPool = new pg.Pool({
            connectionString: process.env.DATABASE_URL,
            // Vercel 上每個 function 實例各自一個連線池，同時可能有很多實例，
            // 所以每個實例只開少量連線（Neon 請用 -pooler 的連線字串）
            max: process.env.VERCEL ? 3 : 10,
            idleTimeoutMillis: 10_000,
            // Neon 免費方案閒置會休眠，第一次連線要等它喚醒
            connectionTimeoutMillis: 15_000,
        });
    }
    return globalForPg.pgPool;
}

/** 在同一個 transaction 裡執行，失敗時全部還原 */
export async function withTransaction<T>(run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await getPool().connect();
    try {
        await client.query("BEGIN");
        const result = await run(client);
        await client.query("COMMIT");
        return result;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}
