# คำขอยกเลิกใบงานและการอนุมัติ — Design

วันที่: 2026-12-25

## ความต้องการ

- กล่องยกเลิกใบงานในรายละเอียดใบงาน
  - supervisor ยกเลิกได้ทันที ไม่ต้องส่งคำขอ
  - สิทธิ์อื่น (technician, admin) ต้องส่งคำขอยกเลิกใบงานให้ supervisor อนุมัติก่อน
- เพิ่มเมนูย่อย "คำขอยกเลิกใบงาน" ใต้กลุ่มติดตามใบแจ้งซ่อม (ต่อจากภาพรวมงานซ่อม)
  - supervisor และ admin เห็นหน้านี้ได้
  - เฉพาะ supervisor ที่กดอนุมัติหรือไม่อนุมัติได้
  - admin ดูหน้าคำขอได้อย่างเดียว อนุมัติ/ไม่อนุมัติไม่ได้ (แต่ส่งคำขอจากรายละเอียดใบงานได้)
- หน้าติดตามใบแจ้งซ่อม
  - เพิ่มแท็บ "คำขอยกเลิกใบงานของฉัน"
  - เพิ่มสถานะ "รออนุมัติยกเลิก" ในตัวกรองสถานะ
  - อนุมัติแล้วใบงานเป็น "ยกเลิกงาน"; ไม่อนุมัติแล้วกลับไปดำเนินการซ่อมต่อในสถานะเดิมก่อนส่งคำขอ

## เป้าหมาย / ไม่รวมในรอบนี้

- เป้าหมาย: ใบงานไม่ถูกยกเลิกทันทีเมื่อส่งคำขอ, มีประวัติคำขอและผลการพิจารณา, ใบงานถูกพักระหว่างรออนุมัติ
- ไม่รวม: การถอนคำขอ, ช่องหมายเหตุการพิจารณา, การแจ้งเตือนPush/กระดิ่งแบบใหม่, การส่งคำขอโดย reporter

## ทางเลือกที่พิจารณา

1. **เพิ่มสถานะ `pending_cancel` ใน tickets + ตาราง `ticket_cancel_requests` (เลือก)**
   - สถานะ "รออนุมัติยกเลิก" เป็นสถานะจริงของใบงาน ใช้กับตัวกรอง/รายงาน/TV ได้ตรงกัน
   - เก็บประวัติคำขอหลายครั้งต่อใบงานได้ (ส่งใหม่หลังถูกปฏิเสธ)
   - ต้องแก้ทั้ง enum, mapper, status maps ฝั่ง frontend/backend
2. เก็บคำขอในตารางแยกอย่างเดียว ไม่เพิ่มสถานะใบงาน
   - แก้สถานะเดิมน้อยกว่า แต่ต้อง derive สถานะ نمایشจากคำขอในทุกหน้าจอ และเสี่ยงไม่ตรงกัน
3. เพิ่มคอลัมน์คำขอบนตาราง tickets โดยตรง
   - ง่ายที่สุด แต่เก็บประวัติหลายคำขอต่อใบงานไม่ได้ และรายการคำขอปนกับข้อมูลใบงาน

## การออกแบบที่เลือก

### สิทธิ์

| การกระทำ | technician | supervisor | admin | reporter |
|---|---|---|---|---|
| ยกเลิกใบงานทันที (ใบงานที่ยังเปิด) | ไม่ได้ | ได้ | ไม่ได้ | ไม่ได้ |
| ส่งคำขอยกเลิกใบงาน (ใบงานที่ยังเปิด) | ได้ | ไม่ต้อง (ยกเลิกได้เลย) | ได้ | ไม่ได้ |
| เห็นเมนู/หน้า "คำขอยกเลิกใบงาน" | ไม่ได้ | ได้ | ได้ | ไม่ได้ |
| อนุมัติ / ไม่อนุมัติ | ไม่ได้ | ได้ | ไม่ได้ | ไม่ได้ |
| เห็นแท็บ "คำขอยกเลิกใบงานของฉัน" | ได้ | ได้ | ได้ | ได้ |

หมายเหตุ:
- ผู้ใช้ที่มีหลายบทบาท ถ้ามี supervisor ถือสิทธิ์ supervisor (ยกเลิกทันที)
- ใบงานที่รออนุมัติยกเลิกอยู่ supervisor ต้องอนุมัติ/ไม่อนุมัติคำขอนั้น (ยกเลิกตรงซ้ำไม่ได้) เพื่อให้คำขอไม่ค้าง

### ฐานข้อมูล (backend `C:\backend`)

- เพิ่มค่า `pending_cancel` ใน enum `ticket_status`
- ตารางใหม่ `ticket_cancel_requests`
  - `id` bigint identity PK
  - `ticket_id` bigint not null references tickets(id)
  - `requested_by` bigint references users(id), `requested_by_name` varchar(150) snapshot
  - `requested_at` timestamptz default now()
  - `reason` text not null
  - `status` varchar(20) not null check in ('pending','approved','rejected')
  - `previous_status` ticket_status not null (สถานะใบงานก่อนถูกพัก)
  - `reviewed_by` bigint references users(id), `reviewed_by_name` varchar(150), `reviewed_at` timestamptz
