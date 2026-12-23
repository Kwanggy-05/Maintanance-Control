# Clean Testing Instance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เปิด instance ที่สองของ Maintenance Control บน DB ใหม่ที่มีแต่ master data + admin + อะไหล่ตั้งต้น ให้หัวหน้าเข้าใช้จากเครื่องอื่นใน LAN ได้ โดยไม่แตะข้อมูลทดสอบเดิม

**Architecture:** แยก PostgreSQL database `servicedc_fresh` (schema.sql ไม่มี seed.sql) และรัน backend พอร์ต 3002 + frontend พอร์ต 8085 พร้อม uploads/distDir แยก ใช้ script สร้าง DB และ launcher PowerShell ที่เครื่อง host

**Tech Stack:** Bun, ElysiaJS, PostgreSQL (`pg`), Next.js 16, PowerShell บน Windows

**Spec:** `docs/superpowers/specs/2026-12-23-clean-test-instance-design.md`

## Global Constraints

- ห้ามแก้/ลบ/ย้ายข้อมูลใน `servicedc_db` และห้ามหยุด/แก้ config เดิมของ backend 3001 และ frontend 8084
- Frontend ที่รันอยู่จริง: `C:\starter-next-ts 2\starter-next-ts`; backend: `C:\backend`
- DB ใหม่ชื่อ `servicedc_fresh`, backend port `3002`, frontend port `8085`, uploads `C:\backend\uploads-fresh`, Next distDir `.next-fresh`
- Admin: login `admin`, password `1234` (scrypt hash), active, สิทธิ์ reporter/technician/supervisor/admin ครบ
- Master data: คัดลอกทุกแถวของ `master_data` (26 แถว) จาก `servicedc_db`
- Spare parts: 40 รายการ (8 ต่อ part_category ทั้ง 5 กลุ่ม), stock 200 ต่อรายการ
- ห้าม commit ไฟล์変更ที่มีอยู่ก่อนแล้วโดยไม่เกี่ยวข้อง (frontend มีไฟล์ที่ user แก้ค้างอยู่)
- เปิด firewall เฉพาะ inbound TCP 8085; backend 3002 ไม่เปิดออก LAN

## Review Focus

- `admin` / `1234` ต้อง login ผ่านหน้าเว็บได้ (ฟอร์มเดิม min 6 จึงต้องลดเหลือ 4) และรหัสผิดต้องไม่เข้า
- หน้าที่มีข้อมูลว่างทั้งหมด (tickets, assets, members, requests, reports) ต้องโหลดได้ไม่ error และไม่แสดงข้อมูลทดสอบ
- `servicedc_db` กับ instance เดิม 3001/8084 ต้องไม่ถูกแก้/หยุดระหว่างติดตั้ง
- `init-clean-db.ts` ต้องปฏิเสธการรันซ้ำเมื่อ `servicedc_fresh` มีตารางอยู่แล้ว
- เครื่องอื่นใน LAN ต้องเข้า `http://<LAN-IP>:8085` ได้ และ 3002 ต้องผูกเฉพาะ localhost/ไม่ต้องเปิด firewall

---

### Task 1: Fresh spare-parts dataset

**Files:**
- Create: `C:\backend\scripts\fresh-data.ts`
- Test: `C:\backend\tests\fresh-data.test.mts`

**Interfaces:**
- Produces:
  - `type FreshSparePart = { code: string; barcode: string; name: string; unit: string; costPerUnit: number; stockQty: number; reorderPoint: number; categoryCode: string; storageLocation: string; supplierName: string }`
  - `const FRESH_SPARE_PARTS: FreshSparePart[]`

- [ ] **Step 1: Write failing test**

