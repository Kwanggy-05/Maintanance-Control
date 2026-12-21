# Realtime Report Real Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the six export buttons on `/dashboard/maintenance-control/realtime-report` produce real PNG/PDF/XLSX/CLIPBOARD outputs from live ticket data, matching `pageMaintenance_Service/ตัวอย่างการส่งออก/`.

**Architecture:** Pure metrics/derivation module (`report-metrics.ts`, no runtime imports so it runs under Node type-stripping tests) feeds plain-HTML/SVG off-screen React templates. `render.tsx` mounts templates off-screen, rasterizes them with `modern-screenshot`, assembles PNG pages into a Letter PDF with `jspdf`, and writes the single-sheet Excel with `xlsx` (all dynamically imported). `realtime-report-view.tsx` wires the six buttons and auto-generates the LINE text.

**Tech Stack:** Next.js 16, React 19, MUI (existing UI only), TypeScript 5.9, `modern-screenshot`, `jspdf`, `xlsx`, Node 22 `--experimental-strip-types --test` for pure-logic tests.

**Spec:** `docs/superpowers/specs/2026-12-21-realtime-report-real-export-design.md`

## Global Constraints

- Work inside `C:\starter-next-ts 2\starter-next-ts` (app root); docs/plans live at `C:\starter-next-ts 2\docs\superpowers\`.
- Add exactly these runtime dependencies: `modern-screenshot`, `jspdf`, `xlsx`; import them only via dynamic `import()` inside export handlers.
- `report-metrics.ts` must have NO runtime imports (only `import type`) so Node type stripping can execute it in tests.
- Ticket dates are Buddhist-era `DD/MM/YYYY HH:mm:ss`; month picker is Gregorian `YYYY-MM`; convert with `year - 543`.
- Top-strip month filter = as-of end of selected month (created on/before last day, includes carried-over older open tickets; no lower bound; invalid dates excluded); top-strip section narrows all section-scoped blocks; `all` uses `techCount + asrsCount`, single section uses that section's count.
- Export Job filters (`reportTickets`) drive report PNG, PDF, Excel; top-strip filters (`month`, `section`, manpower) drive LINE text, monthly summary PNG, executive dashboard PNG.
- Export templates use inline styles + hex colors only (no MUI components inside export nodes); include `position: relative`? no — keep static flow; widths fixed: report PNG 1600px, PDF page image 1275×1650, monthly/dashboard 1920×1080.
- Every export uses `finally` cleanup for hidden containers and shows success/error toast; disable buttons while `exporting` is non-null.
- Filenames: `realtime-report_<stamp>.png`, `realtime-report_<stamp>.pdf`, `maintenance-jobs_<stamp>.xlsx`, `monthly-summary_<YYYY-MM>.png`, `executive-dashboard_<YYYY-MM>.png`; `<stamp>` = local `YYYYMMDD-HHmm`.
- Excel output: single sheet `รายการงาน`, `.xlsx`, header row + rows from `buildExcelRows`.
- Run commands from `C:\starter-next-ts 2\starter-next-ts`.

## Review Focus

- **As-of month boundary:** tickets created in an earlier month still open must appear in December LINE/monthly/dashboard totals; tickets created after the selected month must not. Tested in Task 1 (`filterByTopPeriod` boundary test).
- **Zero denominators:** no tickets / no closed tickets / 0 manpower must yield 0 rates and no `NaN`/`Infinity` in any exported text or stat. Tested in Tasks 1–2.
- **Single-section selection:** when top `section` is `maint` or `asrs`, LINE text, monthly/dashboard stats, titles, and cards reflect only that section and use its manpower. Tested in Tasks 1–2.
- **Buddhist/Gregorian conversion:** weekly buckets and closed-week counts use parsed `closedAt` in the selected month; `createdAt` month string must match picker month via `year - 543`. Tested Task 1 (`computeWeeklyStats`).
- **Excel export filter scope:** Excel rows use `reportTickets` (Export Job filtered), not top-month filtered tickets. Verified in Task 3 wiring.

---

### Task 1: Dependencies + pure metrics core

**Files:**
- Modify: `package.json` (dependencies + `test:metrics` script)
- Create: `src/sections/maintenance-control/report-export/report-metrics.ts`
- Create: `tests/report-metrics.test.mts`
- Modify: `src/sections/maintenance-control/realtime-report-view.tsx` (import the moved constants/helpers from `report-metrics.ts`; delete local duplicates)

**Interfaces:**
- Consumes: `RepairTicket` type from `../mock-data` (type-only import).
- Produces from `report-metrics.ts`:
  - `type SectionKey = 'all' | 'maint' | 'asrs'`
  - `type ExportPeriod = 'all' | 'monthly' | 'range'`
  - `type ReportFilters = { period: ExportPeriod; month: string; from: string; to: string; section: SectionKey; status: 'all' | RepairTicket['status']; category: string }`
  - `type Manpower = { techCount: number; asrsCount: number }`
  - `const CATEGORY_COLORS: string[]`
  - `const REPORT_SECTION_OPTIONS: { value: SectionKey; label: string }[]`
  - `const REPORT_SECTION_NAMES: Record<'maint' | 'asrs', string>` (`'ส่วนงานซ่อมบำรุงเทคนิค'`, `'ส่วนงาน Support ASRS'`)
  - `const STATUS_LABELS: Record<RepairTicket['status'], string>` (same Thai labels as `TICKET_STATUS_META`: waiting 'รอช่างรับ', accepted 'รับงาน', repairing 'อยู่ระหว่างการดำเนินการซ่อม', waiting_parts 'รออะไหล่', waiting_vendor 'ประสานงานผู้รับเหมาภายนอก', done 'ดำเนินการซ่อมเรียบร้อย', need_replace 'ต้องเปลี่ยนใหม่', waiting_inspect 'รอตรวจรับ', closed 'ปิดงาน', cancelled 'ยกเลิกงาน')
  - `parseTicketDate(value: string): { day: number; month: number; year: number; isoDate: string; monthKey: string } | null`
  - `formatThaiMonth(ym: string): string` (e.g. `2026-12` → `ธันวาคม 2569`, invalid → `'-'`)
  - `formatBuddhistDateTime(date: Date): string` (`DD/MM/YYYY HH:mm:ss`, Buddhist year)
  - `formatFileTimestamp(date: Date): string` (`YYYYMMDD-HHmm` local)
  - `filterByTopPeriod(tickets: RepairTicket[], month: string, section: SectionKey): RepairTicket[]`
  - `filterReportTickets(tickets: RepairTicket[], filters: ReportFilters): RepairTicket[]`
  - `type KpiStats = { total: number; assigned: number; closed: number; pending: number; cancelled: number; closeRate: number; completionRate: number }`
  - `computeKpi(tickets: RepairTicket[]): KpiStats`
  - `type CategoryStat = { name: string; count: number; closed: number; pending: number; percent: number; color: string }`
  - `computeCategoryStats(tickets: RepairTicket[]): CategoryStat[]`
  - `type SectionStat = { key: 'maint' | 'asrs'; name: string; shortName: string; total: number; closed: number; pending: number; cancelled: number; closedPercent: number; manpower: number; receivedPerManpower: number; closedPerManpower: number }`
  - `computeSectionStats(tickets: RepairTicket[], manpower: Manpower): SectionStat[]` (always `[maint, asrs]`; shortName `'ซ่อมบำรุง'` / `'Support ASRS'`)
  - `type WeeklyStat = { label: string; received: number; closed: number }`
  - `computeWeeklyStats(tickets: RepairTicket[], month: string): WeeklyStat[]` (always 5 buckets `สัปดาห์ 1..5`, days 1–7, 8–14, 15–21, 22–28, 29–31)
  - `getUnrepairableTickets(tickets: RepairTicket[]): RepairTicket[]`
  - `getPendingTickets(tickets: RepairTicket[]): RepairTicket[]`

- [ ] **Step 1: Install dependencies and add test script**

Run in `starter-next-ts`: `npm install modern-screenshot jspdf xlsx`
Add script `"test:metrics": "node --experimental-strip-types --test tests/report-metrics.test.mts"`.

- [ ] **Step 2: Write failing tests**

Create `tests/report-metrics.test.mts` with a `ticket(overrides)` factory returning a plain object with defaults (`id`, `createdAt`, `section: 'ส่วนงานซ่อมบำรุงเทคนิค'`, `category: 'งานซ่อมบำรุงทั่วไป'`, `status: 'waiting'`, `issue`, `location: '-'`, `reporterName: 'ก'`, `reporterDept: 'ฝ'`, `technicianName: ''`, `durationHours: 0`, etc.) and these tests:
- `parseTicketDate('05/12/2569 08:15:00')` → `{ day: 5, month: 12, year: 2569, monthKey: '2026-12', isoDate: '2026-12-05' }`; invalid `'bad'` → `null`.
- `formatThaiMonth('2026-12') === 'ธันวาคม 2569'`; `formatThaiMonth('bad') === '-'`.
- `formatBuddhistDateTime(new Date(2026, 11, 21, 10, 59, 3)) === '21/12/2569 10:59:03'`; `formatFileTimestamp(new Date(2026, 11, 21, 10, 59, 3)) === '20261221-1059'`.
- `filterByTopPeriod` with fixtures: Dec-created closed maint, Dec-created waiting asrs, Nov-created waiting maint (carried over), Jan-2027-created waiting maint, and a cancelled Dec asrs: month `'2026-12'`, section `'all'` returns 4 (includes Nov, excludes Jan); section `'maint'` returns 2; section `'asrs'` returns 2.
- `filterReportTickets` default empty filters (`period:'all'`, section `'all'`, status `'all'`, category `'all'`) returns all; `period:'monthly', month:'2026-12'` returns Dec only; `period:'range', from:'2026-12-01', to:'2026-12-10'` respects both bounds; `section:'maint'`, `status:'closed'`, `category:'งานไอที'` all filter correctly.
- `computeKpi` on 5 tickets (1 closed, 3 pending, 1 cancelled): `{ total: 5, assigned: 4, closed: 1, pending: 3, cancelled: 1, closeRate: 25, completionRate: 20 }`; empty array → all zeros and no `NaN`.
- `computeCategoryStats` on categories `[A×2 (1 closed,1 pending), B×1 closed]` → order A then B, A count 2 closed 1 pending 1 percent 66.7, B percent 33.3, colors `CATEGORY_COLORS[0]`, `[1]`; empty → `[]`.
- `computeSectionStats` with fixtures: maint total 2 closed 1 pending 1 manpower 2 → `closedPercent: 50, receivedPerManpower: 1, closedPerManpower: 0.5`; asrs total 1 cancelled 1 manpower 1 → `closedPercent: 0, pending: 0, receivedPerManpower: 0`; returns `[maint, asrs]` in order; zero manpower → per-person 0 (no `NaN`).
- `computeWeeklyStats('2026-12')`: ticket created `'05/12/2569 08:00:00'` adds week 1 received; ticket closed `'20/12/2569 09:00:00'` adds week 3 closed even if created in November; ticket created `'05/01/2569'` (Gregorian 2026 Jan) ignored for `'2026-12'`; always length 5 with labels `สัปดาห์ 1`…`สัปดาห์ 5`.
- `getUnrepairableTickets` includes `status:'need_replace'` and `repairResult:'ต้องเปลี่ยนใหม่'`, excludes waiting.
- `getPendingTickets` excludes closed/cancelled, puts `carriedOver: true` before newer non-carried, then oldest createdAt first.

- [ ] **Step 3: Run tests to verify failure**

Run: `npm run test:metrics`
Expected: FAIL with module-not-found for `report-metrics.ts`.

- [ ] **Step 4: Implement `report-metrics.ts`**

Rules pinned by tests: `round1(n) = Math.round(n * 10) / 10`; rates/percents 1 decimal; guard zero denominators → 0; `assigned = total - cancelled`; `pending = assigned - closed`; `closeRate = closed / assigned * 100`; `completionRate = closed / total * 100`; `filterByTopPeriod` upper bound `isoDate <= \`${month}-${lastDay}\`` where `lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()` and rejects malformed month; `computeSectionStats` uses `assigned / manpower` for `receivedPerManpower`; `getUnrepairableTickets` = `status === 'need_replace' || repairResult === 'ต้องเปลี่ยนใหม่'`; `getPendingTickets` = `status !== 'closed' && status !== 'cancelled'` sorted `carriedOver` desc then parsed createdAt ascending (invalid last).