- unique partial index กันคำขอ pending ซ้อนกันต่อใบงาน
- เพิ่มไฟล์ migration `2026-12-25-ticket-cancel-approval.sql` และอัปเดต `database/schema.sql` ให้ fresh DB สร้างได้ครบ

### Backend API

- `POST /api/tickets/:ticketNo/cancel` body `{ reason }` (มีอยู่เดิม)
  - เฉพาะ supervisor; ยกเลิกใบงานทันที (สถานะ `cancelled` + ปิดคิว) ใบงานต้องเปิดอยู่และไม่อยู่ระหว่าง `pending_cancel`
- `POST /api/tickets/:ticketNo/cancel-request` body `{ reason }`
  - เฉพาะ technician/admin ที่ไม่ใช่ supervisor; เหตุผลห้ามว่าง; ใบงานต้องเปิดอยู่และไม่มีคำขอ pending
  - ตั้ง `tickets.status = 'pending_cancel'`, บันทึกคำขอ `pending` + `previous_status`, เพิ่ม history/audit
- `GET /api/cancel-requests` (supervisor/admin)
  - คืนรายการคำขอทั้งหมดพร้อมข้อมูลใบงาน (เลขที่, ปัญหา, สถานะใบงาน, ผู้ขอ, เหตุผล, ผลพิจารณา) เรียง pending ก่อน
- `POST /api/cancel-requests/:id/approve` (supervisor)
  - คำขอต้อง pending; ตั้งคำขอ `approved`, ใบงาน `cancelled` + ปิดคิว, history/audit
- `POST /api/cancel-requests/:id/reject` (supervisor)
  - คำขอต้อง pending; ตั้งคำขอ `rejected`, ใบงานกลับเป็น `previous_status`, history/audit
- `GET /api/tickets` แนบ `cancelRequests` (รายการคำขอของใบงานนั้น) เพื่อให้ modal และแท็บ "ของฉัน" ใช้ได้โดยไม่ต้องเรียก API เพิ่ม
- ระหว่าง `pending_cancel`: ห้ามเปลี่ยนสถานะ/แก้ไข/บันทึกงานซ่อม (backend บังคับ + frontend ปิดปุ่ม)

### Frontend

- `TicketStatus` เพิ่ม `pending_cancel` พร้อม label "รออนุมัติยกเลิก" และสีใน `TICKET_STATUS_META`
- `StatusGroup` เพิ่ม `pending_cancel` ใน `STATUS_GROUPS`/`GROUP_BY_STATUS`/`countByGroup`
- อัปเดตทุกแผนที่สถานะที่ exhaustive: overview colors/summary, status legend, report metrics, TV realtime, mobile pills
- รายละเอียดใบงาน:
  - supervisor: กล่องเดิม "ยืนยันยกเลิกงาน" ยกเลิกทันที
  - technician/admin: ปุ่ม "ส่งคำขอยกเลิกใบงาน"
  - reporter เห็นกล่องแบบปิดใช้งานพร้อมข้อความแจ้งสิทธิ์
  - ถ้าใบงาน `pending_cancel` แสดงสถานะรออนุมัติและเหตุผลที่ส่งไว้ ไม่มีฟอร์มส่งซ้ำ; supervisor เห็นปุ่มอนุมัติ/ไม่อนุมัติในกล่องนี้
- Sidebar เพิ่มเมนูย่อย "คำขอยกเลิกใบงาน" path `/dashboard/maintenance-control/tracking/cancel-requests`
  - กรอง nested children ตามสิทธิ์ใน `layouts/dashboard/layout.tsx` ด้วย
  - หน้าใหม่ guarded ด้วย supervisor/admin; ปุ่มอนุมัติ/ไม่อนุมัติแสดงเฉพาะ supervisor
- หน้าติดตาม:
  - เพิ่มแท็บ "คำขอยกเลิกใบงานของฉัน" ทั้ง desktop และ mobile
  - กรองใบงานที่มีคำขอส่งโดยผู้ใช้ปัจจุบัน (จาก `cancelRequests`)
  - ตัวกรองสถานะแสดงกลุ่ม "รออนุมัติยกเลิก" อัตโนมัติจาก `STATUS_GROUPS`
  - หน้า overview/report/TV รองรับสถานะใหม่ผ่าน mapping กลาง

### ทดสอบ

- Backend: supervisor ยกเลิกทันที, technician/admin ยกเลิกตรงไม่ได้, ส่งคำขอ -> pending_cancel, อนุมัติ -> cancelled, ไม่อนุมัติ -> กลับ previous_status, admin อนุมัติไม่ได้, กันคำขอซ้อน, กันแก้ไขระหว่าง pending
- Frontend: `permissions.test.mts` ครอบ canAccessMcPath/canApproveCancelRequests/path ใหม่, utils test ของ status group, `tsc --noEmit`, `next build`
- ตรวจ migration กับทั้ง `servicedc_db` และ `servicedc_fresh`
