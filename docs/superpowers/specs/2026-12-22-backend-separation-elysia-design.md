# Backend Separation — ElysiaJS + PostgreSQL (Design)

Date: 2026-12-22
Repo root: `C:\starter-next-ts 2`
Frontend: `starter-next-ts/` (Next.js 16, port 8084)
New backend: `backend/` (ElysiaJS on Bun, port 3001)

## Intent

The backend (API routes, auth/session, PostgreSQL access, business logic, backups,
file uploads) currently lives inside the Next.js app. To make ownership clear and
make handover / collaboration with other developers straightforward, extract the
backend into a standalone ElysiaJS project in a sibling folder, while keeping the
existing PostgreSQL database/schema and the current frontend behavior unchanged.

## Goals

- `backend/` is a self-contained ElysiaJS project with its own `package.json`,
  `.env(.example)`, `tsconfig.json`, `README.md`, DB access, auth, services and
  HTTP routes.
- Frontend `starter-next-ts/` keeps only UI: no DB access, no session verification,
  no business logic, no filesystem writes. It talks to the backend through one
  thin API layer.
- Every existing behavior keeps working: auth (sign-in / sign-out / me /
  heartbeat / offline), all ticket / member / inventory / material-request /
  settings / notification / report / backup actions, and SSR page data on all
  maintenance-control pages.
- Same PostgreSQL DB and schema; no data migration. Existing uploaded files stay
  reachable at the same `/uploads/...` URLs.
- Clear API contract: endpoints grouped by domain and consumed through the
  frontend API layer.

## Non-goals

- Redesigning UI, pages, workflows, Thai labels, or response data shapes.
- Changing DB schema or replacing `pg` with an ORM.
- Auth redesign: keep the `mc_session` httpOnly cookie, `user_sessions` table and
  scrypt password hashing.
- Monorepo / shared-package setup (option 1 was chosen: two sibling projects;
  types live on each side and the JSON contract is the source of truth).
- Adding automated tests beyond typecheck/build and manual smoke checks (there is
  no backend test suite today).
- Deployment automation, Docker or CI.
- Changing the NAS pull endpoint path or contract.

## Constraints

- Backend runs on **Bun** (Elysia native). Frontend stays on Node with npm/yarn.
- Browser → backend traffic goes through Next.js rewrites (`/api/*` and
  `/uploads/*` → backend origin), so the browser sees a single origin. Existing
  cookie settings (`httpOnly`, `sameSite: lax`) keep working; no CORS/CSRF changes.
- Next server components call the backend server-to-server using
  `API_INTERNAL_URL`, forwarding the incoming `cookie` header from `next/headers`.
- Backend `.env` owns the DB variables (`DATABASE_URL` / `DB_HOST` / `DB_PORT` /
  `DB_NAME` / `DB_USER` / `DB_PASSWORD`) and `PORT`. Frontend only needs the
  backend URL (`API_INTERNAL_URL`, default `http://localhost:3001`).
- All existing validation rules, permission checks, error messages and HTTP/JSON
  semantics are preserved when logic moves.

## Approaches considered

1. **Two sibling projects — `starter-next-ts/` (Next UI) + `backend/` (Elysia) —
   chosen.** Clear ownership, low restructure risk, easy to hand over. Trade-off:
   DTO types are declared on each side instead of shared.
2. **Monorepo workspace (`apps/web`, `apps/api`, `packages/shared`).** Best type
   sharing, but requires moving the whole Next app and adding workspace config.
   Rejected: more churn than the goal requires.
3. **Hybrid (keep some server actions in Next).** Still two data-access paths;
   fails the handover goal. Rejected.

Decisions taken inside option 1:

- **Same-origin proxy via Next rewrites** instead of cross-origin CORS credentials.
  Browser fetch URLs stay relative (`/api/...`), cookies unchanged.
- **Domain-grouped RPC routes mirroring current function names/results**, not a
  big REST redesign, so existing client logic and types stay compatible.
- **SSR data loading preserved**: Next server helpers fetch from the backend with
  cookie forwarding, so the 14 pages keep preloading data as they do today
  (alternative — moving all pages to client-side fetching — rejected as a larger
  UI change).
- **Bun runtime, `pg` driver** kept.

## Architecture

### Repo layout