Update `realtime-report-view.tsx` to import `CATEGORY_COLORS`, `REPORT_SECTION_OPTIONS`, `REPORT_SECTION_NAMES`, `formatThaiMonth`, `parseTicketDate` (as `ticketDateInfo` logic), replacing the local declarations/helpers. `reportTickets` useMemo may switch to `filterReportTickets(tickets, { period: reportPeriod, month: reportMonth, from: reportFrom, to: reportTo, section: reportSection as SectionKey, status: reportStatus, category: reportCategory })`.

- [ ] **Step 5: Run tests and typecheck**

Run: `npm run test:metrics` → all pass. Run `npx tsc --noEmit` → no errors from changed files.

- [ ] **Step 6: Commit**

```bash
git add starter-next-ts/package.json starter-next-ts/package-lock.json starter-next-ts/src/sections/maintenance-control/report-export/report-metrics.ts starter-next-ts/tests/report-metrics.test.mts starter-next-ts/src/sections/maintenance-control/realtime-report-view.tsx
git commit -m "feat: add realtime report export metrics layer"
```

---

### Task 2: Text builders + data bundles + Excel rows

**Files:**
- Modify: `src/sections/maintenance-control/report-export/report-metrics.ts`
- Modify: `tests/report-metrics.test.mts`

**Interfaces:**
- Consumes Task 1 exports.
- Produces:
  - `buildLineSummary(args: { tickets: RepairTicket[]; month: string; section: SectionKey; manpower: Manpower }): string`
  - `buildExcelRows(tickets: RepairTicket[]): (string | number)[][]`
  - `type MonthlySummaryData = { monthLabel: string; sectionLabel: string; kpi: KpiStats; closedCategories: CategoryStat[]; insights: string[]; unrepairable: RepairTicket[]; pending: RepairTicket[]; pendingTotal: number; summary: string }`
  - `computeMonthlySummaryData(args: { tickets: RepairTicket[]; month: string; section: SectionKey }): MonthlySummaryData`
  - `type DashboardData = { monthLabel: string; sectionLabel: string; kpi: KpiStats; manpower: number; receivedPerPerson: number; closedPerPerson: number; weekly: WeeklyStat[]; closedCategories: CategoryStat[]; sections: SectionStat[]; summary: string }`
  - `computeDashboardData(args: { tickets: RepairTicket[]; month: string; section: SectionKey; manpower: Manpower }): DashboardData`

