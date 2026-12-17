# Realtime Report Export Implementation Plan

> **For agentic workers:** Use checkbox (`- [ ]`) syntax for tracking. Implement inline in one file.

**Goal:** Derive the repair-notification image report section from the realtime ticket list and render every matching job.

**Architecture:** Single client component `realtime-report-view.tsx`. Add controlled filter state + `useMemo` filtering over existing `tickets`; render all filtered tickets as document cards. No backend changes.

**Spec:** `docs/superpowers/specs/2026-12-17-realtime-report-export-design.md`

## Global Constraints

- Keep existing MUI styling/patterns in the file; no new dependencies.
- Ticket `createdAt` format: Buddhist era `DD/MM/YYYY HH:mm:ss`; month input is Gregorian `YYYY-MM`.
- Closed/cancelled jobs included.

## Review Focus

- Buddhist year conversion (`YYYY - 543`) for month and date-range filters.
- Empty filter result renders an empty state without crashing.

---

### Task 1: Dynamic export report from realtime tickets

**Files:**
- Modify: `starter-next-ts/src/sections/maintenance-control/realtime-report-view.tsx`

**Interfaces:**
- Consumes existing `tickets: RepairTicket[]`.
- Produces filter state in component: `reportPeriod`, `reportMonth`, `reportFrom`, `reportTo`, `reportSection`, `reportStatus`, `reportCategory`; derived `reportTickets`.

- [ ] **Step 1: Add helpers** (Thai month label, Buddhist date parse, section options) at module top.
- [ ] **Step 2: Add filter state + `reportTickets` memo** filtering period, section, status, category.
- [ ] **Step 3: Wire export filter controls** to state with all section options, all statuses, dynamic categories, and all/monthly/range period modes.
- [ ] **Step 4: Replace hardcoded counts and single preview** with `reportTickets.length` and `.map` over `reportTickets` rendering full document cards (incl. acceptedAt/closedAt) + empty state.
- [ ] **Step 5: Show all tickets in realtime feed** by removing `.slice(0, 8)`.
- [ ] **Step 6: Verify** with TypeScript/ESLint on the changed file.

- [ ] **Step 7: Commit** the change.
