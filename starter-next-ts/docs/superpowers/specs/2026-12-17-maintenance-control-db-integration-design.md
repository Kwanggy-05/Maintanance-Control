# Maintenance Control — PostgreSQL Integration (Phase 1)

## Intent

Replace mock data with real PostgreSQL data for the parts of Maintenance Control whose data was successfully imported, and persist the main write actions so changes survive a page refresh.

## Scope

### In scope (data already imported successfully)

- Tickets: tracking, accept, closed, overview, history, realtime-report, tv-realtime
- Members (`users`)
- Spare parts + stock ledger (`spare_parts`, `stock_movements`)
- Material requests (`material_requests`, with tickets/parts lookups)
- Settings: master data, assets, PM plans, audit logs
- Backup: NAS tokens
- Persist existing main writes:
  - update ticket status
  - toggle member roles and account status
  - create / approve material requests
  - add master data / asset / PM plan
  - create / revoke NAS token

### Out of scope

- Intelligence page and branch-issue page (their data was not imported / has no persisted source)
- Authentication, real current-user session (header/current user stays static for now)
- New-ticket creation from the global modal
- Spare-part receive/add forms (these are placeholder forms today)
- Fixing schema gaps from the import (missing section/category master data, synthetic password/token hashes)

## Approach

1. Add a server-side data layer in `src/sections/maintenance-control/server-data.ts`
   - Runs SQL through `src/lib/db.ts`
   - Maps DB rows to the existing UI shapes (`RepairTicket`, `MemberAccount`, `SparePartItem`, `StockMovement`, `MaterialRequestItem`, `MasterDataItem`, `NasTokenItem`, etc.)
   - Handles partial data safely (nullable category/section, missing snapshots)
2. Convert `src/app/dashboard/maintenance-control/**/page.tsx` to async server components
   - Fetch data server-side with the data layer
   - Pass initial data as props into the existing client views
3. Update client views to accept initial data props instead of importing `INITIAL_*` mock constants
   - Keep existing UI and local filtering/selection behavior
   - Replace hardcoded derived numbers where practical (overview counts, TV pills, realtime category summary, history summary) with values derived from DB-backed tickets
4. Add Next.js Server Actions in `src/sections/maintenance-control/actions.ts`
   - Validate inputs and parameterize SQL
   - Return action results to client for local state update
   - `revalidatePath` affected maintenance-control routes
5. Keep `mock-data.ts` only for shared UI types and the static current-user display until auth exists

## Decisions / trade-offs

- Server Components + Server Actions chosen over REST API routes: no extra dependencies, fewer endpoints, less client fetching code.
- Existing view shapes are preserved to minimize UI changes; DB formatting (Buddhist dates, Thai enum labels, duration text) happens in the server mapper.
- Existing in-memory mutation patterns stay for local responsiveness, but now call server actions first and only update local state on success.
- Partial DB fields (e.g. `section_id` / `category_id` NULL) display as `-` or a neutral fallback; filters remain functional against what is stored.
