# Maintenance Control DataGrid Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** เปลี่ยนตารางข้อมูลบนหน้าจอทั้งหมดของ Maintenance Control จำนวน 15 ตาราง ให้ใช้ `DataGrid` จาก `@mui/x-data-grid` และปรับ UI ให้พอดี/สมดุล

**Architecture:** ใช้ `DataGrid` โดยตรงในแต่ละ view/component พร้อม `mcDataGridSx` กลางใน `theme.ts`; ใช้ `autoHeight` และซ่อน toolbar; คง interaction/ข้อมูลเดิมทุกอย่าง

**Tech Stack:** Next.js 16, React 19, MUI 7, `@mui/x-data-grid` 8

**Spec:** `docs/superpowers/specs/2026-12-23-mc-datagrid-tables-design.md`

## Global Constraints

- ใช้ `import { DataGrid } from '@mui/x-data-grid';`
- ห้ามแก้ API/ข้อมูล/ตรรกะธุรกิจ
- ไม่แตะ `report-export/templates/report-document.tsx`

## Review Focus

- ปุ่ม/Select/Checkbox/TextField ในเซลล์ต้องไม่ทำให้คลิกแถวซ้อน (stopPropagation)
- ตารางในฟอร์มแก้ไขจำนวนต้องยังแก้ไขและลบแถวได้
- ตารางที่มีแถวว่างต้องแสดงข้อความว่างภาษาไทย
- ตารางยาวต้องแบ่งหน้าและยังกรอง/ค้นหาด้วย state เดิมได้

### Task 1: Shared DataGrid style

**Files:** Modify `src/sections/maintenance-control/theme.ts`

- [x] เพิ่ม `mcDataGridSx` (หัวตาราง `#f3f6f4`, เส้น `cardBorder`, เซลล์กลางแนวตั้ง, hover เขียวอ่อน, footer กระชับ)

### Task 2: Ticket table + material request + intelligence

**Files:** Modify `src/sections/maintenance-control/components/ticket-table.tsx`, `material-request-view.tsx`, `intelligence-view.tsx`

- [x] เปลี่ยนเป็น DataGrid พร้อม pagination/hideFooter ตามขนาดข้อมูล และคง modal/ปุ่มสถานะ

### Task 3: Members + settings (4 tables)

**Files:** Modify `src/sections/maintenance-control/members-view.tsx`, `settings-view.tsx`

- [x] เปลี่ยนเป็น DataGrid; คง Select สถานะ, Checkbox สิทธิ์, ปุ่มแก้ไข/รีเซ็ต, ปุ่มในตาราง settings

### Task 4: Spare parts (2 tables)

**Files:** Modify `src/sections/maintenance-control/spare-parts-view.tsx`

- [x] เปลี่ยน stock + ledger เป็น DataGrid พร้อม pagination

### Task 5: Branch issue (4 tables)

**Files:** Modify `src/sections/maintenance-control/branch-issue-view.tsx`

- [x] เปลี่ยนรายการจ่าย/คืน (แก้ไขจำนวนได้, hideFooter), รายงานสต๊อก (คอลัมน์เปลี่ยนตามแท็บ), ประวัติเอกสาร

### Task 6: History table

**Files:** Modify `src/sections/maintenance-control/history-view.tsx`

- [x] เปลี่ยนตารางประวัติเป็น DataGrid; คลิกแถวเปิด Dialog แสดงรายละเอียดเดิม (สรุป, ค่าใช้จ่าย, อะไหล่, log)

### Task 7: Verify

- [x] `npx tsc --noEmit`
- [x] `npm run lint`
- [x] `npm run build`
