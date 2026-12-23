# Maintenance Control — เปลี่ยนตารางข้อมูลทั้งหมดเป็น MUI DataGrid

วันที่: 2026-12-23
สถานะ: รอการอนุมัติ

## ความต้องการ

- ตารางข้อมูลที่แสดงบนหน้าจอทั้งหมดในส่วน `maintenance-control` ใช้
  `import { DataGrid } from '@mui/x-data-grid'` แทน `@mui/material/Table`
- ปรับ UI ให้ตารางพอดีกับกริด/การ์ด และดูสมดุลทั้งความสูง หัวตาราง ระยะห่าง และการแบ่งคอลัมน์

## ขอบเขต

เปลี่ยนเป็น `DataGrid` จำนวน 15 ตาราง ใน 8 ไฟล์:

1. `components/ticket-table.tsx` — ตารางใบแจ้งซ่อม (คลิกแถวเปิด modal, แถวงานค้างพื้นแดง, ปุ่มดำเนินการ)
2. `material-request-view.tsx` — รายการขอเบิกและอนุมัติ (ป้ายสถานะ, ปุ่มอนุมัติ/ปฏิเสธ/เบิก ERP)
3. `members-view.tsx` — บัญชีสมาชิก (Select สถานะ, Checkbox สิทธิ์, ปุ่มแก้ไข/รีเซ็ตรหัสผ่าน)
4. `intelligence-view.tsx` — Machine History & Reliability
5. `settings-view.tsx` — ข้อมูลกลาง, ทะเบียนอุปกรณ์, แผน PM, Audit Log (4 ตาราง)
6. `spare-parts-view.tsx` — สต๊อกคงเหลือ, Stock Ledger (2 ตาราง)
7. `branch-issue-view.tsx` — รายการอะไหล่ที่จะจ่าย, รายการคืนตามเอกสาร, รายงานสต๊อก (โหมด stock/movement), ประวัติเอกสาร (4 ตาราง)
8. `history-view.tsx` — ตารางประวัติใบแจ้งซ่อมแบบขยายรายละเอียด

### นอกขอบเขต

- `report-export/templates/report-document.tsx` — ตาราง HTML สำหรับ export PNG/PDF ต้องคงไว้เป็น `<table>`
- รายการ NAS Token ใน `backup-view.tsx` และการ์ดรายงานใน `realtime-report-view.tsx` / `tv-realtime-view.tsx` ไม่ใช่ตารางข้อมูล
- ไม่เปลี่ยนโครงสร้างข้อมูล, API, การค้นหา/ตัวกรองภายนอกตาราง และตรรกะธุรกิจ

## แนวทางที่เลือก

- ใช้ `DataGrid` จาก `@mui/x-data-grid` โดยตรงในแต่ละไฟล์ ไม่สร้าง wrapper component ใหม่
- เพิ่ม `mcDataGridSx` ใน `theme.ts` เป็น style กลางของตาราง MC:
  - พื้นหลังโปร่งใส ไม่มีขอบนอก (การ์ดเป็นตัวกำหนดขอบ/มุมโค้ง)
  - หัวตารางสีอ่อน `#f3f6f4`, ตัวอักษรหนา, เส้นแบ่งสี `cardBorder`
  - เซลล์จัดกึ่งกลางแนวตั้ง, ข้อความ 13px, hover แถวโทนเขียวอ่อน
  - footer กระชับ (min-height 44–48), ตัวอักษร 12.5px
- ทุกตารางใช้ `autoHeight`, `disableRowSelectionOnClick`, `showToolbar={false}`
  (ซ่อน toolbar ของ DataGrid เพราะแต่ละหน้ามีช่องค้นหา/ปุ่มควบคุมอยู่แล้ว)
- คอลัมน์ใช้ `flex` + `minWidth` เพื่อกระจายความกว้างพอดีกับการ์ดและเลื่อนแนวนอนได้บนจอเล็ก
- ความสูงแถวปรับตามเนื้อหา: แถวข้อความบรรทัดเดียว ~52, แถวมีข้อความสองบรรทัด ~68–84, แถวมี input/ปุ่ม ~60–72
- ตารางที่มีข้อมูลมากเปิด pagination ฝั่ง client 10 แถว/หน้า (`pageSizeOptions={[10, 25, 50]}`)
  ส่วนตารางรายการในฟอร์ม (รายการจ่าย/คืน) และตารางสั้นใช้ `hideFooter`
- คงการทำงานเดิม: คลิกแถวเปิด modal, ปุ่มในเซลล์หยุด event ไม่ให้ซ้อนกับการคลิกแถว,
  แถวงานค้างพื้นสีเดิมผ่าน `getRowClassName`, แสดงข้อความว่างผ่าน `localeText.noRowsLabel`
- `history-view.tsx`: DataGrid ไม่มี expandable row ในเวอร์ชัน Community จึงเปลี่ยนการแสดงรายละเอียด
  จากการขยายในแถวเป็น Dialog เมื่อคลิกแถว (ปุ่ม/label บอกให้คลิกดูรายละเอียดเหมือนเดิม)

## การตรวจสอบ

- `npx tsc --noEmit` ผ่าน
- `npm run lint` ผ่าน (ไม่มี import ที่ไม่ได้ใช้ เช่น Table components เดิม)
- `npm run build` ผ่าน
- ตรวจ visually ว่าตารางทุกหน้าไม่ล้นการ์ด หัวตาราง/footer ตรงกัน และปุ่ม/interaction เดิมทำงานครบ
