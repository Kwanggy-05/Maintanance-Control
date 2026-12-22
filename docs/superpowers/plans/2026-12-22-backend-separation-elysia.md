# Backend Separation (ElysiaJS + PostgreSQL) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extract the backend (API, auth/session, PostgreSQL access, business logic, backups, uploads) out of the Next.js app into a standalone ElysiaJS backend in a sibling `backend/` folder, with no change in user-facing behavior.

**Architecture:** `backend/` (Bun + Elysia + `pg`) owns all routes/services/DB/auth/uploads. `starter-next-ts/` becomes UI-only and talks to the backend through Next.js rewrites (`/api/*`, `/uploads/*`) for browser calls and `API_INTERNAL_URL` + forwarded cookie for server components. Same PostgreSQL database/schema; no migration.

**Tech Stack:** Bun 1.4.3, Elysia, `@elysiajs/static`, PostgreSQL via `pg`, Next.js 16 (frontend, unchanged), TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-22-backend-separation-elysia-design.md`

## Global Constraints

- Backend runtime is Bun; frontend stays on Node/npm/yarn. Backend port `3001` (`PORT` env, default 3001); frontend port `8084`.
- Same PostgreSQL database and schema; backend owns DB env vars (`DATABASE_URL` or `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USER`/`DB_PASSWORD`).
- Auth cookie: `mc_session`, `httpOnly`, `sameSite: 'lax'`, `secure: process.env.NODE_ENV === 'production'`, `path: '/'`, maxAge/expiry `SESSION_TTL_SECONDS` (7 days), scrypt password hashing, `user_sessions` table — copied unchanged.
- `ActionResult`-style action endpoints keep HTTP 200 with `{ ok: true, ... }` or `{ ok: false, error }`; missing session/role inside those actions keeps returning HTTP 200 `{ ok: false, error: 'กรุณาเข้าสู่ระบบ' | 'ไม่มีสิทธิ์ดำเนินการนี้' | ... }` (never 401/403). HTTP 401/403 is used only on `/api/auth/me`, `/api/auth/heartbeat`, read/guard endpoints, backup export (401/403), and NAS backup (401).
- All JSON shapes, Thai messages, field names and status codes of non-`ActionResult` behavior are copied verbatim from the current code. Do not "improve" logic while moving it.
- Services that used `await requireActor(required)` now take `user: McUser | null` as their first parameter and call synchronous `requireActor(user, required)`.
- No `next/cache`, `next/headers`, `next/server`, `revalidatePath`, `'use server'`, or `process.cwd()/public/uploads` in backend code.
- Browser fetches stay relative (`/api/...`, `/uploads/...`) through Next rewrites; no CORS middleware in backend.
- `GET /api/maintenance-control/db-status` stays public (unauthenticated), matching current behavior.
- Remove `revalidatePath` from backend; in the frontend add `router.refresh()` after successful mutations in the views that relied on it (rule in Task 10).
- Repo root has unrelated untracked/modified user files. Stage and commit **only** the files named in each task.

## Review Focus

Inputs/failure modes the spec implies but no automated test covers; each is pinned to a verification step in the owning task:

1. Unauthenticated/expired session during 15-second presence polling (`fetchMemberPresence`, notification handlers): `apiFetch` must return HTTP 200 `{ ok: false, error }` without throwing (Task 9 unit test + Task 6 `bun:test` route check).
2. Expired session while rendering a protected SSR page (layout and page render in parallel): `api-server` must redirect to `/auth/jwt/sign-in` on 401 instead of throwing into an error boundary (Task 10 curl check on a protected page with no/expired cookie).
3. Pre-existing uploaded files: old DB `file_path` values (`/uploads/...`) must still resolve after moving `public/uploads` to `backend/uploads` and proxying `/uploads/*` (Task 11 curl check of an existing file through the Next origin).
4. Photos via `multipart/form-data` (up to 10 MB) through the Next rewrite proxy to Elysia (Task 10 curl/UI upload check, file URL loads).
5. NAS auto-pull keeps exact URL `/api/maintenance-control/nas/backup`, `Authorization: Bearer` / `x-nas-token` auth and attachment headers while reached through the Next rewrite (Task 4 curl check + Task 11 re-check).

## API Contract (route table)

All routes live in the backend and are mirrored 1:1 by the frontend wrappers. `U` = requires valid session; `R(roles)` = needs one of those roles inside the service via `requireActor` (still HTTP 200 `ActionResult` on failure).

**Auth**
| Method | Path | Body | Service / behavior | Frontend wrapper |
|---|---|---|---|---|
| POST | `/api/auth/sign-in` | `{ employeeCode?, email?, password }` | copied sign-in route; sets cookie; 200 `{ok:true,user}` / 400 / 401 / 403 | existing `fetch('/api/auth/sign-in')` (no wrapper change) |
| POST | `/api/auth/sign-out` | — | copied sign-out route; clears cookie | existing `fetch('/api/auth/sign-out')` |
| GET | `/api/auth/me` | — | `{user}` / 401 `{message:'Unauthenticated'}` | `getCurrentUserServer()` / `fetchCurrentUser()` |
| POST | `/api/auth/heartbeat` | — | `{ok:true}` / 401 `{ok:false}` | existing component fetch (no change) |
| POST | `/api/auth/offline` | — | `{ok:true}` | existing component fetch (no change) |

**Tickets**
| Method | Path | Body | Service (copied from `actions.ts` unless noted) | Client wrapper name |
|---|---|---|---|---|
| GET | `/api/tickets` | — | `getTickets` (from `server-data.ts`) | `getTickets` (server) |
| GET | `/api/tickets/form-options` | — | `getTicketFormOptions` (returns empty arrays on failure as today) | `getTicketFormOptions` |
| POST | `/api/tickets` | multipart `FormData` | `createTicket` | `createTicket(formData)` |
| PATCH | `/api/tickets/:ticketNo/status` | `{ status }` | `updateTicketStatus` | `updateTicketStatus(ticketNo, status)` |
| PATCH | `/api/tickets/:ticketNo/details` | body = `UpdateTicketDetailsPayload` | `updateTicketDetails` | `updateTicketDetails(ticketNo, payload)` |
| POST | `/api/tickets/:ticketNo/accept` | — | `acceptTicket` | `acceptTicket(ticketNo)` |
| POST | `/api/tickets/:ticketNo/assign` | `{ technicianId, urgency }` | `assignTicket` | `assignTicket(ticketNo, technicianId, urgency)` |
| POST | `/api/tickets/:ticketNo/cancel` | `{ reason }` | `cancelTicket` | `cancelTicket(ticketNo, reason)` |
| PUT | `/api/tickets/:ticketNo/expenses` | `{ items }` | `saveTicketExpenses` | `saveTicketExpenses(ticketNo, items)` |
| POST | `/api/tickets/:ticketNo/repair-logs` | `{ detail }` | `addRepairDetailLog` | `addRepairDetailLog(ticketNo, detail)` |
| PUT | `/api/tickets/:ticketNo/repair-team` | `{ workingWith, serviceReceiver }` | `saveRepairTeam` | `saveRepairTeam(ticketNo, workingWith, serviceReceiver)` |
| PUT | `/api/tickets/:ticketNo/vendor` | body = `VendorDetailsPayload` | `saveVendorDetails` | `saveVendorDetails(ticketNo, payload)` |
| PUT | `/api/tickets/:ticketNo/replacement` | body = `ReplacementDetailsPayload` | `saveReplacementDetails` | `saveReplacementDetails(ticketNo, payload)` |
| POST | `/api/tickets/:ticketNo/submit-repair` | multipart (optional files) | `submitRepairToReporter` | `submitRepairToReporter(ticketNo, formData?)` |
| POST | `/api/tickets/:ticketNo/inspection` | multipart | `submitReporterInspection` | `submitReporterInspection(ticketNo, formData)` |

**Members**
| Method | Path | Body | Service | Wrapper |
|---|---|---|---|---|
| GET | `/api/members` | — | `getMembers` (server-data) | `getMembers` (server) |
| GET | `/api/members/sections` | — | `getMemberSections` (server-data) | `getMemberSections` (server) |
| POST | `/api/members` | body = `MemberFormInput` | `createMember` | `createMember(payload)` |
| PATCH | `/api/members/:userId` | body = `MemberFormInput` | `updateMember` | `updateMember(userId, payload)` |
| PATCH | `/api/members/:userId/role` | `{ role, value }` | `updateMemberRole` | `updateMemberRole(userId, role, value)` |
| PATCH | `/api/members/:userId/status` | `{ status }` | `updateMemberAccountStatus` | `updateMemberAccountStatus(userId, status)` |
| POST | `/api/members/:userId/reset-password` | `{ newPassword? }` | `resetMemberPassword` | `resetMemberPassword(userId, newPassword?)` |
| POST | `/api/members/refresh-online` | — | `refreshOnlineStatuses` | `refreshOnlineStatuses()` |
| POST | `/api/members/presence` | — | `fetchMemberPresence` | `fetchMemberPresence()` |

**Material requests**
| Method | Path | Body | Service | Wrapper |
|---|---|---|---|---|
| GET | `/api/material-requests` | — | `getMaterialRequests` (server-data) | `getMaterialRequests` (server) |
| POST | `/api/material-requests` | body = current action payload | `createMaterialRequest` | `createMaterialRequest(payload)` |
| POST | `/api/material-requests/:requestNo/approve` | — | `approveMaterialRequest` | `approveMaterialRequest(requestNo)` |
| POST | `/api/material-requests/:requestNo/issue` | — | `issueMaterialRequest` | `issueMaterialRequest(requestNo)` |
| POST | `/api/material-requests/:requestNo/reject` | `{ reason? }` | `rejectMaterialRequest` | `rejectMaterialRequest(requestNo, reason?)` |

**Inventory / stock**
| Method | Path | Body | Service | Wrapper |
|---|---|---|---|---|
| GET | `/api/spare-parts` | — | `getSpareParts` (server-data) | `getSpareParts` (server) |
| GET | `/api/stock-movements` | — | `getStockMovements` (server-data) | `getStockMovements` (server) |
| GET | `/api/branch-issue` | — | `getBranchIssueInitialData` (server-data) | `getBranchIssueInitialData` (server) |
| POST | `/api/reports/stock` | body = `StockReportFilters` | `getStockReport` (requires user; 401 `{message:'กรุณาเข้าสู่ระบบ'}` if none; thrown `Error(message)` becomes non-2xx `{message}`) | `fetchStockReport(filters)` |
| POST | `/api/spare-parts` | body = current create payload | `createSparePart` | `createSparePart(payload)` |
| POST | `/api/stock/receive-barcode` | `{ barcode }` | `receiveStockByBarcode` | `receiveStockByBarcode(barcode)` |
| POST | `/api/stock/receive-batch` | `{ barcode, qty, refDoc? }` | `receiveStockBatch` | `receiveStockBatch(payload)` |
| POST | `/api/stock/transfers` | multipart `FormData` | `createStockTransfer` | `createStockTransfer(formData)` |
| POST | `/api/stock/returns` | multipart `FormData` | `createStockReturn` | `createStockReturn(formData)` |

**Settings / intelligence**
| Method | Path | Body | Service | Wrapper |
|---|---|---|---|---|
| GET | `/api/master-data` | — | `getMasterData` (server-data) | `getMasterData` (server) |
| GET | `/api/assets` | — | `getAssetsForSettings` (server-data) | `getAssetsForSettings` (server) |
| GET | `/api/pm-plans` | — | `getPmPlans` (server-data) | `getPmPlans` (server) |
| GET | `/api/audit-logs` | — | `getAuditLogs` (server-data) | `getAuditLogs` (server) |
| GET | `/api/intelligence` | — | `getIntelligenceData` (server-data) | `getIntelligenceData` (server) |
| GET | `/api/settings/app?key=&fallback=` | query strings (`fallback` is URL-encoded JSON) | `getAppSetting(key, decodedFallback)`; invalid fallback → 400 | `getAppSetting(key, fallback)` (server) |
| POST | `/api/master-data` | body = current payload | `createMasterData` | `createMasterData(payload)` |
| POST | `/api/assets` | body = current payload | `createAsset` | `createAsset(payload)` |
| POST | `/api/pm-plans` | body = current payload | `createPmPlan` | `createPmPlan(payload)` |
| POST | `/api/pm-plans/generate-due` | — | `generateDuePmTickets` | `generateDuePmTickets()` |
| PUT | `/api/settings/manpower` | `{ techCount, asrsCount }` | `saveManpowerSettings` | `saveManpowerSettings(payload)` |
| POST | `/api/reports/line-snapshot` | body = current payload | `saveLineReportSnapshot` | `saveLineReportSnapshot(payload)` |

**Notifications**
| Method | Path | Body | Service | Wrapper |
|---|---|---|---|---|
| GET | `/api/notifications` | — | `getMyNotifications` (returns `[]` when no user, as today) | `getMyNotifications()` |
| POST | `/api/notifications/:notificationId/read` | — | `markNotificationRead` | `markNotificationRead(notificationId)` |
| POST | `/api/notifications/read-all` | — | `markAllNotificationsRead` | `markAllNotificationsRead()` |

**Backup / NAS / health**
| Method | Path | Body | Behavior |
|---|---|---|---|
| GET | `/api/maintenance-control/backup/export` | — | U + admin; attachment JSON with existing headers |
| GET | `/api/maintenance-control/nas/backup` | — | NAS token (`Authorization: Bearer` or `x-nas-token`); attachment JSON |
| GET | `/api/backup/summary` | — | `getBackupSummary` (server wrapper) |
| GET | `/api/nas-tokens` | — | `getNasTokens` (server wrapper) |
| POST | `/api/nas-tokens` | `{ name }` | `createNasToken(name)` |
| DELETE | `/api/nas-tokens/:tokenId` | — | `revokeNasToken(tokenId)` |
| POST | `/api/nas-tokens/refresh` | — | `refreshNasTokens()` |
| GET | `/api/maintenance-control/db-status` | — | public `{ connected }` |

Read endpoints (`GET` except the noted ones) return 401 `{ message: 'Unauthenticated' }` when there is no session (except `/api/maintenance-control/db-status` and NAS backup token route). Auth guards read the `mc_session` cookie from the request.

## File Structure

Backend (new, `backend/`):
- `package.json`, `tsconfig.json`, `.env.example`, `.gitignore`, `README.md`, `bun.lock`
- `src/index.ts` — app boot, cookie→user derive, static uploads, route registration, listen.
- `src/env.ts` — env reader (`PORT`, DB vars).
- `src/db.ts` — copy of `starter-next-ts/src/lib/db.ts`.
- `src/types.ts` — backend DTO types copied from frontend `mock-data.ts`, `server-data.ts`, `actions.ts`, `theme.ts` (`TicketStatus`).
- `src/auth.ts` — auth/session logic without `next/headers`; request cookie parsing; `getCurrentUser(request)`.
- `src/services/helpers.ts` — `ActionResult`, `requireActor(user, required)`, `errText`, `audit`, Bangkok date/doc-number helpers, `parseLocalDateTime`, image validation/save to `backend/uploads`, FormData helpers.
- `src/lib/branches.ts`, `src/lib/spare-part-pricing.ts`, `src/lib/format.ts` — copies of pure helpers (`format.ts` = formatters from `server-data.ts`).
- `src/services/backup.ts`, `src/services/backup-legacy-adapter.ts` — backup + NAS token actions/reads.
- `src/services/tickets.ts`, `members.ts`, `materials.ts`, `inventory.ts`, `settings.ts`, `notifications.ts` — domain services/queries.
- `src/routes/auth.ts`, `health.ts`, `backup.ts`, `tickets.ts`, `members.ts`, `materials.ts`, `inventory.ts`, `settings.ts`, `notifications.ts` — Elysia route modules.
- `tests/auth.test.mts`, `tests/backup-legacy-adapter.test.mts` — bun tests.

Frontend (modified, `starter-next-ts/`):
- Create `src/lib/api-client.ts`, `src/lib/api-server.ts`
- Create `src/sections/maintenance-control/types.ts`, `api-client.ts`, `api-server.ts`
- Modify `next.config.ts`, `src/app/dashboard/layout.tsx`, `src/app/dashboard/maintenance-control/overview/page.tsx`, 14 pages importing `server-data`, 10 views/components importing `actions` or `server-data` types
- Delete `src/app/api/**`, `src/lib/db.ts`, `src/lib/auth.ts`, `src/sections/maintenance-control/actions.ts`, `server-data.ts`, `backup-service.ts`, `backup-legacy-adapter.ts`, `tests/backup-legacy-adapter.test.mts`
- Modify `package.json` (remove `pg`, `@types/pg`)
- Create `tests/api-client.test.mts`
- Moved out: `public/uploads/**`, `database/`, `scripts/`, `DATABASE_README.md`, `DB_REMAINING_FIXES_README.md`

---

### Task 1: Scaffold backend (Bun + Elysia + DB + db-status + static uploads)

**Files:**
- Create: `backend/package.json`, `backend/tsconfig.json`, `backend/.env.example`, `backend/.gitignore`, `backend/src/env.ts`, `backend/src/db.ts`, `backend/src/routes/health.ts`, `backend/src/index.ts`

**Interfaces:**
- Consumes: `starter-next-ts/src/lib/db.ts` (copy verbatim).
- Produces: `env` object (`PORT: number`, `DATABASE_URL`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`), `db.ts` exports `pool` (default), `query`, `checkDatabaseConnection`, `withTransaction`; `index.ts` exports `app` (Elysia instance) and calls `app.listen(env.PORT)` only when run directly (`import.meta.main`).

- [ ] **Step 1: Create backend project files**

`backend/package.json`: `"type": "module"`, scripts `"dev": "bun --watch src/index.ts"`, `"start": "bun src/index.ts"`, `"typecheck": "tsc --noEmit"`, `"test": "bun test"`; dependencies `elysia`, `@elysiajs/static`, `pg`; devDependencies `typescript`, `@types/pg`, `@types/bun` (install with `bun add` / `bun add -d` inside `backend/` so `bun.lock` is generated).

`backend/tsconfig.json`: strict TypeScript, `moduleResolution: "bundler"`, `types: ["bun-types"]`, `noEmit: true`, include `src`, `tests`.

`backend/.gitignore`: `node_modules`, `.env`, `uploads/`, `*.tsbuildinfo`.

`backend/.env.example`: `PORT=3001`, `DATABASE_URL=`, `DB_HOST=`, `DB_PORT=5432`, `DB_NAME=`, `DB_USER=`, `DB_PASSWORD=`.

- [ ] **Step 2: Implement DB and health route**

`src/db.ts`: exact copy of `starter-next-ts/src/lib/db.ts` (Pool with same env vars, `query`, `checkDatabaseConnection`, `withTransaction`).

`src/env.ts`: read `process.env` (optionally Bun auto-loads `.env`; document that `backend/.env` is used).

`src/routes/health.ts`: Elysia plugin with `GET /api/maintenance-control/db-status` returning `{ connected }` (public, no auth).

`src/index.ts`: create `Elysia()`, ensure `uploads` dir exists (`mkdirSync(..., { recursive: true })`), serve static files from `uploads` under `/uploads` using `@elysiajs/static`, register health route, `listen(env.PORT)` behind `if (import.meta.main)`.

- [ ] **Step 3: Verify**

Run in `backend/`: `bun install`, `bun run typecheck` (PASS). Create `backend/.env` with the DB values copied from `starter-next-ts/.env` + `PORT=3001` (not committed). Start `bun run dev` in background and `curl http://localhost:3001/api/maintenance-control/db-status`; expect `{"connected":true}` (if DB is unreachable, report it — do not fake it). Stop server.

- [ ] **Step 4: Commit**

```bash
git add backend/package.json backend/tsconfig.json backend/.env.example backend/.gitignore backend/src/env.ts backend/src/db.ts backend/src/routes/health.ts backend/src/index.ts backend/bun.lock
git commit -m "feat(backend): scaffold Elysia app with DB and health route"
```

---

### Task 2: Auth core and auth routes

**Files:**
- Create: `backend/src/types.ts`, `backend/src/auth.ts`, `backend/src/routes/auth.ts`, `backend/tests/auth.test.mts`
- Modify: `backend/src/index.ts`

**Interfaces:**
- Consumes: `db.ts` `query`.
- Produces: `types.ts` exports `McUser`, `McRole`, `AuthUserPayload`; `auth.ts` exports `SESSION_COOKIE`, `SESSION_TTL_SECONDS`, `parseCookie(header: string | null, name: string): string | null`, `hashPassword`, `verifyPassword`, `generateTempPassword`, `hashSessionToken`, `createSession(userId, meta)`, `revokeSessionByToken(token)`, `getCurrentUser(request: Request): Promise<McUser | null>`, `roleLabelFor`, `toAuthUserPayload`. `index.ts` derives `{ user: McUser | null }` globally from the request cookie using `getCurrentUser(request)`.

- [ ] **Step 1: Write failing unit tests** in `backend/tests/auth.test.mts` using `import { test, expect } from 'bun:test'` (or `node:assert/strict` assertions):
  - `verifyPassword('secret', hashPassword('secret')) === true`, wrong password `false`, `verifyPassword('x', '!disabled') === false`.
  - `generateTempPassword()` matches `/^Mc-[0-9a-f]{12}$/`.
  - `parseCookie('a=1; mc_session=abc123; b=2', 'mc_session') === 'abc123'`; `parseCookie(null, 'mc_session') === null`; `parseCookie('other=1', 'mc_session') === null`.

- [ ] **Step 2: Run tests, expect failure (modules missing)**

Run: `cd backend && bun test tests/auth.test.mts` → FAIL.

- [ ] **Step 3: Implement auth core and routes**

`src/auth.ts`: copy logic from `starter-next-ts/src/lib/auth.ts`; delete `next/headers` + `cookies()` usage and `clearSessionCookie`; add `parseCookie` (split on `;`, trim, decode name match) and `getCurrentUser(request)` using `parseCookie(request.headers.get('cookie'), SESSION_COOKIE)` with the exact same SQL/row mapping. Keep `SESSION_COOKIE = 'mc_session'` and `SESSION_TTL_SECONDS = 60 * 60 * 24 * 7`.

`src/routes/auth.ts`: copy the 5 current route files (`starter-next-ts/src/app/api/auth/*/route.ts`) preserving every query, audit insert, Thai message, status code and header/cookie attribute:
- `POST /api/auth/sign-in` — JSON body tolerant of `employeeCode` or `email`; sets cookie on success.
- `POST /api/auth/sign-out` — revokes session, updates online status/audit log, clears cookie (`maxAge: 0`).
- `GET /api/auth/me` — `{ user: toAuthUserPayload(user) }` / 401 `{ message: 'Unauthenticated' }`.
- `POST /api/auth/heartbeat` — 401 `{ ok: false }` without/with invalid token; 200 `{ ok: true }`.
- `POST /api/auth/offline` — always 200 `{ ok: true }`.
For request IP/user-agent use `request.headers.get(...)`; for setting/clearing cookies use Elysia's cookie context (or an explicit `Set-Cookie` response header) with the exact attributes listed in Global Constraints.

Register the auth routes and the global cookie→user derive in `src/index.ts`.

- [ ] **Step 4: Verify**

`bun test tests/auth.test.mts` PASS; `bun run typecheck` PASS. Start server; `curl -i -X POST http://localhost:3001/api/auth/sign-in -H "Content-Type: application/json" -d '{"employeeCode":"nope","password":"nope"}'` → 401 with Thai message; `curl -i http://localhost:3001/api/auth/me` → 401. Stop server.

