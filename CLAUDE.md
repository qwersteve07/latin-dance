# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Package manager is pnpm (`packageManager` field), though CI uses `npm ci` — keep both `pnpm-lock.yaml` and `package-lock.json` in sync when changing dependencies.

- `npm run dev` — Next.js dev server with Turbopack on **port 8000**. Keep it on 8000: the prod API rejects requests from other local ports (the page shows「讀取資料失敗」).
- `npm run build` / `npm start` — production build / serve
- `npm run lint` — `next lint`
- `npm run release` — `commit-and-tag-version` (changelog + version bump + tag). Run on `main` when releasing; on a feature branch only bump `package.json`/`package-lock.json` if asked. The footer shows `package.json`'s version.

There is no test suite. Commits are validated by commitlint via a husky `commit-msg` hook, so use Conventional Commits (`feat:`, `fix:`, `chore:` ...).

## Local development

- **Backend**: `src/utils/fetcher.ts` points dev at `http://localhost:8080`. Without the backend running locally, temporarily switch `BASE_URL` to `serverBaseUrl` to work against the prod API — **never commit that change**. Note this means anything you save locally writes to production data.
- **Verifying UI changes**: open `http://localhost:8000` in a browser. Adding/editing events requires being logged in (the「新增」button on `/calendar` and click-a-date-to-add only work when `isLogin`). Don't submit forms against the prod API just to test.
- **Stale dev server**: after moving/renaming files, Turbopack may keep resolving old paths (500 "Module not found" for a file that no longer exists). Restart the dev server.

## Architecture

Next.js 15 **Pages Router** (not App Router) site for the Taiwan Latin/social dance community (salsa, bachata, etc.), with Mantine UI + Tailwind, SWR, and Zustand. Path alias `@/*` → `src/*`. UI copy is Traditional Chinese (Taiwan).

- **i18n**: `next-i18next` with locales `tw` (default) and `en`; translation JSON in `public/locales/{tw,en}`. `src/middleware.ts` redirects every non-asset, non-`/api/` request to the locale from the `NEXT_LOCALE` cookie (default `tw`), and redirects the `/events-list` routes to `/` when the `social-dance-access-token` cookie is missing.
- **Backend API**: separate service (`http://localhost:8080` in dev, `https://api.qs07-lee.com` in prod), configured in `src/utils/fetcher.ts`. `fetcher` attaches the bearer token from cookies and, on a 401, queues the request, refreshes tokens via `/social-dance/refresh`, then retries. Auth tokens live in cookies (`src/store/cookie.ts`); next-auth is also a dependency. After creating/editing/deleting events, call `refreshEventLists()` (`src/utils/refreshEvents.ts`) so every cached `/social-dance/events?…` list revalidates.
- **State**: Zustand stores in `src/store` — `appState` (organizers fetched in `_app.tsx` via SWR from `/social-dance/organizers`) and `appStore` (persisted; holds `currentCity`). `_app.tsx` also syncs the `city` query param into the store.
- **Cities vs. areas** (`src/const/cities.ts`): `citiesList` is the page-level region the user picks (`taipei`, `taichung`, `south-taiwan`); `areaList` is the venue's actual city (`taipei`, `taichung`, `tainan`, `kaohsiung`, `pingtung`). `south-taiwan` covers `southTaiwanCities`. Filter by mapping a venue/template to its area (`getLocateCity`) and checking it against the current region.
- **Static content as code**: much of the site's data is hand-maintained TypeScript in `src/const/` — workshops (`workshop.ts`), per-city venue lists (`location-{taipei,taichung,tainan,kaohsiung}.ts`), `cities.ts`, `dance.ts`, `beginner.ts`, `events-template.ts`, `common-organizers.ts`. Types for these are in `src/types/`. Updating workshops (add/remove entries) is a routine edit and corresponds to the typical `feat: update ws` / `chore: remove past workshops` commits.
- **Add/edit event dialog**: `src/components/event-dialog/EventDialog.tsx`, used by `/calendar` for every city. Templates, "常用" shortcuts and default picker region follow `currentCity`. Shortcuts come from venues marked `common: true` in the `location-*.ts` files and from `common-organizers.ts` (only South Taiwan has entries so far). Dance-type display order is `DANCE_ORDER` in that file.
- **SVGs**: imported as React components via `@svgr/webpack` (configured for both Turbopack and webpack in `next.config.ts`); use `?url` to import as a URL instead.
- **PWA**: `@ducanh2912/next-pwa` is enabled in non-development builds only; it writes service-worker files into `public/`.

## Styling gotchas

- **Scrollbars are hidden site-wide** (`* { scrollbar-width: none }` in `src/styles/globals.css`). Scrollable areas need a visible boundary (dividers, background) or they look like content cut off mid-air.
- **Dark mode follows the OS** (`darkMode: "media"` in Tailwind, `prefers-color-scheme` in CSS). The event dialog uses `--se-*` CSS variables defined in `globals.css` for both themes; use them instead of hard-coded hex colors. Mantine portals (popovers, date picker dropdowns) render outside the dialog, so give them the `event-dialog-pop` class to pick up the themed styles.

## Contributing

The repo belongs to `qwersteve07`, who reviews PRs (often with screenshots of UI issues). Work on a feature branch and open a PR to `main`; PR descriptions are written in Traditional Chinese.

## Deployment

Pushes to `main` trigger `.github/workflows/default.yml`: build on GitHub Actions, rsync `.next/` and `public/` to a DigitalOcean droplet over SSH, then `git pull && pm2 restart 0` there.