`C:\backend\tests\fresh-data.test.mts`:
```ts
import { expect, test } from 'bun:test';
import { FRESH_SPARE_PARTS } from '../scripts/fresh-data';

test('40 fresh spare parts across all 5 categories with plenty of stock', () => {
  expect(FRESH_SPARE_PARTS).toHaveLength(40);
  for (const code of ['PART-EL', 'PART-ASRS', 'PART-MECH', 'PART-UTIL', 'PART-IT']) {
    expect(FRESH_SPARE_PARTS.filter((p) => p.categoryCode === code)).toHaveLength(8);
  }
  expect(new Set(FRESH_SPARE_PARTS.map((p) => p.code)).size).toBe(40);
  expect(new Set(FRESH_SPARE_PARTS.map((p) => p.barcode)).size).toBe(40);
  for (const part of FRESH_SPARE_PARTS) {
    expect(part.stockQty).toBeGreaterThanOrEqual(200);
    expect(part.reorderPoint).toBeLessThan(part.stockQty);
    expect(part.costPerUnit).toBeGreaterThan(0);
    expect(part.name.length).toBeGreaterThan(0);
    expect(part.unit.length).toBeGreaterThan(0);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd C:\backend; bun test tests/fresh-data.test.mts`
Expected: FAIL because `scripts/fresh-data.ts` does not exist.

- [ ] **Step 3: Implement dataset**

`C:\backend\scripts\fresh-data.ts` exports `FreshSparePart` และ `FRESH_SPARE_PARTS` ตาม interface:
- 8 รายการต่อ `PART-EL`, `PART-ASRS`, `PART-MECH`, `PART-UTIL`, `PART-IT`
- ชื่ออะไหล่ภาษาไทย/อังกฤษตามหมวด (เช่น `หลอด LED High Bay 120W`, `Photoelectric Sensor`, `สายพานลำเลียง`)
- `code` ไม่ซ้ำรูปแบบ `FRESH-EL-01` ... `FRESH-IT-08`, `barcode` 13 หลักไม่ซ้ำ,
  `stockQty: 200`, `reorderPoint: 10`, `unit: 'ชิ้น'`, `costPerUnit` 50–5000,
  `storageLocation: 'คลังอะไหล่กลาง'`, `supplierName: 'ผู้จำหน่ายอะไหล่ทดสอบ'`

- [ ] **Step 4: Run test to verify it passes**

Run: `cd C:\backend; bun test tests/fresh-data.test.mts`
Expected: `1 pass`

- [ ] **Step 5: Commit (backend repo)**

```powershell
cd C:\backend
git add scripts/fresh-data.ts tests/fresh-data.test.mts
git commit -m "feat: add fresh-instance spare parts dataset"
```

---

### Task 2: Clean database initializer

**Files:**
- Create: `C:\backend\scripts\init-clean-db.ts`

**Interfaces:**
- Consumes: `env` from `../src/config/env`, `hashPassword` from `../src/modules/auth/password`, `FRESH_SPARE_PARTS` from `./fresh-data`
- Produces: database `servicedc_fresh` ready with schema, master_data, admin, 40 spare parts

- [ ] **Step 1: Implement `C:\backend\scripts\init-clean-db.ts`**

ลำดับการทำงาน:
1. Constants: `TARGET_DB = 'servicedc_fresh'`, `ADMIN_LOGIN = 'admin'`, `ADMIN_PASSWORD = '1234'`; validate target name `/^[a-z_][a-z0-9_]*$/`.
2. สร้าง config ปลายทางจาก `env.database` โดยเปลี่ยน database เป็น `TARGET_DB` (รองรับทั้ง `connectionString` และ `DB_*`); ถ้า `connectionString` ให้ parse URL แล้ว set `pathname = '/' + TARGET_DB`; ถ้าเป็น object ให้ spread แล้ว Override `database`.
3. ต่อ maintenance DB `postgres` ด้วย config เดียวกัน (database `postgres`) — ถ้า `pg_database` ไม่มี `TARGET_DB` ให้ `CREATE DATABASE "servicedc_fresh"`; ถ้ามีแล้วใช้ต่อ.
4. ต่อ `TARGET_DB`; query `pg_tables` ใน `public` — ถ้ามีตารางมากกว่า 0 ให้ throw ข้อความภาษาไทยแจ้งว่า DB มีตารางอยู่แล้วและไม่ทำอะไรต่อ.
5. อ่าน `../database/schema.sql` (relative to script) แล้ว `BEGIN` → รัน schema → คัดลอก `master_data`:
   - อ่านแถวทั้งหมดจาก source (`env.database`, DB เดิม) `SELECT * FROM master_data ORDER BY id`
   - อ่าน column list ของ `master_data` จาก target
   - insert แถวที่ `parent_id IS NULL` ก่อน แล้วจึงแถวที่มี `parent_id` (รักษา id เดิม)
   - insert ด้วย parameterized query ต่อแถว