- [ ] **Step 5: Commit**

```bash
git add backend/src/types.ts backend/src/auth.ts backend/src/routes/auth.ts backend/src/index.ts backend/tests/auth.test.mts
git commit -m "feat(backend): add auth core and auth routes"
```

---

### Task 3: Shared service helpers, uploads, helper/lib copies, domain types

**Files:**
- Create: `backend/src/services/helpers.ts`, `backend/src/lib/branches.ts`, `backend/src/lib/spare-part-pricing.ts`, `backend/src/lib/format.ts`
- Modify: `backend/src/types.ts`

**Interfaces:**
- Produces from `helpers.ts`:
  - `type ActionResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string }`
  - `requireActor(user: McUser | null, required: McRole[] = []): { user: McUser } | { error: string }` (synchronous; exact Thai messages `'กรุณาเข้าสู่ระบบ'` / `'ไม่มีสิทธิ์ดำเนินการนี้'`)
  - `errText(err: unknown, fallback: string): string`
  - `audit(client: PoolClient | null, actor: McUser, action: string, entityType: string | null, entityId: string | number | null, detail?: unknown)`
  - `bangkokDateParts()`, `bangkokDateStamp()`, `nextTicketNo(client)`, `nextMaterialRequestNo(client)`, `nextTransferDocNo(client, prefixCode)`, `nextStockReceiveRef(client)`, `nextReturnDocNo(client, prefixCode)`, `parseLocalDateTime(value: string)`
  - `validateImageFile(file)`, `fileCapturedAt(file)`, `saveImageFile(file: File, folder: string)` writing into `process.env.UPLOAD_DIR ?? path.join(process.cwd(), 'uploads')` and still returning `filePath: '/uploads/<folder>/<name>'`
  - `isFileEntry(value): value is File`, `formFiles(formData, key)`, `formFile(formData, key)`, `formString(formData, key)`