```
C:\starter-next-ts 2\
├─ starter-next-ts\              # Frontend (Next.js) — UI only
│  ├─ src\app\...                # pages only; src/app/api/** deleted
│  ├─ src\lib\api-client.ts      # browser fetch wrapper (relative /api/...)
│  ├─ src\lib\api-server.ts      # server fetch (API_INTERNAL_URL + cookie forward)
│  ├─ src\sections\maintenance-control\
│  │  ├─ api-client.ts           # wrappers replacing client imports of actions.ts
│  │  ├─ api-server.ts           # wrappers replacing server-data.ts queries
│  │  └─ types.ts                # frontend-safe DTO types moved from server-data.ts
│  └─ next.config.ts             # rewrites /api/:path* and /uploads/:path*
├─ backend\
│  ├─ package.json, tsconfig.json, .env(.example), README.md
│  ├─ uploads\                   # runtime upload storage (moved from Next public/uploads)
│  ├─ database\                  # moved from starter-next-ts/database
│  ├─ scripts\                   # DB scripts moved from starter-next-ts/scripts
│  └─ src\
│     ├─ index.ts                # Elysia app, PORT from env (default 3001)
│     ├─ env.ts
│     ├─ db.ts                   # Pool, query, checkDatabaseConnection, withTransaction
│     ├─ auth.ts                 # password hash/verify, sessions, getCurrentUser(request)
│     ├─ guards.ts               # Elysia macros/hooks: requireAuth, role checks
│     ├─ services\               # logic extracted from actions.ts, server-data.ts,
│     │                          # backup-service.ts, backup-legacy-adapter.ts, etc.
│     ├─ routes\                 # auth, tickets, members, inventory, materials,
│     │                          # settings, reports, notifications, backup
│     └─ types.ts                # backend DTO types (mirror frontend shapes)
└─ docs\
```

Pure UI helpers that stay in the frontend (e.g. `mock-data.ts` types,
`formatBuddhist*` helpers used by report templates, `branches.ts`,
`spare-part-pricing.ts` used by views) remain in the frontend; the backend has its
own copy only where a service needs the same logic.

### Request flow

- **Browser:** component → `api-client` (relative `/api/...`, `credentials:
  'same-origin'`) → Next rewrite → `http://localhost:3001/api/...` → Elysia route
  → auth guard reads `mc_session` cookie → service → `pg` → PostgreSQL.
- **Server components:** page/layout → `api-server` helper → `${API_INTERNAL_URL}/api/...`
  with forwarded `cookie` header and `cache: 'no-store'`.
- **Uploads:** browser `/uploads/...` → Next rewrite → Elysia static route →
  `backend/uploads/...`.
- **NAS pull:** existing NAS URL → Next rewrite → Elysia route
  `GET /api/maintenance-control/nas/backup` (token auth unchanged).

### Auth

- Cookie `mc_session`: httpOnly, sameSite `lax`, `secure` in production, `path: '/'`,
  maxAge/expiry = `SESSION_TTL_SECONDS` (7 days) — identical to today.
- `POST /api/auth/sign-in` — validate credentials, create session, set cookie,
  same JSON/status/audit logging as current route.
- `POST /api/auth/sign-out` — revoke session, update online status, audit log,
  clear cookie.
- `GET /api/auth/me` — `{ user }` or 401.
- `POST /api/auth/heartbeat` and `POST /api/auth/offline` — same behavior as
  current routes (update `last_active_at` / `users.online`).
- Guards: Elysia `derive`/macro resolves the current user from the cookie; existing
  per-action role checks (admin / supervisor / technician / reporter) are preserved
  in services/guards.
- Failure shape on action endpoints: `ActionResult`-style endpoints keep HTTP 200
  with `{ ok: false, error: 'กรุณาเข้าสู่ระบบ' | 'ไม่มีสิทธิ์ดำเนินการนี้' | ... }`
  for both missing session and missing role, exactly as today's `requireActor`
  does (views/pollers depend on this, e.g. `fetchMemberPresence`,
  `toggleRole`, notification handlers). HTTP 401/403 is used only on
  non-`ActionResult` endpoints: `/api/auth/me`, heartbeat, auth-only routes, and
  read endpoints.

### API inventory / contract

Rule: every current server action in `actions.ts`, every query in `server-data.ts`
and every route in `src/app/api/**` has exactly one backend endpoint. Endpoints are
grouped by domain and named after the current function:

- Reads: `GET /api/<domain>/...` (JSON). Writes: `POST`/`PATCH /api/<domain>/...`.
- Request bodies match current argument shapes; FormData actions use
  `multipart/form-data` (`createTicket`, `submitRepairToReporter`,
  `submitReporterInspection`, `createStockTransfer`, `createStockReturn`).