6. Insert admin:
   `INSERT INTO users (employee_code, full_name, nickname, password_hash, account_status, is_reporter, is_technician, is_supervisor, is_admin, must_change_password) VALUES ($1, $2, $3, $4, 'active', true, true, true, true, false)`
   ด้วย `admin`, `'ผู้ดูแลระบบ'`, `'admin'`, `hashPassword('1234')`
7. Insert spare parts 40 รายการจาก `FRESH_SPARE_PARTS` โดยหา `category_id` จาก `master_data` ที่ `group_code='part_category' AND code = categoryCode` (ถ้าไม่พบ throw) ลง columns:
   `code, barcode, name, unit, cost_per_unit, reorder_point, stock_qty, category_id, supplier_name, storage_location, is_external_purchase, price_mode, cost_incl_vat, is_active`
   ค่า `price_mode='excl'`, `is_external_purchase=false`, `cost_incl_vat=costPerUnit`, `is_active=true`
8. `SELECT setval(pg_get_serial_sequence('master_data','id'), (SELECT MAX(id) FROM master_data))` แล้ว `COMMIT`
9. Print summary: target DB, master_data count, admin login, spare parts count.

- [ ] **Step 2: Typecheck and run script**

Run:
```powershell
cd C:\backend
bun run typecheck
bun scripts/init-clean-db.ts
```
Expected: typecheck ผ่าน, script พิมพ์สรุป `servicedc_fresh`, master_data 25, spare parts 40.

- [ ] **Step 3: Verify target DB contents and safety**

Run:
```powershell
cd C:\backend
bun -e "import pg from 'pg'; import { env } from './src/config/env.ts'; const cfg = env.database.connectionString ? { connectionString: env.database.connectionString.replace(/\/[^/]+$/, '/servicedc_fresh') } : { ...env.database, database: 'servicedc_fresh' }; const c = new pg.Client(cfg); await c.connect(); console.log((await c.query(\"select (select count(*) from master_data)::int as master, (select count(*) from users)::int as users, (select count(*) from spare_parts)::int as parts, (select coalesce(sum(stock_qty),0) from spare_parts)::int as stock, (select count(*) from tickets)::int as tickets, (select count(*) from assets)::int as assets, (select count(*) from material_requests)::int as requests\")).rows[0]); await c.end();"
bun scripts/init-clean-db.ts
```
Expected: `{ master: 26, users: 1, parts: 40, stock: 8000, tickets: 0, assets: 0, requests: 0 }` และรันครั้งที่สองต้อง error ว่า DB มีตารางอยู่แล้วและ exit code ไม่เป็น 0.

- [ ] **Step 4: Commit (backend repo)**

```powershell
cd C:\backend
git add scripts/init-clean-db.ts
git commit -m "feat: add clean database initializer"
```

---

### Task 3: Frontend/backend config for second instance

**Files:**
- Modify: `C:\starter-next-ts 2\starter-next-ts\next.config.ts`
- Modify: `C:\starter-next-ts 2\starter-next-ts\src\auth\view\jwt\jwt-sign-in-view.tsx`
- Modify: `C:\backend\src\index.ts`

**Interfaces:**
- Produces: frontend supports `NEXT_DIST_DIR` env (default `.next`); login form accepts password length ≥ 4; backend supports optional `HOST` env (default unchanged)

