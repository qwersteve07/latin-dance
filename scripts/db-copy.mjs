// 把本機資料庫（.env.local 的 DATABASE_URL）整份複製到另一個資料庫，例如 Neon 測試站：
//   pnpm db:copy "postgres://...neon.tech/neondb?sslmode=require"
// 會先建立資料表，再「清空」目標的 events / organizers / users / contents 後整批寫入。
// refresh_tokens 不複製（登入狀態不需要搬，目標站的 JWT secret 也不同）。
import { readFile } from "node:fs/promises";
import pg from "pg";

const TABLES = ["events", "organizers", "users", "contents"];
// 有 BIGSERIAL seq 的表，複製後要把序號接續下去
const SEQ_TABLES = ["events", "organizers", "contents"];

const source = process.env.DATABASE_URL;
const target = process.argv[2] || process.env.TARGET_DATABASE_URL;

if (!source) {
  console.error("DATABASE_URL is not set（來源，請參考 .env.example 建立 .env.local）");
  process.exit(1);
}
if (!target) {
  console.error('用法：pnpm db:copy "<目標資料庫連線字串>"');
  process.exit(1);
}
const host = url => { try { const u = new URL(url); return `${u.host}${u.pathname}`; } catch { return url; } };
if (host(source) === host(target)) {
  console.error("來源與目標是同一個資料庫，已停止");
  process.exit(1);
}

const src = new pg.Pool({ connectionString: source });
const dst = new pg.Pool({ connectionString: target });

try {
  console.log(`來源：${host(source)}`);
  console.log(`目標：${host(target)}`);

  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  await dst.query(schema);

  const data = {};
  for (const table of TABLES) {
    const { rows } = await src.query(`SELECT * FROM ${table}`);
    data[table] = rows;
  }

  const client = await dst.connect();
  try {
    await client.query("BEGIN");
    // api_keys 參照 users，要一起清空；金鑰不複製，每個站各自建立
    await client.query(`TRUNCATE ${[...TABLES, "api_keys"].join(", ")}`);
    for (const table of TABLES) {
      if (data[table].length === 0) continue;
      // 用 json_populate_recordset 一次寫入整張表，欄位型別依目標表定義轉換
      await client.query(
        `INSERT INTO ${table} SELECT * FROM json_populate_recordset(null::${table}, $1::json)`,
        [JSON.stringify(data[table])],
      );
    }
    for (const table of SEQ_TABLES) {
      await client.query(
        `SELECT setval(pg_get_serial_sequence('${table}', 'seq'), COALESCE((SELECT max(seq) FROM ${table}), 0) + 1, false)`,
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }

  for (const table of TABLES) {
    const { rows } = await dst.query(`SELECT count(*)::int AS n FROM ${table}`);
    console.log(`${table.padEnd(12)} ${String(data[table].length).padStart(4)} → ${rows[0].n}`);
  }
  console.log("完成");
} catch (e) {
  console.error("複製失敗：", e.message);
  process.exitCode = 1;
} finally {
  await src.end();
  await dst.end();
}