- `types.ts` additionally exports all domain types copied from `starter-next-ts/src/sections/maintenance-control/{mock-data,server-data,actions}.ts` and `TicketStatus` from `theme.ts` (builder copies every type declaration needed by the services; no UI/React imports).

- [ ] **Step 1: Copy helper/lib blocks**

Copy `branches.ts` and `spare-part-pricing.ts` verbatim from `starter-next-ts/src/sections/maintenance-control/`. Create `src/lib/format.ts` with `formatBuddhistFull`, `formatBuddhistShort`, `formatBuddhistMinutes`, `formatDurationText` copied from `server-data.ts` (with `dateParts` helper). Create `src/services/helpers.ts` from the corresponding blocks in `actions.ts` (lines ~136–440: constants for uploads, `requireActor`, `errText`, `audit`, date/doc-number helpers, `parseLocalDateTime`, image upload helpers, FormData helpers). Adaptations only: `requireActor` signature becomes synchronous `(user, required)`; `saveImageFile` root as specified; **omit** `revalidateTickets`, `revalidateStock`, `revalidateSettings` and their `revalidatePath` imports.

- [ ] **Step 2: Extend `backend/src/types.ts`**

Copy needed type declarations from frontend `mock-data.ts` (e.g. `RepairTicket`, `TicketPhoto`, `NasTokenItem`, `MemberAccount`, `SparePartItem`, `StockMovement`, `MasterDataItem`, `MachineReliability`, `MaterialRequestItem`, etc.), `server-data.ts` (`SettingsAsset`, `SettingsPmPlan`, `AuditLogItem`, `BackupSummary`, `NotificationItem`, `IntelligenceSummary`, `IntelligenceData`, `StockReportData`, `StockReportFilters`, `BranchIssueInitialData`, `MemberSectionOption`), `actions.ts` (`TicketFormOptions`, `UpdateTicketDetailsPayload`, `TicketExpenseType`, `TicketExpenseInput`, `VendorDetailsPayload`, `ReplacementDetailsPayload`, `MemberFormInput`), and `TicketStatus` from `theme.ts`.