- [ ] **Step 1: Add failing tests**

Fixtures use the 5-ticket set from Task 1 (Dec-created: closed maint `งานซ่อมบำรุงทั่วไป` issue 'ประตูพัง', waiting maint `งานไอที` carriedOver, cancelled asrs `งานซ่อม ASRS`; Dec asrs waiting_parts `งานซ่อม ASRS` 'รออะไหล่'; Nov-created waiting maint `งานไฟฟ้า` 'ไฟดับ'). Assert:
- `buildLineSummary` with month `'2026-12'`, section `'all'`, manpower `{ techCount: 2, asrsCount: 1 }`:
  - starts with `'📋 สรุปผลการปฏิบัติงาน แผนกเทคนิค'`, does NOT contain `'ข้อมูลจำลอง'`, contains `'ธันวาคม 2569'`.
  - contains `'งานที่ได้รับมอบหมาย 4 งาน'`, `'ดำเนินการแล้วเสร็จ 1 งาน'`, `'งานคงค้าง 3 งาน'`, `'อัตราปิดงาน 25.0%'`, `'ยกเลิกงาน 1 งาน'`.
  - contains both section lines `'ส่วนงานซ่อมบำรุงเทคนิค'` and `'ส่วนงาน Support ASRS'`; for section `'maint'` it must NOT contain `'ส่วนงาน Support ASRS'`.
  - contains category line for `งานซ่อมบำรุงทั่วไป` with 1 งาน and pending list includes `'ไฟดับ'` and `'รออะไหล่'` (carriedOver first).
- `buildExcelRows` returns header array exactly `['#','เลขที่ใบแจ้งซ่อม','วันที่แจ้ง','อาการ/ปัญหา','สถานที่/อุปกรณ์','ประเภทงาน','ส่วนงาน','สถานะ','ผู้แจ้ง','แผนกผู้แจ้ง','ช่างผู้รับงาน','วันที่รับงาน','วันที่ปิดงาน','ระยะเวลา (ชม.)']`, then one row per ticket with index starting 1, date-only strings (`'20/12/2569'`), status label `'ปิดงาน'`/`'รอช่างรับ'`, `'-'` for missing technician/acceptedAt/closedAt, numeric `durationHours`; empty input → `[header]`.
- `computeMonthlySummaryData` Dec/all on fixtures: `monthLabel: 'ธันวาคม 2569'`, `sectionLabel: 'แผนกเทคนิค'`; `kpi.total 5`, `closed 1`, `pending 3`, `cancelled 1`, `completionRate 20`; `closedCategories` only closed tickets (1 category, 100%); `pending.length <= 6`, `pendingTotal 3`, first pending is carriedOver `ไฟดับ`; `unrepairable` empty; `insights` length 4 with strings:
  - `'งานซ่อมบำรุงทั่วไป มีจำนวนสูงสุด 1 งาน คิดเป็น 100% ของงานที่ปิดแล้ว'`
  - `'มีกลุ่มงานเดียวที่ปิดงานได้ในเดือนนี้'`
  - `'ภาพรวมสามารถปิดงานได้ 20% และมีงานคงค้าง 3 งาน'`
  - `'ควรเร่งติดตามงานคงค้าง 3 งาน โดยให้ความสำคัญกับงานเกิน SLA และงานรออะไหล่ก่อน'` (first insight: use category name as-is, no extra 'งาน' prefix).
  - `summary` contains `'ธันวาคม 2569'`, `'แผนกเทคนิค'`, `'5 งาน'`, `'ปิดงานได้ 20%'`/contains `'20%'`, `'คงค้าง 3 งาน'`, and top category name.
  - section `'maint'`: `sectionLabel === 'ส่วนงานซ่อมบำรุงเทคนิค'`, `kpi.total === 3` (2 Dec + 1 Nov carried over), `kpi.pending === 3`.
  - empty tickets: no NaN in joined insights/summary; `pending` empty; chosen fallback strings contain `'ยังไม่มีงานที่ปิด'`.