- Responses keep the exact current shapes, including `ActionResult<T>`
  (`{ ok: true, ... }` / `{ ok: false, error }`) returned as HTTP 200 so existing
  client components need no logic changes. Thrown errors keep their Thai messages;
  frontend wrapper throws `Error(message)` as today. Auth/role failures on action
  endpoints stay HTTP 200 `{ ok: false, error }`; 401/403 is only for
  `/api/auth/me`, heartbeat, auth-only routes, and non-`ActionResult` reads.
- Exact route paths follow the domain convention and are documented in
  `backend/README.md` and mirrored 1:1 in `api-client.ts` / `api-server.ts`.

Domains and functions to cover (extracted from current code):

| Domain | Current functions / routes |
|---|---|
| Auth | sign-in, sign-out, me, heartbeat, offline |
| Tickets | `getTicketFormOptions`, `createTicket`, `updateTicketStatus`, `updateTicketDetails`, `acceptTicket`, `assignTicket`, `cancelTicket`, `saveTicketExpenses`, `addRepairDetailLog`, `saveRepairTeam`, `saveVendorDetails`, `saveReplacementDetails`, `submitRepairToReporter`, `submitReporterInspection`, `getTickets` |
| Members | `updateMemberRole`, `updateMemberAccountStatus`, `resetMemberPassword`, `createMember`, `updateMember`, `refreshOnlineStatuses`, `fetchMemberPresence`, `getMembers`, `getMemberSections` |
| Material requests | `createMaterialRequest`, `approveMaterialRequest`, `issueMaterialRequest`, `rejectMaterialRequest`, `getMaterialRequests` |
| Inventory | `receiveStockByBarcode`, `receiveStockBatch`, `createSparePart`, `getSpareParts`, `getStockMovements`, `fetchStockReport` / `getStockReport`, `createStockTransfer`, `createStockReturn`, `getBranchIssueInitialData` |
| Settings | `createMasterData`, `createAsset`, `createPmPlan`, `generateDuePmTickets`, `saveManpowerSettings`, `saveLineReportSnapshot`, `getMasterData`, `getAssetsForSettings`, `getPmPlans`, `getAuditLogs`, `getAppSetting`, `getIntelligenceData` |
| Notifications | `getMyNotifications`, `markNotificationRead`, `markAllNotificationsRead`, `getNotificationsForUser` |
| Backup / NAS | `GET /api/maintenance-control/backup/export` (session + admin), `GET /api/maintenance-control/nas/backup` (NAS token), `createNasToken`, `revokeNasToken`, `refreshNasTokens`, `getNasTokens`, `getBackupSummary`, `createBackup` |
| Health | `GET /api/maintenance-control/db-status` (`checkDatabaseConnection`) |

### Uploads

- Move existing files from `starter-next-ts/public/uploads/**` to `backend/uploads/**`
  so existing DB `file_path` values (`/uploads/...`) keep resolving.
- `saveImageFile` writes under `backend/uploads/...` (configurable via optional
  `UPLOAD_DIR`, default relative to the backend project). Elysia serves `GET
  /uploads/*` statically (`@elysiajs/static`).
- Next rewrites `/uploads/:path*` → `${API_INTERNAL_URL}/uploads/:path*`.
- `backend/uploads/` is runtime data and gitignored.

### Backup and cache revalidation

- `createBackup`, `BACKUP_TABLES`, `toLegacyBackupPayload` move to backend
  services. Export and NAS endpoints preserve response headers (`Content-Type`,
  `Content-Disposition`, `X-Backup-Run-Id`, `Cache-Control: no-store`).
- `revalidatePath(...)` calls are removed from backend code. The frontend uses
  `router.refresh()` after mutations where server-rendered data must refresh
  (most views already update local state from returned action results). Manual
  backup export triggers a client refresh so the backup summary updates.

### Database, scripts and docs

- Same PostgreSQL database and schema; no migration needed.
- Move `starter-next-ts/database/` → `backend/database/` and
  `starter-next-ts/scripts/` (DB scripts) → `backend/scripts/`; move DB-related
  READMEs (`DATABASE_README.md`, `DB_REMAINING_FIXES_README.md`) to `backend/` and
  fix path references.
- Copy DB env values to `backend/.env` (+ `.env.example`). Remove DB variables
  from frontend `.env`; frontend only needs `API_INTERNAL_URL` (plus existing
  public UI env vars that are still used).
