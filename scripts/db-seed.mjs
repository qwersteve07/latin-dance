// 匯入初始資料：pnpm db:seed
//
// - contents（workshops / 文章 / 舞會指引 / 其他資訊）：db/seed/contents.json
// - events / organizers：預設從線上 API 抓最新資料；設定 SEED_SOURCE=<social-db.json 路徑> 可改從檔案匯入
// - users：從 SEED_USERS（預設 ../qs_server/social-dance-user.js）匯入，檔案不存在就略過
//
// 預設只新增資料庫裡沒有的 id，不會覆蓋網頁上改過的內容。
// 要用來源資料整個覆蓋，加上 --force：pnpm db:seed --force
// 只匯入 contents.json（不抓活動 / 主辦方 / 帳號）：pnpm db:seed --contents-only
import { readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set（請參考 .env.example 建立 .env.local）");
  process.exit(1);
}

const force = process.argv.includes("--force");
const contentsOnly = process.argv.includes("--contents-only");
const onConflict = (updateSql) => (force ? `ON CONFLICT ${updateSql}` : "ON CONFLICT DO NOTHING");
const LIVE_API = process.env.SEED_API || "https://api.qs07-lee.com";

// 與 src/server/repo.ts 的 toEventDate 相同：沒有時區的日期視為台北時間
function toEventDate(date) {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(date);
  const parsed = new Date(hasZone ? date : `${date}+08:00`);
  if (Number.isNaN(parsed.getTime())) throw new Error(`invalid event date: ${date}`);
  return parsed;
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function loadEventsAndOrganizers() {
  if (process.env.SEED_SOURCE) {
    const path = resolve(process.env.SEED_SOURCE);
    console.log(`events / organizers ← ${path}`);
    const json = JSON.parse(await readFile(path, "utf8"));
    return { events: json.events ?? [], organizers: json.organizers ?? [] };
  }

  console.log(`events / organizers ← ${LIVE_API}`);
  const get = async (path) => {
    const res = await fetch(`${LIVE_API}${path}`);
    if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
    return (await res.json()).result ?? [];
  };
  const [events, organizers] = await Promise.all([
    get("/social-dance/events"),
    get("/social-dance/organizers"),
  ]);
  return { events, organizers };
}

async function loadUsers() {
  const path = resolve(process.env.SEED_USERS || "../qs_server/social-dance-user.js");
  if (!(await exists(path))) {
    console.log(`users: 找不到 ${path}，略過（可以用 pnpm db:user 建立帳號）`);
    return [];
  }
  console.log(`users ← ${path}`);
  // social-dance-user.js 在 import 時就把密碼 hash 過，這裡只存 hash
  const mod = await import(pathToFileURL(path).href);
  return mod.socialDanceUsers ?? [];
}

const contents = JSON.parse(
  await readFile(new URL("../db/seed/contents.json", import.meta.url), "utf8"),
);
const { events, organizers } = contentsOnly ? { events: [], organizers: [] } : await loadEventsAndOrganizers();
const users = contentsOnly ? [] : await loadUsers();

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
try {
  await client.query("BEGIN");

  // 依陣列順序寫入，seq 由 BIGSERIAL 依序產生，保留原本順序
  // 舊 JSON 裡有重複 id 的活動，後面那筆是缺欄位的副本，保留第一筆
  const seen = new Set();
  for (const event of events) {
    if (!event.id || seen.has(event.id)) continue;
    seen.add(event.id);
    await client.query(
      `INSERT INTO events (id, event_date, data) VALUES ($1, $2, $3)
       ${onConflict("(id) DO UPDATE SET event_date = EXCLUDED.event_date, data = EXCLUDED.data, updated_at = now()")}`,
      [event.id, toEventDate(event.date), event],
    );
  }

  for (const organizer of organizers) {
    await client.query(
      `INSERT INTO organizers (id, data) VALUES ($1, $2)
       ${onConflict("(id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()")}`,
      [organizer.id, organizer],
    );
  }

  for (const [collection, items] of Object.entries(contents)) {
    for (const item of items) {
      await client.query(
        `INSERT INTO contents (collection, id, data) VALUES ($1, $2, $3)
         ${onConflict("(collection, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()")}`,
        [collection, item.id, item],
      );
    }
  }

  for (const user of users) {
    await client.query(
      `INSERT INTO users (id, username, password_hash, role) VALUES ($1, $2, $3, $4)
       ${onConflict("(id) DO UPDATE SET username = EXCLUDED.username, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role")}`,
      [user.id, user.username, user.password, user.role],
    );
  }

  await client.query("COMMIT");

  const { rows } = await client.query(
    `SELECT (SELECT count(*) FROM events)::int AS events,
            (SELECT count(*) FROM organizers)::int AS organizers,
            (SELECT count(*) FROM users)::int AS users`,
  );
  const contentCounts = await client.query(
    "SELECT collection, count(*)::int AS count FROM contents GROUP BY collection ORDER BY collection",
  );
  console.log(force ? "mode : --force（來源資料覆蓋資料庫）" : "mode : 只新增資料庫沒有的 id");
  console.log("DB   :", rows[0], Object.fromEntries(contentCounts.rows.map((r) => [r.collection, r.count])));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