- `computeDashboardData` Dec/all with manpower `{ techCount: 2, asrsCount: 1 }`: `monthLabel: 'ธันวาคม 2569'`, `sectionLabel: 'แผนกเทคนิค'`, `kpi.assigned 4`, `closed 1`, `pending 3`, `closeRate 25`, `manpower 3`, `receivedPerPerson 1.3`, `closedPerPerson 0.3`, `weekly.length 5`, `sections.length 2` with maint and asrs stats; `summary` contains `'ธันวาคม 2569'`, `'ทีมช่าง 3 คน'`, `'รับงาน 4 งาน'`, `'ปิดงาน 1 งาน'`, `'อัตราปิดงาน 25%'`, `'คงค้าง 3 งาน'` and no `NaN`.
- `computeDashboardData` section `'maint'`: `sectionLabel === 'ส่วนงานซ่อมบำรุงเทคนิค'`, `sections` length 1 key `'maint'`, `manpower 2`, `kpi.total 3`; empty tickets & zero manpower → no NaN.

- [ ] **Step 2: Run tests to verify failure**

Run: `npm run test:metrics`
Expected: FAIL (exported functions not found).

- [ ] **Step 3: Implement builders in `report-metrics.ts`**

Pinned behaviors: LINE format follows `LINE_REPORT_TEMPLATE` sections (header with `📋 สรุปผลการปฏิบัติงาน <แผนกเทคนิค or section label>`, `ศูนย์กระจายสินค้า | ประจำเดือน <monthLabel> · <section label>`, `📊 ภาพรวมผลการดำเนินงาน` bullets including assigned/closed/pending/rate, manpower total & per-section lines with `งาน/คน`, cancelled line, `🔧 สรุปตามกลุ่มงาน` numbered category lines `<i>. <name> — <count> งาน (<percent>%) | ปิด <closed> | คงค้าง <pending>`, `⏱ งานคงค้างที่ต้องติดตาม` numbered top 5 pending `id · issue | STATUS_LABELS[status]`). Section single filter omits the other section line and uses its manpower. Category percent in LINE = `round1(count / assigned * 100)`; if assigned 0 → 0.
`buildExcelRows`: `createdAt.split(' ')[0]`; empty technician/acceptedAt/closedAt → `'-'`.
Monthly/dashboard summaries & insights exact templates as in assertions; top category = `closedCategories[0]` (computed from closed tickets only with `computeCategoryStats`); percent displayed with existing 1-decimal numbers trimmed? Assertions expect `100%` (not `100.0%`) for insights: define helper `pct(n) = Number.isInteger(n) ? String(n) : n.toFixed(1)` used in insight/summary strings; ratings in LINE always `toFixed(1)` (e.g. `25.0%`).
`MonthlySummaryData.closedCategories` uses `computeCategoryStats(filtered.filter(t => t.status === 'closed'))`; `pending = getPendingTickets(filtered)`, `pendingTotal = pending.length`, expose first 6.
`DashboardData.sections` = section `'all'` → both computed stats; otherwise only stat whose `key === section`. `monthLabel = formatThaiMonth(month)`; `sectionLabel = section === 'all' ? 'แผนกเทคนิค' : REPORT_SECTION_NAMES[section]`.
`computeDashboardData.sectionLabel` and `computeMonthlySummaryData.sectionLabel` = section `'all'` → `'แผนกเทคนิค'`, else `REPORT_SECTION_NAMES[section]`. `monthLabel = formatThaiMonth(month)`.

- [ ] **Step 4: Run tests to verify pass**

Run: `npm run test:metrics` → all pass. `npx tsc --noEmit` → no new errors.

- [ ] **Step 5: Commit**

```bash
git add starter-next-ts/src/sections/maintenance-control/report-export/report-metrics.ts starter-next-ts/tests/report-metrics.test.mts
git commit -m "feat: add report text builders, monthly/dashboard data and excel rows"
```

---

### Task 3: Render infrastructure + wire Excel button

**Files:**
- Create: `src/sections/maintenance-control/report-export/render.tsx`
- Modify: `src/sections/maintenance-control/realtime-report-view.tsx`

**Interfaces:**
- Consumes: `buildExcelRows`, `formatFileTimestamp` (Tasks 1–2), `reportTickets` in view.
- Produces from `render.tsx`:
  - `mountHidden(element: ReactElement, width: number): Promise<{ root: HTMLElement; cleanup: () => void }>`
  - `downloadNodeAsPng(node: HTMLElement, options: { width: number; height: number; fileName: string }): Promise<void>`
  - `downloadPdfFromRoot(root: HTMLElement, fileName: string): Promise<void>`
  - `downloadXlsx(rows: (string | number)[][], fileName: string): Promise<void>`

- [ ] **Step 1: Implement `render.tsx`**

`mountHidden`: append `div` to `document.body` with `position:'fixed'; left:'-10000px'; top:'0'; width:` `${width}px`; `background:'#ffffff'; pointerEvents:'none'; zIndex:'-1'`; render with `createRoot` from `react-dom/client` wrapped in `flushSync` from `react-dom`; then `await document.fonts.ready`, wait all `<img>` complete/`decode()` (catch ignored), await two `requestAnimationFrame`s. `cleanup` unmounts root and removes div.
`downloadNodeAsPng`: `const { domToPng } = await import('modern-screenshot')`; `dataUrl = await domToPng(node, { width, height, pixelRatio: 1, backgroundColor: '#ffffff' })`; convert `fetch(dataUrl).then(r => r.blob())`; trigger `<a download>` with `URL.createObjectURL(blob)`, click, remove, revoke.
`downloadPdfFromRoot`: pages = `Array.from(root.querySelectorAll<HTMLElement>('[data-pdf-page]'))`; if empty throw Error('ไม่พบหน้าเอกสาร PDF'); dynamic `const { jsPDF } = await import('jspdf')`; `new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' })`; each page capture with `domToPng(page, { width: 1275, height: 1650, pixelRatio: 1, backgroundColor: '#ffffff' })`; `pdf.addImage(dataUrl, 'PNG', 0, 0, 612, 792, undefined, 'FAST')`; addPage before pages after first; `pdf.save(fileName)`.
`downloadXlsx`: dynamic `const XLSX = await import('xlsx')`; `const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = [{wch:5},{wch:16},{wch:12},{wch:50},{wch:24},{wch:20},{wch:26},{wch:16},{wch:20},{wch:18},{wch:18},{wch:12},{wch:12},{wch:12}]; const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'รายการงาน'); XLSX.writeFile(wb, fileName);`.

