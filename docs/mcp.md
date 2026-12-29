# 用 AI 管理活動（MCP）

網站提供一個 MCP 網址 `https://<網站網址>/api/mcp`。在 Claude 貼上活動海報、文字或網址，就能新增、編輯、取消和刪除活動，也能修改主辦方的介紹和每週課程。不用下載專案，也不用給帳號密碼。

## 開始使用

1. 用管理者帳號登入，到「權限管理 › MCP 金鑰」新增金鑰。完整金鑰只會顯示一次。
2. 在 AI 工具填入網址和金鑰：

   **Claude Code**（執行一次，這台電腦的所有資料夾都能用）

   ```bash
   claude mcp add --transport http latin-dance https://<網站網址>/api/mcp \
     --scope user --header "Authorization: Bearer <金鑰>"
   ```

   **Claude 網頁版、桌面版**：新增自訂連接器，填網址，驗證方式選 `Authorization: Bearer`，貼上金鑰。

其他支援「遠端 MCP + Bearer 金鑰」的工具也能用，例如 Gemini CLI 和 Codex CLI。ChatGPT 和 Gemini App 需要 OAuth 登入，目前不支援。

> 連到正式站時，確認後的修改會直接上線。測試請用測試站或本機的網址，並另外建立金鑰。

## 工具

| 類別 | 工具 |
|---|---|
| 查詢 | `list_events`、`get_event`、`list_venues`、`list_organizers`、`get_organizer`、`list_event_templates`、`list_workshops`、`list_changes`、`whoami` |
| 活動 | `create_event`、`create_event_from_template`、`update_event`、`cancel_event`、`delete_event`、`restore_event` |
| 場地、workshop | `create_venue`、`update_venue`、`create_workshop` |
| 主辦方 | `update_organizer`（名稱、介紹、地區、連結）、`update_organizer_classes`（每週課程） |

- **先預覽再寫入**：寫入工具第一次呼叫只回傳預覽（包含地區）和確認碼，帶著確認碼再呼叫一次才會寫入。確認碼 30 分鐘內有效，內容或資料有變就要重新預覽。
- **活動網址**：新增活動成功後會回傳每個活動的 `pageUrl`，打開就是該活動，AI 會把連結列給使用者。
- **地區由場地決定**：指定 `region` 時，跟場地不符會擋下來。
- **主辦方**：管理者可以改全部主辦方；權限檢查也支援主辦方帳號只改自己的（目前金鑰只開放管理者建立）。課程和連結是整組取代，預覽會列出新增和刪除的項目。
- **取消和刪除**：停辦用取消，網站上仍看得到；建錯才用刪除。兩者都能用 `restore_event` 復原。

確認碼能保證 AI 一定先拿到預覽，但不能保證它有把預覽給人看。第一次使用時，建議不要把寫入工具設成自動允許。

## 部署

資料表有新增，部署前要對該環境的資料庫執行一次 `pnpm db:migrate`（可以重複執行）。還沒執行時，網站原本的功能不受影響，只有 MCP 和金鑰分頁不能用。

不需要新的環境變數。確認碼用 `ACCESS_TOKEN_SECRET` 簽章。

## 程式

- `src/pages/api/mcp.ts`：入口，驗證金鑰，每個請求各自獨立
- `src/server/mcp/`：給 AI 的說明（`instructions.ts`）、預覽與確認（`confirm.ts`）、工具（`tools/`）
- `src/server/services/`：寫入規則。網站和 MCP 的活動寫入共用 `events.ts`
- `src/server/api-keys.ts`：金鑰只存 SHA-256。每次都重新讀取帳號角色，撤銷金鑰、改角色、刪帳號會立刻生效
- `src/server/change-log.ts`：異動紀錄。活動包含網站和 MCP 的修改；場地、workshop 和主辦方只記錄 MCP 的修改