- Move `tests/backup-legacy-adapter.test.mts` to `backend/tests/` alongside the
  adapter (update its import path) and add a backend `test` script; it uses
  `node:test` / `node:assert` and can run with Node's
  `--experimental-strip-types --test` like the current frontend script (or be
  adapted to `bun:test`). Keep `tests/report-metrics.test.mts` in the frontend
  (pure UI metrics tests).

### Frontend changes

- Delete `src/app/api/**` (all 8 route files), `src/lib/db.ts`, `src/lib/auth.ts`,
  `src/sections/maintenance-control/actions.ts`, `server-data.ts`,
  `backup-service.ts`, `backup-legacy-adapter.ts`. Keep frontend-needed auth types
  (`McUser`, `McRole`, `AuthUserPayload`) in a frontend-only module.
- Add `src/lib/api-client.ts` (browser) and `src/lib/api-server.ts` (server) with
  shared error handling: parse JSON, on non-2xx throw `Error(message)` using the
  `message` field.
- Add wrapper modules (`api-client.ts` / `api-server.ts` under maintenance-control)
  exposing the **same function names and signatures** as the current actions /
  server-data queries where practical, so view/component call sites change only
  their import path. Client components keep their existing local-state updates;
  add `router.refresh()` where `revalidatePath` was relied on.
- Update `dashboard/layout.tsx` auth check to call backend `/api/auth/me` via
  `api-server` and redirect on 401 (preserve `CONFIG.auth.skip`). Update
  `overview/page.tsx` db check to use the backend `db-status` endpoint.
- SSR failure handling: because `dashboard/layout.tsx` and the page render in
  parallel, `api-server` itself reacts to a 401 by calling Next's `redirect()` to
  the sign-in route (using existing `paths`), so an expired session never surfaces
  as an error boundary. Other non-2xx/backend-down errors throw (same as DB errors
  do today); pages with existing `.catch()` fallbacks (e.g. `overview`) keep them.
- `CONFIG.auth.skip` is `false` in this app and is not supported as an auth bypass
  after separation: there is no backend bypass for sessions. The layout's existing
  skip check may remain, but data endpoints still require a valid session.
- Move types currently exported from `server-data.ts` (`SettingsAsset`,
  `SettingsPmPlan`, `AuditLogItem`, `BackupSummary`, `StockReportData`,
  `IntelligenceData`, `BranchIssueInitialData`, etc.) into
  `src/sections/maintenance-control/types.ts` so views/API wrappers share them.
- Remove `pg` and `@types/pg` from frontend `package.json`; keep `zod` for forms.
- Add rewrites in `next.config.ts` for `/api/:path*` and `/uploads/:path*` to
  `process.env.API_INTERNAL_URL ?? 'http://localhost:3001'`.

### Backend stack and docs

- `backend/package.json`: `elysia`, `@elysiajs/static`, `pg`; dev:
  `typescript`, `@types/pg`, Bun types. Scripts: `dev` (watch), `start`,
  `typecheck`.
- No CORS middleware needed (single origin through Next proxy); do not enable
  wildcard CORS.
- `backend/README.md`: purpose, env setup, run commands (`bun install`,
  `bun run dev`, port 3001), DB/schema notes, uploads storage, full endpoint
  table with auth/role requirements. Root/frontend README: how to run both apps.

## Verification

- Backend: typecheck passes; server starts; smoke-test sign-in/me/sign-out with a
  cookie jar, key GET endpoints, and file upload/serving.
- Frontend: `tsc --noEmit`, lint and `npm run build` pass; dev server runs with
  backend up.
- Manual checks:
  - sign-in/out, protected dashboard redirect, presence heartbeat/offline;
  - all 14 maintenance-control pages load SSR data from the backend;
  - mutations work for tickets, members, spare parts/stock, material requests,
    settings, notifications, reports, backup/NAS tokens;
  - photo upload works and both new and pre-existing `/uploads/...` URLs resolve
    through the Next origin;
  - manual backup export downloads JSON and updates the summary; NAS backup works
    through the existing Next URL with a token; db-status works.
- Grep checks: no imports of `pg`, `src/lib/db`, `src/lib/auth`, `actions.ts` or
  `server-data.ts` remain in frontend app code.

## Left to builder

- Exact route paths/method names within the domain convention, documented in
  README and mirrored in the frontend API layer.
- File-by-file extraction of the 3,352-line `actions.ts` and 1,228-line
  `server-data.ts` into services/routes without changing logic.
- Splitting frontend-only types/formatters from server-only code.
- Per-handler HTTP status/error-shape edge cases.
- README/dev-doc wording and `.gitignore` details.