- [ ] **Step 2: Wire view shared export state + Excel button**

In `realtime-report-view.tsx`: add `const [exporting, setExporting] = useState<string | null>(null);` and helper `runExport(key: string, successMessage: string, task: () => Promise<void>)` that guards `exporting`, sets/clears state in `try/finally`, sets toast success or `\`ส่งออกไม่สำเร็จ: ${message}\`` on error. Top button config gets stable keys: `line`, `report-png`, `report-pdf`, `monthly-png`, `excel`, `dashboard`. Wire `excel`:
```ts
await downloadXlsx(buildExcelRows(reportTickets), `maintenance-jobs_${formatFileTimestamp(new Date())}.xlsx`);
```
with `disabled={exporting !== null}` on all top buttons (or at least the clicked one); toast success `'ส่งออก Excel แล้ว'`. Other keys may still show their existing mockup toast until their tasks; leave them to avoid breaking until wired.

- [ ] **Step 3: Verify manually + typecheck**

Run `npx tsc --noEmit` and `npx eslint src/sections/maintenance-control/report-export/render.tsx src/sections/maintenance-control/realtime-report-view.tsx`. On dev server `http://localhost:8084/dashboard/maintenance-control/realtime-report`, click `ส่งออก Excel`; confirm `maintenance-jobs_<stamp>.xlsx` downloads, opens, has one sheet `รายการงาน` with header + filtered rows.

- [ ] **Step 4: Commit**

```bash
git add starter-next-ts/src/sections/maintenance-control/report-export/render.tsx starter-next-ts/src/sections/maintenance-control/realtime-report-view.tsx
git commit -m "feat: add export render helpers and wire excel export"
```

---

### Task 4: Shared export parts + report PNG + PDF templates and buttons

**Files:**
- Create: `src/sections/maintenance-control/report-export/templates/parts.tsx`
- Create: `src/sections/maintenance-control/report-export/templates/report-document.tsx`
- Modify: `src/sections/maintenance-control/realtime-report-view.tsx`

**Interfaces:**
- Consumes: `ReportPngDocument`/`PdfReportDocument`; render helpers; metrics (`computeKpi`, `computeCategoryStats`, `computeSectionStats`, `formatThaiMonth`, `formatBuddhistDateTime`, `parseTicketDate`, `SECTION_NAMES` via `REPORT_SECTION_NAMES`, `STATUS_LABELS`, `CATEGORY_COLORS`).
- Produces from `parts.tsx`:
  - `EXPORT_FONT = '"Public Sans", "Noto Sans Thai", Tahoma, sans-serif'`
  - `ExportDonut({ segments, size, thickness, trackColor, centerLabel, centerSublabel, textColor, subTextColor }): JSX.Element` (plain SVG donut like `McDonutChart`, no MUI)
  - `ExportLogo({ height }): JSX.Element` (`<img src="/logo/global-logo.png" alt="Global House" style={{ display:'block', height, width:'auto' }} />`)
  - `ExecutiveSummaryBar({ text }): JSX.Element` (dark green left block `Executive Summary` + light green text panel)
  - `PAGGY_CLAMP_2` style object (`display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden'`)
- Produces from `report-document.tsx`:
  - `type ReportDocProps = { tickets: RepairTicket[]; generatedAt: Date; periodLabel: string; sectionKey: SectionKey; manpower: Manpower }` (section label derived inside from `sectionKey`)
  - `ReportPngDocument(props: ReportDocProps): JSX.Element` (single root 1600px wide, auto height)
  - `PdfReportDocument(props: ReportDocProps): JSX.Element` (root wrapping pages each `data-pdf-page` with width 1275, height 1650; page 1 summary, then job pages chunked 8 per page, `PDF_JOBS_PER_PAGE = 8`)

- [ ] **Step 1: Create `parts.tsx`**

Implement the three shared components + clamp constant per interfaces; `ExportDonut` uses `segments: { value: number; color: string; label?: string }[]`, circumference math identical to `McDonutChart`; returns inline SVG. `ExecutiveSummaryBar` white/dark-green sample styling (`bgcolor` inline `#0b4d2c`, left block ~240×56 rounded 10px white text `Executive Summary` bold, right `#eef6f2` panel padding 14 with text 13–15px). Note: no MUI.

- [ ] **Step 2: Create `report-document.tsx`**

