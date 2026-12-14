This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/pages/api-reference/create-next-app).

## 本機資料庫（Next.js API route + Postgres）

網站內容（活動、主辦方、workshop、新手導讀文章、舞會指引、其他資訊）都存在資料庫，
由 `src/pages/api/social-dance/*` 直接存取；登入後（superUser / user）可以直接在網站上新增、編輯、刪除。

```bash
cp .env.example .env.local   # 填入 ACCESS_TOKEN_SECRET / REFRESH_TOKEN_SECRET
pnpm db:up                   # 啟動 docker 裡的 Postgres（127.0.0.1:5433）
pnpm db:migrate              # 建立資料表
pnpm db:seed                 # 匯入資料：活動 / 主辦方從線上 API，其餘從 db/seed/contents.json，帳號從 ../qs_server/social-dance-user.js
pnpm db:user <帳號> <密碼> <role>   # 另外建立帳號（role：superUser / user / 主辦方 id）
pnpm dev
```

- 管理者登入後到 `/admin`（選單「權限管理」）：「用戶」分頁管理登入帳號（新增、改角色、重設密碼、刪除），「Workshop」分頁新增 / 編輯 / 刪除 workshop（含已結束的），「場地管理」分頁新增 / 編輯 / 刪除場地，「MCP 金鑰」分頁建立 / 撤銷金鑰
- 用 Claude 等 AI 工具管理活動：見 [docs/mcp.md](docs/mcp.md)
- `db:seed` 只新增資料庫沒有的 id，不會覆蓋網頁上的修改；要整個覆蓋用 `pnpm db:seed --force`
- 內容的文字欄位存成 `{ tw, en }`（英文沒填時顯示中文），地區欄位 `city` 為 `all` 或城市 id
- 想暫時改回舊的 qs_server API：在 `.env.local` 設 `NEXT_PUBLIC_API_BASE_URL=https://api.qs07-lee.com`

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `pages/index.js`. The page auto-updates as you edit the file.

[API routes](https://nextjs.org/docs/pages/building-your-application/routing/api-routes) can be accessed on [http://localhost:3000/api/hello](http://localhost:3000/api/hello). This endpoint can be edited in `pages/api/hello.js`.

The `pages/api` directory is mapped to `/api/*`. Files in this directory are treated as [API routes](https://nextjs.org/docs/pages/building-your-application/routing/api-routes) instead of React pages.

This project uses [`next/font`](https://nextjs.org/docs/pages/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn-pages-router) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## 測試站（Vercel + Neon）

網站不是靜態網站也沒關係：Vercel 會把頁面做 server-side render，`src/pages/api/*` 變成 serverless function，
資料庫用 Neon 的 Postgres。`vercel.json` 已把 function 固定在新加坡（`sin1`），資料庫也要開在新加坡。

1. **建立 Vercel 專案**：Vercel → Add New → Project → 匯入這個 GitHub repo（Framework 會自動偵測為 Next.js，套件管理用 pnpm）。
   Settings → Git → Production Branch 設成要測試的分支，網址就會固定是 `<專案名>.vercel.app`。
2. **建立資料庫**：專案的 Storage → Create Database → Neon → Region 選 **Singapore** → 連到這個專案。
   會自動加上環境變數 `DATABASE_URL`（pooled，網站用）和 `DATABASE_URL_UNPOOLED`（直連，搬資料用）。
3. **其他環境變數**（Settings → Environment Variables）：
   - `ACCESS_TOKEN_SECRET`、`REFRESH_TOKEN_SECRET`：各填一組隨機字串（`openssl rand -hex 32`），不要和正式站共用
   - 不要設 `NEXT_PUBLIC_API_BASE_URL`（設了會改打舊的 qs_server 正式 API）
4. **把本機資料搬上去**（會建立資料表，並清空、覆蓋測試站的活動 / 主辦方 / 帳號 / 內容）：
   ```bash
   pnpm db:copy "<DATABASE_URL_UNPOOLED 的值>"
   ```
5. Deployments → 最新一筆 → Redeploy（加完環境變數要重新部署才會生效）。

- 帳號會一起搬過去，密碼和本機相同；之後也可以在測試站的「權限管理 › 用戶」管理
- 測試站和正式站資料完全分開；再跑一次 `db:copy` 會蓋掉測試站上的修改
- Neon 免費方案閒置約 5 分鐘會休眠，休眠後第一個請求會慢約 1 秒
- Vercel Hobby（免費）方案限非商業用途，當測試站沒問題；正式站要用 Vercel 的話需評估 Pro 方案
