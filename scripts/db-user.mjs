// 建立或更新登入帳號：pnpm db:user <username> <password> <role>
// role：superUser / user 可以管理全部內容；其他角色請填主辦方 id（只能編輯自己的活動與主辦方資料）
import bcrypt from "bcryptjs";
import pg from "pg";

const [username, password, role] = process.argv.slice(2);
if (!username || !password || !role) {
  console.error("usage: pnpm db:user <username> <password> <role>");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set（請參考 .env.example 建立 .env.local）");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  const hash = bcrypt.hashSync(password, 10);
  const { rows } = await pool.query(
    `INSERT INTO users (id, username, password_hash, role)
     VALUES ((SELECT COALESCE(MAX(id), 0) + 1 FROM users), $1, $2, $3)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role
     RETURNING id, username, role`,
    [username, hash, role],
  );
  console.log("saved:", rows[0]);
} finally {
  await pool.end();
}
