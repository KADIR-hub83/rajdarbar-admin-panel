# Points Platform — Admin Panel

React 18 + TypeScript + Vite single-page app. It talks only to the backend REST API (`/api/v1/admin/*`) and the `/ws` realtime socket — there is no mock data anywhere; every number, chart, table and PDF comes from the database through the API.

## Run locally
```bash
# 1. start the backend first (see backend/README.md) on http://localhost:4000 and create an admin:
#    ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-pass-123' npm run admin:create     (in the backend project)
npm install
npm run dev            # http://localhost:5173  — /api and /ws are proxied to VITE_DEV_API (default http://localhost:4000)
```

## Configuration (`.env`, see `.env.example`)
| Variable | Meaning |
|---|---|
| `VITE_API_URL` | Public API origin. **Leave empty** when the panel and API share one origin (recommended: nginx config below). If set, add the panel's origin to the backend `CORS_ORIGINS`. Baked in at build time. |
| `VITE_DEV_API` | Dev server proxy target. |

## Build & deploy
```bash
npm run build          # type-checks, then outputs static files to dist/
```
* **Same-origin (recommended):** serve `dist/` with nginx and proxy `/api/` and `/ws` to the backend — see `nginx.conf` (used by the `Dockerfile`: `docker build -t admin-panel . && docker run -p 8080:80 admin-panel`; the `api` host name in `nginx.conf` must resolve to your backend container, e.g. put both in one compose network). Terminate TLS in front.
* **Separate hosting:** build with `VITE_API_URL=https://api.example.com`, host `dist/` on any static host, add that origin to the backend `CORS_ORIGINS`.
* The app uses hash routing (`/#/users`), so no server rewrite rules are required.

## What is included
Login · forced password change for new admins · collapsible sidebar (state remembered; drawer on mobile) · light/dark theme · live indicator (WebSocket) ·
**Overview:** 12 live stat cards, two auto-sliding cards (today's activity / registrations by hour), 8 charts, date filters (Today, Yesterday, 7d, 30d, custom range) ·
**Users:** search, status filter, sort, pagination, CSV/Excel/PDF export, full profile (personal info, usage time, login + session history, devices, consent-gated approximate location, predictions, game activity, points) and every admin action (edit, suspend, reactivate, block, unblock, delete, reset password, award, deduct, activity history — all require a reason and are audit-logged; passwords/OTPs are never shown) ·
**Games:** create/edit/activate/pause/disable/delete, categories, rules, schedules, round history with published commitments/seeds, settle/cancel rounds ·
**Predictions:** filters, detail with verification data · **Points:** summary, full ledger, filters, award/deduct, export · **Coupons:** auto/custom codes, expiry, limits, pause/activate/delete, status tabs, redemption history ·
**Reports:** 7 reports, date range + search + filter, JSON preview, CSV / Excel / PDF download, PDF in a new tab, print ·
**Notifications, Support tickets (reply/status/priority), Activity logs, Admins (create/edit/suspend/delete/history), Roles & permissions editor, Security & General settings, Profile.**
Menu items and buttons are hidden when the signed-in role lacks the permission; the backend enforces the same rules.

## Security notes
Access token (15 min) and rotating refresh token are kept in `localStorage` (so a session survives reloads); serve the panel only over HTTPS, keep the origin free of third-party scripts, and use the backend's "sign out of all devices". The API client refreshes tokens silently and signs you out if the refresh token is rejected/reused.

## Tests
`npm run smoke` drives the panel's real API client against a running backend (needs the backend in `development` mode so it can read verification codes from its log): see `scripts/smoke.ts` (89 assertions: every list/read used by the pages plus every admin action).