- [ ] **Step 1: Add NEXT_DIST_DIR support**

ใน `next.config.ts` เพิ่ม property แรกของ `nextConfig`:
```ts
distDir: process.env.NEXT_DIST_DIR || '.next',
```
โดยไม่แก้ค่า config อื่น

- [ ] **Step 2: Allow 4-character login password**

ใน `jwt-sign-in-view.tsx` เปลี่ยน `SignInSchema.password` จาก `.min(6, ...)` เป็น `.min(4, ...)` (ข้อความแจ้งเตือนระบุ 4 ตัวอักษร) — ไม่แก้การตั้ง/รีเซ็ตรหัสผ่านฝั่ง backend

- [ ] **Step 3: Allow backend to bind localhost for clean instance**

ใน `C:\backend\src\index.ts` เปลี่ยน `app.listen(env.port);` เป็น:
```ts
const hostname = process.env.HOST?.trim();
app.listen(hostname ? { port: env.port, hostname } : env.port);
```
เมื่อไม่มี `HOST` พฤติกรรมเดิมของ 3001 ต้องเหมือนเดิมทุกอย่าง (ไม่แก้ `config/env.ts` เพื่อไม่กระทบ `tests/env.test.mts`)

- [ ] **Step 4: Verify typecheck ทั้งสองฝั่ง**

Run:
```powershell
cd 'C:\starter-next-ts 2\starter-next-ts'; npx tsc --noEmit
cd C:\backend; bun run typecheck
```
Expected: exit 0 (หรือถ้ามี error เดิมจากไฟล์ที่ user แก้ค้าง ให้บันทึกว่าเป็น error เดิมและไม่แก้ไฟล์นั้น)

- [ ] **Step 5: Commit only these files**

Backend repo:
```powershell
cd C:\backend
git add src/index.ts
git commit -m "chore: allow localhost-only bind for secondary instance"
```
Frontend repo:
```powershell
cd 'C:\starter-next-ts 2'
git add starter-next-ts/next.config.ts starter-next-ts/src/auth/view/jwt/jwt-sign-in-view.tsx
git commit -m "chore: support separate clean instance build and login password"
```

---

### Task 4: Launch scripts, build, start, firewall and LAN verification

**Files:**
- Create: `C:\starter-next-ts 2\scripts\start-clean.ps1`
- Create: `C:\starter-next-ts 2\scripts\stop-clean.ps1`
- Create (runtime/untracked): `C:\backend\uploads-fresh`, `C:\starter-next-ts 2\.clean-instance\logs`

**Interfaces:**
- Consumes: DB `servicedc_fresh`, backend source `C:\backend`, frontend source `C:\starter-next-ts 2\starter-next-ts`
- Produces: backend listening `127.0.0.1:3002`, frontend listening `0.0.0.0:8085`; script idempotent

- [ ] **Step 1: Create start script**