Pinned layout content for `ReportPngDocument` (sample `ดาวน์โหลดรูปpng.png`):
- Header dark green `#0a4a2a` padding 28px 36px: yellow label `GLOBAL HOUSE · MAINTENANCE CONTROL` (11px, bold, letterSpacing), white title `รายงาน Real-time แยกประเภทงาน` (30px bold), subtitle `หน่วยงาน: แผนกเทคนิค · วันที่รายงาน: ${formatBuddhistDateTime(generatedAt)}` (13px rgba white .8).
- Body `#f4f8f5` padding 28px 36px; 3 white rounded cards in a row: `งานทั้งหมด` (`kpi.total`), `กำลังดำเนินการ` (`kpi.pending`, sub `Math.round(kpi.total ? kpi.pending / kpi.total * 100 : 0)% ของงานทั้งหมด`), `ปิดงานสำเร็จ` (`kpi.closed`, sub `ประสิทธิภาพ ${kpi.completionRate}%`).
- White rounded card `ปริมาณงานแยกตามประเภท` with subtitle `ข้อมูลแบบ Real-time · ${periodLabel} · ${sectionLabel}`; for each `computeCategoryStats(tickets)` row: green square dot, name (160px), gray track with colored bar width `${percent}%`, count, `${percent}%`; empty → `'ไม่พบข้อมูลงาน'`.
- White rounded card `รายการงาน Real-time` with subtitle `แสดง ${tickets.length} งาน จาก ${tickets.length} รายการ`; table `tableLayout:'fixed'; width:'100%'` header dark gray `#eef3ef`, columns `#`(4%), `เลขที่ใบแจ้งซ่อม`(15%), `อาการ / ปัญหา`(32%), `ประเภทงาน`(17%), `สถานะ`(10%), `แจ้งเมื่อ`(12%), `วันที่แจ้ง`(10%); rows `#` 1-based, ticket.id, issue bold with location muted under it clamped 2 lines (`PAGGY_CLAMP_2`), category, status label, durationText, date part (`createdAt.split(' ')[0]`); empty tickets → single row `'ไม่พบรายการงาน'` spanning columns.
- For `PdfReportDocument`, page 1 (1275×1650, padding 40px, `boxSizing:'border-box'`, white) contains: centered title `รายงาน Real-time แยกประเภทงาน` (26px bold), dark green REAL-TIME bar with white text `REAL-TIME REPORT` + `${periodLabel} · ${sectionLabel} · อัปเดตอัตโนมัติทุก 30 วินาที`; 3 KPI cards same as PNG; two-column row: left category bars card, right category donut card (`ExportDonut` with `computeCategoryStats(tickets)` segments, center `tickets.length`/`งานทั้งหมด`); below section cards: if `reportSection`? `sectionLabel`/props only gives display names — derive section stats with manpower? ReportDocProps doesn't include manpower. Use `sectionStats` without manpower? PDF duplicate of summary cards from page: compute `computeCategoryStats` & section percentages using `computeSectionStats(tickets, {techCount:0,asrsCount:0})`? Then manpower shows 0 — wrong. Better PDF summary page section cards show only `เปอร์เซ็นต์งาน` closed percent + counts (omit manpower per design: PDF section cards require manpower). We need manpower in props. Add `manpower: Manpower` to `ReportDocProps`. Then view passes `{ techCount, asrsCount }`. `computeSectionStats(tickets, manpower)`; cards: included sections = `sectionLabel === 'รวมทั้งแผนกเทคนิค'` (or prop `reportSection`? pass `sectionKey: SectionKey` instead of only labels). Let's define `ReportDocProps = { tickets; generatedAt; periodLabel: string; sectionKey: SectionKey; manpower: Manpower }`, derive sectionLabel via `REPORT_SECTION_OPTIONS`/`REPORT_SECTION_NAMES` inside template. That removes duplicate subtitle prop. Adjust Task 4 interface accordingly (use sectionKey). Section cards: if `sectionKey === 'all'` show included sections from `computeSectionStats(tickets, manpower).filter(s => s.total > 0)` slice(0,2) each with pct `Math.round(s.closedPercent)%`? Sample uses 30%, 33%, 31% integer percentages: use `Math.round(s.closedPercent)`. Combined card `รวมทั้งแผนกเทคนิค` with `computeKpi(tickets)` total/closed/manpower sum/pending. If single section show only that section's card. Meta text `ทั้งหมด ${total} งาน · ปิดแล้ว ${closed} งาน/คน ${closedPerManpower.toFixed(1)} · คงค้าง ${pending}`? sample page 1 shows `ทั้งหมด 66 งาน ปิดแล้ว 20 งาน/คน 66.0 คงค้าง 43` which is odd (20 closed, 66 per person?). We'll use clean meta `ทั้งหมด N งาน · ปิดแล้ว N · ${closedPerManpower.toFixed(1)} งาน/คน · คงค้าง N`; fine left to builder styling/wording.
  Job pages: for chunks of 8 tickets, page with heading `รายการงาน Real-time` + subtitle `แสดง ${chunk.length} จาก ${tickets.length} รายการ`; 8 fixed-height (~168px) cards each: colored category dot/badge, issue clamped 2 lines, `id · category · section` muted line, status chip (use plain colored bg by status via local map or neutral `#e8f3ec`), durationText; footer each PDF page absolute bottom: left `${formatBuddhistDateTime(generatedAt).slice(0,14)?}` simpler `${generatedAt.toLocaleDateString('th-TH')} ${hm}`? Use `formatBuddhistDateTime(generatedAt)`; center `รายงานงานซ่อม-${periodLabel}`; right `หน้า ${pageIndex}/${totalPages}`. Page 1 footer same. Use `position:'absolute', bottom:18, left:40, right:40` with page container `position:'relative'`.
  Empty tickets: PDF only page 1 with zero stats and category empty text/donut empty; no job pages.

- [ ] **Step 3: Wire top buttons `report-png` and `report-pdf`**

In view:
```ts
const sectionKey = reportSection as SectionKey;
const reportDocProps = (generatedAt: Date) => ({ tickets: reportTickets, generatedAt, periodLabel: reportPeriodLabel, sectionKey, manpower: { techCount, asrsCount } });
```
`report-png`: `const generatedAt = new Date(); const { root, cleanup } = await mountHidden(<ReportPngDocument {...reportDocProps(generatedAt)} />, 1600); try { await downloadNodeAsPng(root, { width: 1600, height: root.scrollHeight, fileName: \`realtime-report_${formatFileTimestamp(generatedAt)}.png\` }); } finally { cleanup(); }`; success `'ดาวน์โหลดรูป PNG แล้ว'`.
`report-pdf`: mount `<PdfReportDocument .../>` width 1275; `await downloadPdfFromRoot(root, \`realtime-report_${stamp}.pdf\`)`; cleanup; success `'ส่งออก PDF แล้ว'`.
(Split file if editing view becomes awkward: create `report-export/handlers.ts`? keep view.)

- [ ] **Step 4: Verify manually + checks**

`npx tsc --noEmit`, eslint on new/modified files. Click buttons in dev: PNG width 1600, has header/KPIs/bars/table; PDF 1 + ceil(reportTickets/8) pages at Letter, matches sample content; test with filter e.g. monthly + one section updates subtitle/rows; empty filter (status/category combination) still downloads valid file.

- [ ] **Step 5: Commit**

```bash
git add starter-next-ts/src/sections/maintenance-control/report-export/templates/parts.tsx starter-next-ts/src/sections/maintenance-control/report-export/templates/report-document.tsx starter-next-ts/src/sections/maintenance-control/report-export/render.tsx starter-next-ts/src/sections/maintenance-control/realtime-report-view.tsx
git commit -m "feat: add report PNG and PDF export templates"
```

