# Maintenance Control (Frontend + Backend)

ระบบ Maintenance Control ถูกแยกเป็น 2 โปรเจกต์ในโฟลเดอร์เดียวกัน:

```
├─ starter-next-ts/   # Frontend — Next.js 16 (UI เท่านั้น)
├─ backend/           # Backend — ElysiaJS + Bun + PostgreSQL (API/auth/DB/uploads)
└─ docs/              # Design & implementation plans
```

- Frontend ไม่มีโค้ดติดต่อ DB, ตรวจ session หรือ business logic แล้ว — เรียก backend ผ่าน
  Next.js rewrites (`/api/*`, `/uploads/*`) และ server-side fetch (`API_INTERNAL_URL`)
- Backend ใช้ PostgreSQL ฐานข้อมูลเดิม (`servicedc_db`) และ schema เดิม
- ไฟล์อัปโหลดเก็บที่ `backend/uploads/` และเสิร์ฟผ่าน `/uploads/*`

## วิธีรันทั้งระบบ

1. **Backend** (port 3001)

   ```bash
   cd backend
   bun install
   # ตั้งค่า backend/.env (ดู backend/.env.example)
   bun run dev
   ```

2. **Frontend** (port 8084)

   ```bash
   cd starter-next-ts
   yarn install        # หรือ npm install
   # ตั้งค่า starter-next-ts/.env: API_INTERNAL_URL=http://localhost:3001
   npm run dev
   ```

3. เปิด `http://localhost:8084` (บัญชี demo: `demo@minimals.cc` / `@2Minimal`)

## Environment

**backend/.env** (ดู `backend/.env.example`)

```env
PORT=3001
DATABASE_URL=postgresql://user:password@localhost:5432/servicedc_db
DB_HOST=localhost
DB_PORT=5432
DB_NAME=servicedc_db
DB_USER=postgres
DB_PASSWORD=
# UPLOAD_DIR=            # ไม่บังคับ ค่าเริ่มต้น backend/uploads
```

**starter-next-ts/.env**

```env
API_INTERNAL_URL=http://localhost:3001
# ค่า NEXT_PUBLIC_* เดิมของ frontend (ถ้ามี)
```

## เอกสาร

- Backend (โครงสร้าง, endpoints, DB, scripts, tests): [`backend/README.md`](backend/README.md)
- Design: [`docs/superpowers/specs/2026-12-22-backend-separation-elysia-design.md`](docs/superpowers/specs/2026-12-22-backend-separation-elysia-design.md)
- Implementation plan: [`docs/superpowers/plans/2026-12-22-backend-separation-elysia.md`](docs/superpowers/plans/2026-12-22-backend-separation-elysia.md)