- [ ] **Step 3: Verify and commit**

`bun run typecheck` PASS; grep `revalidatePath|next/headers|next/cache` in `backend/src` returns nothing.

```bash
git add backend/src/services/helpers.ts backend/src/lib/branches.ts backend/src/lib/spare-part-pricing.ts backend/src/lib/format.ts backend/src/types.ts
git commit -m "feat(backend): add shared service helpers, uploads storage, and domain types"
```

---

### Task 4: Backup service, legacy adapter, backup/NAS routes

**Files:**
- Create: `backend/src/services/backup.ts`, `backend/src/services/backup-legacy-adapter.ts`, `backend/src/routes/backup.ts`, `backend/tests/backup-legacy-adapter.test.mts`
- Delete: `starter-next-ts/tests/backup-legacy-adapter.test.mts`
- Modify: `backend/src/index.ts`

**Interfaces:**
- Produces from `services/backup.ts`: `BACKUP_TABLES`, `createBackup(opts)`, `getNasTokens(): Promise<NasTokenItem[]>`, `getBackupSummary(): Promise<BackupSummary>`, `createNasToken(user, name)`, `revokeNasToken(user, tokenId)`, `refreshNasTokens(user)` (last three with `user` as first param and `requireActor(user, ['admin'])`).
- Routes as in the Backup/NAS/health table.

