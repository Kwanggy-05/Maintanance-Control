# Realtime Report — Real Export (Design)

Date: 2026-12-21
Page: `/dashboard/maintenance-control/realtime-report`
Component: `starter-next-ts/src/sections/maintenance-control/realtime-report-view.tsx`
Samples: `pageMaintenance_Service/ตัวอย่างการส่งออก/`

## Intent

The six buttons on the top strip of the realtime report page are currently mock
toasts. Make them produce real files/outputs from the live ticket data, matching
the provided samples:

1. สรุป KPI ส่ง LINE — copy the text currently in "สรุป KPI ประจำเดือน สำหรับส่ง LINE"
2. ดาวน์โหลดรูป PNG — tall full-page report PNG (sample: 1600×5710)
3. ส่งออก PDF — multi-page Letter PDF (sample: 9 pages)
4. ดาวน์โหลดสรุปเดือน PNG — 1920×1080 monthly summary PNG
5. ส่งออก Excel — single-sheet `รายการงาน` `.xlsx`
6. Dashboard ผู้บริหาร — 1920×1080 executive dashboard PNG (downloads immediately)

After the work is done, report to the user which dependencies were added, where,
and how they are used.

## Goals

- Every button works with real `initialTickets` + manpower state and triggers a
  real download (except "สรุป KPI ส่ง LINE", which copies to clipboard and saves a
  snapshot).
- Outputs visually follow the sample files closely (layout, sections, colors).
- LINE summary text is generated from real tickets automatically and remains
  editable before copying.
- Exports with zero tickets still render a valid file with zero values/empty
  states.

## Non-goals

- Changing the page's existing filters, charts, KPI cards, or live feed behavior
  (except the LINE textarea generation and wiring the six buttons).
- Real LINE sharing/deep-link; only clipboard copy + existing
  `saveLineReportSnapshot`.
- Ticket photos in any export (samples do not include photos).
- Other mock buttons on the page (e.g. "ดาวน์โหลดเอกสาร" inside the LINE card)
  stay as-is.
- Server-side rendering/worker PDF generation.
- `.xls` (legacy) output.

## Approaches considered

1. **HTML/SVG export templates → rasterize PNG + assemble PDF + SheetJS (chosen)**
   Build off-screen HTML/SVG templates sized like the samples. Use
   `modern-screenshot` to turn DOM into PNG, `jspdf` to assemble Letter pages,
   `xlsx` for Excel. Libraries are dynamically imported only when a button is
   clicked. Pros: Thai text/layout easy to match samples using the same
   CSS/SVG skills; immediate downloads. Cons: 3 new dependencies; full report
   capture takes ~1–3s.
2. **Canvas 2D custom renderer** — no raster libs, but lots of manual text
   wrapping/table/chart code, harder to maintain. Rejected.
3. **Print route + browser print dialog for PDF** — sample PDF was made with
   Chrome print, but requires manual "Save as PDF" and still needs libs for
   PNG/Excel. Rejected.

## Dependencies to add (root: `starter-next-ts/package.json`)

- `modern-screenshot` — DOM → PNG.
- `jspdf` — assemble PNG pages into a downloadable PDF.
- `xlsx` — build and download `.xlsx` workbook.

All three are loaded with dynamic `import()` inside export handlers so they do
not bloat the initial page bundle.

## Filter mapping (user decision)

- **Export Job filters** (`reportPeriod`, `reportMonth`, `reportFrom`,
  `reportTo`, `reportSection`, `reportStatus`, `reportCategory` → existing
  `reportTickets`): used by **ดาวน์โหลดรูป PNG**, **ส่งออก PDF**, **ส่งออก Excel**.
- **Top strip filters** (`month`, `section`; manpower `techCount`/`asrsCount`):
  used by **สรุป KPI ส่ง LINE**, **ดาวน์โหลดสรุปเดือน PNG**, **Dashboard ผู้บริหาร**.
  - Month population = "as of end of selected month": tickets whose parsed
    `createdAt` date is on or before the last day of the selected month. This
    includes older carried-over open tickets (samples include Oct/Nov tickets in
    the December reports) and uses current statuses (no historical snapshots).
    Parse failures are outside the month filter.
  - Section match: `all` = both; `maint` = `ส่วนงานซ่อมบำรุงเทคนิค`;
    `asrs` = `ส่วนงาน Support ASRS`.
  - When `section` is one section, every section-scoped block (LINE section
    lines, dashboard performance cards, PDF section cards, titles, subtitles,
    executive summaries) reflects only that section; the other section is
    omitted. When `section = all`, combined title stays `แผนกเทคนิค` and lists
    both sections + combined figures.
  - `periodType` (daily/yearly/monthly) does not change export data or add new
    pickers; it stays as-is in the UI and snapshot filters. Month picker governs.
  - Manpower for a specific section filter uses that section's count; `all` uses
    `techCount + asrsCount`.