---

### Task 5: Monthly summary PNG template + button

**Files:**
- Create: `src/sections/maintenance-control/report-export/templates/monthly-summary-document.tsx`
- Modify: `src/sections/maintenance-control/realtime-report-view.tsx`

**Interfaces:**
- Consumes: `MonthlySummaryData` (Task 2), `formatFileTimestamp` (Task 1), parts, render helpers.
- Produces: `MonthlySummaryDocument({ data }: { data: MonthlySummaryData }): JSX.Element` (root 1920×1080, font `EXPORT_FONT`, background `#f2f7f3`).

- [ ] **Step 1: Create `monthly-summary-document.tsx`**

Layout per sample `ดาวน์โหลดสรุปเดือนpng.png` (1920×1080, padding 32px 44px, `boxSizing:'border-box'`, `display:'flex'; flexDirection:'column'; gap:16`):
- Header: `ExportLogo({ height: 90 })` left; centered title `สรุปการปฏิบัติงาน ${data.sectionLabel}` (40px bold dark green `#0b3d22`) and subtitle `ศูนย์กระจายสินค้าวังน้อย | ประจำเดือน ${data.monthLabel}` (19px bold gray-green); yellow line `#f5bf1a` 3px under subtitle width 1300px.
- 4 KPI cards row (flex 1 each, white, border `#cfe0d5`, icon circle green/blue/orange/yellow with simple white glyph text, label 15px, big number 40px + unit `งาน`/`%`): `งานแจ้งซ่อมทั้งหมด` = `kpi.total`, `ดำเนินการแล้วเสร็จ` = `kpi.closed`, `งานคงค้าง` = `kpi.pending`, `อัตราปิดงาน` = `kpi.completionRate` (show number trimmed e.g. `20` or `30.7`; component helper `fmtPct`).
- Middle row (2 cards, left ~52% right ~48%, minHeight ~390px, border 2px dark green `#0b4d2c`): left header strip `สัดส่วนงานที่ดำเนินการแล้ว` dark green white bold; content: `ExportDonut` size 310 thickness 58 with `data.closedCategories` segments (`value: count`, color) centerLabel `kpi.closed`, centerSublabel `งานแล้วเสร็จ`, track `#e6eee9`, dark text; right legend rows color dot + category name + `${count} งาน (${trimmed percent}%)` (if no closed categories show `'ยังไม่มีงานที่ปิดในเดือนนี้'`). Right card header strip dark green `ประเด็นสำคัญของเดือน`; numbered 1–4 green circles with `data.insights` rows each bottom border `#dfece4`.
- Bottom row: left card red border `#ef6b6b` header strip `#e33b3b` white `งานที่ไม่สามารถซ่อมได้`; big count `data.unrepairable.length` red `#e33b3b` + `งาน`; if 0 show `'ไม่มีงานที่ระบุว่าไม่สามารถซ่อมได้'`, else list first 3 issues muted. Right card yellow border `#f1c232` header strip `#f7bf1a` dark text `งานคงค้าง ${data.pendingTotal} งาน`; list `data.pending` (max 6) numbered yellow circles + issue (ellipsis 1 line); if `pendingTotal > 6` show `และอีก ${pendingTotal - 6} งาน` bottom right; if empty `'ไม่มีงานคงค้าง'`.
- Bottom: `ExecutiveSummaryBar({ text: data.summary })`.

- [ ] **Step 2: Wire top button `monthly-png`**

In view: `const data = computeMonthlySummaryData({ tickets, month, section: section as SectionKey }); const { root, cleanup } = await mountHidden(<MonthlySummaryDocument data={data} />, 1920); try { await downloadNodeAsPng(root, { width: 1920, height: 1080, fileName: \`monthly-summary_${month}.png\` }); } finally { cleanup(); }`; success `'ดาวน์โหลดสรุปเดือน PNG แล้ว'`.

- [ ] **Step 3: Verify**

`npx tsc --noEmit`, eslint changed files. Click `ดาวน์โหลดสรุปเดือน PNG`: downloaded PNG is exactly 1920×1080, shows real totals for selected month (default `2026-12`), logo/title/sections present; change section to `maint` and confirm title/section label/data change; empty month shows 0 values without NaN.

- [ ] **Step 4: Commit**

```bash
git add starter-next-ts/src/sections/maintenance-control/report-export/templates/monthly-summary-document.tsx starter-next-ts/src/sections/maintenance-control/realtime-report-view.tsx
git commit -m "feat: add monthly summary PNG export"
```

---

### Task 6: Auto-generated LINE summary + wire LINE button

**Files:**
- Modify: `src/sections/maintenance-control/realtime-report-view.tsx`

**Interfaces:**
- Consumes: `buildLineSummary` (Task 2), existing `handleCopyLine`, `saveLineReportSnapshot`.

- [ ] **Step 1: Generate and sync line text**

In view: `const generatedLineText = useMemo(() => buildLineSummary({ tickets, month, section: section as SectionKey, manpower: { techCount, asrsCount } }), [tickets, month, section, techCount, asrsCount]);` `const [lineText, setLineText] = useState(generatedLineText);` `useEffect(() => { setLineText(generatedLineText); }, [generatedLineText]);` Keep manual edits until dependency changes (effect resets on generation change). Remove unused `LINE_REPORT_TEMPLATE` import from view.

- [ ] **Step 2: Wire top button and reset**

Top `line` key runs existing `handleCopyLine` (copy current `lineText` to clipboard + `saveLineReportSnapshot` + toast) — refactor so both top button and card `คัดลอกสำหรับ LINE` call it directly (top button handler may bypass `runExport` loading or use simple guard; must still copy + snapshot). "สร้างใหม่" button sets `setLineText(generatedLineText)` and toast `'สร้างข้อความสรุปใหม่แล้ว'`. Update card subtitle text from `'ระบบเรียบเรียงจากข้อมูลจำลอง...'` to `'ระบบเรียบเรียงจากข้อมูลงานจริงในระบบ สามารถแก้ไขข้อความก่อนคัดลอกส่งทาง LINE ได้'`.

- [ ] **Step 3: Verify**

`npx tsc --noEmit`, eslint view. In browser: textarea shows real numbers matching selected month/section; edit text then click top `สรุป KPI ส่ง LINE` → clipboard has edited text and success toast + snapshot saved; change month/section → textarea regenerates; click `สร้างใหม่` restores generated text.