- [ ] **Step 1: Move the adapter test and make it fail**

Move `starter-next-ts/tests/backup-legacy-adapter.test.mts` → `backend/tests/backup-legacy-adapter.test.mts`; change the test import to `import { test } from 'bun:test'` (keep `node:assert/strict`) and the adapter import to `../src/services/backup-legacy-adapter.ts`; delete the frontend copy. Run `bun test tests/backup-legacy-adapter.test.mts` → FAIL (module missing).

- [ ] **Step 2: Implement service and routes**

Copy `backup-legacy-adapter.ts` verbatim. Copy `backup-service.ts` → `services/backup.ts` (import `query` from `../db`, adapter from `./backup-legacy-adapter`). Copy `getNasTokens` and `getBackupSummary` query logic from `server-data.ts` (use `query` + `formatBuddhist*` from `../lib/format`). Copy NAS-token actions `createNasToken`, `revokeNasToken`, `refreshNasTokens` from `actions.ts` with `user: McUser | null` first parameter, sync `requireActor(user, ['admin'])`, and `revalidatePath` removed.

`routes/backup.ts`:
- `GET /api/maintenance-control/backup/export` — current route logic with `user` from derive; 401 `{message:'กรุณาเข้าสู่ระบบ'}` if none, 403 `{message:'ไม่มีสิทธิ์สำรองข้อมูล'}` if not admin; same response headers (`Content-Type`, `Content-Disposition`, `Cache-Control: no-store`, `X-Backup-Run-Id`), no `revalidatePath`.
- `GET /api/maintenance-control/nas/backup` — current NAS route logic (Bearer / `x-nas-token` token hash lookup, `nas_tokens` last_used update, `createBackup` auto_pull, same status/headers, no `revalidatePath`).
- `GET /api/nas-tokens` (U), `POST /api/nas-tokens` body `{ name }`, `DELETE /api/nas-tokens/:tokenId`, `POST /api/nas-tokens/refresh`, `GET /api/backup/summary` (U).

Register in `index.ts`.

- [ ] **Step 3: Verify**

`bun test tests/backup-legacy-adapter.test.mts` PASS; `bun run typecheck` PASS. Server: `curl -i http://localhost:3001/api/maintenance-control/backup/export` → 401; `curl -i http://localhost:3001/api/maintenance-control/nas/backup` → 401 `{message:'Missing NAS token'}`; authenticated `GET /api/nas-tokens` → 200 array.

- [ ] **Step 4: Commit**

```bash
git add backend/src/services/backup.ts backend/src/services/backup-legacy-adapter.ts backend/src/routes/backup.ts backend/src/index.ts backend/tests/backup-legacy-adapter.test.mts starter-next-ts/tests/backup-legacy-adapter.test.mts
git commit -m "feat(backend): move backup service, adapter test, and NAS routes"
```

---

### Task 5: Move read queries and read routes

**Files:**
- Create: `backend/src/services/tickets.ts`, `members.ts`, `materials.ts`, `inventory.ts`, `settings.ts`, `notifications.ts`
- Create: `backend/src/routes/tickets.ts`, `members.ts`, `materials.ts`, `inventory.ts`, `settings.ts`
- Modify: `backend/src/index.ts`

**Interfaces:**
- Produces (signatures identical to frontend `server-data.ts` functions): `tickets.ts` → `getTickets`; `members.ts` → `getMembers`, `getMemberSections`; `materials.ts` → `getMaterialRequests`; `inventory.ts` → `getSpareParts`, `getStockMovements`, `getStockReport`, `getBranchIssueInitialData`; `settings.ts` → `getMasterData`, `getAssetsForSettings`, `getPmPlans`, `getAuditLogs`, `getAppSetting<T>(key, fallback)`, `getIntelligenceData`; `notifications.ts` → `getNotificationsForUser(userId)` (internal helper).
- Read routes per the route table: `GET /api/tickets`, `/api/members`, `/api/members/sections`, `/api/material-requests`, `/api/spare-parts`, `/api/stock-movements`, `/api/branch-issue`, `/api/master-data`, `/api/assets`, `/api/pm-plans`, `/api/audit-logs`, `/api/intelligence`, `POST /api/reports/stock`, `GET /api/settings/app`.
- Guard rule for read routes: if `user` is null return 401 `{ message: 'Unauthenticated' }` (except `/api/settings/app` and `/api/reports/stock`: use 401 `{ message: 'กรุณาเข้าสู่ระบบ' }`). `POST /api/reports/stock` calls `getStockReport(body)`; thrown errors are caught and returned as non-2xx JSON `{ message }`.

- [ ] **Step 1: Copy query implementations**

Copy the query functions (and their private mappers/types) from `server-data.ts` into the domain service files listed above, replacing relative type imports with `../types`, `query` with `../db`, formatters with `../lib/format`, and `BACKUP_TABLES` import removed (not needed here). Do not copy `format*` helpers into services (they live in `lib/format.ts`). `getBranchIssueInitialData` may call `getStockReport` from the same service file.

- [ ] **Step 2: Implement read route modules**

Create the domain route modules with the GET/POST endpoints listed above; each route checks `user` per guard rule and returns the service result as JSON. For `GET /api/settings/app`, read `key` and `fallback` query params; parse `fallback` as JSON (400 `{ message: 'fallback ไม่ถูกต้อง' }` if invalid) and pass to `getAppSetting`. Register all route modules in `index.ts`.

- [ ] **Step 3: Verify**

`bun run typecheck` PASS; `bun test` PASS. Server: `curl -i http://localhost:3001/api/tickets` → 401 `{message:'Unauthenticated'}`. Sign in via `curl -c cookies.txt -X POST http://localhost:3001/api/auth/sign-in ...` using the demo account documented in `docs/superpowers/specs/2026-12-17-login-demo-account-design.md` (if DB has it), then `curl -b cookies.txt http://localhost:3001/api/tickets` → 200 JSON array; `POST /api/reports/stock` with `{}` → 200 JSON object.

- [ ] **Step 4: Commit**

```bash
git add backend/src/services/tickets.ts backend/src/services/members.ts backend/src/services/materials.ts backend/src/services/inventory.ts backend/src/services/settings.ts backend/src/services/notifications.ts backend/src/routes/tickets.ts backend/src/routes/members.ts backend/src/routes/materials.ts backend/src/routes/inventory.ts backend/src/routes/settings.ts backend/src/index.ts
git commit -m "feat(backend): move read queries and add read routes"
```

---

### Task 6: Ticket actions and routes

**Files:**
- Modify: `backend/src/services/tickets.ts`, `backend/src/routes/tickets.ts`, `backend/src/index.ts`

**Interfaces:**
- Produces from `services/tickets.ts` (first param `user: McUser | null` added to every function): `getTicketFormOptions`, `createTicket`, `updateTicketStatus`, `updateTicketDetails`, `acceptTicket`, `assignTicket`, `cancelTicket`, `saveTicketExpenses`, `addRepairDetailLog`, `saveRepairTeam`, `saveVendorDetails`, `saveReplacementDetails`, `submitRepairToReporter`, `submitReporterInspection`.
- Routes per the Tickets table; multipart routes parse `FormData` from the request body.

