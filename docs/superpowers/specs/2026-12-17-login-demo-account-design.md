# Login demo account design

## Intent

Make `/auth/jwt/sign-in` match `pageMaintenance_Service/หน้าlogin.png` so a user can enter the system immediately with the demo credentials shown in the image: `demo@minimals.cc` / `@2Minimal`.

## Current state

- `AuthSplitLayout` already implements the screenshot layout: left welcome panel with illustration and platform icons, top-right help/settings, right-hand sign-in form.
- The sign-in form starts empty, labels the first field `รหัสพนักงาน`, and has no demo-credential banner.
- `POST /api/auth/sign-in` looks up `users.employee_code` and verifies the scrypt `password_hash`.
- The database currently has no `demo@minimals.cc` user; only `0188402109` has a real password hash.

## Approach

Create a dedicated demo user in the existing `users` table instead of bypassing authentication in the API.

- `employee_code`: `demo@minimals.cc` (fits `VARCHAR(20)`)
- `full_name`: `Demo User`
- password hash: scrypt hash of `@2Minimal`
- `account_status`: `active`
- `must_change_password`: `false`
- roles: admin, supervisor, technician, reporter (full access for demo)
- upserted by a repeatable script so the demo account can be recreated after a database reset

Rejected alternative: special-casing `demo@minimals.cc` inside `/api/auth/sign-in`, because it bypasses the real users/session model.

## Changes

1. Add `scripts/ensure-demo-user.mjs` to upsert the demo user.
2. Update `JwtSignInView`:
   - default values `{ employeeCode: 'demo@minimals.cc', password: '@2Minimal' }`
   - first field label `Email address`
   - info alert: `Use demo@minimals.cc with password @2Minimal` with the demo values bold, matching the screenshot
   - keep the existing sign-in flow and dark `Sign in` button
3. Apply the user to the local database and run the app to verify sign-in.

## Non-goals

- Do not change or reuse the `0188402109` admin account.
- Do not auto-login on page load.
- Do not weaken password verification or session handling.

## Note

The demo credentials are visible on the login page by design; this is intended for development/demo use only.
