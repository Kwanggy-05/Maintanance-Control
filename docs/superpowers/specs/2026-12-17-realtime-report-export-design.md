# Realtime Report Export — Design

## Goal

Make the "ส่งออกรายงานใบแจ้งซ่อมพร้อมรูปภาพ" (Export Job Document Report)
section in `starter-next-ts/src/sections/maintenance-control/realtime-report-view.tsx`
derive from the same `tickets` list as the "รายการงาน Real-time" feed below, and
cover every job/queue in that list (including closed and cancelled jobs).

## Current behavior

- Export section is hardcoded: `70 Job` in 3 places, fixed month/section/status/category
  selects (`defaultValue` only, one option each), and a single preview card built from
  `tickets[4] ?? tickets[0]`.
- Realtime feed renders `tickets.slice(0, 8)` only.

## Change

1. Realtime feed renders every ticket in `tickets` (remove `.slice(0, 8)`).
2. Export section filters are controlled state (period: all/monthly/range,
   section, status, category) filtering `tickets` by `createdAt` (stored as
   Buddhist-era `DD/MM/YYYY`), section, status and category.
3. Job count in the toolbar ("พบ N Job") and preview header ("N Job") is the
   filtered count; preview meta text reflects the selected filters.
4. Preview renders one document card per filtered ticket (all matching jobs, not
   just one), including accepted/closed dates, keeping existing photo placeholders
   because `RepairTicket` carries no photo URLs yet. Empty filter result shows a
   "ไม่พบงาน" message.
5. Default period is "all" so the default report covers all jobs shown in the
   realtime feed.

## Non-goals

- No changes to LINE KPI card, top filter, charts or KPI cards.
- No real photo loading/export implementation (buttons remain mock toasts).
