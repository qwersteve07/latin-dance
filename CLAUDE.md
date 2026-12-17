# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Package manager is pnpm (`packageManager` field). `package-lock.json` is still committed — keep it in sync with `pnpm-lock.yaml` when changing dependencies.

- `npm run dev` — Next.js dev server with Turbopack on **port 8000**. Keep it on 8000: the prod API rejects requests from other local ports (the page shows「讀取資料失敗」).
- `npm run build` / `npm start` — production build / serve
- `npm run lint` — `next lint`
- `pnpm db:up` / `db:migrate` / `db:seed` / `db:user <username> <password> <role>` — local Postgres (docker, port 5433), schema, seed data and accounts. See README「本機資料庫」.
- `pnpm db:copy "<target url>"` — copy the local DB (events, organizers, users, contents) into another DB, e.g. the Vercel + Neon test site; truncates the target first. See README「測試站」.
- `npm run release` — `commit-and-tag-version` (changelog + version bump + tag). Releases are automatic: `.github/workflows/release.yml` runs it on every push to `main` (i.e. each merged PR), picks the bump from the Conventional Commits since the last tag (breaking → major, `feat` → minor, anything else → patch) and pushes the `chore(release)` commit and tag back to `main`. Don't run it by hand on `main`, and don't bump versions on feature branches. The footer shows `package.json`'s version.

There is no test suite. Commits are validated by commitlint via a husky `commit-msg` hook, so use Conventional Commits (`feat:`, `fix:`, `chore:` ...).

## Local development

- **Backend**: the API is this project's own Next.js API routes (`src/pages/api/social-dance/*`) backed by Postgres. Copy `.env.example` to `.env.local`, then `pnpm db:up && pnpm db:migrate && pnpm db:seed`. `NEXT_PUBLIC_API_BASE_URL=https://api.qs07-lee.com` switches the frontend back to the old qs_server API — anything saved then writes to production data.
- **Verifying UI changes**: open `http://localhost:8000` in a browser. Adding/editing events requires being logged in (the「新增」button on `/calendar` and click-a-date-to-add only work when `isLogin`). Don't submit forms against the prod API just to test.
- **Stale dev server**: after moving/renaming files, Turbopack may keep resolving old paths (500 "Module not found" for a file that no longer exists). Restart the dev server.

## Architecture

Next.js 15 **Pages Router** (not App Router) site for the Taiwan Latin/social dance community (salsa, bachata, etc.), with Mantine UI + Tailwind, SWR, and Zustand. Path alias `@/*` → `src/*`. UI copy is Traditional Chinese (Taiwan).

