# Latin Dance MCP

讓 Claude（Claude Desktop / Claude Code）直接讀取、新增網站上的活動與 workshop。
本機 stdio server，透過網站的 `/api/social-dance/*` 存取資料，**權限跟網站一樣由 API 判斷**。

## 工具

| 工具 | 說明 | 需要登入 |
|---|---|---|
| `list_events` | 讀取某月活動（預設本月），可依地區 / 關鍵字篩選 | 否 |
| `list_workshops` | 讀取和某月有重疊的 workshop（預設本月） | 否 |
| `list_venues` | 查詢場地清單（新增活動要用場地 id） | 否 |
| `list_organizers` | 查詢主辦方（新增活動要用主辦方 id） | 否 |
| `list_event_templates` | 查詢活動模板 | 否 |
| `whoami` | 目前登入的帳號與角色 | 是 |
| `create_venue` | 新增場地（會先檢查同名場地） | admin |
| `create_event` | 新增活動，可一次給多個日期；同一天同場地已有同名 / 同開始時間的活動會跳過 | admin 或該主辦方 |
| `create_event_from_template` | 用模板在多個日期新增活動，可用 `overrides` 覆蓋部分欄位 | admin 或該主辦方 |
| `create_workshop` | 新增 workshop | admin |

admin = 角色 `superUser` / `user`。主辦方帳號只能新增自己主辦的活動，不能新增場地或 workshop。

常見流程：

- **場地不在清單**：`list_venues` 找不到 → `create_venue` → 用回傳的 id 呼叫 `create_event`
- **用模板快速新增**：`list_event_templates` → `create_event_from_template({ templateId, dates: [...] })`

## 環境變數

| 變數 | 說明 |
|---|---|
| `LATIN_DANCE_API_BASE` | API 位置，預設 `http://localhost:8000/api`（本機 `npm run dev`）。正式站填 `https://<網域>/api` |
| `LATIN_DANCE_USERNAME` / `LATIN_DANCE_PASSWORD` | 網站帳號。只讀取可以不填 |

> ⚠️ `LATIN_DANCE_API_BASE` 指向正式站時，新增的資料會直接上線。測試請用本機或 preview。

## 設定

先在專案根目錄 `pnpm install`。以下的 `/path/to/latin-dance` 換成這個 repo 的絕對路徑。

**Claude Code**

```bash
claude mcp add latin-dance \
  -e LATIN_DANCE_API_BASE=http://localhost:8000/api \
  -e LATIN_DANCE_USERNAME=<帳號> \
  -e LATIN_DANCE_PASSWORD=<密碼> \
  -- /path/to/latin-dance/node_modules/.bin/tsx /path/to/latin-dance/mcp/server.ts
```

**Claude Desktop**（`~/Library/Application Support/Claude/claude_desktop_config.json`）

```json
{
  "mcpServers": {
    "latin-dance": {
      "command": "/path/to/latin-dance/node_modules/.bin/tsx",
      "args": ["/path/to/latin-dance/mcp/server.ts"],
      "env": {
        "LATIN_DANCE_API_BASE": "http://localhost:8000/api",
        "LATIN_DANCE_USERNAME": "<帳號>",
        "LATIN_DANCE_PASSWORD": "<密碼>"
      }
    }
  }
}
```

請直接執行 `tsx`，不要透過 `pnpm mcp`：pnpm 會把腳本名稱印到 stdout，破壞 MCP 的 stdio 協定。

手動測試可以用 MCP Inspector：

```bash
npx @modelcontextprotocol/inspector node_modules/.bin/tsx mcp/server.ts
```

## 實作備註

- `client.ts`：登入（`/login`）拿 access token（1 天）和 refresh token（7 天，用一次就換新）；遇到 401 先 refresh，失敗再重新登入。
- `helpers.ts`：月份篩選與地區判斷。`GET /events?year&month` 會回傳前後三個月，MCP 會篩出指定月份；活動日期一律換算成台北時間。
- 新增活動的欄位和前台 `EventDialog` 一致（`locateName` / `area` / `hostName` 由場地與主辦方帶入）。`POST /events` 回傳 `{ result, id }`，`id` 是新活動的 id。
- `@/` 路徑別名由 tsx 依 `tsconfig.json` 解析，共用 `src/const`、`src/types`。