- [ ] **Step 4: Commit**

```bash
git add starter-next-ts/src/sections/maintenance-control/realtime-report-view.tsx
git commit -m "feat: auto-generate LINE KPI summary from live tickets"
```

---

### Task 7: Executive dashboard PNG template + button

**Files:**
- Create: `src/sections/maintenance-control/report-export/templates/executive-dashboard-document.tsx`
- Modify: `src/sections/maintenance-control/realtime-report-view.tsx`

**Interfaces:**
- Consumes: `DashboardData` (Task 2), `formatFileTimestamp`, parts, render helpers.
- Produces: `ExecutiveDashboardDocument({ data }: { data: DashboardData }): JSX.Element` (root 1920×1080, font `EXPORT_FONT`, white background, padding 32px 44px, `boxSizing:'border-box'`).

- [ ] **Step 1: Create `executive-dashboard-document.tsx`**

Layout per sample `dashboardผู้บริหาร.png`:
- Header: `ExportLogo({ height: 90 })`; centered title `สรุปประสิทธิภาพการปฏิบัติงาน ${data.sectionLabel}` (40px bold dark green), subtitle `ศูนย์กระจายสินค้าวังน้อย | ${data.monthLabel}`, yellow underline.
- 6 KPI stat cards row (white, thin border `#cfe0d5`): each green/blue/yellow/purple circle number 1–6 + label + big value + unit: `งานที่ได้รับมอบหมาย` = `kpi.assigned` (`งาน`), `ปิดงานแล้ว` = `kpi.closed` (`งาน`), `งานคงค้าง` = `kpi.pending` (`งาน`), `อัตราปิดงาน` = `kpi.closeRate` (`%`, trimmed), `กำลังพล` = `data.manpower` (`คน`), `งานปิดต่อคน` = `data.closedPerPerson.toFixed(1)` (`งาน`). Use colors green `#0b4d2c`, yellow `#f5b400`, blue `#3b82f6`, purple `#7c3aed`.
- Two-column row: left card (border 2px `#0b4d2c`, header strip dark green `กราฟเปรียบเทียบงาน รายเดือน` with legend `งานรับเข้า` dark green square / `ปิดงาน` yellow square): 5 week groups, bars heights proportional to `Math.max(...weekly.received, ...weekly.closed, 1)`, bar area height ~240px, y-axis 0/6/12/18/24 gridlines scaled to max (use 4 gridlines at 0, max/3, 2max/3, max), weeks labels `สัปดาห์ 1..5`. Right card same border header `สัดส่วนงานที่ปิดแล้ว`: `ExportDonut` segments from `data.closedCategories` center `kpi.closed` / `งาน`; legend rows category name `${count} (${trimmed percent}%)`; empty closed → placeholder text.
- Full-width card header strip dark green `วิเคราะห์ประสิทธิภาพกำลังพล`; row of 5 cards when 2 sections (or 3 cards when 1 section): for each `data.sections` two cards: `งานรับต่อคน · ${s.shortName}` = `s.receivedPerManpower.toFixed(1)` unit `งาน/คน`, `งานปิดต่อคน · ${s.shortName}` = `s.closedPerManpower.toFixed(1)` unit `งาน/คน`; last card `กำลังพลรวม` = `data.manpower` unit `คน`. Cards white rounded, label 14px green, number 32px colored (`#0b4d2c`/`#7c3aed` alternate by section index).
- Bottom: `ExecutiveSummaryBar({ text: data.summary })`.

- [ ] **Step 2: Wire top button `dashboard`**

In view: `const data = computeDashboardData({ tickets, month, section: section as SectionKey, manpower: { techCount, asrsCount } }); const { root, cleanup } = await mountHidden(<ExecutiveDashboardDocument data={data} />, 1920); try { await downloadNodeAsPng(root, { width: 1920, height: 1080, fileName: \`executive-dashboard_${month}.png\` }); } finally { cleanup(); }`; success `'ดาวน์โหลด Dashboard ผู้บริหาร แล้ว'`; filename uses `month` (YYYY-MM).

- [ ] **Step 3: Verify**

`npx tsc --noEmit`, eslint changed files. Click `Dashboard ผู้บริหาร`: downloads 1920×1080 PNG matching sample sections with real numbers; select single section and confirm title + 3 performance cards + manpower change; empty tickets no NaN.

- [ ] **Step 4: Commit**

```bash
git add starter-next-ts/src/sections/maintenance-control/report-export/templates/executive-dashboard-document.tsx starter-next-ts/src/sections/maintenance-control/realtime-report-view.tsx
git commit -m "feat: add executive dashboard PNG export"
```

---

### Task 8: Final verification and cleanup

**Files:**
- Modify: any leftovers found (unused imports/helpers in `realtime-report-view.tsx`, `report-metrics.ts`).

- [ ] **Step 1: Confirm all six top buttons are real**

Grep `realtime-report-view.tsx` for `'โหมด Mockup'` and ensure no top-strip button (KPI LINE, PNG, PDF, monthly PNG, Excel, Dashboard) uses it. Confirm only `'ดาวน์โหลดเอกสาร'` inside the LINE card and `'Export PDF'`/`'Export รูปภาพ'` inside the Export Job card remain mock (out of scope).

- [ ] **Step 2: Run all checks and tests**

Run: `npm run test:metrics` (all pass), `npx tsc --noEmit` (no errors), `npx eslint src/sections/maintenance-control/report-export src/sections/maintenance-control/realtime-report-view.tsx` (no errors). Manually click all six buttons on dev server; verify each downloaded file opens with expected type/dimensions/pages and data reflects its mapped filters.

- [ ] **Step 3: Commit cleanup**

```bash
git add -A -- starter-next-ts/src/sections/maintenance-control/report-export starter-next-ts/src/sections/maintenance-control/realtime-report-view.tsx
git commit -m "chore: verify realtime report exports"
```

- [ ] **Step 4: Report to user**

Summarize: which dependency was added where (`package.json` versions), what each does (`modern-screenshot` DOM→PNG, `jspdf` PNG pages→Letter PDF, `xlsx` single-sheet `.xlsx`), files created/modified, and how filters map to each button.