## Metric definitions (single source of truth in `report-metrics.ts`)

General: `closed = status === 'closed'`; `cancelled = status === 'cancelled'`;
`active = tickets.filter(t => t.status !== 'cancelled')`; `pending = active - closed`.
Rates use 1 decimal where samples show decimals (e.g. 30.7%) and guard divide-by-zero.

- **Report PNG / PDF (reportTickets)**: `total = reportTickets.length`,
  `inProgress = non-closed && non-cancelled`, `closed`, `efficiency = closed / total`.
  Category bar chart from reportTickets grouped by `category` sorted count desc
  (palette `CATEGORY_COLORS`), percent of total. Section cards:
  - `reportSection = 'all'`: up to 2 sections sorted by total, each using its own
    manpower count in meta/per-person values, plus combined card
    `รวมทั้งแผนกเทคนิค` using `techCount + asrsCount`.
  - `reportSection` = one section: show only that section's card with its own
    manpower count; omit the combined card.
  - Card meta: `ทั้งหมด N งาน · ปิดแล้ว N · คงค้าง N`; combined card
    `ทั้งหมด N · ปิดแล้ว N · กำลังพล M คน · คงค้าง N`.
- **Monthly summary PNG (top-filtered)**: total = all, completed = closed,
  pending = active - closed, rate = closed / total. Donut = closed tickets by
  category. Unrepairable = tickets with `status === 'need_replace'` or
  `repairResult === 'ต้องเปลี่ยนใหม่'`. Pending list = pending tickets sorted
  carried-over first, then oldest `createdAt`, top 6 + "และอีก N งาน".
  Insights = 4 auto lines from real numbers: top closed category + %, second
  category + note, overall rate + pending, follow-up recommendation.
- **Executive dashboard PNG (top-filtered)**: assigned = active count,
  closed, pending = assigned - closed, rate = closed / assigned, manpower =
  section-aware count above, closed per person = closed / manpower.
  Weekly chart = weeks 1–5 of the selected month (days 1–7, 8–14, 15–21,
  22–28, 29–31): งานรับเข้า = tickets created that week, ปิดงาน = tickets
  (including carried-over) with `closedAt` that week (parse Buddhist dates).
  Donut = closed tickets by category. Performance cards: received/manpower and
  closed/manpower for each included section, plus total manpower card; when a
  single section is selected only that section's two cards + its manpower card
  are shown. Title/subtitle/summary use the section label when narrowed.
- **LINE summary (top-filtered)**: generated string follows the existing
  `LINE_REPORT_TEMPLATE` structure but with real values: header with selected
  month/section with `(ข้อมูลจำลอง)` removed; overall assigned/closed/pending/
  close rate (`closed/assigned`); manpower totals and per-section breakdown with
  `งาน/คน`; cancelled count noted as excluded from rate; category list sorted by
  count desc with count, % of assigned, closed, pending; up to 5 pending items
  (`id · issue | status`).
- **Excel**: rows = `reportTickets` in current order. Sheet name `รายการงาน`.
  Columns: `#`, `เลขที่ใบแจ้งซ่อม`, `วันที่แจ้ง`, `อาการ/ปัญหา`, `สถานที่/อุปกรณ์`,
  `ประเภทงาน`, `ส่วนงาน`, `สถานะ`, `ผู้แจ้ง`, `แผนกผู้แจ้ง`, `ช่างผู้รับงาน`,
  `วันที่รับงาน`, `วันที่ปิดงาน`, `ระยะเวลา (ชม.)`. Header row bold, sensible column
  widths; status shown as Thai label (`TICKET_STATUS_META`).

## Output specifications

All files download via a temporary `<a download>` with a blob URL; filenames use
`<slug>_<YYYYMMDD-HHmm>.<ext>` (monthly/dashboard use `_<YYYY-MM>`).

1. **สรุป KPI ส่ง LINE**
   - `lineText` state initializes from generated text and resets whenever the
     top filter, tickets, or manpower changes (manual edits persist until then).
   - Top button calls the same handler as "คัดลอกสำหรับ LINE": copy current
     `lineText` to clipboard + `saveLineReportSnapshot` + toast.
   - "สร้างใหม่" resets to freshly generated text.
   - Card description changes to say it is generated from real ticket data.
