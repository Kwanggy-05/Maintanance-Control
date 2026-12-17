# Backup Page — Real Summary Data

## Intent

The three summary cards on the backup page (`backup-view.tsx`) are hardcoded. Make them show real data from PostgreSQL so the page reflects the actual database, images, and last successful backup.

## Scope

### In scope

- Card 1 (ฐานข้อมูลธุรกิจ): `tableCount` and total rows across `BACKUP_TABLES`
- Card 2 (ไฟล์รูปในระบบ): image count and total size from `ticket_attachments` + `stock_transfer_evidence`
- Card 3 (สำรองล่าสุด): latest successful `backup_runs` row (Buddhist date/time, mode, file size), or an empty state
- Revalidate `/dashboard/maintenance-control/backup` after manual/NAS backup routes run; refresh the view after manual download

### Out of scope

- Full backup history table in the UI
- NAS setup script download

## Approach

- Export `BACKUP_TABLES` from `backup-service.ts` and reuse it in a new `getBackupSummary()` in `server-data.ts` (single source of truth for covered tables and the same image-size SQL).
- `backup/page.tsx` fetches the summary and passes it as a `summary` prop to `BackupView`.
- `BackupView` renders the cards from the prop instead of hardcoded strings; a small `formatBytes` helper formats sizes.
- Manual export and NAS backup routes call `revalidatePath('/dashboard/maintenance-control/backup')` after a successful backup.

## Decisions

- Use the latest `status = 'success'` run rather than computing from live data, because the card represents the last backup outcome.
- Table count/rows exclude `users` (users are backed up too but the card represents business data).