`scripts/start-clean.ps1`:
- ค่า `$ErrorActionPreference = 'Stop'`
- รับ parameter `[switch]$Rebuild` (ไม่บังคับ)
- อ่าน `C:\backend\.env` แบบ key=value (ไม่ print ค่า secret) ลง Hashtable
- เตรียม env ของ backend: ใช้ค่าเดิมจาก `.env` แต่ override `PORT=3002`, `DB_NAME=servicedc_fresh`, `UPLOAD_DIR=C:\backend\uploads-fresh`, `HOST=127.0.0.1`, และตั้ง `DATABASE_URL=''` (เพราะ `.env` เดิมมี DATABASE_URL และ `loadEnv` จะใช้ DB_* เมื่อ DATABASE_URL ว่าง)
- เตรียม env ของ frontend: `NEXT_DIST_DIR=.next-fresh`, `API_INTERNAL_URL=http://localhost:3002`
- สร้าง `uploads-fresh` และ `.clean-instance\logs` ถ้ายังไม่มี
- ถ้า port 3002 ยังไม่ listen: start `bun src/index.ts` จาก `C:\backend` โดยส่ง env ของ backend ให้ child (redirect stdout/stderr ไป `.clean-instance\logs\backend.log`)
- ถ้า `.next-fresh\BUILD_ID` ยังไม่มี หรือส่ง `-Rebuild`: รัน `npx next build` ใน `C:\starter-next-ts 2\starter-next-ts` ด้วย env ของ frontend (รอจนจบและ fail ถ้า build ไม่ผ่าน)
- ถ้า port 8085 ยังไม่ listen: start `node_modules\next\dist\bin\next start -p 8085 -H 0.0.0.0` จาก `C:\starter-next-ts 2\starter-next-ts` ด้วย env ของ frontend (redirect ไป `.clean-instance\logs\frontend.log`)
- รอจนทั้งสอง port listen (สูงสุด 60 วิ) แล้ว print URL `http://<LAN-IP>:8085` และ print ว่า 3002 ผูกที่ 127.0.0.1
- ห้ามแตะ process บน port 3001/8084

- [ ] **Step 2: Create stop script**

`scripts/stop-clean.ps1`: หา process ที่ listen port 3002 และ 8085 (`Get-NetTCPConnection -State Listen -LocalPort ...`) แล้ว `Stop-Process -Id ... -Force` เฉพาะ process เหล่านั้น; ถ้าไม่มีให้ print ว่าไม่ได้รันอยู่

- [ ] **Step 3: Build & start clean instance**

