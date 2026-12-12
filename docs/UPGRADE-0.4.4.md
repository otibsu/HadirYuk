# HadirYuk 0.4.4 — Secure User Management

Project Supabase: `jhnlftjbdibpclxpxfga`. GitHub: `otibsubagja9-pro/HadirYuk` (main). Starting version: 0.4.3 and successful Super Admin migration 0.4.2. Use a staging project and dummy accounts for validation before live use.

## 1. Backup
Backup GitHub and database using authorized tools. Do not remove tables, accounts, QR credentials, attendance, or offline IndexedDB. Ensure previously exposed Supabase secret key was revoked. Review old and new deployment logs without sharing tokens/passwords.

## 2. SQL
Open SQL Editor, New query, paste `supabase/migrations/202612120004_user_admin.sql` in full, Run. This additive transaction creates a private rate-limit table and RPCs, and replaces the existing `hy_superadmin_action` with the same actions plus MFA required for `setMember`. It assumes successful 0.4.2 migration; it does not recreate users or schools. No existing table is deleted. Do not run the initial database SQL again. If error, stop and send error text without secrets. The older UI cannot change membership without MFA after applying this migration; proceed with frontend update.

## 3. Edge Function
Dashboard > Edge Functions > Deploy a new function > Via Editor. Name exactly `user-admin`. Replace the complete `index.ts` with `supabase/functions/user-admin/index.ts`. Deploy. For this implementation, configure Verify JWT (legacy gateway) OFF in function settings, if available, matching config.toml. This is NOT anonymous access: handler validates signed caller token with Supabase Auth getUser and calls RPC under caller JWT, which checks active Super Admin and AAL2. Missing/invalid token and ordinary users are rejected. Do not disable RLS or bypass checks.

Alternatively using CLI, from project root:
```
npx supabase login
npx supabase functions deploy user-admin --project-ref jhnlftjbdibpclxpxfga --no-verify-jwt
```
Default Edge Function environment variables SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY are used; do not put service role in Vercel, source, or browser. If legacy keys are disabled, configure `HY_USER_ADMIN_PUBLIC` (publishable key) and `HY_USER_ADMIN_SECRET` (new server secret key) via Supabase Edge Function Secrets only, and verify compatibility of the deployed SDK. Do not share these secrets. If necessary re-deploy. Existing WhatsApp function is untouched. The front-end uses VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY as before.

## 4. GitHub & Vercel
Extract patch, overlay files at repository root and preserve all other files. Commit to main. Wait for new Vercel deployment status Ready and use its domain. `npm run build` remains `tsc --noEmit && vite build`. Existing variables unchanged. If old service worker persists, unregister it and remove only hadiryuk-shell caches (not IndexedDB) then reload.

## 5. Usage
Login as existing Super Admin. Dashboard global > Kelola akun > Manajemen pengguna. Activate Authenticator (TOTP) in a trusted session; scan QR in an authenticator app and verify 6-digit code. On next login use code from enrolled factor. Keep authenticator/recovery arrangements safe; if lost, use project owner controlled recovery. MFA must be enabled for Supabase Auth. Do not remove MFA to bypass the error. Then select Buat akun; full name, email, role, school dropdown (not required for Super Admin), strong password, verification checkbox, confirm. The admin must verify email ownership through trusted school process because createUser uses email_confirm=true. New account is active; no public signup required. Password is cleared from form after success; distribute securely. No mandatory first-login password change, reset-password UI or automated email invite in this version. Existing school accounts are managed via Atur akses lama. Super Admin creation allowed only from an active verified Super Admin. Global role list/revocation UI not included; owner can review `hy_superadmins` in Supabase. Teacher, parent, student login roles are not implemented in current app; teachers/students remain profile records. No role is added to SQL allowlist without backend and UI permissions implemented.

## 6. Security test in staging
- Missing token and invalid token => 401; authenticated non-superadmin and Super Admin without MFA => 403; direct `hy_provision_attach` call from ordinary token denied; direct `setMember` without MFA denied.
- Verify valid AAL2 Super Admin can create each supported role, account appears in Auth and hy_users/hy_members or hy_superadmins; school account cannot read a different school. Duplicate email => no overwrite; wrong school/invalid role/weak password => reject. Test >10 attempts/10 minutes => 429. Rate limit is per actor, not a global DDoS shield.
- Check audit log for target UID and role, no password, token or secret. Confirm older data persists.
- Auth user creation and SQL linking are separate services; if creation succeeds but mapping fails, user remains without new access. Verify database state before retry; for school role use Atur akses lama with MFA if needed. For global role use existing owner-only bootstrap procedure after reviewing Auth identity and audit. Never automatically delete accounts on ambiguous response.
- MFA enforced for account creation and changes to school membership, not every global data action. Protect original Super Admin, rotate exposed keys, keep signups off, maintain separate admin accounts, and test RLS. No web application can guarantee immunity to scripts or compromised authorized accounts.

## Testing performed locally
36 existing tests + 10 new mock-handler/contract tests = 46 pass. 15 TS/TSX syntax checks pass. npm registry DNS failed; full dependency typecheck/build, SQL runtime, RLS, MFA, real Auth admin calls and Vercel deployment were not executed. Tests do not establish production security.
