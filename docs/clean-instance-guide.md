# คู่มือใช้งาน Clean Testing Instance (สำหรับหัวหน้า)

## สิ่งที่ได้

- เว็บแยกสำหรับเริ่มทดสอบจากหน้าเปล่า ไม่มีข้อมูลทดสอบปน
- ฐานข้อมูล: `servicedc_fresh` (คนละตัวกับ `servicedc_db` ของเดิม)
- มีข้อมูลตั้งต้นให้:
  - admin 1 บัญชี: login `admin` / รหัสผ่าน `1234`
  - master data 26 รายการ (แผนก, ส่วนงาน, สถานที่, โซน, ประเภทงาน, ประเภทอะไหล่)
  - อะไหล่ 40 รายการ (8 รายการต่อประเภท × 5 ประเภท) สต๊อก 200 ชิ้นต่อรายการ
- ไม่มีข้อมูลใบแจ้งซ่อม, เครื่องจักร, สมาชิกคนอื่น, ใบเบิก ฯลฯ เพื่อให้เริ่มกรอกเอง

## วิธีเข้าใช้งาน

เครื่อง host ต้องเปิดทิ้งไว้ และเครื่องหัวหน้าต้องอยู่ในวง LAN เดียวกัน

1. เปิดเบราว์เซอร์ที่เครื่องหัวหน้า
2. เข้า `http://<LAN-IP ของเครื่อง host>:8085`
   - ค่า LAN IP ล่าสุดที่เห็นตอนติดตั้ง: `http://10.234.20.1:8085`
   - ถ้า IP เปลี่ยน ให้ดูค่า `LAN:` จากผลลัพธ์ตอนรัน `scripts\start-clean.ps1`
3. Login: `admin` / `1234` (หน้า login ถูกตั้งค่าไว้ให้ล่วงหน้าแล้ว กด Sign in ได้เลย)

ถ้าเปิดจากเครื่องอื่นแล้วเชื่อมต่อไม่ได้:
- ตรวจว่าเครื่อง host ยังเปิดอยู่และยังรัน `scripts\start-clean.ps1` อยู่
- ตรวจว่าเครื่องหัวหน้าอยู่ Wi-Fi/LAN เดียวกัน
- เปิด PowerShell **Run as administrator** บนเครื่อง host แล้วรัน
  `powershell -ExecutionPolicy Bypass -File "C:\starter-next-ts 2\scripts\open-firewall-8085.ps1"`
  (เปิดเฉพาะ inbound TCP 8085 จาก LocalSubnet)

## เริ่ม / หยุด instance

```powershell
# เริ่ม (สร้าง build ถ้ายังไม่มี)
powershell -ExecutionPolicy Bypass -File "C:\starter-next-ts 2\scripts\start-clean.ps1"

# บังคับ build ใหม่หลังแก้โค้ด frontend แล้วเริ่ม frontend ใหม่ (หยุด frontend 8085 เดิมให้อัตโนมัติ)
powershell -ExecutionPolicy Bypass -File "C:\starter-next-ts 2\scripts\start-clean.ps1" -Rebuild

# ถ้าแก้โค้ด backend ให้หยุดแล้วเริ่มใหม่ทั้งชุด
powershell -ExecutionPolicy Bypass -File "C:\starter-next-ts 2\scripts\stop-clean.ps1"
powershell -ExecutionPolicy Bypass -File "C:\starter-next-ts 2\scripts\start-clean.ps1"

# หยุดเฉพาะ clean instance (พอร์ต 3002 และ 8085)
powershell -ExecutionPolicy Bypass -File "C:\starter-next-ts 2\scripts\stop-clean.ps1"
```

- Backend clean รันที่ `127.0.0.1:3002` (ไม่เปิดออก LAN โดยตรง)
- Backend clean ใช้ cookie ชื่อ `mc_session_clean` แยกจาก instance เดิม (`mc_session`)
  เพื่อให้ login พร้อมกันทั้ง 8084 และ 8085 ในเบราว์เซอร์เดียวกันได้โดยไม่หลุดไปหน้า login
- Frontend clean รันที่ `0.0.0.0:8085` (เปิดให้เครื่องใน LAN)
- Log: `C:\starter-next-ts 2\.clean-instance\logs\`
- instance เดิมของข้อมูลทดสอบยังอยู่ที่ `http://localhost:8084` (backend 3001) ไม่ถูกแก้

## ข้อมูลอยู่ที่ไหน

- `servicedc_fresh` = ข้อมูลของหัวหน้า
- `servicedc_db` = ข้อมูลทดสอบเดิม ห้ามลบ/แก้
- ไฟล์อัปโหลดของ clean instance: `C:\backend\uploads-fresh`
- ไฟล์อัปโหลดของข้อมูลทดสอบเดิม: `C:\backend\uploads`

## ถ้าต้องการเริ่ม clean DB ใหม่ทั้งหมด

คำเตือน: จะลบข้อมูลทั้งหมดใน `servicedc_fresh` เท่านั้น (ไม่กระทบ `servicedc_db`)

1. หยุด clean instance: `powershell -ExecutionPolicy Bypass -File "C:\starter-next-ts 2\scripts\stop-clean.ps1"`
2. ลบ database `servicedc_fresh` (เช่นผ่าน Navicat/psql) — ระวังอย่าเลือก `servicedc_db`
3. สร้างใหม่:
   ```powershell
   cd C:\backend
   bun scripts/init-clean-db.ts
   ```
4. เริ่ม instance ใหม่ด้วย `scripts\start-clean.ps1`

หมายเหตุ: `init-clean-db.ts` จะไม่ยอมรันทับ database ที่มีตารางอยู่แล้ว
