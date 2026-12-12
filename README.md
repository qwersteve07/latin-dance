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

- 管理者登入後到 `/admin`（選單「權限管理」）：「用戶」分頁管理登入帳號（新增、改角色、重設密碼、刪除），「Workshop」分頁新增 / 編輯 / 刪除 workshop（含已結束的），「場地管理」分頁新增 / 編輯 / 刪除場地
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

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/pages/building-your-application/deploying) for more details.