- **i18n**: `next-i18next` with locales `tw` (default) and `en`; translation JSON in `public/locales/{tw,en}`. `src/middleware.ts` redirects every non-asset, non-`/api/` request to the locale from the `NEXT_LOCALE` cookie (default `tw`), and redirects the `/events-list` routes to `/` when the `social-dance-access-token` cookie is missing.
- **Backend API**: Next.js API routes in `src/pages/api/social-dance/` (server code in `src/server/`: `pg` pool, repo queries, JWT auth ported from qs_server). Tables: `events`, `organizers`, `users`, `refresh_tokens`, and a generic `contents(collection, id, data jsonb)` for site content (see `db/schema.sql`). Roles: `superUser`/`user` are admins; any other role is an organizer id and may only write its own events / event templates. Admins manage accounts on `/admin` (users tab, `/api/social-dance/users`); token refresh re-reads the user from the DB, so role changes / deletions apply on the next refresh. `fetcher` (`src/utils/fetcher.ts`, base `/api`) returns the JSON body without throwing on 4xx — check `result.error`. It attaches the bearer token from cookies and, on a 401, queues the request, refreshes tokens via `/social-dance/refresh`, then retries. Auth tokens live in cookies (`src/store/cookie.ts`); next-auth is also a dependency. After creating/editing/deleting events, call `refreshEventLists()` (`src/utils/refreshEvents.ts`) so every cached `/social-dance/events?…` list revalidates.
- **Remote MCP** (`/api/mcp`, see `docs/mcp.md`): stateless Streamable HTTP endpoint authenticated with keys from `/admin?tab=api-keys` (`api_keys` table, SHA-256 only; keys work nowhere else). Tools live in `src/server/mcp/tools/`. Every write tool previews first and only writes when called again with `confirmCode` (`mcp/confirm.ts`), so previews must not contain random values. Event writes from both the site API and MCP go through `src/server/services/events.ts`, which checks permissions and records to `change_log` in the same transaction.
- **State**: Zustand stores in `src/store` — `appState` (organizers fetched in `_app.tsx` via SWR from `/social-dance/organizers`) and `appStore` (persisted; holds `currentCity`). `_app.tsx` also syncs the `city` query param into the store.
- **Cities vs. areas** (`src/const/cities.ts`): `citiesList` is the page-level region the user picks (`taipei`, `taoyuan`, `taichung`, `south-taiwan`); `areaList` is the venue's actual city (`taipei`, `taoyuan`, `taichung`, `tainan`, `kaohsiung`, `pingtung`). `south-taiwan` covers `southTaiwanCities`. Filter by mapping a venue/template to its area (`getLocateCity`) and checking it against the current region.
- **Content lives in the database**, edited on the site by admins: workshops (managed on `/admin?tab=workshops` with `WorkshopDialog`), article categories / articles, guides, others, venues (`locations`, managed on `/admin?tab=locations`) and event templates (`event-templates`) are `contents` collections (types in `src/types/content.ts`, form schemas in `src/const/content-fields.ts`, generic editor `ContentEditDialog`; workshops and venues use dialogs built on `src/components/dialog/DialogFrame.tsx`, styled like the event dialog). Text fields are `{ tw, en }`; `city` is `all` or a city id. `useContents(collection)` reads them; venues are also loaded into `appState.locations` by `_app.tsx`. Initial data is `db/seed/contents.json` — keep it in sync when changing data by hand. Still code: `cities.ts`, `dance.ts`, `common-organizers.ts`.
- **Add/edit event dialog**: `src/components/event-dialog/EventDialog.tsx`, used by `/calendar` for every city. Templates, "常用" shortcuts and default picker region follow `currentCity`. Venues must be picked from the venue list (no free-text addresses) and only the current region's venues are offered. Templates come from the `event-templates` collection; the form can「存為模板」. "常用" shortcuts exist only for organizers, from `common-organizers.ts` (only South Taiwan has entries so far); venues have no shortcuts. Dance-type display order is `DANCE_ORDER` in that file.
- **SVGs**: imported as React components via `@svgr/webpack` (configured for both Turbopack and webpack in `next.config.ts`); use `?url` to import as a URL instead.
- **PWA**: `@ducanh2912/next-pwa` is enabled in non-development builds only; it writes service-worker files into `public/`.

## Styling gotchas

- **Scrollbars are hidden site-wide** (`* { scrollbar-width: none }` in `src/styles/globals.css`). Scrollable areas need a visible boundary (dividers, background) or they look like content cut off mid-air.
- **Dark mode follows the OS** (`darkMode: "media"` in Tailwind, `prefers-color-scheme` in CSS). The event dialog uses `--se-*` CSS variables defined in `globals.css` for both themes; use them instead of hard-coded hex colors. Mantine portals (popovers, date picker dropdowns) render outside the dialog, so give them the `event-dialog-pop` class to pick up the themed styles.

## Contributing

The repo belongs to `qwersteve07`, who reviews PRs (often with screenshots of UI issues). Work on a feature branch and open a PR to `main`; PR descriptions are written in Traditional Chinese.

## Deployment

Vercel (`vercel.json` pins functions to `sin1`) + Neon Postgres in Singapore; Vercel builds and deploys on every push (Production Branch → production, other branches → preview). Use the pooled `DATABASE_URL` there (the pool is capped at 3 connections when `VERCEL` is set). The server needs `DATABASE_URL`, `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` (see `.env.example`); set them per environment so preview never points at the production database. There is no GitHub Actions deploy any more — the old DigitalOcean droplet (pm2) is no longer updated by pushes to `main`.