- [ ] **Step 1: Copy ticket actions**

Copy the 14 ticket actions from `starter-next-ts/src/sections/maintenance-control/actions.ts` into `services/tickets.ts` (with their payload types and local helpers such as status labels/transitions that are only used by tickets). Apply only these transformations:
  - prepend `user: McUser | null` to each exported function signature;
  - replace `const actor = await requireActor([...])` with `const actor = requireActor(user, [...])`;
  - delete every `revalidatePath(...)`, `revalidateTickets()`, `revalidateStock()`, `revalidateSettings()` call (and do not copy those helper functions);
  - replace `getCurrentUser()` direct calls (if any in these functions) with the `user` parameter;
  - fix imports to `../db`, `./helpers`, `../lib/format`, `../types`, `./settings`/`./inventory` if a read helper is called.
Keep all SQL, Thai messages, return shapes and audit calls identical.

- [ ] **Step 2: Implement ticket routes**

Add to `routes/tickets.ts` the endpoints from the Tickets table. JSON endpoints parse the body (`body` typed per route) and call the service with `user, ...args`. Multipart endpoints (`createTicket`, `submitRepairToReporter`, `submitReporterInspection`) read `await request.formData()` and forward the `FormData`; for `submitRepairToReporter` a missing/empty form is allowed if the current action allows `formData?: FormData` (forward `undefined` when no multipart body). Return the service result as JSON (HTTP 200 for `ActionResult`, even when `ok:false`). Register in `index.ts`.

- [ ] **Step 3: Verify**

`bun run typecheck` PASS; `bun test` PASS. Server checks:
- Unauth `POST /api/tickets/MT-0000/accept` → HTTP 200 `{"ok":false,"error":"กรุณาเข้าสู่ระบบ"}`.
- Unauth `GET /api/tickets/form-options` → 200 with empty arrays (same as current action behavior).
- Authenticated (cookie jar) `POST /api/tickets/MT-0000/accept` → 200 `{ok:false,error:...}` (not-found/permission path) without 500.
- Auth `GET /api/tickets/form-options` → 200 object with categories/zones/sections/assets/technicians arrays.

- [ ] **Step 4: Commit**

```bash
git add backend/src/services/tickets.ts backend/src/routes/tickets.ts backend/src/index.ts
git commit -m "feat(backend): move ticket actions and routes"
```

---

### Task 7: Member, material-request, notification actions and routes

**Files:**
- Modify: `backend/src/services/members.ts`, `backend/src/services/materials.ts`, `backend/src/services/notifications.ts`, `backend/src/routes/members.ts`, `backend/src/routes/materials.ts`, `backend/src/routes/notifications.ts` (create), `backend/src/index.ts`

**Interfaces:**
- `services/members.ts` adds (with `user: McUser | null` first param): `updateMemberRole`, `updateMemberAccountStatus`, `resetMemberPassword`, `createMember`, `updateMember`, `refreshOnlineStatuses`, `fetchMemberPresence`.
- `services/materials.ts` adds: `createMaterialRequest`, `approveMaterialRequest`, `issueMaterialRequest`, `rejectMaterialRequest`.
- `services/notifications.ts` adds: `getMyNotifications(user)`, `markNotificationRead(user, notificationId)`, `markAllNotificationsRead(user)`.
- Routes per the Members / Material requests / Notifications tables.

- [ ] **Step 1: Copy actions**

Copy the functions from `actions.ts` into the three service files (plus member form helpers/constants). Same four transformations as Task 6 (add `user` param, sync `requireActor(user, ...)`, remove `revalidatePath`, fix imports). `getMyNotifications` keeps returning `[]` when `user` is null; other notification functions use `requireActor(user)`. In `routes/notifications.ts`, `GET /api/notifications` returns `getMyNotifications(user)` (200 array, `[]` when no session, matching current action).

- [ ] **Step 2: Implement routes and register**

Add routes from the three tables (JSON bodies/params; `POST /api/members/refresh-online` and `/api/members/presence` take no body). Register notification route module in `index.ts`.

- [ ] **Step 3: Verify**

