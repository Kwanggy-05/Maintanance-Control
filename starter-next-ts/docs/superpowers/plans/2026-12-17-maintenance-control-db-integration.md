# Maintenance Control Database Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the Maintenance Control pages that have imported data to PostgreSQL and persist their main write actions.

**Architecture:** Server components load data through a server-only query/mapper module using `src/lib/db.ts`; existing client views receive initial data as props. Mutations are Next.js Server Actions returning updated rows/status for local state updates, with `revalidatePath` for navigation refreshes.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, PostgreSQL via `pg`, MUI.

**Spec:** `docs/superpowers/specs/2026-12-17-maintenance-control-db-integration-design.md`

## Global Constraints

- Do not add new dependencies.
- Do not connect `intelligence` or `branch-issue` pages in this phase.
- Keep `src/lib/db.ts` as the single PostgreSQL pool/query entry point.
- Keep existing UI layout and component structure; swap mock imports for props/data.
- Preserve `CURRENT_USER` static display until auth exists.
- All SQL must use parameterized queries.

## Review Focus

- Nullable DB fields (`section_id`, `category_id`, role snapshots) must not render as `undefined` / crash filters.
- Timestamps stored as `TIMESTAMPTZ` must display in Buddhist-era UI format consistently.
- Server actions must validate enum/column whitelists before SQL.
- Client state must update only after server action succeeds.
- Missing/deleted related rows (e.g., material request ticket/part) must fail gracefully.

---

### Task 1: Server data layer

**Files:**
- Create: `src/sections/maintenance-control/server-data.ts`

**Produces:** query functions returning UI-shaped data:
`getTickets()`, `getMembers()`, `getSpareParts()`, `getStockMovements()`, `getMaterialRequests()`, `getMasterData()`, `getAssetsForSettings()`, `getPmPlans()`, `getAuditLogs()`, `getNasTokens()`.

- [ ] Create formatters: Buddhist date/time, createdShort, duration text, enum mapping helpers.
- [ ] Implement parameterless queries with joins to `master_data` / `assets` / `tickets`.
- [ ] Verify with `npx tsc --noEmit`.

### Task 2: Server actions

**Files:**
- Create: `src/sections/maintenance-control/actions.ts` (`'use server'`)

**Produces:**
`updateTicketStatus`, `updateMemberRole`, `updateMemberAccountStatus`, `createMaterialRequest`, `approveMaterialRequest`, `createMasterData`, `createAsset`, `createPmPlan`, `createNasToken`, `revokeNasToken`.

- [ ] Validate inputs/enums and use parameterized SQL.
- [ ] Return `{ ok: true, ... }` or `{ ok: false, error }`.
- [ ] Revalidate relevant `/dashboard/maintenance-control/*` paths.
- [ ] Verify with `npx tsc --noEmit`.

### Task 3: Ticket pages

**Files:**
- Modify: `src/app/dashboard/maintenance-control/{page.tsx,accept/page.tsx,closed/page.tsx,overview/page.tsx,history/page.tsx,realtime-report/page.tsx,tv-realtime/page.tsx}`
- Modify: `tracking-view.tsx`, `accept-view.tsx`, `closed-view.tsx`, `overview-view.tsx`, `history-view.tsx`, `realtime-report-view.tsx`, `tv-realtime-view.tsx`

- [ ] Pages become async server components calling `getTickets()` (+ `getMaterialRequests()` for history) and passing props.
- [ ] Replace `INITIAL_TICKETS` usage with props/derived values.
- [ ] Status updates call `updateTicketStatus` and update local state on success.
- [ ] Compute overview counts/TV pills/realtime category summary from tickets where practical.

### Task 4: Members page

**Files:**
- Modify: `src/app/dashboard/maintenance-control/members/page.tsx`, `members-view.tsx`

- [ ] Load `getMembers()` and pass as props.
- [ ] Role toggle and account status change call server actions.

### Task 5: Spare parts page

**Files:**
- Modify: `src/app/dashboard/maintenance-control/spare-parts/page.tsx`, `spare-parts-view.tsx`

- [ ] Load `getSpareParts()` and `getStockMovements()`; render from props.

### Task 6: Material request page

**Files:**
- Modify: `src/app/dashboard/maintenance-control/material-request/page.tsx`, `material-request-view.tsx`

- [ ] Load requests, tickets, parts as props.
- [ ] Create and approve actions persist and update local state.

### Task 7: Settings page

**Files:**
- Modify: `src/app/dashboard/maintenance-control/settings/page.tsx`, `settings-view.tsx`

- [ ] Load master data, assets, PM plans, audit logs from DB.
- [ ] Persist add master data / asset / PM plan via actions.

### Task 8: Backup page

**Files:**
- Modify: `src/app/dashboard/maintenance-control/backup/page.tsx`, `backup-view.tsx`

- [ ] Load NAS tokens from DB.
- [ ] Persist create/revoke token via actions.

### Task 9: Verification

- [ ] `npx tsc --noEmit` passes.
- [ ] Start dev server, fetch all connected maintenance-control routes and confirm HTTP 200.
- [ ] Query DB after a write action test to confirm persistence (then clean up test row if needed).