2. **ดาวน์โหลดรูป PNG** — 1600px wide, auto height, white background. Header:
   dark green bar with yellow `GLOBAL HOUSE · MAINTENANCE CONTROL`, title
   `รายงาน Real-time แยกประเภทงาน`, `หน่วยงาน: แผนกเทคนิค วันที่รายงาน:
   DD/MM/YYYY HH:mm:ss` (current time, Buddhist year). Body: 3 KPI cards,
   `ปริมาณงานแยกตามประเภท` horizontal bars (count + %), `รายการงาน Real-time`
   table with columns `#`, `เลขที่ใบแจ้งซ่อม`, `อาการ / ปัญหา`, `ประเภทงาน`,
   `สถานะ`, `แจ้งเมื่อ` (durationText), `วันที่แจ้ง` (date part of createdAt);
   issue cell clamps to 2 lines with ellipsis.
3. **ส่งออก PDF** — Letter portrait (612×792pt), each page rendered as a
   1275×1650 image. Page 1: title + dark green REAL-TIME bar + 3 KPI cards +
   category bars + category donut + section % cards. Pages 2+: job list cards
   (id, category/section, status chip, issue, duration) chunked to fit pages
   (fixed card height, 2-line clamp). Footer every page: report title with
   month, generated timestamp, `page/total`. Empty list still yields page 1.
4. **ดาวน์โหลดสรุปเดือน PNG** — 1920×1080. Global House logo `/logo/global-logo.png`,
   centered title `สรุปการปฏิบัติงาน <section label or แผนกเทคนิค>`, subtitle
   `ศูนย์กระจายสินค้าวังน้อย | ประจำเดือน <Thai month>`; 4 KPI cards; left
   `สัดส่วนงานที่ดำเนินการแล้ว` donut + legend; right `ประเด็นสำคัญของเดือน`
   (4 numbered lines); bottom-left `งานที่ไม่สามารถซ่อมได้`; bottom-right
   `งานคงค้าง N งาน`; bottom Executive Summary bar.
5. **ส่งออก Excel** — see metric definitions; `.xlsx`.
6. **Dashboard ผู้บริหาร PNG** — 1920×1080. Logo, title
   `สรุปประสิทธิภาพการปฏิบัติงาน <แผนกเทคนิค | section label>`, subtitle
   `ศูนย์กระจายสินค้าวังน้อย | <Thai month>`; 6 KPI cards (assigned, closed,
   pending, rate, manpower, closed/person); weekly grouped bar chart; closed
   donut; `วิเคราะห์ประสิทธิภาพกำลังพล` (5 cards when `all`, 3 cards for a
   single section: received/person, closed/person, manpower); Executive Summary bar.

## Architecture / files

New folder `starter-next-ts/src/sections/maintenance-control/report-export/`:

- `report-metrics.ts` — pure data derivation, Thai formatting, category colors,
  LINE text builder, insight/summary text builders, date/time helpers.
- `templates/report-document.tsx` — full report PNG template + PDF summary page
  and PDF job-page templates.
- `templates/monthly-summary-document.tsx` — 1920×1080 monthly summary.
- `templates/executive-dashboard-document.tsx` — 1920×1080 executive dashboard.
- `render.ts` — dynamic imports + helpers: render React template into a hidden
  off-screen container (fixed left: -10000px), wait for `document.fonts.ready`
  and images, `domToPng`, download blob, cleanup; `assemblePdf(pageNodes, fileName)`;
  `downloadXlsx(rows, fileName)`.

Modify `realtime-report-view.tsx`: wire six buttons with per-button loading state
(`exporting: string | null`) disabling buttons while busy; success/error toasts;
auto-generated `lineText`; reuse existing `handleCopyLine` logic for the top LINE
button. Existing visual styling of templates lives in the new folder; page UI
changes are limited to button handlers/loading and LINE card copy.

## Constraints & edge cases

- Ticket dates are Buddhist era `DD/MM/YYYY HH:mm:ss`; month input is Gregorian.
- Off-screen templates use inline styles / plain HTML+SVG (no MUI Theme
  dependency needed inside export nodes) and explicit hex colors from
  `MC_COLORS`/sample palette so screenshots are deterministic.
- Wait for fonts + logo image decode before capture; always remove hidden
  container in `finally`; revoke object URLs.
- Guard divide-by-zero (0 tickets), empty categories/donuts, invalid dates,
  missing `closedAt`; long text clamped/ellipsized.
- Loading state prevents duplicate exports; dynamic import failure shows error
  toast.
- Thai text uses system/browser Thai font fallback; avoid relying on latin-only
  webfonts for Thai glyphs.

## Verification

- `npx tsc --noEmit` and eslint on changed files pass.
- Manually click each of the six buttons on the dev server; downloaded files
  exist, open correctly, have expected dimensions/page count and reflect the
  selected filters. Compare against the sample files.

## Left to builder

- Exact spacing/typography to visually match samples at 1600px/1920px/Letter.
- PDF job page chunking strategy based on fixed card height.
- Excel column widths and header styling details.
- Exact Thai wording for generated insights / executive summaries.
