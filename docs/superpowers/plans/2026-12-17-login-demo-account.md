# Login Demo Account Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `/auth/jwt/sign-in` match `pageMaintenance_Service/หน้าlogin.png` and let the prefilled `demo@minimals.cc` / `@2Minimal` account sign in immediately.

**Architecture:** Add a repeatable script that upserts a dedicated demo user into the existing `users` table, then prefill the existing sign-in form and render the demo-credential info alert. Keep the existing `/api/auth/sign-in` password verification and session flow unchanged.

**Tech Stack:** Next.js 16, React 19, MUI 7, PostgreSQL (`pg`), Node 22 built-in `crypto.scryptSync`.

**Spec:** `docs/superpowers/specs/2026-12-17-login-demo-account-design.md`

## Global Constraints

- Demo credentials are exactly `demo@minimals.cc` / `@2Minimal` (spec: "demo@minimals.cc" and "@2Minimal").
- Do not modify account `0188402109` or its password.
- Demo notice text is exactly `Use demo@minimals.cc with password @2Minimal`, with the email and password bold like the screenshot.
- First field label is exactly `Email address`.
- Keep existing `/api/auth/sign-in` verification, session cookie handling, error alert, and submit loading state; no auth bypass.
- Demo user: `account_status = 'active'`, `must_change_password = false`, roles admin + supervisor + technician + reporter.
- Visible demo credentials are for development/demo use only.

## Review Focus

- Running `scripts/ensure-demo-user.mjs` twice must leave exactly one demo user with valid `@2Minimal` hash, active status, and all four roles.
- An existing `demo@minimals.cc` row with a stale hash or roles must be repaired by the upsert.
- The password input renders masked (`type="password"`) prefilled with `@2Minimal`, and submitting sends it to `/api/auth/sign-in`.
- `demo@minimals.cc` (16 chars) must be stored in `users.employee_code` and accepted by the existing sign-in route without changing the API contract.
- Editing the email to an invalid value must still show the existing error alert and allow retry.

---

### Task 1: Add repeatable demo-user upsert script

**Files:**
- Create: `starter-next-ts/scripts/ensure-demo-user.mjs`

**Interfaces:**
- Consumes: environment variables `DATABASE_URL`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` from `starter-next-ts/.env`.
- Produces: one `users` row with `employee_code = 'demo@minimals.cc'`, scrypt hash of `@2Minimal`, all roles true, `account_status = 'active'`, `must_change_password = false`.

- [ ] **Step 1: Write `starter-next-ts/scripts/ensure-demo-user.mjs`**

Load `../.env` with `process.loadEnvFile` inside a `try/catch` (so shell-provided env still works). Create the same `pg.Pool` configuration used by `scripts/import-mock-data.mjs`. Implement `hashPassword(password)` using `crypto.randomBytes(16).toString('hex')` salt and `crypto.scryptSync(password, salt, 64)` formatted as `scrypt$<salt>$<hash>`.

Upsert with:

```sql
INSERT INTO users (
  employee_code, full_name, password_hash, account_status,
  is_reporter, is_technician, is_supervisor, is_admin, must_change_password
) VALUES ($1, 'Demo User', $2, 'active', TRUE, TRUE, TRUE, TRUE, FALSE)
ON CONFLICT (employee_code) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  password_hash = EXCLUDED.password_hash,
  account_status = 'active',
  is_reporter = TRUE,
  is_technician = TRUE,
  is_supervisor = TRUE,
  is_admin = TRUE,
  must_change_password = FALSE,
  updated_at = now()
RETURNING id, employee_code, full_name, account_status, is_admin
```

Use parameters `[$1 = 'demo@minimals.cc', $2 = passwordHash]`. Print the returned row, end the pool in `finally`, and set `process.exitCode = 1` on error.

- [ ] **Step 2: Run the script twice and verify idempotency**

Run from `starter-next-ts`: `node scripts/ensure-demo-user.mjs` twice.
Expected: both runs exit 0 and print the same user id for `demo@minimals.cc` with `account_status: 'active'` and `is_admin: true`.

- [ ] **Step 3: Commit**

```bash
git add starter-next-ts/scripts/ensure-demo-user.mjs
git commit -m "feat: add demo login user seed script"
```

---

### Task 2: Prefill demo credentials and show the screenshot notice

**Files:**
- Modify: `starter-next-ts/src/auth/view/jwt/jwt-sign-in-view.tsx`

**Interfaces:**
- Consumes: DB row from Task 1 (`employee_code = 'demo@minimals.cc'`, password `@2Minimal`).
- Produces: prefilled sign-in form posting `{ employeeCode: 'demo@minimals.cc', password: '@2Minimal' }` to `/api/auth/sign-in`.

- [ ] **Step 1: Update defaults, label, and validation copy**

In `JwtSignInView`:
- Set schema message for empty employee code to `กรุณากรอกอีเมล`.
- Set `defaultValues` to `{ employeeCode: 'demo@minimals.cc', password: '@2Minimal' }`.
- Change first field label from `รหัสพนักงาน` to `Email address` (keep `name="employeeCode"` and `slotProps={{ inputLabel: { shrink: true } }}`).
- Keep the password field label `Password`, `type={showPassword.value ? 'text' : 'password'}`, and eye toggle.

- [ ] **Step 2: Add the demo notice alert**

Immediately after the existing error `Alert` block and before `<Form methods={methods} onSubmit={onSubmit}>`, add:

```tsx
<Alert severity="info" sx={{ mb: 3 }}>
  Use{' '}
  <Box component="span" sx={{ fontWeight: 600 }}>
    demo@minimals.cc
  </Box>{' '}
  with password{' '}
  <Box component="span" sx={{ fontWeight: 600 }}>
    @2Minimal
  </Box>
</Alert>
```

Rendered text must read exactly: `Use demo@minimals.cc with password @2Minimal`.

- [ ] **Step 3: Typecheck**

Run from `starter-next-ts`: `npx tsc --noEmit`.
Expected: exit 0 with no TypeScript errors.

- [ ] **Step 4: Verify the page and real sign-in in the browser**

Start from `starter-next-ts`: `npm run dev` (port 8084). Open `http://localhost:8084/auth/jwt/sign-in` in the in-app browser and verify:
- Left panel shows `Hi, Welcome back`, subtitle, illustration, and platform icons.
- Right form shows the info alert with exactly `Use demo@minimals.cc with password @2Minimal`; email field shows `demo@minimals.cc`; password field is masked with a prefilled value.
- Clicking `Sign in` redirects to `/dashboard` and `GET /api/auth/me` returns `employeeCode: "demo@minimals.cc"` with all four roles true.
- Signing out and submitting an edited wrong email shows the existing error alert without breaking the form.

- [ ] **Step 5: Commit**

```bash
git add starter-next-ts/src/auth/view/jwt/jwt-sign-in-view.tsx
git commit -m "feat: prefill demo login and show demo credentials notice"
```