Run:
```powershell
cd 'C:\starter-next-ts 2'
powershell -ExecutionPolicy Bypass -File .\scripts\start-clean.ps1
```
Expected: backend 3002 ขึ้นก่อน แล้ว build `.next-fresh` สำเร็จ จากนั้น frontend 8085 ขึ้น; script print URL; `Get-NetTCPConnection -State Listen -LocalPort 3002,8085` เห็น 3002 ผูกที่ `127.0.0.1` และ 8085 ผูกที่ `::`/`0.0.0.0`; log อยู่ที่ `.clean-instance\logs\`

- [ ] **Step 4: Verify login + API from clean instance**

```powershell
$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-RestMethod -Method Post -Uri 'http://localhost:8085/api/auth/sign-in' -WebSession $s -ContentType 'application/json' -Body '{"employeeCode":"admin","password":"1234"}'
(Invoke-WebRequest -Uri 'http://localhost:8085/dashboard/maintenance-control/' -WebSession $s).StatusCode
```
Expected: sign-in คืน `{ user: { employeeCode: 'admin', ... } }` (หรือ success shape ของ API) และหน้า dashboard คืน `200`; ทดสอบรหัสผิด `{"employeeCode":"admin","password":"wrong"}` ต้องไม่สำเร็จ

- [ ] **Step 5: Open firewall for 8085 only**

ตรวจ rule `Get-NetFirewallRule -DisplayName 'Maintenance Control Clean 8085' -ErrorAction SilentlyContinue`; ถ้าไม่มี ให้ลองสร้าง:
```powershell
New-NetFirewallRule -DisplayName 'Maintenance Control Clean 8085' -Direction Inbound -Protocol TCP -LocalPort 8085 -Action Allow -Profile Private,Domain
```
ถ้าไม่มีสิทธิ์ admin ให้แจ้ง user รันคำสั่งนี้ใน PowerShell as Administrator (ห้ามเปิด 3002)
ตรวจว่า 3002 ไม่ได้เปิดออก LAN: `Invoke-WebRequest "http://<LAN-IP>:3002/api/health" -TimeoutSec 3` ต้องไม่สำเร็จ (connection refused/timeout)
ตรวจ LAN IP: `Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch 'Loopback' }` แล้วทดสอบ `Invoke-WebRequest "http://<LAN-IP>:8085/auth/jwt/sign-in/" -UseBasicParsing` ฝั่งเครื่องนี้ต้องได้ 200

- [ ] **Step 6: Verify existing instance untouched**

```powershell
Invoke-WebRequest -Uri 'http://localhost:8084/auth/jwt/sign-in/' -UseBasicParsing | Select-Object -ExpandProperty StatusCode
Get-NetTCPConnection -State Listen -LocalPort 3001,8084 | Select-Object LocalPort,OwningProcess
```
Expected: 8084 ยังตอบ 200 และ 3001/8084 ยังเป็น process เดิม

- [ ] **Step 7: Commit scripts and config**

```powershell
cd 'C:\starter-next-ts 2'
git add scripts/start-clean.ps1 scripts/stop-clean.ps1
git commit -m "chore: add clean instance launcher scripts"
```

---

### Task 5: Empty-page verification, fixes and handoff guide

**Files:**
- Create: `C:\starter-next-ts 2\docs\clean-instance-guide.md`
- Modify (only if verification finds bugs): frontend maintenance-control files related to empty-state rendering

**Interfaces:**
- Consumes: running clean instance 8085, session cookie for `admin`, routes under `/dashboard/maintenance-control`

- [ ] **Step 1: Check all maintenance-control pages with clean data**

ใช้ session cookie จาก Task 4 ยิงทุก route:
`/dashboard/maintenance-control/`, `?tab=overview`, `/accept/`, `/backup/`, `/branch-issue/`, `/closed/`, `/history/`, `/intelligence/`, `/material-request/`, `/members/`, `/realtime-report/`, `/settings/`, `/spare-parts/`, `/tv-realtime/`
Expected: ทุกหน้าคืน HTTP 200 (หรือ redirect ตามที่ออกแบบ เช่น `/overview/` ไปหน้า root) และ HTML ไม่มี error boundary/500; หน้า spare-parts แสดง 40 รายการ, หน้า members แสดง admin 1 คน, หน้าอื่นแสดงสถานะว่าง

- [ ] **Step 2: Fix empty-state bugs found**

ถ้ามีหน้า error/พังตอนข้อมูลว่าง ให้แก้เฉพาะจุดในไฟล์นั้น (guard ค่า null/array ว่าง) รัน typecheck/lint ไฟล์ที่แก้ และ reload หน้านั้นซ้ำจนผ่าน; commit เฉพาะไฟล์ที่แก้:
```powershell
cd 'C:\starter-next-ts 2'
git add <files>
git commit -m "fix: handle empty data on clean instance"
```
ถ้าไม่พบ bug ให้ข้าม step นี้

- [ ] **Step 3: Write handoff guide**

`docs/clean-instance-guide.md` (ภาษาไทย) ระบุ:
- URL: `http://<LAN-IP ของเครื่อง host>:8085`
- login: `admin` / `1234`
- ข้อมูลที่มี: master data, อะไหล่ 40 รายการ สต๊อก 200/รายการ, admin 1 บัญชี
- วิธี start/stop: `scripts\start-clean.ps1`, `scripts\stop-clean.ps1`
- วิธีเปิด firewall 8085 (ถ้ายังไม่ได้เปิด) และหมายเหตุว่าเครื่อง host ต้องเปิดทิ้งไว้
- วิธีสร้างใหม่/ล้าง clean DB: ห้ามลบ `servicedc_db`; ถ้าต้อง reset clean DB ให้ drop `servicedc_fresh` แล้วรัน `bun scripts/init-clean-db.ts` ใหม่

- [ ] **Step 4: Final verification and commit docs/design/plan**

Run:
```powershell
cd 'C:\starter-next-ts 2'
git add docs/superpowers/specs/2026-12-23-clean-test-instance-design.md docs/superpowers/plans/2026-12-23-clean-test-instance.md docs/clean-instance-guide.md
git commit -m "docs: add clean testing instance design, plan and guide"
```
Expected: commit สำเร็จ และ `C:\backend` commit ทั้ง 2 task สำเร็จ; instance 8085 พร้อมใช้
