-- 可重複執行（IF NOT EXISTS）。events / organizers / users / refresh_tokens 與 qs_server 相同，
-- 之後要搬資料或切回 qs_server 都不用轉換格式。

-- 活動：完整原始物件存在 data，維持 API 回應格式不變；
-- event_date 抽出來做依月份查詢與排序；seq 保留同一天活動的原始順序
CREATE TABLE IF NOT EXISTS events (
  id         TEXT PRIMARY KEY,
  event_date TIMESTAMPTZ NOT NULL,
  seq        BIGSERIAL,
  data       JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_events_date_seq ON events (event_date, seq);

-- 主辦方：seq 保留原本的列表順序
CREATE TABLE IF NOT EXISTS organizers (
  id         TEXT PRIMARY KEY,
  seq        BIGSERIAL,
  data       JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  username      TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  token      TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

-- 其餘網站內容（workshops / article-categories / articles / guides / others）共用一張表，
-- 以 collection 區分。data 裡的文字欄位是 { tw, en }，地區是 data.city（'all' 代表全部地區）。
-- 排序：data.order（數字，越小越前面）優先，沒有填的依建立順序 seq
CREATE TABLE IF NOT EXISTS contents (
  collection TEXT NOT NULL,
  id         TEXT NOT NULL,
  seq        BIGSERIAL,
  data       JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (collection, id)
);

-- MCP 金鑰：明碼只在建立時顯示一次，這裡只存 SHA-256。權限跟著帳號目前的角色。
-- 帳號 id 刪除後可能被重複使用，所以刪帳號時一定要連金鑰一起刪（ON DELETE CASCADE）
CREATE TABLE IF NOT EXISTS api_keys (
  id           BIGSERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  key_hash     TEXT UNIQUE NOT NULL,
  prefix       TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ,
  revoked_at   TIMESTAMPTZ
);

-- 異動紀錄：活動（網站與 MCP）、場地與 workshop（MCP）。
-- 刪除的活動可以用 before 還原；username 直接存文字，帳號刪除後仍看得到是誰改的
CREATE TABLE IF NOT EXISTS change_log (
  id          BIGSERIAL PRIMARY KEY,
  user_id     INTEGER,
  username    TEXT NOT NULL,
  source      TEXT NOT NULL,
  api_key_id  BIGINT,
  action      TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id   TEXT NOT NULL,
  before      JSONB,
  after       JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_change_log_target ON change_log (target_type, target_id, id DESC);