`bun run typecheck` PASS; `bun test` PASS. Server: unauth `PATCH /api/members/1/role` with `{"role":"admin","value":false}` → HTTP 200 `{"ok":false,"error":"กรุณาเข้าสู่ระบบ"}` (this is the Review Focus #1 shape check); unauth `GET /api/notifications` → 200 `[]`; unauth `PATCH /api/members/1` body `{}` → 200 `{"ok":false,...}`.

- [ ] **Step 4: Commit**

```bash
git add backend/src/services/members.ts backend/src/services/materials.ts backend/src/services/notifications.ts backend/src/routes/members.ts backend/src/routes/materials.ts backend/src/routes/notifications.ts backend/src/index.ts
git commit -m "feat(backend): move member, material-request, and notification actions"
```

---

### Task 8: Inventory and settings actions and routes

**Files:**
- Modify: `backend/src/services/inventory.ts`, `backend/src/services/settings.ts`, `backend/src/routes/inventory.ts`, `backend/src/routes/settings.ts`, `backend/src/index.ts`

**Interfaces:**
- `services/inventory.ts` adds (`user: McUser | null` first param): `receiveStockByBarcode`, `receiveStockBatch`, `createSparePart`, `createStockTransfer`, `createStockReturn`.
- `services/settings.ts` adds: `createMasterData`, `createAsset`, `createPmPlan`, `generateDuePmTickets`, `saveManpowerSettings`, `saveLineReportSnapshot`.
- Routes per the Inventory / Settings tables (multipart for `/api/stock/transfers` and `/api/stock/returns`).

- [ ] **Step 1: Copy actions**

Copy the remaining action functions from `actions.ts` into the inventory/settings service files with the same transformations (add `user` param, sync `requireActor(user, ...)`, remove `revalidatePath`, fix imports including `isKnownBranch`, `calculatePartCost`, `DEFAULT_STORAGE_LOCATION`, `getStockReport`/`getAppSetting`/`getNasTokens` as needed). Keep local doc-number/parser helpers in `inventory.ts` if only used there.

- [ ] **Step 2: Implement routes and register**

Implement the endpoints from the two tables; multipart routes forward `await request.formData()` to `createStockTransfer`/`createStockReturn`. Register all remaining route modules in `index.ts` so every row of the API contract route table is served.

- [ ] **Step 3: Verify**

`bun run typecheck` PASS; `bun test` PASS. Server: unauth `POST /api/spare-parts` body `{}` → 200 `{"ok":false,"error":"กรุณาเข้าสู่ระบบ"}`; unauth `POST /api/stock/transfers` (form data empty) → 200 `{"ok":false,...}`. Confirm all routes in the contract table are registered (list Elysia routes via `app.routes` or a quick curl of one endpoint per module).

- [ ] **Step 4: Commit**

```bash
git add backend/src/services/inventory.ts backend/src/services/settings.ts backend/src/routes/inventory.ts backend/src/routes/settings.ts backend/src/index.ts
git commit -m "feat(backend): move inventory and settings actions"
```

---

### Task 9: Frontend API plumbing (client/server fetch, wrappers, types, rewrites)

**Files:**
- Create: `starter-next-ts/src/lib/api-client.ts`, `starter-next-ts/src/lib/api-server.ts`, `starter-next-ts/src/sections/maintenance-control/types.ts`, `starter-next-ts/src/sections/maintenance-control/api-client.ts`, `starter-next-ts/src/sections/maintenance-control/api-server.ts`, `starter-next-ts/tests/api-client.test.mts`
- Modify: `starter-next-ts/next.config.ts`, `starter-next-ts/package.json` (add script `test:api-client`)

**Interfaces:**
- `src/lib/api-client.ts` (self-contained, no path-alias imports so it can be unit-tested):
  - `export async function apiFetch<T = unknown>(path: string, init?: RequestInit): Promise<T>` — calls `fetch(path, { credentials: 'same-origin', cache: 'no-store', ...init })`; if `init?.body` is not `FormData` and caller passed JSON, caller sets `Content-Type: application/json`; parses JSON; if `!res.ok` throws `new Error(data?.message || data?.error || ...)`; returns parsed body (HTTP 200 `{ok:false}` is returned, not thrown).
- `src/lib/api-server.ts`:
  - `export async function apiServerFetch<T = unknown>(path: string, init?: RequestInit): Promise<T>` — base URL `process.env.API_INTERNAL_URL ?? 'http://localhost:3001'`; forwards request cookie via `(await headers()).get('cookie')` in `cookie` header; `cache: 'no-store'`; on status 401 calls `redirect('/auth/jwt/sign-in')` (import from `next/navigation`; let NEXT_REDIRECT propagate); on other non-ok throws `Error(message)`; returns parsed JSON.
  - `export async function getCurrentUserServer(): Promise<McUser | null>` — fetch `/api/auth/me` with forwarded cookie; return `data.user` or `null` on 401 (no redirect).
- `src/sections/maintenance-control/api-client.ts` — wrapper functions with the exact names/signatures of every action imported by client components/views today; each maps to the route table using `apiFetch` (JSON body for object args, `FormData` forwarded as `body` without manually setting Content-Type).
- `src/sections/maintenance-control/api-server.ts` — wrappers with the same names/signatures as the `server-data.ts` queries used by pages: `getTickets`, `getMemberSections`, `getMembers`, `getSpareParts`, `getStockMovements`, `getMaterialRequests`, `getMasterData`, `getAssetsForSettings`, `getPmPlans`, `getAuditLogs`, `getNasTokens`, `getBackupSummary`, `getIntelligenceData`, `getStockReport`, `getBranchIssueInitialData`, `getAppSetting<T>(key, fallback)` (encode `fallback` as `encodeURIComponent(JSON.stringify(fallback))`), plus `getDbStatus(): Promise<{ connected: boolean }>`.
- `types.ts` — move/copy the types currently exported from `server-data.ts` (`SettingsAsset`, `SettingsPmPlan`, `AuditLogItem`, `BackupSummary`, `NotificationItem`, `IntelligenceSummary`, `IntelligenceData`, `StockReportData`, `StockReportFilters`, `BranchIssueInitialData`, `MemberSectionOption`, etc.) and the type-only exports from `actions.ts` used by views (`TicketFormOptions`, `UpdateTicketDetailsPayload`, `TicketExpenseType`, `TicketExpenseInput`, `VendorDetailsPayload`, `ReplacementDetailsPayload`, `MemberFormInput`). Views keep importing domain types like `RepairTicket` from `mock-data.ts`.
- `next.config.ts` adds `rewrites()` mapping `/api/:path*` and `/uploads/:path*` to `${process.env.API_INTERNAL_URL ?? 'http://localhost:3001'}` with the same path.

- [ ] **Step 1: Write failing test for `apiFetch`** in `starter-next-ts/tests/api-client.test.mts` using `node:test`/`node:assert/strict` (run with Node `--experimental-strip-types`):
  - mock `globalThis.fetch` to return `new Response(JSON.stringify({ ok:false, error:'กรุณาเข้าสู่ระบบ' }), { status:200 })`; `await apiFetch('/x', { method:'POST', body: JSON.stringify({}) })` resolves to the object (does not throw).
  - mock 401 `{ message:'Unauthenticated' }`; `apiFetch` rejects with `Error` whose message is `'Unauthenticated'`.
  - mock 400 `{ error:'bad' }`; rejects with `'bad'`.
  - FormData body: assert fetch was called without a `Content-Type` header set by `apiFetch` (header object has none).

- [ ] **Step 2: Run test, expect failure** — `cd starter-next-ts && node --experimental-strip-types --test tests/api-client.test.mts` → FAIL (module missing).

- [ ] **Step 3: Implement kernel, wrappers, types, rewrites**

Implement `src/lib/api-client.ts` and `src/lib/api-server.ts` as specified. Run the test → PASS. Create `types.ts` (copy declarations verbatim from existing files; type-only imports; no runtime imports from `server-data.ts`/`actions.ts`). Create `api-client.ts` (inspect every `from './actions'` / `from '../actions'` import in `src/sections/maintenance-control/**/*.tsx` to cover all runtime functions — views include `backup-view.tsx`, `branch-issue-view.tsx`, `members-view.tsx`, `realtime-report-view.tsx`, `material-request-view.tsx`, `settings-view.tsx`, `spare-parts-view.tsx`, `components/mc-shell.tsx`, `components/new-ticket-modal.tsx`, `components/ticket-detail-modal.tsx`). Create `api-server.ts` with the query wrappers. Add Next rewrites. Add `test:api-client` script to `package.json`.

- [ ] **Step 4: Verify**

`node --experimental-strip-types --test tests/api-client.test.mts` PASS; `npx tsc --noEmit` PASS (existing app code still works on old backend; wrappers are additive). Commit.

```bash
git add starter-next-ts/src/lib/api-client.ts starter-next-ts/src/lib/api-server.ts starter-next-ts/src/sections/maintenance-control/types.ts starter-next-ts/src/sections/maintenance-control/api-client.ts starter-next-ts/src/sections/maintenance-control/api-server.ts starter-next-ts/tests/api-client.test.mts starter-next-ts/next.config.ts starter-next-ts/package.json
git commit -m "feat(frontend): add backend API client/server wrappers and rewrites"
```

---

### Task 10: Switch frontend to backend API and remove embedded backend

**Files:**
- Modify: `starter-next-ts/src/app/dashboard/layout.tsx`, `starter-next-ts/src/app/dashboard/maintenance-control/**/page.tsx` (14 pages), `starter-next-ts/src/sections/maintenance-control/**` views/components (imports + `router.refresh()` additions), `starter-next-ts/package.json`, `starter-next-ts/yarn.lock`
- Delete: `starter-next-ts/src/app/api/**`, `starter-next-ts/src/lib/db.ts`, `starter-next-ts/src/lib/auth.ts`, `starter-next-ts/src/sections/maintenance-control/actions.ts`, `server-data.ts`, `backup-service.ts`, `backup-legacy-adapter.ts`

**Interfaces:**
- Consumes: Task 9 wrappers/types/rewrites; Task 1–8 backend endpoints.
- Produces: frontend with zero DB/auth/server-action imports.

- [ ] **Step 1: Switch imports**

- In the 10 client view/component files: runtime imports from `./actions` / `../actions` → `./api-client` / `../api-client`; type imports from actions or `server-data` → `./types` / `../types`; keep all call-site code identical.
- In the 14 server pages (`src/app/dashboard/maintenance-control/**/page.tsx`): imports from `server-data` → `api-server`; `overview/page.tsx` uses `getDbStatus()` from `api-server` instead of `checkDatabaseConnection` (pass `.connected`).
- `src/app/dashboard/layout.tsx`: replace `import { getCurrentUser } from 'src/lib/auth'` with `import { getCurrentUserServer } from 'src/sections/maintenance-control/api-server'` and call `await getCurrentUserServer()` (keep redirect logic and `CONFIG.auth.skip` check).
- `backup-view.tsx` keeps its direct `fetch('/api/maintenance-control/backup/export')` call (same-origin via rewrite); add `router.refresh()` after successful export download.

- [ ] **Step 2: Add `router.refresh()` where `revalidatePath` was removed**

Rule: for each mutation view/component, after a successful mutation result (`res.ok !== false`, or the throw-free success path) call `router.refresh()` if the old `actions.ts` had a `revalidatePath` for that path. Concretely: `ticket-detail-modal.tsx` (all successful handlers: expenses, repair log, repair team, submit repair, vendor, replacement, inspection, accept, assign, cancel, status), `members-view.tsx` (role/status/reset/create/update/refresh online), `material-request-view.tsx` (create/approve/issue/reject), `settings-view.tsx` (master data/asset/pm plan/generate due), `spare-parts-view.tsx` (receive barcode/batch/create part), `realtime-report-view.tsx` (saveManpowerSettings/saveLineReportSnapshot), `backup-view.tsx` (NAS token create/revoke/refresh/export), `branch-issue-view.tsx` (createStockTransfer/createStockReturn). Ensure `useRouter` is imported where missing.

- [ ] **Step 3: Delete old backend code and dependencies**

Delete `starter-next-ts/src/app/api` (whole tree), `src/lib/db.ts`, `src/lib/auth.ts`, and the four maintenance-control server files (`actions.ts`, `server-data.ts`, `backup-service.ts`, `backup-legacy-adapter.ts`). Remove `pg` and `@types/pg` from `starter-next-ts/package.json` and update the lockfile (`yarn install` with the project's packageManager). Keep `src/lib/auth-types.ts` (pure types used by auth context).

- [ ] **Step 4: Verify**

- Grep in `starter-next-ts/src`: `from 'src/lib/db'`, `src/lib/auth'` (except `auth-types`), `server-data`, `/actions'`, `'pg'` → no matches.
- `cd starter-next-ts && npx tsc --noEmit` PASS; `npm run lint` PASS; `npm run build` PASS.
- Start backend (3001) + frontend dev (8084):
  - `curl -i http://localhost:8084/dashboard/maintenance-control/overview` (no cookie) → redirect (307) to `/auth/jwt/sign-in`, not 500 (Review Focus #2).
  - Sign in through the UI with demo account; all 14 pages render data; one ticket mutation and one member/member-role mutation work.
  - Upload a photo through the UI (or `curl -b cookies.txt -F photos=@<image> http://localhost:8084/api/tickets -F issue=test ...` per `createTicket` fields) and load the returned `/uploads/...` URL through port 8084 (Review Focus #4).
  - `curl -i http://localhost:8084/api/maintenance-control/db-status` → `{"connected":true}`.

- [ ] **Step 5: Commit**

```bash
git add starter-next-ts/src starter-next-ts/package.json starter-next-ts/yarn.lock
git commit -m "refactor(frontend): call standalone Elysia backend and remove embedded backend"
```

---

### Task 11: Move uploads, database, scripts, env, and write READMEs

**Files:**
- Move: `starter-next-ts/public/uploads/**` → `backend/uploads/**`; `starter-next-ts/database/` → `backend/database/`; `starter-next-ts/scripts/` → `backend/scripts/`; `starter-next-ts/DATABASE_README.md`, `starter-next-ts/DB_REMAINING_FIXES_README.md` → `backend/`
- Create: `backend/README.md`, `README.md` (repo root, run instructions)
- Modify: `backend/.gitignore` if needed; env files (not committed): `backend/.env`, `starter-next-ts/.env`

**Interfaces:**
- Consumes: everything from Tasks 1–10.

- [ ] **Step 1: Move runtime data and DB ownership into `backend/`**

Move existing upload files (preserve relative paths so `/uploads/...` DB values resolve; use `git mv` for tracked files if any). Move `database/`, `scripts/`, and the two DB READMEs into `backend/`; update relative paths referenced inside moved docs/scripts if they point to `starter-next-ts/`.

- [ ] **Step 2: Split env and write docs**

- `backend/.env`: copy DB vars from current `starter-next-ts/.env` + `PORT=3001`; keep `backend/.env.example` updated. Remove DB vars from `starter-next-ts/.env`; add `API_INTERNAL_URL=http://localhost:3001`.
- `backend/README.md`: purpose, env setup, run commands (`bun install`, `bun run dev`, port 3001, `bun test`, `bun run typecheck`), DB folder/scripts, uploads storage, full endpoint table with method/path/auth/role/body/response notes.
- Root `README.md`: project overview (frontend `starter-next-ts/`, backend `backend/`), how to run both together (backend on 3001 + `npm run dev` in `starter-next-ts` on 8084), link to backend/README and design doc.

- [ ] **Step 3: Final verification**

- Backend: `cd backend && bun test` PASS, `bun run typecheck` PASS.
- Frontend: `cd starter-next-ts && npx tsc --noEmit` PASS, `npm run lint` PASS, `npm run build` PASS, `node --experimental-strip-types --test tests/report-metrics.test.mts` PASS.
- Grep `starter-next-ts/src` for `pg`/`src/lib/db`/`src/lib/auth'`/`server-data`/`actions'` → no matches.
- With both servers running:
  - sign-in / sign-out / protected redirect / heartbeat presence;
  - a pre-existing uploaded file URL (e.g. value from `ticket_attachments.file_path`) loads through `http://localhost:8084/uploads/...` (Review Focus #3);
  - manual backup export via UI/curl through 8084 downloads JSON, summary updates after refresh; NAS backup through the same 8084 URL with a valid token returns 200 attachment with `X-Backup-Run-Id`, without token returns 401 (Review Focus #5);
  - `db-status` works.

- [ ] **Step 4: Commit**

```bash
git add README.md backend/README.md backend/database backend/scripts backend/.gitignore backend/.env.example starter-next-ts/public/uploads starter-next-ts/database starter-next-ts/scripts starter-next-ts/DATABASE_README.md starter-next-ts/DB_REMAINING_FIXES_README.md
git commit -m "docs: move DB assets and uploads into backend, add run docs"
```

(Stage only actually changed/moved tracked files from the paths above; never commit `.env` files. Use `git mv` for tracked files so the move is recorded.)

---

## Self-review notes

- Spec coverage: folder layout (Tasks 1–11), auth (2), API inventory (route table, Tasks 4–8), uploads (3, 9, 10, 11), backup/NAS (4, 11), DB/scripts/docs move (11), frontend changes (9, 10), verification (tasks per-task + 11), Review Focus checks mapped above.
- Types/signatures consistent: services take `user: McUser | null` first where auth applies; route table names match wrapper names in Tasks 9–10.
- Left to builder per spec: exact helper extraction boundaries, per-handler body typing details, README wording.
